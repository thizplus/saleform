package serviceimpl

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"strings"
	"time"

	"line-sales-api/domain/dto"
	"line-sales-api/domain/models"
	"line-sales-api/domain/ports"
	"line-sales-api/domain/repositories"
	"line-sales-api/pkg/logger"

	"github.com/google/uuid"
)

type billServiceImpl struct {
	billRepo      repositories.BillUploadRepository
	repRepo       repositories.SalesRepRepository
	configRepo    repositories.AppConfigRepository
	lineMessenger ports.LineMessenger
}

func NewBillService(billRepo repositories.BillUploadRepository, repRepo repositories.SalesRepRepository, configRepo repositories.AppConfigRepository, lineMessenger ports.LineMessenger) *billServiceImpl {
	return &billServiceImpl{billRepo: billRepo, repRepo: repRepo, configRepo: configRepo, lineMessenger: lineMessenger}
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
			BaseModel:     models.BaseModel{ID: uuid.New()},
			BillUploadID:  upload.ID,
			RawName:       pi.FullName,
			RawCode:       pi.RepCode,
			Deposit:       pi.Deposit,
			SalesAmount:   pi.Sales,
			Cost:          pi.Cost,
			Profit:        pi.Profit,
			ProfitPct:     pi.ProfitPct,
			BillCount:     pi.BillCount,
			CustomerCodes: strings.Join(pi.CustomerCodes, ","),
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
			BillCount:    pi.BillCount,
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
			BillCount:    item.BillCount,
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

func (s *billServiceImpl) SendToLINE(ctx context.Context, id uuid.UUID) error {
	if s.lineMessenger == nil {
		return fmt.Errorf("LINE messenger not configured")
	}

	// ดึง group IDs จาก config
	appConfig, _ := s.configRepo.Get(ctx, "daily_summary_config")
	var groupIDs []string
	if appConfig != nil {
		var config DailySummaryConfig
		if err := json.Unmarshal([]byte(appConfig.Value), &config); err == nil {
			groupIDs = config.ResolvedGroupIDs()
		}
	}
	if len(groupIDs) == 0 {
		return fmt.Errorf("ยังไม่ได้เลือกกลุ่ม LINE — กดตั้งค่าด้านบนแล้วเลือกกลุ่มก่อน")
	}

	// ดึงข้อมูลบิล
	upload, err := s.billRepo.GetByID(ctx, id)
	if err != nil {
		return fmt.Errorf("ไม่พบข้อมูลบิล")
	}

	// สร้าง message
	message := s.buildBillMessage(upload)

	// ส่งทุก group
	var successCount int
	for _, gid := range groupIDs {
		if err := s.lineMessenger.PushMessage(ctx, gid, message); err != nil {
			logger.WarnContext(ctx, "Failed to push bill summary", "group_id", gid, "error", err)
		} else {
			successCount++
		}
	}

	if successCount == 0 {
		return fmt.Errorf("ส่งไม่สำเร็จ — ตรวจสอบว่า Bot อยู่ในกลุ่มหรือไม่")
	}

	// อัปเดต sent_at
	now := time.Now()
	_ = s.billRepo.UpdateSentAt(ctx, id, now)

	logger.InfoContext(ctx, "Bill summary sent to LINE", "bill_id", id, "groups", successCount)
	return nil
}

func (s *billServiceImpl) buildBillMessage(upload *models.BillUpload) map[string]any {
	buddhistYear := (upload.BillDate.Year() + 543) % 100
	thaiMonths := []string{"", "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."}
	monthName := thaiMonths[int(upload.BillDate.Month())]

	var lines []string
	lines = append(lines, fmt.Sprintf("📊 สรุปยอดบิล %d %s %02d", upload.BillDate.Day(), monthName, buddhistYear))
	lines = append(lines, "")

	// แยกกลุ่มตามรหัสขึ้นต้น: 1xx=หน้าร้าน, 2xx=เซลล์, 3xx=กรณีพิเศษ
	var storeBills, specialBills int
	var storeSales, specialSales int64
	totalBills := 0

	type salesRep struct {
		item models.BillItem
	}
	var salesReps []salesRep

	for _, item := range upload.Items {
		totalBills += item.BillCount
		prefix := ""
		if len(item.RawCode) > 0 {
			prefix = string(item.RawCode[0])
		}
		switch prefix {
		case "1":
			storeBills += item.BillCount
			storeSales += item.SalesAmount
		case "3":
			specialBills += item.BillCount
			specialSales += item.SalesAmount
		default: // "2" หรืออื่นๆ → แสดงทีละคน
			salesReps = append(salesReps, salesRep{item: item})
		}
	}

	// 🏪 ยอดหน้าร้าน
	if storeSales != 0 || storeBills > 0 {
		billText := ""
		if storeBills > 0 {
			billText = fmt.Sprintf(" — %d บิล", storeBills)
		}
		lines = append(lines, fmt.Sprintf("🏪 ยอดหน้าร้าน%s", billText))
		lines = append(lines, fmt.Sprintf("   💰 ยอด %s ฿", formatMoney(float64(storeSales)/100)))
		lines = append(lines, "")
	}

	// 👤 เซลล์ทีละคน
	for _, sr := range salesReps {
		item := sr.item
		name := item.RawName
		sales := float64(item.SalesAmount) / 100
		billText := ""
		if item.BillCount > 0 {
			billText = fmt.Sprintf(" — %d บิล", item.BillCount)
		}
		lines = append(lines, fmt.Sprintf("👤 %s /%s%s", name, item.RawCode, billText))
		lines = append(lines, fmt.Sprintf("   💰 ยอด %s ฿ (%.1f%%)", formatMoney(sales), item.ProfitPct))
	}

	// 🔸 กรณีพิเศษ
	if specialSales != 0 || specialBills > 0 {
		lines = append(lines, "")
		billText := ""
		if specialBills > 0 {
			billText = fmt.Sprintf(" — %d บิล", specialBills)
		}
		lines = append(lines, fmt.Sprintf("🔸 กรณีพิเศษ%s", billText))
		lines = append(lines, fmt.Sprintf("   💰 ยอด %s ฿", formatMoney(float64(specialSales)/100)))
	}

	// รวม
	totalSales := float64(upload.TotalSales) / 100
	lines = append(lines, "")
	lines = append(lines, "─────────────────")
	billSuffix := ""
	if totalBills > 0 {
		billSuffix = fmt.Sprintf(" | %d บิล", totalBills)
	}
	lines = append(lines, fmt.Sprintf("💰 รวม: %s ฿ (%.1f%%)%s", formatMoney(totalSales), upload.ProfitPct, billSuffix))

	return map[string]any{
		"type": "text",
		"text": strings.Join(lines, "\n"),
	}
}

// formatMoney อยู่ใน message_builder.go แล้ว — ใช้ร่วมกัน
