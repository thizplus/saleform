package serviceimpl

import (
	"context"
	"encoding/json"
	"errors"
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
	billRepo       repositories.BillUploadRepository
	repRepo        repositories.SalesRepRepository
	customerRepo   repositories.CustomerRepository
	configRepo     repositories.AppConfigRepository
	expressRepo    repositories.ExpressSourceRepository
	lineMessenger  ports.LineMessenger
	summaryService *DailySummaryService
}

func NewBillService(
	billRepo repositories.BillUploadRepository,
	repRepo repositories.SalesRepRepository,
	customerRepo repositories.CustomerRepository,
	configRepo repositories.AppConfigRepository,
	expressRepo repositories.ExpressSourceRepository,
	lineMessenger ports.LineMessenger,
	summaryService *DailySummaryService,
) *billServiceImpl {
	return &billServiceImpl{
		billRepo:       billRepo,
		repRepo:        repRepo,
		customerRepo:   customerRepo,
		configRepo:     configRepo,
		expressRepo:    expressRepo,
		lineMessenger:  lineMessenger,
		summaryService: summaryService,
	}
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

	// ยังเลือก Express ตอนอัปโหลดไม่ได้ — ทุกไฟล์เข้าชุดแรกที่เปิดใช้งาน
	express, err := s.expressRepo.GetDefault(ctx)
	if err != nil {
		return nil, fmt.Errorf("ไม่พบ Express ที่เปิดใช้งาน: %w", err)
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
		ExpressSourceID: &express.ID,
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
			BaseModel:       models.BaseModel{ID: uuid.New()},
			BillUploadID:    upload.ID,
			RawName:         pi.FullName,
			RawCode:         pi.RepCode,
			Deposit:         pi.Deposit,
			SalesAmount:     pi.Sales,
			Cost:            pi.Cost,
			Profit:          pi.Profit,
			ProfitPct:       pi.ProfitPct,
			BillCount:        pi.BillCount,
			CreditNoteCount:  pi.CreditNoteCount,
			CreditNoteAmount: pi.CreditNoteAmount,
			CustomerCodes:    strings.Join(pi.CustomerCodes, ","),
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
			ID:              item.ID.String(),
			RawName:         pi.FullName,
			RawCode:         pi.RepCode,
			MatchedRepID:    matchedID,
			RepNickname:     repNickname,
			Deposit:         float64(pi.Deposit) / 100,
			SalesAmount:     float64(pi.Sales) / 100,
			Cost:            float64(pi.Cost) / 100,
			Profit:          float64(pi.Profit) / 100,
			ProfitPct:        pi.ProfitPct,
			BillCount:        pi.BillCount,
			CreditNoteCount:  pi.CreditNoteCount,
			CreditNoteAmount: float64(pi.CreditNoteAmount) / 100,
		})
	}

	upload.Items = items
	if err := s.billRepo.Create(ctx, upload); err != nil {
		return nil, fmt.Errorf("บันทึกข้อมูลไม่ได้: %w", err)
	}

	// Auto-create customers ที่ยังไม่มีใน master
	s.autoCreateCustomers(ctx, parsed, billDate, express.ID)

	logger.InfoContext(ctx, "Bill uploaded", "date", billDate, "items", len(items))

	// แจ้ง LINE group ว่ามีการอัพโหลดบิล
	s.notifyBillUploaded(ctx, fileName, billDate)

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
			ID:              item.ID.String(),
			RawName:         item.RawName,
			RawCode:         item.RawCode,
			MatchedRepID:    matchedID,
			RepNickname:     repNickname,
			Deposit:         float64(item.Deposit) / 100,
			SalesAmount:     float64(item.SalesAmount) / 100,
			Cost:            float64(item.Cost) / 100,
			Profit:          float64(item.Profit) / 100,
			ProfitPct:        item.ProfitPct,
			BillCount:        item.BillCount,
			CreditNoteCount:  item.CreditNoteCount,
			CreditNoteAmount: float64(item.CreditNoteAmount) / 100,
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

	// สร้าง message (รวม LIFF data + customer matching)
	message := s.buildBillMessage(ctx, upload)

	// ส่งทุก group
	var successCount int
	var lastErr error
	for _, gid := range groupIDs {
		if err := s.lineMessenger.PushMessage(ctx, gid, message); err != nil {
			logger.WarnContext(ctx, "Failed to push bill summary", "group_id", gid, "error", err)
			lastErr = err
		} else {
			successCount++
		}
	}

	if successCount == 0 {
		return billSendError(lastErr)
	}

	// อัปเดต sent_at
	now := time.Now()
	_ = s.billRepo.UpdateSentAt(ctx, id, now)

	logger.InfoContext(ctx, "Bill summary sent to LINE", "bill_id", id, "groups", successCount)
	return nil
}

// billSendError แปลง error จาก LINE เป็นข้อความที่แอดมินแก้ปัญหาต่อได้
func billSendError(err error) error {
	if errors.Is(err, ports.ErrLineQuotaExceeded) {
		return fmt.Errorf("โควตาข้อความ LINE ของเดือนนี้เต็มแล้ว — กด \"คัดลอกข้อความ\" แล้วส่งเข้ากลุ่มเองได้")
	}
	return fmt.Errorf("ส่งไม่สำเร็จ — ตรวจสอบว่า Bot อยู่ในกลุ่มหรือไม่")
}

func (s *billServiceImpl) PreviewMessage(ctx context.Context, id uuid.UUID) (*dto.BillMessagePreview, error) {
	upload, err := s.billRepo.GetByID(ctx, id)
	if err != nil {
		return nil, fmt.Errorf("ไม่พบข้อมูลบิล")
	}
	text, _ := s.buildBillMessage(ctx, upload)["text"].(string)
	return &dto.BillMessagePreview{Text: text}, nil
}

func (s *billServiceImpl) MonthByRep(ctx context.Context, to time.Time) ([]dto.BillRepMonth, error) {
	from := time.Date(to.Year(), to.Month(), 1, 0, 0, 0, 0, time.UTC)
	rows, err := s.billRepo.ListDailySalesByRep(ctx, from, to)
	if err != nil {
		return nil, err
	}
	return groupMonthByRep(rows), nil
}

// groupMonthByRep รวมแถวรายวัน (เรียงตามรหัสแล้ว) เป็นรายเซลล์ — บวกเป็นสตางค์ก่อนแปลงเป็นบาท
func groupMonthByRep(rows []repositories.RepDailySales) []dto.BillRepMonth {
	result := make([]dto.BillRepMonth, 0)
	var total, credit int64
	for _, r := range rows {
		if len(result) == 0 || result[len(result)-1].RawCode != r.RawCode {
			result = append(result, dto.BillRepMonth{RawCode: r.RawCode})
			total, credit = 0, 0
		}
		rep := &result[len(result)-1]
		total += r.SalesAmount
		credit += r.CreditNoteAmount
		rep.RawName = r.RawName
		rep.BillCount += r.BillCount
		rep.TotalSales = float64(total) / 100
		rep.GrossSales = float64(total+credit) / 100
		rep.CreditNoteAmount = float64(credit) / 100
		rep.Days = append(rep.Days, dto.BillRepDay{
			Date:        r.BillDate.Format("2006-01-02"),
			SalesAmount: float64(r.SalesAmount) / 100,
			BillCount:   r.BillCount,
			GrossSales:       float64(r.SalesAmount+r.CreditNoteAmount) / 100,
			CreditNoteAmount: float64(r.CreditNoteAmount) / 100,
		})
	}
	return result
}

func (s *billServiceImpl) buildBillMessage(ctx context.Context, upload *models.BillUpload) map[string]any {
	buddhistYear := (upload.BillDate.Year() + 543) % 100
	thaiMonths := []string{"", "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."}
	monthName := thaiMonths[int(upload.BillDate.Month())]

	// ดึงข้อมูล LIFF (วิ่งงาน, โทร, จบงาน) แยกรายคน
	repSummaries, _ := s.summaryService.GetRepDailySummaries(ctx, upload.BillDate)
	liffMap := make(map[uuid.UUID]DailySummaryData)
	for _, rs := range repSummaries {
		liffMap[rs.RepID] = rs.Daily
	}

	// ดึง Customer Master สำหรับ matching ลูกค้าเก่า/ใหม่ (ใช้ firstSeenAt)
	customerMap := s.loadCustomerMap(ctx, upload.BillDate)

	// ดึงยอดสะสมเดือน (MTD) per rep code
	mtdMap, _ := s.billRepo.GetMTDSalesByRep(ctx, upload.BillDate)

	var lines []string
	lines = append(lines, fmt.Sprintf("📊 สรุปยอดบิลประจำวัน %d %s %02d", upload.BillDate.Day(), monthName, buddhistYear))
	lines = append(lines, "")

	// แยกกลุ่มตามรหัสขึ้นต้น
	var storeBills, specialBills int
	var storeCN, specialCN int         // credit note count
	var storeCNAmt, specialCNAmt int64 // credit note amount (satang)
	var storeSales, specialSales int64
	totalBills := 0
	totalCN := 0
	var totalCNAmt int64

	type repData struct {
		item     models.BillItem
		oldSales int64
		newSales int64
		oldBills int
		newBills int
	}
	var salesReps []repData

	for _, item := range upload.Items {
		totalBills += item.BillCount
		totalCN += item.CreditNoteCount
		totalCNAmt += item.CreditNoteAmount
		prefix := ""
		if len(item.RawCode) > 0 {
			prefix = string(item.RawCode[0])
		}
		switch prefix {
		case "1":
			storeBills += item.BillCount
			storeCN += item.CreditNoteCount
			storeCNAmt += item.CreditNoteAmount
			storeSales += item.SalesAmount
		case "3":
			specialBills += item.BillCount
			specialCN += item.CreditNoteCount
			specialCNAmt += item.CreditNoteAmount
			specialSales += item.SalesAmount
		default:
			// matching ลูกค้าเก่า/ใหม่ จาก CustomerCodes + firstSeenAt
			rd := repData{item: item}
			if item.CustomerCodes != "" && len(customerMap) > 0 {
				codes := strings.Split(item.CustomerCodes, ",")
				perBill := item.SalesAmount
				if item.BillCount > 0 {
					perBill = item.SalesAmount / int64(item.BillCount)
				}
				for _, code := range codes {
					code = strings.TrimSpace(code)
					if isOld, exists := customerMap[code]; exists && isOld {
						rd.oldBills++
						rd.oldSales += perBill
					} else {
						rd.newBills++
						rd.newSales += perBill
					}
				}
				if rd.oldSales+rd.newSales != item.SalesAmount {
					diff := item.SalesAmount - rd.oldSales - rd.newSales
					if rd.newSales > 0 {
						rd.newSales += diff
					} else {
						rd.oldSales += diff
					}
				}
			}
			salesReps = append(salesReps, rd)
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
		if storeCN > 0 {
			lines = append(lines, fmt.Sprintf("   📌 ลดหนี้ %d รายการ (%s ฿)", storeCN, formatMoney(float64(storeCNAmt)/100)))
		}
		lines = append(lines, "")
	}

	// 👤 เซลล์ทีละคน
	for i, sr := range salesReps {
		item := sr.item
		sales := float64(item.SalesAmount) / 100

		// หัว: ชื่อ /รหัส — X บิล (เก่า X / ใหม่ X)
		billText := ""
		if item.BillCount > 0 {
			if sr.oldBills > 0 || sr.newBills > 0 {
				billText = fmt.Sprintf(" — %d บิล (เก่า %d / ใหม่ %d)", item.BillCount, sr.oldBills, sr.newBills)
			} else {
				billText = fmt.Sprintf(" — %d บิล", item.BillCount)
			}
		}
		if i > 0 {
			lines = append(lines, "─────────────")
		}
		lines = append(lines, fmt.Sprintf("👤 %s /%s%s", item.RawName, item.RawCode, billText))

		// ลดหนี้ (ถ้ามี)
		if item.CreditNoteCount > 0 {
			lines = append(lines, fmt.Sprintf("   📌 ลดหนี้ %d รายการ (%s ฿)", item.CreditNoteCount, formatMoney(float64(item.CreditNoteAmount)/100)))
		}

		// ยอดบิล แยกเก่า/ใหม่
		if sr.oldSales > 0 || sr.newSales > 0 {
			lines = append(lines, fmt.Sprintf("   💰 เก่า %s ฿ / ใหม่ %s ฿", formatMoney(float64(sr.oldSales)/100), formatMoney(float64(sr.newSales)/100)))
		}
		lines = append(lines, fmt.Sprintf("   💵 รวม %s ฿ (%.1f%%)", formatMoney(sales), item.ProfitPct))

		// ยอดสะสมเดือน (MTD)
		if mtdSales, ok := mtdMap[item.RawCode]; ok && mtdSales > 0 {
			lines = append(lines, fmt.Sprintf("   📆 รวมเดือน %s ฿", formatMoney(float64(mtdSales)/100)))
		}

		// ข้อมูล LIFF (วิ่งงาน, โทร, จบงาน) — ย้ายมาล่างสุด
		if item.MatchedRepID != nil {
			if liff, ok := liffMap[*item.MatchedRepID]; ok && (liff.TotalVisits > 0 || liff.CallCount > 0) {
				lines = append(lines, fmt.Sprintf("   📋 วิ่ง %d งาน (ใหม่ %d / เก่า %d)", liff.TotalVisits, liff.NewJobs, liff.FollowUps))
				if liff.CallCount > 0 {
					lines = append(lines, fmt.Sprintf("   📞 โทร: %d ราย", liff.CallCount))
				}
				closed := liff.ClosedOld + liff.ClosedNew
				if closed > 0 {
					lines = append(lines, fmt.Sprintf("   ✅ จบงาน: เก่า %d / ใหม่ %d", liff.ClosedOld, liff.ClosedNew))
				}
			}
		}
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
		if specialCN > 0 {
			lines = append(lines, fmt.Sprintf("   📌 ลดหนี้ %d รายการ (%s ฿)", specialCN, formatMoney(float64(specialCNAmt)/100)))
		}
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
	// ยอดขายจาก Express หักลดหนี้มาแล้ว — ห้ามหักซ้ำ
	cnNote := ""
	if totalCN > 0 {
		cnNote = " หักในยอดรวมแล้ว"
	}
	lines = append(lines, fmt.Sprintf("📌 ลดหนี้รวม: %d รายการ (%s ฿)%s", totalCN, formatMoney(float64(totalCNAmt)/100), cnNote))
	lines = append(lines, fmt.Sprintf("💵 ยอดสุทธิ: %s ฿", formatMoney(totalSales)))

	return map[string]any{
		"type": "text",
		"text": strings.Join(lines, "\n"),
	}
}

// autoCreateCustomers สร้างลูกค้าใหม่อัตโนมัติจากรหัสในบิลที่ยังไม่มีใน master
func (s *billServiceImpl) autoCreateCustomers(ctx context.Context, parsed *ParsedBill, billDate time.Time, expressID uuid.UUID) {
	if s.customerRepo == nil {
		return
	}

	// รวมรหัสลูกค้า + repCode จากทุก rep
	type custInfo struct {
		repCode string
	}
	allCodes := make(map[string]custInfo)
	for _, item := range parsed.Items {
		for _, code := range item.CustomerCodes {
			code = strings.TrimSpace(code)
			if code != "" {
				allCodes[code] = custInfo{repCode: item.RepCode}
			}
		}
	}

	if len(allCodes) == 0 {
		return
	}

	// เช็คว่ารหัสไหนมีอยู่แล้ว
	existingMap := s.loadCustomerCodes(ctx)

	// สร้างลูกค้าใหม่
	newCount := 0
	for code, info := range allCodes {
		if existingMap[code] {
			continue
		}
		customer := &models.Customer{
			BaseModel:   models.BaseModel{ID: uuid.New()},
			Code:        code,
			Name:        "",
			Phones:      "[]",
			RepCode:     info.repCode,
			FirstSeenAt: &billDate,
			ExpressSourceID: &expressID,
		}
		if err := s.customerRepo.Upsert(ctx, customer); err == nil {
			newCount++
		}
	}

	if newCount > 0 {
		logger.InfoContext(ctx, "Auto-created new customers from bill", "count", newCount, "date", billDate)
	}
}

// loadCustomerCodes ดึงรหัสลูกค้าทั้งหมด → map[code]true (backward compat)
func (s *billServiceImpl) loadCustomerCodes(ctx context.Context) map[string]bool {
	m := make(map[string]bool)
	cm := s.loadCustomerMap(ctx, time.Time{})
	for code := range cm {
		m[code] = true
	}
	return m
}

// loadCustomerMap ดึงลูกค้าทั้งหมด → map[code]isOldCustomer
// isOld = firstSeenAt มีค่า AND < billDate
func (s *billServiceImpl) loadCustomerMap(ctx context.Context, billDate time.Time) map[string]bool {
	m := make(map[string]bool)
	if s.customerRepo == nil {
		return m
	}
	offset := 0
	batchSize := 100
	for {
		customers, _, err := s.customerRepo.List(ctx, repositories.CustomerListFilter{Limit: batchSize, Offset: offset})
		if err != nil || len(customers) == 0 {
			break
		}
		for _, c := range customers {
			isOld := false
			if c.FirstSeenAt != nil && !billDate.IsZero() {
				// ลูกค้าเก่า = firstSeenAt ก่อนวันบิล
				isOld = c.FirstSeenAt.Before(billDate)
			} else if c.FirstSeenAt != nil {
				isOld = true // มี firstSeenAt = เก่า (fallback)
			}
			m[c.Code] = isOld
		}
		if len(customers) < batchSize {
			break
		}
		offset += batchSize
	}
	return m
}

// notifyBillUploaded ส่งข้อความแจ้ง LINE group เมื่ออัพโหลดบิลสำเร็จ
func (s *billServiceImpl) notifyBillUploaded(ctx context.Context, fileName string, billDate time.Time) {
	if s.lineMessenger == nil {
		return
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
		return
	}

	// format วันที่เป็นไทย
	thaiMonths := []string{"", "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."}
	buddhistYear := (billDate.Year() + 543) % 100
	dateStr := fmt.Sprintf("%d %s %02d", billDate.Day(), thaiMonths[int(billDate.Month())], buddhistYear)

	msg := map[string]any{
		"type": "text",
		"text": fmt.Sprintf("📋 อัพโหลดบิลประจำวันเรียบร้อยแล้ว\n📁 ไฟล์: %s\n📅 ประจำวันที่ %s", fileName, dateStr),
	}

	for _, gid := range groupIDs {
		if err := s.lineMessenger.PushMessage(ctx, gid, msg); err != nil {
			logger.WarnContext(ctx, "Failed to notify bill upload", "group_id", gid, "error", err)
		}
	}
}
