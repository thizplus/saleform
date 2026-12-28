package serviceimpl

import (
	"context"
	"errors"
	"fmt"
	"io"
	"sort"
	"strings"
	"time"

	"line-sales-api/domain/dto"
	"line-sales-api/domain/models"
	"line-sales-api/pkg/logger"

	"github.com/google/uuid"
)

// preparedBill ไฟล์ที่อ่านแล้วและจัดทุกรหัสเข้ากลุ่มแล้ว แต่ยังไม่บันทึก
type preparedBill struct {
	parsed   *ParsedBill
	express  *models.ExpressSource
	billDate time.Time
	existing *models.BillUpload // ไฟล์เดิมของวันเดียวกันใน Express เดียวกัน
	routing  *billRouting
	targets  []billTarget // ลำดับเดียวกับ parsed.Items
}

func (s *billServiceImpl) prepareUpload(ctx context.Context, reader io.Reader, req *dto.BillUploadRequest) (*preparedBill, error) {
	express, err := resolveExpress(ctx, s.expressRepo, req.ExpressSourceID)
	if err != nil {
		return nil, err
	}
	if !express.IsActive {
		return nil, fmt.Errorf("%s ปิดใช้งานอยู่", express.Name)
	}
	parsed, err := ParseBillTXT(reader)
	if err != nil {
		return nil, err
	}
	billDate := parsed.DateTo
	if billDate.IsZero() {
		billDate = parsed.ReportDate
	}
	if billDate.IsZero() {
		return nil, errors.New("ไม่พบวันที่ในไฟล์")
	}
	existing, err := s.billRepo.FindByDate(ctx, express.ID, billDate)
	if err != nil {
		return nil, fmt.Errorf("ตรวจไฟล์เดิมไม่ได้: %w", err)
	}
	routing, err := s.loadRouting(ctx, express.ID, billDate, req.Assignments)
	if err != nil {
		return nil, err
	}

	targets := make([]billTarget, len(parsed.Items))
	for i, item := range parsed.Items {
		targets[i] = routing.resolve(item)
	}
	return &preparedBill{
		parsed:   parsed,
		express:  express,
		billDate: billDate,
		existing: existing,
		routing:  routing,
		targets:  targets,
	}, nil
}

func (s *billServiceImpl) loadRouting(ctx context.Context, expressID uuid.UUID, billDate time.Time, assignments []dto.BillCodeAssignment) (*billRouting, error) {
	groups, err := s.groupRepo.List(ctx)
	if err != nil {
		return nil, fmt.Errorf("ดึงข้อมูลกลุ่มไม่ได้: %w", err)
	}
	reps, err := s.repRepo.List(ctx)
	if err != nil {
		return nil, fmt.Errorf("ดึงข้อมูลเซลล์ไม่ได้: %w", err)
	}
	codes, err := s.codesOfExpress(ctx, expressID)
	if err != nil {
		return nil, fmt.Errorf("ดึงรหัสพนักงานไม่ได้: %w", err)
	}

	routing := &billRouting{
		groups:      make(map[uuid.UUID]models.LineGroup),
		codes:       codes,
		assignments: make(map[string]dto.BillCodeAssignment, len(assignments)),
	}
	for _, g := range groups {
		if g.ExpressSourceID != nil && *g.ExpressSourceID == expressID {
			routing.groups[g.ID] = g
		}
	}
	routing.setReps(reps)
	for _, a := range assignments {
		routing.assignments[a.RawCode] = a
	}
	if billDate.Before(bangkokDate(time.Now())) {
		if routing.previous, err = s.billRepo.LastGroupsByCode(ctx, expressID, billDate); err != nil {
			return nil, fmt.Errorf("ดึงกลุ่มเดิมของวันนั้นไม่ได้: %w", err)
		}
	}
	return routing, nil
}

func (s *billServiceImpl) PlanUpload(ctx context.Context, reader io.Reader, fileName string, req *dto.BillUploadRequest) (*dto.BillUploadPlan, error) {
	p, err := s.prepareUpload(ctx, reader, req)
	if err != nil {
		return nil, err
	}
	sources, err := s.expressRepo.List(ctx)
	if err != nil {
		return nil, err
	}
	allCodes, err := s.codeRepo.List(ctx)
	if err != nil {
		return nil, err
	}

	warnings := expressWarnings(p.parsed.Items, p.express, sources, allCodes)
	if !p.parsed.DateFrom.IsZero() && !p.parsed.DateFrom.Equal(p.parsed.DateTo) {
		warnings = append(warnings, fmt.Sprintf("ไฟล์นี้รวมหลายวัน (%s ถึง %s) ยอดทั้งหมดจะไปอยู่วันสุดท้ายวันเดียว ควรใช้ไฟล์รายวัน",
			p.parsed.DateFrom.Format("02/01/2006"), p.parsed.DateTo.Format("02/01/2006")))
	}

	plan := &dto.BillUploadPlan{
		ExpressSourceID: p.express.ID.String(),
		ExpressName:     p.express.Name,
		BillDate:        p.billDate.Format("2006-01-02"),
		FileName:        fileName,
		TotalSales:      toBaht(p.parsed.TotalSales),
		Replaces:        p.existing != nil,
		Warnings:        warnings,
		Codes:           make([]dto.BillPlanCode, 0, len(p.targets)),
		Groups:          make([]dto.BillPlanGroup, 0, len(p.routing.groups)),
	}
	for i, t := range p.targets {
		item := p.parsed.Items[i]
		code := dto.BillPlanCode{
			RawCode:     item.RepCode,
			RawName:     item.FullName,
			SalesAmount: toBaht(item.Sales),
			LineGroupID: uuidString(t.groupID),
			NoSend:      t.noSend,
			KeptGroup:   t.keptGroup,
		}
		if t.rep != nil {
			code.RepName = repDisplayName(t.rep)
		}
		plan.Codes = append(plan.Codes, code)
	}
	for _, g := range p.routing.groups {
		plan.Groups = append(plan.Groups, dto.BillPlanGroup{
			ID:            g.ID.String(),
			Name:          groupDisplayName(&g),
			NotifyEnabled: g.NotifyEnabled && g.LeftAt == nil,
		})
	}
	sort.Slice(plan.Groups, func(i, j int) bool { return plan.Groups[i].Name < plan.Groups[j].Name })
	return plan, nil
}

func (s *billServiceImpl) Upload(ctx context.Context, reader io.Reader, fileName string, req *dto.BillUploadRequest) (*dto.BillUploadDetail, error) {
	p, err := s.prepareUpload(ctx, reader, req)
	if err != nil {
		return nil, err
	}
	upload := p.toUpload(fileName)

	// ลบไฟล์เก่ากับบันทึกไฟล์ใหม่พร้อมกัน — บันทึกไม่สำเร็จไฟล์เก่าต้องยังอยู่
	err = s.txManager.WithTx(ctx, func(txCtx context.Context) error {
		if p.existing != nil {
			if err := s.billRepo.Delete(txCtx, p.existing.ID); err != nil {
				return err
			}
		}
		if err := s.billRepo.Create(txCtx, upload); err != nil {
			return err
		}
		return s.codeRepo.Save(txCtx, p.repCodes())
	})
	if err != nil {
		return nil, fmt.Errorf("บันทึกข้อมูลไม่ได้: %w", err)
	}

	s.autoCreateCustomers(ctx, p.parsed, p.billDate, p.express.ID)
	logger.InfoContext(ctx, "Bill uploaded", "express", p.express.Name, "date", p.billDate, "items", len(upload.Items), "replaced", p.existing != nil)

	s.notifyBillUploaded(ctx, upload, req.SkipNotifyGroupIDs)
	return s.GetByID(ctx, upload.ID)
}

func (p *preparedBill) toUpload(fileName string) *models.BillUpload {
	upload := &models.BillUpload{
		BaseModel:       models.BaseModel{ID: uuid.New()},
		BillDate:        p.billDate,
		ExpressSourceID: &p.express.ID,
		DateFrom:        p.parsed.DateFrom,
		DateTo:          p.parsed.DateTo,
		FileName:        fileName,
		TotalSales:      p.parsed.TotalSales,
		TotalCost:       p.parsed.TotalCost,
		TotalProfit:     p.parsed.TotalProfit,
		ProfitPct:       p.parsed.ProfitPct,
	}
	for i, pi := range p.parsed.Items {
		item := models.BillItem{
			BaseModel:        models.BaseModel{ID: uuid.New()},
			BillUploadID:     upload.ID,
			RawName:          pi.FullName,
			RawCode:          pi.RepCode,
			LineGroupID:      p.targets[i].groupID,
			Deposit:          pi.Deposit,
			SalesAmount:      pi.Sales,
			Cost:             pi.Cost,
			Profit:           pi.Profit,
			ProfitPct:        pi.ProfitPct,
			BillCount:        pi.BillCount,
			CreditNoteCount:  pi.CreditNoteCount,
			CreditNoteAmount: pi.CreditNoteAmount,
			CustomerCodes:    strings.Join(pi.CustomerCodes, ","),
		}
		if rep := p.targets[i].rep; rep != nil {
			item.MatchedRepID = &rep.ID
		}
		upload.Items = append(upload.Items, item)
	}
	return upload
}

// repCodes รหัสในไฟล์พร้อมกลุ่มที่จะจำไว้ใช้ครั้งหน้า
// จำเฉพาะที่แอดมินเลือกในครั้งนี้ (รหัสของเซลล์ใช้กลุ่มของเซลล์เสมอ)
func (p *preparedBill) repCodes() []models.ExpressRepCode {
	codes := make([]models.ExpressRepCode, 0, len(p.targets))
	seen := make(map[string]bool, len(p.targets))
	for i, item := range p.parsed.Items {
		if seen[item.RepCode] {
			continue
		}
		seen[item.RepCode] = true
		saved := p.routing.codes[item.RepCode]
		code := models.ExpressRepCode{
			BaseModel:       models.BaseModel{ID: uuid.New()},
			ExpressSourceID: p.express.ID,
			RawCode:         item.RepCode,
			RawName:         item.FullName,
			LineGroupID:     saved.LineGroupID,
			NoSend:          saved.NoSend,
		}
		if _, chosen := p.routing.assignments[item.RepCode]; chosen && p.targets[i].rep == nil {
			code.LineGroupID = p.targets[i].groupID
			code.NoSend = p.targets[i].noSend
		}
		codes = append(codes, code)
	}
	return codes
}

// autoCreateCustomers สร้างลูกค้าใหม่อัตโนมัติจากรหัสในบิลที่ยังไม่มีใน Express นี้
func (s *billServiceImpl) autoCreateCustomers(ctx context.Context, parsed *ParsedBill, billDate time.Time, expressID uuid.UUID) {
	existing, err := s.customerRepo.FirstSeenByCode(ctx, expressID)
	if err != nil {
		// ไม่รู้ว่ามีใครอยู่แล้ว ห้ามสร้างทับ
		logger.WarnContext(ctx, "Skipped auto-creating customers", "error", err)
		return
	}
	newCount := 0
	for _, item := range parsed.Items {
		for _, code := range item.CustomerCodes {
			code = strings.TrimSpace(code)
			if _, ok := existing[code]; ok || code == "" {
				continue
			}
			customer := &models.Customer{
				BaseModel:       models.BaseModel{ID: uuid.New()},
				Code:            code,
				Phones:          "[]",
				RepCode:         item.RepCode,
				FirstSeenAt:     &billDate,
				ExpressSourceID: &expressID,
			}
			existing[code] = &billDate
			if err := s.customerRepo.Upsert(ctx, customer); err != nil {
				logger.WarnContext(ctx, "Failed to auto-create customer", "error", err)
				continue
			}
			newCount++
		}
	}
	if newCount > 0 {
		logger.InfoContext(ctx, "Auto-created new customers from bill", "count", newCount, "date", billDate)
	}
}

// bangkokDate วันที่ตามเวลาไทย ในรูปแบบเดียวกับ bill_date (เที่ยงคืน UTC)
func bangkokDate(t time.Time) time.Time {
	loc, _ := time.LoadLocation("Asia/Bangkok")
	t = t.In(loc)
	return time.Date(t.Year(), t.Month(), t.Day(), 0, 0, 0, 0, time.UTC)
}
