package serviceimpl

import (
	"context"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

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
	db *gorm.DB
}

func NewDailySummaryService(db *gorm.DB) *DailySummaryService {
	return &DailySummaryService{db: db}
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
