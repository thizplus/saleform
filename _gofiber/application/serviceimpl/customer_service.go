package serviceimpl

import (
	"context"
	"encoding/json"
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

	var customers []models.Customer
	for _, row := range rows[1:] {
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

		// สร้าง phones array จาก column C (primary) + D (secondary)
		var phones []models.CustomerPhone
		if len(row) > 2 {
			phone, phoneName := parsePhoneWithName(row[2])
			if phone != "" {
				phones = append(phones, models.CustomerPhone{Phone: phone, Name: phoneName, IsPrimary: true})
			}
		}
		if len(row) > 3 {
			phone2, phone2Name := parsePhoneWithName(row[3])
			if phone2 != "" {
				phones = append(phones, models.CustomerPhone{Phone: phone2, Name: phone2Name, IsPrimary: false})
			}
		}

		phonesJSON, _ := json.Marshal(phones)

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
			Phones:    string(phonesJSON),
			RepCode:   repCode,
			Note:      note,
		})
	}

	if len(customers) == 0 {
		return nil, fmt.Errorf("ไม่พบข้อมูลลูกค้าในไฟล์")
	}

	// Deduplicate by code
	seen := make(map[string]int, len(customers))
	deduped := make([]models.Customer, 0, len(customers))
	for _, c := range customers {
		if idx, ok := seen[c.Code]; ok {
			deduped[idx] = c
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
		Tab:     filter.Tab,
		Limit:   limit,
		Offset:  (page - 1) * limit,
	})
	if err != nil {
		return nil, err
	}

	items := make([]dto.CustomerItem, 0, len(rows))
	for _, r := range rows {
		var phones []models.CustomerPhone
		if r.Phones != "" {
			_ = json.Unmarshal([]byte(r.Phones), &phones)
		}
		items = append(items, dto.CustomerItem{
			ID:          r.ID.String(),
			Code:        r.Code,
			Name:        r.Name,
			Phones:      phones,
			RepCode:     r.RepCode,
			Note:        r.Note,
			FirstSeenAt: r.FirstSeenAt,
			IsComplete:  r.Name != "",
			UpdatedAt:   r.UpdatedAt,
		})
	}

	return &dto.CustomerListResponse{
		Customers: items,
		Total:     total,
		Page:      page,
		Limit:     limit,
	}, nil
}

func (s *customerServiceImpl) Update(ctx context.Context, id uuid.UUID, req *dto.UpdateCustomerRequest) error {
	c, err := s.customerRepo.GetByID(ctx, id)
	if err != nil {
		return fmt.Errorf("ไม่พบลูกค้า")
	}

	if req.Name != nil {
		c.Name = *req.Name
	}
	if req.Phones != nil {
		phonesJSON, _ := json.Marshal(*req.Phones)
		c.Phones = string(phonesJSON)
	}
	if req.RepCode != nil {
		c.RepCode = *req.RepCode
	}
	if req.Note != nil {
		c.Note = *req.Note
	}

	return s.customerRepo.Update(ctx, c)
}

func (s *customerServiceImpl) Count(ctx context.Context) (int64, error) {
	return s.customerRepo.Count(ctx)
}

// parsePhoneWithName แยก "0833826546(ช่างดาม)" → phone="0833826546", name="ช่างดาม"
func parsePhoneWithName(raw string) (phone string, name string) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return "", ""
	}
	if idx := strings.Index(raw, "("); idx > 0 {
		end := strings.Index(raw, ")")
		if end > idx {
			name = strings.TrimSpace(raw[idx+1 : end])
		}
		raw = raw[:idx]
	}
	var b strings.Builder
	for _, c := range raw {
		if c >= '0' && c <= '9' {
			b.WriteRune(c)
		}
	}
	return b.String(), name
}
