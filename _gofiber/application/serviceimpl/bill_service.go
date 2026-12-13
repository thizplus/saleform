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
)

type billServiceImpl struct {
	billRepo repositories.BillUploadRepository
	repRepo  repositories.SalesRepRepository
}

func NewBillService(billRepo repositories.BillUploadRepository, repRepo repositories.SalesRepRepository) *billServiceImpl {
	return &billServiceImpl{billRepo: billRepo, repRepo: repRepo}
}

func (s *billServiceImpl) Upload(ctx context.Context, reader io.Reader, fileName string) (*dto.BillUploadResponse, error) {
	parsed, err := ParseBillTXT(reader)
	if err != nil {
		return nil, err
	}

	// ดึง reps ทั้งหมดเพื่อ matching
	reps, err := s.repRepo.List(ctx)
	if err != nil {
		return nil, fmt.Errorf("ดึงข้อมูลเซลล์ไม่ได้: %w", err)
	}

	// สร้าง map สำหรับ matching
	repByCode := make(map[string]*models.SalesRep)
	repByNickname := make(map[string]*models.SalesRep)
	for i := range reps {
		r := &reps[i]
		if r.EmployeeCode != "" {
			repByCode[r.EmployeeCode] = r
		}
		if r.Nickname != "" {
			repByNickname[strings.ToLower(r.Nickname)] = r
		}
	}

	// ลบข้อมูลเก่าของวันเดียวกัน (ถ้ามี)
	billDate := parsed.DateTo
	if billDate.IsZero() {
		billDate = parsed.ReportDate
	}
	if existing, _ := s.billRepo.GetByDate(ctx, billDate); existing != nil {
		_ = s.billRepo.Delete(ctx, existing.ID)
		logger.InfoContext(ctx, "Replaced existing bill upload", "date", billDate)
	}

	// สร้าง BillUpload + Items
	upload := &models.BillUpload{
		BaseModel:   models.BaseModel{ID: uuid.New()},
		BillDate:    billDate,
		DateFrom:    parsed.DateFrom,
		DateTo:      parsed.DateTo,
		FileName:    fileName,
		TotalSales:  parsed.TotalSales,
		TotalCost:   parsed.TotalCost,
		TotalProfit: parsed.TotalProfit,
		ProfitPct:   parsed.ProfitPct,
	}

	items := make([]models.BillItem, 0, len(parsed.Items))
	itemResponses := make([]dto.BillItemResponse, 0, len(parsed.Items))

	for _, pi := range parsed.Items {
		item := models.BillItem{
			BaseModel:   models.BaseModel{ID: uuid.New()},
			BillUploadID: upload.ID,
			RawName:     pi.FullName,
			RawCode:     pi.RepCode,
			Deposit:     pi.Deposit,
			SalesAmount: pi.Sales,
			Cost:        pi.Cost,
			Profit:      pi.Profit,
			ProfitPct:   pi.ProfitPct,
		}

		// Match rep
		repNickname := pi.FullName
		if rep, ok := repByCode[pi.RepCode]; ok {
			item.MatchedRepID = &rep.ID
			repNickname = rep.Nickname
			if repNickname == "" {
				repNickname = rep.DisplayName
			}
		} else if pi.Nickname != "" {
			if rep, ok := repByNickname[strings.ToLower(pi.Nickname)]; ok {
				item.MatchedRepID = &rep.ID
				repNickname = rep.Nickname
			}
		}

		items = append(items, item)

		var matchedID *string
		if item.MatchedRepID != nil {
			s := item.MatchedRepID.String()
			matchedID = &s
		}
		itemResponses = append(itemResponses, dto.BillItemResponse{
			ID:           item.ID.String(),
			RawName:      pi.FullName,
			RawCode:      pi.RepCode,
			MatchedRepID: matchedID,
			RepNickname:  repNickname,
			Deposit:      float64(pi.Deposit) / 100,
			SalesAmount:  float64(pi.Sales) / 100,
			Cost:         float64(pi.Cost) / 100,
			Profit:       float64(pi.Profit) / 100,
			ProfitPct:    pi.ProfitPct,
		})
	}

	upload.Items = items
	if err := s.billRepo.Create(ctx, upload); err != nil {
		return nil, fmt.Errorf("บันทึกข้อมูลไม่ได้: %w", err)
	}

	logger.InfoContext(ctx, "Bill uploaded", "date", billDate, "items", len(items))

	return &dto.BillUploadResponse{
		ID:          upload.ID.String(),
		BillDate:    billDate.Format("2006-01-02"),
		DateFrom:    parsed.DateFrom.Format("2006-01-02"),
		DateTo:      parsed.DateTo.Format("2006-01-02"),
		FileName:    fileName,
		TotalSales:  float64(upload.TotalSales) / 100,
		TotalCost:   float64(upload.TotalCost) / 100,
		TotalProfit: float64(upload.TotalProfit) / 100,
		ProfitPct:   upload.ProfitPct,
		ItemCount:   len(items),
		Items:       itemResponses,
	}, nil
}

func (s *billServiceImpl) GetByID(ctx context.Context, id uuid.UUID) (*dto.BillUploadDetail, error) {
	upload, err := s.billRepo.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}

	// ดึง reps เพื่อแสดงชื่อ
	reps, _ := s.repRepo.List(ctx)
	repMap := make(map[uuid.UUID]string)
	for _, r := range reps {
		name := r.Nickname
		if name == "" {
			name = r.DisplayName
		}
		repMap[r.ID] = name
	}

	items := make([]dto.BillItemResponse, 0, len(upload.Items))
	for _, item := range upload.Items {
		repNickname := item.RawName
		var matchedID *string
		if item.MatchedRepID != nil {
			s := item.MatchedRepID.String()
			matchedID = &s
			if name, ok := repMap[*item.MatchedRepID]; ok {
				repNickname = name
			}
		}
		items = append(items, dto.BillItemResponse{
			ID:           item.ID.String(),
			RawName:      item.RawName,
			RawCode:      item.RawCode,
			MatchedRepID: matchedID,
			RepNickname:  repNickname,
			Deposit:      float64(item.Deposit) / 100,
			SalesAmount:  float64(item.SalesAmount) / 100,
			Cost:         float64(item.Cost) / 100,
			Profit:       float64(item.Profit) / 100,
			ProfitPct:    item.ProfitPct,
		})
	}

	return &dto.BillUploadDetail{
		BillUploadResponse: dto.BillUploadResponse{
			ID:          upload.ID.String(),
			BillDate:    upload.BillDate.Format("2006-01-02"),
			DateFrom:    upload.DateFrom.Format("2006-01-02"),
			DateTo:      upload.DateTo.Format("2006-01-02"),
			FileName:    upload.FileName,
			TotalSales:  float64(upload.TotalSales) / 100,
			TotalCost:   float64(upload.TotalCost) / 100,
			TotalProfit: float64(upload.TotalProfit) / 100,
			ProfitPct:   upload.ProfitPct,
			ItemCount:   len(items),
			Items:       items,
		},
		SentAt: upload.SentAt,
	}, nil
}

func (s *billServiceImpl) ListByMonth(ctx context.Context, year, month int) ([]dto.BillUploadSummary, error) {
	uploads, err := s.billRepo.ListByMonth(ctx, year, month)
	if err != nil {
		return nil, err
	}

	result := make([]dto.BillUploadSummary, 0, len(uploads))
	for _, u := range uploads {
		result = append(result, dto.BillUploadSummary{
			ID:          u.ID.String(),
			BillDate:    u.BillDate.Format("2006-01-02"),
			FileName:    u.FileName,
			TotalSales:  float64(u.TotalSales) / 100,
			TotalProfit: float64(u.TotalProfit) / 100,
			ProfitPct:   u.ProfitPct,
			ItemCount:   len(u.Items),
			SentAt:      u.SentAt,
		})
	}
	return result, nil
}

func (s *billServiceImpl) Delete(ctx context.Context, id uuid.UUID) error {
	return s.billRepo.Delete(ctx, id)
}
