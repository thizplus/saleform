package serviceimpl

import (
	"context"
	"fmt"
	"strings"
	"time"

	"line-sales-api/domain/ports"
	"line-sales-api/domain/repositories"
	"line-sales-api/pkg/logger"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// DailySummaryConfig เก็บ config สำหรับ daily summary push
type DailySummaryConfig struct {
	Enabled  bool     `json:"enabled"`
	Time     string   `json:"time"`               // เวลาส่ง เช่น "18:00"
	GroupID  string   `json:"groupId,omitempty"`   // backward compat — config เดิม
	GroupIDs []string `json:"groupIds,omitempty"`  // หลาย group
}

// ResolvedGroupIDs คืน group IDs ที่ต้องส่ง (backward compatible กับ config เดิม)
func (c *DailySummaryConfig) ResolvedGroupIDs() []string {
	if len(c.GroupIDs) > 0 {
		return c.GroupIDs
	}
	if c.GroupID != "" {
		return []string{c.GroupID}
	}
	return nil
}

// DailySummaryData ข้อมูลสรุปรายวัน
type DailySummaryData struct {
	Date        time.Time
	NewJobs     int
	FollowUps   int
	TotalVisits int
	CallCount   int
	BillCount   int
	ClosedOld   int   // จบงาน ลค.เก่า
	ClosedNew   int   // จบงาน ลค.ใหม่
	AmountOld   float64 // ยอด ลค.เก่า
	AmountNew   float64 // ยอด ลค.ใหม่
	AmountTotal float64
	CloseRate   float64
}

// RepCheckInData ข้อมูลเช็คอินวันนี้
type RepCheckInData struct {
	LicensePlate   string
	MorningMileage int
	EveningMileage *int
	DailyKM        *int
}

// RepDailySummary ข้อมูลสรุปรายวัน แยกรายเซลล์
type RepDailySummary struct {
	RepID   uuid.UUID
	RepName string
	Daily   DailySummaryData
	Monthly DailySummaryData
	CheckIn *RepCheckInData // ข้อมูลเช็คอินวันนี้ (nil = ยังไม่เช็คอิน)
}

type DailySummaryService struct {
	db            *gorm.DB
	configRepo    repositories.AppConfigRepository
	lineMessenger ports.LineMessenger
}

func NewDailySummaryService(db *gorm.DB, configRepo repositories.AppConfigRepository, lineMessenger ports.LineMessenger) *DailySummaryService {
	return &DailySummaryService{
		db:            db,
		configRepo:    configRepo,
		lineMessenger: lineMessenger,
	}
}

// GetDailySummary สรุปข้อมูลรวมทุก sale ของวันที่ระบุ
func (s *DailySummaryService) GetDailySummary(ctx context.Context, date time.Time) (*DailySummaryData, error) {
	loc, _ := time.LoadLocation("Asia/Bangkok")
	dayStart := time.Date(date.Year(), date.Month(), date.Day(), 0, 0, 0, 0, loc)
	dayEnd := dayStart.Add(24 * time.Hour)

	data := &DailySummaryData{Date: dayStart}

	// วิ่งงาน: นับ site_reports ประจำวัน
	var reportCounts []struct {
		ReportType string
		Count      int
	}
	s.db.WithContext(ctx).Raw(`
		SELECT report_type, COUNT(*) as count
		FROM site_reports
		WHERE report_date >= ? AND report_date < ?
		GROUP BY report_type
	`, dayStart, dayEnd).Scan(&reportCounts)

	for _, r := range reportCounts {
		switch r.ReportType {
		case "new":
			data.NewJobs = r.Count
		case "follow_up":
			data.FollowUps = r.Count
		}
	}
	data.TotalVisits = data.NewJobs + data.FollowUps

	// โทร + บิล: จาก daily_check_ins
	var checkInSums struct {
		CallCount int
		BillCount int
	}
	s.db.WithContext(ctx).Raw(`
		SELECT COALESCE(SUM(call_count), 0) as call_count,
		       COALESCE(SUM(bill_count), 0) as bill_count
		FROM daily_check_ins
		WHERE check_in_date = ?
	`, dayStart).Scan(&checkInSums)
	data.CallCount = checkInSums.CallCount
	data.BillCount = checkInSums.BillCount

	// จบงาน + ยอดเงิน: site_reports ที่ close_status = 'success' แยกตาม customer_type
	var closedRows []struct {
		CustomerType string
		Count        int
		TotalAmount  float64
	}
	s.db.WithContext(ctx).Raw(`
		SELECT s.customer_type, COUNT(*) as count, COALESCE(SUM(sr.close_amount), 0) as total_amount
		FROM site_reports sr
		JOIN sites s ON s.id = sr.site_id
		WHERE sr.report_date >= ? AND sr.report_date < ?
		  AND sr.close_status = 'success'
		GROUP BY s.customer_type
	`, dayStart, dayEnd).Scan(&closedRows)

	for _, r := range closedRows {
		if r.CustomerType == "เก่า" {
			data.ClosedOld = r.Count
			data.AmountOld = r.TotalAmount
		} else {
			data.ClosedNew += r.Count
			data.AmountNew += r.TotalAmount
		}
	}
	data.AmountTotal = data.AmountOld + data.AmountNew

	// Close rate
	totalClosed := data.ClosedOld + data.ClosedNew
	if data.TotalVisits > 0 {
		data.CloseRate = float64(totalClosed) / float64(data.TotalVisits) * 100
	}

	return data, nil
}

// GetMonthToDateSummary สรุปตั้งแต่วันที่ 1 ถึงวันที่ระบุ
func (s *DailySummaryService) GetMonthToDateSummary(ctx context.Context, date time.Time) (*DailySummaryData, error) {
	loc, _ := time.LoadLocation("Asia/Bangkok")
	monthStart := time.Date(date.Year(), date.Month(), 1, 0, 0, 0, 0, loc)
	dayEnd := time.Date(date.Year(), date.Month(), date.Day(), 0, 0, 0, 0, loc).Add(24 * time.Hour)

	data := &DailySummaryData{Date: monthStart}

	// วิ่งงาน
	var reportCounts []struct {
		ReportType string
		Count      int
	}
	s.db.WithContext(ctx).Raw(`
		SELECT report_type, COUNT(*) as count
		FROM site_reports
		WHERE report_date >= ? AND report_date < ?
		GROUP BY report_type
	`, monthStart, dayEnd).Scan(&reportCounts)

	for _, r := range reportCounts {
		switch r.ReportType {
		case "new":
			data.NewJobs = r.Count
		case "follow_up":
			data.FollowUps = r.Count
		}
	}
	data.TotalVisits = data.NewJobs + data.FollowUps

	// โทร + บิล
	var checkInSums struct {
		CallCount int
		BillCount int
	}
	s.db.WithContext(ctx).Raw(`
		SELECT COALESCE(SUM(call_count), 0) as call_count,
		       COALESCE(SUM(bill_count), 0) as bill_count
		FROM daily_check_ins
		WHERE check_in_date >= ? AND check_in_date < ?
	`, monthStart, dayEnd).Scan(&checkInSums)
	data.CallCount = checkInSums.CallCount
	data.BillCount = checkInSums.BillCount

	// จบงาน + ยอด
	var closedRows []struct {
		CustomerType string
		Count        int
		TotalAmount  float64
	}
	s.db.WithContext(ctx).Raw(`
		SELECT s.customer_type, COUNT(*) as count, COALESCE(SUM(sr.close_amount), 0) as total_amount
		FROM site_reports sr
		JOIN sites s ON s.id = sr.site_id
		WHERE sr.report_date >= ? AND sr.report_date < ?
		  AND sr.close_status = 'success'
		GROUP BY s.customer_type
	`, monthStart, dayEnd).Scan(&closedRows)

	for _, r := range closedRows {
		if r.CustomerType == "เก่า" {
			data.ClosedOld = r.Count
			data.AmountOld = r.TotalAmount
		} else {
			data.ClosedNew += r.Count
			data.AmountNew += r.TotalAmount
		}
	}
	data.AmountTotal = data.AmountOld + data.AmountNew

	totalClosed := data.ClosedOld + data.ClosedNew
	if data.TotalVisits > 0 {
		data.CloseRate = float64(totalClosed) / float64(data.TotalVisits) * 100
	}

	return data, nil
}

// GetRepDailySummaries สรุปข้อมูลรายวัน+รายเดือน แยกรายเซลล์
func (s *DailySummaryService) GetRepDailySummaries(ctx context.Context, date time.Time) ([]RepDailySummary, error) {
	loc, _ := time.LoadLocation("Asia/Bangkok")
	dayStart := time.Date(date.Year(), date.Month(), date.Day(), 0, 0, 0, 0, loc)
	dayEnd := dayStart.Add(24 * time.Hour)
	monthStart := time.Date(date.Year(), date.Month(), 1, 0, 0, 0, 0, loc)

	// ดึงรายชื่อ active sales reps
	type repInfo struct {
		ID          uuid.UUID
		DisplayName string
		Nickname    string
	}
	var reps []repInfo
	s.db.WithContext(ctx).Raw(`
		SELECT id, display_name, nickname FROM sales_reps WHERE status = 'active' ORDER BY display_name
	`).Scan(&reps)

	if len(reps) == 0 {
		return nil, nil
	}

	results := make([]RepDailySummary, 0, len(reps))

	// ดึงข้อมูลเช็คอินวันนี้ของทุกคน
	type checkInRow struct {
		RepID          uuid.UUID
		LicensePlate   string
		Mileage        int
		EveningMileage *int
		DailyKM        *int
	}
	var checkIns []checkInRow
	s.db.WithContext(ctx).Raw(`
		SELECT rep_id, license_plate, mileage, evening_mileage, daily_km
		FROM daily_check_ins
		WHERE check_in_date = ?
	`, dayStart).Scan(&checkIns)

	checkInMap := make(map[uuid.UUID]*RepCheckInData)
	for _, ci := range checkIns {
		checkInMap[ci.RepID] = &RepCheckInData{
			LicensePlate:   ci.LicensePlate,
			MorningMileage: ci.Mileage,
			EveningMileage: ci.EveningMileage,
			DailyKM:        ci.DailyKM,
		}
	}

	for _, rep := range reps {
		name := rep.Nickname
		if name == "" {
			name = rep.DisplayName
		}

		daily := s.queryRepData(ctx, rep.ID, dayStart, dayEnd)
		monthly := s.queryRepData(ctx, rep.ID, monthStart, dayEnd)

		results = append(results, RepDailySummary{
			RepID:   rep.ID,
			RepName: name,
			Daily:   daily,
			Monthly: monthly,
			CheckIn: checkInMap[rep.ID],
		})
	}

	return results, nil
}

// queryRepData query ข้อมูลสรุปของ rep คนเดียว ในช่วงเวลาที่กำหนด
func (s *DailySummaryService) queryRepData(ctx context.Context, repID uuid.UUID, from, to time.Time) DailySummaryData {
	data := DailySummaryData{Date: from}

	// วิ่งงาน
	var reportCounts []struct {
		ReportType string
		Count      int
	}
	s.db.WithContext(ctx).Raw(`
		SELECT report_type, COUNT(*) as count
		FROM site_reports
		WHERE rep_id = ? AND report_date >= ? AND report_date < ?
		GROUP BY report_type
	`, repID, from, to).Scan(&reportCounts)

	for _, r := range reportCounts {
		switch r.ReportType {
		case "new":
			data.NewJobs = r.Count
		case "follow_up":
			data.FollowUps = r.Count
		}
	}
	data.TotalVisits = data.NewJobs + data.FollowUps

	// โทร + บิล
	var checkInSums struct {
		CallCount int
		BillCount int
	}
	s.db.WithContext(ctx).Raw(`
		SELECT COALESCE(SUM(call_count), 0) as call_count,
		       COALESCE(SUM(bill_count), 0) as bill_count
		FROM daily_check_ins
		WHERE rep_id = ? AND check_in_date >= ? AND check_in_date < ?
	`, repID, from, to).Scan(&checkInSums)
	data.CallCount = checkInSums.CallCount
	data.BillCount = checkInSums.BillCount

	// จบงาน + ยอด
	var closedRows []struct {
		CustomerType string
		Count        int
		TotalAmount  float64
	}
	s.db.WithContext(ctx).Raw(`
		SELECT s.customer_type, COUNT(*) as count, COALESCE(SUM(sr.close_amount), 0) as total_amount
		FROM site_reports sr
		JOIN sites s ON s.id = sr.site_id
		WHERE sr.rep_id = ? AND sr.report_date >= ? AND sr.report_date < ?
		  AND sr.close_status = 'success'
		GROUP BY s.customer_type
	`, repID, from, to).Scan(&closedRows)

	for _, r := range closedRows {
		if r.CustomerType == "เก่า" {
			data.ClosedOld = r.Count
			data.AmountOld = r.TotalAmount
		} else {
			data.ClosedNew += r.Count
			data.AmountNew += r.TotalAmount
		}
	}
	data.AmountTotal = data.AmountOld + data.AmountNew

	totalClosed := data.ClosedOld + data.ClosedNew
	if data.TotalVisits > 0 {
		data.CloseRate = float64(totalClosed) / float64(data.TotalVisits) * 100
	}

	return data
}

// SendDailySummary รวมข้อมูลแล้วส่ง push message ไปทุก group (แยกรายคน + ทีมรวม MTD)
func (s *DailySummaryService) SendDailySummary(ctx context.Context, groupIDs []string) error {
	if s.lineMessenger == nil {
		return fmt.Errorf("LINE messenger not configured")
	}
	if len(groupIDs) == 0 {
		return fmt.Errorf("no group IDs configured")
	}

	loc, _ := time.LoadLocation("Asia/Bangkok")
	today := time.Now().In(loc)

	// ดึงข้อมูลแยกรายคน (daily + monthly)
	repSummaries, err := s.GetRepDailySummaries(ctx, today)
	if err != nil {
		return fmt.Errorf("get rep summaries: %w", err)
	}

	// ดึง MTD ทีมรวม
	teamMonthly, err := s.GetMonthToDateSummary(ctx, today)
	if err != nil {
		return fmt.Errorf("get team monthly: %w", err)
	}

	messages := BuildRepDailySummaryMessage(repSummaries, teamMonthly)
	if len(messages) == 0 {
		return nil
	}

	// ส่งทุก group — ไม่หยุดถ้า group ใด group หนึ่ง fail
	var successCount int
	var lastErr error
	for _, gid := range groupIDs {
		if err := s.lineMessenger.PushMessage(ctx, gid, messages...); err != nil {
			logger.WarnContext(ctx, "Failed to push daily summary to group", "group_id", gid, "error", err)
			lastErr = err
		} else {
			successCount++
			logger.InfoContext(ctx, "Daily summary pushed", "group_id", gid, "rep_count", len(repSummaries))
		}
	}

	// ถ้าส่งสำเร็จอย่างน้อย 1 group ถือว่า OK
	if successCount > 0 {
		return nil
	}
	return lastErr
}

// BuildRepDailySummaryMessage สร้างข้อความสรุปแยกรายคน + MTD ทีมรวม
func BuildRepDailySummaryMessage(reps []RepDailySummary, teamMonthly *DailySummaryData) []any {
	loc, _ := time.LoadLocation("Asia/Bangkok")
	now := time.Now().In(loc)
	buddhistYear := (now.Year() + 543) % 100 // 2 หลัก เช่น 69

	var lines []string
	lines = append(lines, fmt.Sprintf("📊 สรุปประจำวัน %02d/%02d/%02d", now.Day(), now.Month(), buddhistYear))

	// แต่ละเซลล์ (ข้ามคนที่ไม่มีข้อมูลวันนั้น)
	for _, rep := range reps {
		d := rep.Daily

		// ไม่มีกิจกรรมใดๆ → แสดงสั้นๆ
		hasActivity := d.TotalVisits > 0 || d.CallCount > 0 || d.BillCount > 0 || d.AmountTotal > 0 || rep.CheckIn != nil
		if !hasActivity {
			lines = append(lines, "")
			lines = append(lines, fmt.Sprintf("👤 %s", rep.RepName))
			lines = append(lines, "— ไม่พบข้อมูลวันนี้ —")
			continue
		}

		lines = append(lines, "")
		lines = append(lines, fmt.Sprintf("👤 %s", rep.RepName))
		lines = append(lines, "─────────────")

		// ทะเบียนรถ
		if ci := rep.CheckIn; ci != nil {
			lines = append(lines, fmt.Sprintf("🚗 ทะเบียน: %s", ci.LicensePlate))
		}

		// จำนวนการวิ่งงาน
		lines = append(lines, fmt.Sprintf("จำนวนการวิ่งงาน  %d งาน", d.TotalVisits))
		lines = append(lines, fmt.Sprintf("- งานใหม่  %d งาน", d.NewJobs))
		lines = append(lines, fmt.Sprintf("- งานเก่า  %d งาน", d.FollowUps))

		// โทร + บิล
		lines = append(lines, fmt.Sprintf("📞 โทรติดตาม: %d ราย", d.CallCount))
		lines = append(lines, fmt.Sprintf("🧾 เปิดบิล: %d บิล", d.BillCount))

		// ยอดเงินแยก เก่า/ใหม่
		lines = append(lines, fmt.Sprintf("💰 ยอด ลค.เก่า: %s บาท", formatMoney(d.AmountOld)))
		lines = append(lines, fmt.Sprintf("💰 ยอด ลค.ใหม่: %s บาท", formatMoney(d.AmountNew)))
		lines = append(lines, fmt.Sprintf("💵 ยอดรวม: %s บาท", formatMoney(d.AmountTotal)))
	}

	// ทีมรวม MTD
	lines = append(lines, "")
	lines = append(lines, "═══════════════")

	thaiMonths := []string{"", "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."}
	monthName := thaiMonths[int(now.Month())]

	lines = append(lines, fmt.Sprintf("📈 ทีมรวม เดือน %s (MTD)", monthName))
	mtdClosed := teamMonthly.ClosedOld + teamMonthly.ClosedNew
	lines = append(lines, fmt.Sprintf("วิ่งงาน %d | จบ %d", teamMonthly.TotalVisits, mtdClosed))
	lines = append(lines, fmt.Sprintf("💵 ยอดรวม: %s บาท", formatMoney(teamMonthly.AmountTotal)))
	lines = append(lines, fmt.Sprintf("📊 Rate %.2f%% | 🧾 บิล %d", teamMonthly.CloseRate, teamMonthly.BillCount))

	return []any{
		map[string]any{
			"type": "text",
			"text": strings.Join(lines, "\n"),
		},
	}
}

// BuildDailySummaryMessage (เดิม — เก็บไว้กรณีต้องการใช้แบบทีมรวม)
func BuildDailySummaryMessage(daily, monthly *DailySummaryData) []any {
	loc, _ := time.LoadLocation("Asia/Bangkok")
	now := time.Now().In(loc)
	buddhistYear := now.Year() + 543

	var lines []string
	lines = append(lines, fmt.Sprintf("📊 สรุปประจำวัน %02d/%02d/%d", now.Day(), now.Month(), buddhistYear))
	lines = append(lines, "")

	lines = append(lines, fmt.Sprintf("📋 วิ่งงาน: %d (ใหม่ %d / ตาม %d)", daily.TotalVisits, daily.NewJobs, daily.FollowUps))
	lines = append(lines, fmt.Sprintf("📞 โทรลูกค้า: %d ราย", daily.CallCount))

	totalClosed := daily.ClosedOld + daily.ClosedNew
	lines = append(lines, fmt.Sprintf("✅ จบงาน: %d (เก่า %d / ใหม่ %d)", totalClosed, daily.ClosedOld, daily.ClosedNew))

	if daily.AmountTotal > 0 {
		lines = append(lines, fmt.Sprintf("💰 ยอด: %s บาท", formatMoney(daily.AmountTotal)))
		if daily.AmountOld > 0 || daily.AmountNew > 0 {
			lines = append(lines, fmt.Sprintf("   เก่า %s / ใหม่ %s", formatMoney(daily.AmountOld), formatMoney(daily.AmountNew)))
		}
	}

	lines = append(lines, fmt.Sprintf("📊 Close rate: %.2f%%", daily.CloseRate))
	lines = append(lines, fmt.Sprintf("🧾 บิล: %d", daily.BillCount))

	lines = append(lines, "")
	lines = append(lines, "─────────────")

	thaiMonths := []string{"", "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."}
	monthName := thaiMonths[int(now.Month())]
	lines = append(lines, fmt.Sprintf("📈 เดือน %s (MTD)", monthName))

	mtdClosed := monthly.ClosedOld + monthly.ClosedNew
	lines = append(lines, fmt.Sprintf("วิ่ง %d | จบ %d | ยอด %s บาท", monthly.TotalVisits, mtdClosed, formatMoney(monthly.AmountTotal)))
	lines = append(lines, fmt.Sprintf("Close rate: %.2f%% | บิล %d", monthly.CloseRate, monthly.BillCount))

	return []any{
		map[string]any{
			"type": "text",
			"text": strings.Join(lines, "\n"),
		},
	}
}
