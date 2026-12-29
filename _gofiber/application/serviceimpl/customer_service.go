package serviceimpl

import (
	"context"
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
	"time"

	"line-sales-api/domain/dto"
	"line-sales-api/domain/models"
	"line-sales-api/domain/repositories"

	"github.com/google/uuid"
)

type customerServiceImpl struct {
	customerRepo repositories.CustomerRepository
	expressRepo  repositories.ExpressSourceRepository
}

func NewCustomerService(customerRepo repositories.CustomerRepository, expressRepo repositories.ExpressSourceRepository) *customerServiceImpl {
	return &customerServiceImpl{customerRepo: customerRepo, expressRepo: expressRepo}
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
		ExpressSourceID: parseUUID(filter.ExpressSourceID),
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

func (s *customerServiceImpl) Count(ctx context.Context, expressSourceID string) (int64, error) {
	return s.customerRepo.Count(ctx, parseUUID(expressSourceID))
}

func (s *customerServiceImpl) RepCodes(ctx context.Context, expressSourceID string) ([]string, error) {
	return s.customerRepo.RepCodes(ctx, parseUUID(expressSourceID))
}

// ─── Phone Parsing ───

// parsePhoneWithName แยก "0833826546(ช่างดาม)" → phone, name
func parsePhoneWithName(raw string) (phone string, name string) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return "", ""
	}
	if idx := strings.Index(raw, "("); idx > 0 {
		end := strings.LastIndex(raw, ")")
		if end > idx {
			name = strings.TrimSpace(raw[idx+1 : end])
			// handle (( typo
			name = strings.TrimLeft(name, "(")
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

type phoneEntry struct {
	phone string
	name  string
}

// parseMultiPhones แยก "0644471143(ช่างประเสริฐ)/0993020704(ช่างจักร)" → หลายเบอร์
func parseMultiPhones(raw string) []phoneEntry {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return nil
	}

	// split ด้วย /
	parts := strings.Split(raw, "/")
	var result []phoneEntry
	for _, part := range parts {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		phone, name := parsePhoneWithName(part)
		if phone != "" {
			result = append(result, phoneEntry{phone: phone, name: name})
		}
	}
	return result
}

// ─── Date Parsing ───

// parseDotDate แปลง "19.12.67" (dd.mm.yy พ.ศ.) → time.Time
func parseDotDate(raw string) time.Time {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return time.Time{}
	}

	parts := strings.Split(raw, ".")
	if len(parts) != 3 {
		return time.Time{}
	}

	day, err1 := strconv.Atoi(strings.TrimSpace(parts[0]))
	month, err2 := strconv.Atoi(strings.TrimSpace(parts[1]))
	year, err3 := strconv.Atoi(strings.TrimSpace(parts[2]))

	if err1 != nil || err2 != nil || err3 != nil {
		return time.Time{}
	}
	if day < 1 || day > 31 || month < 1 || month > 12 {
		return time.Time{}
	}

	// แปลง พ.ศ. 2 หลัก → ค.ศ.
	if year < 100 {
		year += 2500
	}
	if year > 2500 {
		year -= 543
	}

	return time.Date(year, time.Month(month), day, 0, 0, 0, 0, time.UTC)
}
