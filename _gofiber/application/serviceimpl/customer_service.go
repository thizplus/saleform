package serviceimpl

import (
	"context"
	"fmt"
	"io"
	"strings"

	"line-sales-api/domain/dto"
	"line-sales-api/domain/models"
	"line-sales-api/domain/repositories"
	"line-sales-api/pkg/logger"

	"github.com/google/uuid"
	"github.com/xuri/excelize/v2"
)

type customerServiceImpl struct {
	customerRepo repositories.CustomerRepository
}

func NewCustomerService(customerRepo repositories.CustomerRepository) *customerServiceImpl {
	return &customerServiceImpl{customerRepo: customerRepo}
}

func (s *customerServiceImpl) ImportXLSX(ctx context.Context, reader io.Reader) (*dto.CustomerImportResponse, error) {
	f, err := excelize.OpenReader(reader)
	if err != nil {
		return nil, fmt.Errorf("ไม่สามารถอ่านไฟล์ XLSX ได้: %w", err)
	}
	defer f.Close()

	sheet := f.GetSheetName(0)
	rows, err := f.GetRows(sheet)
	if err != nil {
		return nil, fmt.Errorf("ไม่สามารถอ่าน sheet ได้: %w", err)
	}

	if len(rows) < 2 {
		return nil, fmt.Errorf("ไฟล์ไม่มีข้อมูล (พบแค่ %d แถว)", len(rows))
	}

	// Skip header row (row 0)
	var customers []models.Customer
	for i, row := range rows[1:] {
		if len(row) < 3 {
			continue
		}
		code := strings.TrimSpace(row[0])
		if code == "" {
			continue
		}
		name := ""
		if len(row) > 1 {
			name = strings.TrimSpace(row[1])
		}
		phone := ""
		if len(row) > 2 {
			phone = normalizePhoneStr(row[2])
		}
		phone2 := ""
		if len(row) > 3 {
			phone2 = strings.TrimSpace(row[3])
		}
		repCode := ""
		if len(row) > 4 {
			repCode = strings.TrimSpace(row[4])
		}
		note := ""
		if len(row) > 6 {
			note = strings.TrimSpace(row[6])
		}

		customers = append(customers, models.Customer{
			BaseModel: models.BaseModel{ID: uuid.New()},
			Code:      code,
			Name:      name,
			Phone:     phone,
			Phone2:    phone2,
			RepCode:   repCode,
			Note:      note,
		})

		_ = i // suppress unused
	}

	if len(customers) == 0 {
		return nil, fmt.Errorf("ไม่พบข้อมูลลูกค้าในไฟล์")
	}

	// Deduplicate by code — เก็บรายการล่าสุด (แถวหลังทับแถวก่อน)
	seen := make(map[string]int, len(customers))
	deduped := make([]models.Customer, 0, len(customers))
	for _, c := range customers {
		if idx, ok := seen[c.Code]; ok {
			deduped[idx] = c // ทับของเดิม
		} else {
			seen[c.Code] = len(deduped)
			deduped = append(deduped, c)
		}
	}
	customers = deduped

	logger.InfoContext(ctx, "Importing customers", "count", len(customers))
	created, updated, err := s.customerRepo.BulkUpsert(ctx, customers)
	if err != nil {
		logger.ErrorContext(ctx, "Failed to import customers", "error", err)
		return nil, fmt.Errorf("import ผิดพลาด: %w", err)
	}

	logger.InfoContext(ctx, "Customer import complete", "created", created, "updated", updated)
	return &dto.CustomerImportResponse{
		Created: created,
		Updated: updated,
		Total:   len(customers),
	}, nil
}

func (s *customerServiceImpl) List(ctx context.Context, filter *dto.CustomerListFilter) (*dto.CustomerListResponse, error) {
	page := filter.Page
	if page < 1 {
		page = 1
	}
	limit := filter.Limit
	if limit <= 0 || limit > 100 {
		limit = 50
	}

	rows, total, err := s.customerRepo.List(ctx, repositories.CustomerListFilter{
		Search:  filter.Search,
		RepCode: filter.RepCode,
		Limit:   limit,
		Offset:  (page - 1) * limit,
	})
	if err != nil {
		return nil, err
	}

	items := make([]dto.CustomerItem, 0, len(rows))
	for _, r := range rows {
		items = append(items, dto.CustomerItem{
			ID:        r.ID.String(),
			Code:      r.Code,
			Name:      r.Name,
			Phone:     r.Phone,
			Phone2:    r.Phone2,
			RepCode:   r.RepCode,
			Note:      r.Note,
			UpdatedAt: r.UpdatedAt,
		})
	}

	return &dto.CustomerListResponse{
		Customers: items,
		Total:     total,
		Page:      page,
		Limit:     limit,
	}, nil
}

func (s *customerServiceImpl) Count(ctx context.Context) (int64, error) {
	return s.customerRepo.Count(ctx)
}

// normalizePhoneStr ดึงเฉพาะตัวเลขจาก string เบอร์โทร
func normalizePhoneStr(raw string) string {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return ""
	}
	// ถ้ามีวงเล็บ เช่น "0803827647(คุณทิพย์)" → เอาแค่ส่วนก่อนวงเล็บ
	if idx := strings.Index(raw, "("); idx > 0 {
		raw = raw[:idx]
	}
	var b strings.Builder
	for _, c := range raw {
		if c >= '0' && c <= '9' {
			b.WriteRune(c)
		}
	}
	return b.String()
}
