package serviceimpl

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"slices"
	"strings"
	"time"

	"line-sales-api/domain/dto"
	"line-sales-api/domain/models"
	"line-sales-api/pkg/logger"

	"github.com/google/uuid"
	"github.com/xuri/excelize/v2"
)

const (
	// maxPlanChanges จำนวนรายชื่อที่เปลี่ยนที่ส่งไปแสดงตัวอย่าง
	maxPlanChanges = 50
	// เตือนเมื่อชื่อไม่ตรงกับของเดิมอย่างน้อยเท่านี้ — แก้ชื่อไม่กี่รายเป็นเรื่องปกติ
	renamedWarnCount   = 5
	renamedWarnPercent = 10
)

// PlanImport ตรวจไฟล์ก่อนนำเข้า โดยยังไม่บันทึก
func (s *customerServiceImpl) PlanImport(ctx context.Context, reader io.Reader, expressSourceID string) (*dto.CustomerImportPlan, error) {
	express, err := resolveExpress(ctx, s.expressRepo, expressSourceID)
	if err != nil {
		return nil, err
	}
	customers, err := parseCustomers(reader)
	if err != nil {
		return nil, err
	}
	codes := make([]string, len(customers))
	for i, c := range customers {
		codes[i] = c.Code
	}
	existing, err := s.customerRepo.ListByCodes(ctx, codes)
	if err != nil {
		return nil, err
	}
	sources, err := s.expressRepo.List(ctx)
	if err != nil {
		return nil, err
	}
	return planCustomerImport(customers, existing, express, sources), nil
}

func (s *customerServiceImpl) ImportXLSX(ctx context.Context, reader io.Reader, expressSourceID string) (*dto.CustomerImportResponse, error) {
	express, err := resolveExpress(ctx, s.expressRepo, expressSourceID)
	if err != nil {
		return nil, err
	}
	customers, err := parseCustomers(reader)
	if err != nil {
		return nil, err
	}
	for i := range customers {
		customers[i].ExpressSourceID = &express.ID
	}

	logger.InfoContext(ctx, "Importing customers", "count", len(customers), "express_id", express.ID)
	created, updated, err := s.customerRepo.BulkUpsert(ctx, customers)
	if err != nil {
		logger.ErrorContext(ctx, "Failed to import customers", "error", err)
		return nil, fmt.Errorf("import ผิดพลาด: %w", err)
	}

	logger.InfoContext(ctx, "Customer import complete", "created", created, "updated", updated)
	return &dto.CustomerImportResponse{Created: created, Updated: updated, Total: len(customers)}, nil
}

// planCustomerImport เทียบไฟล์กับลูกค้าที่มีอยู่ (existing = รหัสเดียวกันจากทุก Express)
func planCustomerImport(customers, existing []models.Customer, express *models.ExpressSource, sources []models.ExpressSource) *dto.CustomerImportPlan {
	byExpress := make(map[uuid.UUID]map[string]models.Customer)
	for _, c := range existing {
		if c.ExpressSourceID == nil {
			continue
		}
		if byExpress[*c.ExpressSourceID] == nil {
			byExpress[*c.ExpressSourceID] = make(map[string]models.Customer)
		}
		byExpress[*c.ExpressSourceID][c.Code] = c
	}

	plan := &dto.CustomerImportPlan{
		ExpressSourceID: express.ID.String(),
		ExpressName:     express.Name,
		Total:           len(customers),
		Changes:         []dto.CustomerNameChange{},
		Warnings:        []string{},
	}
	own := byExpress[express.ID]
	for _, c := range customers {
		old, ok := own[c.Code]
		if !ok {
			plan.Created++
			continue
		}
		plan.Updated++
		if old.Name != "" && !sameCustomerName(old.Name, c.Name) {
			plan.Renamed++
			if len(plan.Changes) < maxPlanChanges {
				plan.Changes = append(plan.Changes, dto.CustomerNameChange{Code: c.Code, OldName: old.Name, NewName: c.Name})
			}
		}
		if !slices.Equal(phoneNumbers(old.Phones), phoneNumbers(c.Phones)) {
			plan.PhoneChanged++
		}
	}

	if plan.Renamed >= renamedWarnCount && plan.Renamed*100 >= plan.Updated*renamedWarnPercent {
		plan.Warnings = append(plan.Warnings, fmt.Sprintf("ชื่อไม่ตรงกับลูกค้าเดิมใน %s %d จาก %d ราย ไฟล์นี้อาจเป็นของ Express อื่น", express.Name, plan.Renamed, plan.Updated))
	}
	ownSame := sameCustomers(customers, own)
	for _, src := range sources {
		if src.ID == express.ID {
			continue
		}
		if n := sameCustomers(customers, byExpress[src.ID]); n > ownSame {
			plan.Warnings = append(plan.Warnings, fmt.Sprintf("ไฟล์นี้น่าจะเป็นของ %s (รหัสและชื่อตรงกัน %d จาก %d ราย)", src.Name, n, len(customers)))
		}
	}
	return plan
}

// sameCustomers จำนวนลูกค้าในไฟล์ที่รหัสและชื่อตรงกับที่มีอยู่
func sameCustomers(customers []models.Customer, existing map[string]models.Customer) int {
	n := 0
	for _, c := range customers {
		if old, ok := existing[c.Code]; ok && c.Name != "" && sameCustomerName(old.Name, c.Name) {
			n++
		}
	}
	return n
}

// sameCustomerName ไม่สนช่องว่างที่ต่างกัน
func sameCustomerName(a, b string) bool {
	return strings.Join(strings.Fields(a), "") == strings.Join(strings.Fields(b), "")
}

func phoneNumbers(raw string) []string {
	var phones []models.CustomerPhone
	if raw != "" {
		_ = json.Unmarshal([]byte(raw), &phones)
	}
	numbers := make([]string, 0, len(phones))
	for _, p := range phones {
		numbers = append(numbers, p.Phone)
	}
	slices.Sort(numbers)
	return numbers
}

// parseCustomers อ่านลูกค้าจากไฟล์ XLSX — รหัสซ้ำในไฟล์ใช้แถวหลังสุด
func parseCustomers(reader io.Reader) ([]models.Customer, error) {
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

		// สร้าง phones array จาก column C (primary) + D (split ด้วย /)
		var phones []models.CustomerPhone

		// Column C — เบอร์หลัก
		if len(row) > 2 {
			phone, phoneName := parsePhoneWithName(row[2])
			if phone != "" {
				phones = append(phones, models.CustomerPhone{Phone: phone, Name: phoneName, IsPrimary: true})
			}
		}

		// Column D — เบอร์สำรอง (อาจมีหลายเบอร์ แยกด้วย /)
		if len(row) > 3 {
			secondaryPhones := parseMultiPhones(row[3])
			for _, sp := range secondaryPhones {
				phones = append(phones, models.CustomerPhone{Phone: sp.phone, Name: sp.name, IsPrimary: false})
			}
		}

		phonesJSON, _ := json.Marshal(phones)

		repCode := ""
		if len(row) > 4 {
			repCode = strings.TrimSpace(row[4])
		}

		// Column F — วันที่เปิดบิลครั้งแรก (format dd.mm.yy พ.ศ.)
		var firstSeenAt *time.Time
		if len(row) > 5 {
			if t := parseDotDate(row[5]); !t.IsZero() {
				firstSeenAt = &t
			}
		}

		note := ""
		if len(row) > 6 {
			note = strings.TrimSpace(row[6])
		}

		customers = append(customers, models.Customer{
			BaseModel:   models.BaseModel{ID: uuid.New()},
			Code:        code,
			Name:        name,
			Phones:      string(phonesJSON),
			RepCode:     repCode,
			FirstSeenAt: firstSeenAt,
			Note:        note,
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
	return deduped, nil
}
