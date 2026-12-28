package serviceimpl

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"line-sales-api/domain/dto"
	"line-sales-api/domain/models"

	"github.com/google/uuid"
)

func (s *billServiceImpl) PreviewMessage(ctx context.Context, id uuid.UUID, groupID *uuid.UUID) (*dto.BillMessagePreview, error) {
	upload, err := s.billRepo.GetByID(ctx, id)
	if err != nil {
		return nil, errors.New("ไม่พบข้อมูลบิล")
	}
	view := billForGroup(upload, groupID)
	if len(view.Items) == 0 {
		return nil, errors.New("ไฟล์นี้ไม่มียอดของกลุ่มนี้")
	}
	text, _ := s.buildBillMessage(ctx, view)["text"].(string)
	return &dto.BillMessagePreview{Text: text}, nil
}

// buildBillMessage ข้อความจากรายการใน upload — กรองกลุ่มด้วย billForGroup มาก่อน
func (s *billServiceImpl) buildBillMessage(ctx context.Context, upload *models.BillUpload) map[string]any {
	// ดึงข้อมูล LIFF (วิ่งงาน, โทร, จบงาน) แยกรายคน
	repSummaries, _ := s.summaryService.GetRepDailySummaries(ctx, upload.BillDate)
	liffMap := make(map[uuid.UUID]DailySummaryData)
	for _, rs := range repSummaries {
		liffMap[rs.RepID] = rs.Daily
	}

	// ดึง Customer Master สำหรับ matching ลูกค้าเก่า/ใหม่ (ใช้ firstSeenAt)
	firstSeen, _ := s.customerRepo.FirstSeenByCode(ctx, billExpressID(upload))

	// ดึงยอดสะสมเดือน (MTD) per rep code
	mtdMap, _ := s.billRepo.GetMTDSalesByRep(ctx, billExpressID(upload), upload.BillDate)

	storePrefix, specialPrefix := "1", "3"
	if express, err := s.expressRepo.GetByID(ctx, billExpressID(upload)); err == nil {
		storePrefix, specialPrefix = express.StorePrefix, express.SpecialPrefix
	}

	var lines []string
	lines = append(lines, "📊 สรุปยอดบิลประจำวัน "+thaiShortDate(upload.BillDate))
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
		switch {
		case hasPrefix(item.RawCode, storePrefix):
			storeBills += item.BillCount
			storeCN += item.CreditNoteCount
			storeCNAmt += item.CreditNoteAmount
			storeSales += item.SalesAmount
		case hasPrefix(item.RawCode, specialPrefix):
			specialBills += item.BillCount
			specialCN += item.CreditNoteCount
			specialCNAmt += item.CreditNoteAmount
			specialSales += item.SalesAmount
		default:
			// matching ลูกค้าเก่า/ใหม่ จาก CustomerCodes + firstSeenAt
			rd := repData{item: item}
			if item.CustomerCodes != "" && len(firstSeen) > 0 {
				codes := strings.Split(item.CustomerCodes, ",")
				perBill := item.SalesAmount
				if item.BillCount > 0 {
					perBill = item.SalesAmount / int64(item.BillCount)
				}
				for _, code := range codes {
					code = strings.TrimSpace(code)
					if t := firstSeen[code]; t != nil && t.Before(upload.BillDate) {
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

// hasPrefix รหัสขึ้นต้นด้วย prefix (prefix ว่าง = ไม่มีรหัสแบบนี้)
func hasPrefix(code, prefix string) bool {
	return prefix != "" && strings.HasPrefix(code, prefix)
}

// thaiShortDate เช่น "28 ธ.ค. 69"
func thaiShortDate(t time.Time) string {
	months := []string{"", "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."}
	return fmt.Sprintf("%d %s %02d", t.Day(), months[int(t.Month())], (t.Year()+543)%100)
}
