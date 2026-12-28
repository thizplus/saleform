package repositories

import (
	"context"
	"time"

	"github.com/google/uuid"
)

// time is used in row types below

// AnalyticsScope จำกัดข้อมูลตามเซลล์และกลุ่ม (nil = ทั้งหมด)
type AnalyticsScope struct {
	RepID   *uuid.UUID
	GroupID *uuid.UUID
}

// AnalyticsRepository รวม query สำหรับ analytics ทั้งหมด
// แยกจาก SiteRepository เพื่อไม่ให้บวม
type AnalyticsRepository interface {
	// Summary counts
	CountReports(ctx context.Context, from, to time.Time, scope AnalyticsScope, amphoe string) (visits int, newSites int, followUps int, err error)
	CountSitesByStatus(ctx context.Context, from, to time.Time, scope AnalyticsScope, amphoe string) (won int, lost int, following int, cancelled int, err error)
	CountOverdueAll(ctx context.Context, scope AnalyticsScope) (int, error)

	// By-rep breakdown
	ReportCountsByRep(ctx context.Context, from, to time.Time, amphoe string, scope AnalyticsScope) ([]RepReportRow, error)
	SiteCountsByRep(ctx context.Context, from, to time.Time, amphoe string, scope AnalyticsScope) ([]RepSiteRow, error)

	// Trend (time-series)
	ReportTrend(ctx context.Context, from, to time.Time, bucket string, scope AnalyticsScope) ([]TrendRow, error)
	ReportTrendDetailed(ctx context.Context, from, to time.Time, bucket string, scope AnalyticsScope, amphoe string) ([]DetailedTrendRow, error)
	WonTrend(ctx context.Context, from, to time.Time, bucket string, scope AnalyticsScope) ([]TrendRow, error)
	LostTrend(ctx context.Context, from, to time.Time, bucket string, scope AnalyticsScope) ([]TrendRow, error)

	// By-area
	SiteCountsByArea(ctx context.Context, from, to time.Time, scope AnalyticsScope, level string) ([]AreaRow, error)

	// Lost reasons
	LostReasonCounts(ctx context.Context, from, to time.Time, scope AnalyticsScope, amphoe string) ([]ReasonRow, error)
	CompetitorCounts(ctx context.Context, from, to time.Time, scope AnalyticsScope, amphoe string) ([]ReasonRow, error)

	// Avg days to win
	AvgDaysToWin(ctx context.Context, from, to time.Time, scope AnalyticsScope, amphoe string) (*float64, error)

	// Activity heatmap
	ActivityByDate(ctx context.Context, from, to time.Time, scope AnalyticsScope) ([]ActivityRow, error)

	// Recent activity (latest reports)
	RecentReports(ctx context.Context, from, to time.Time, scope AnalyticsScope, amphoe string, limit int) ([]RecentReportRow, error)

	// Lost sites list
	LostSites(ctx context.Context, from, to time.Time, scope AnalyticsScope, amphoe string) ([]LostSiteRow, error)
	// Lost by stage
	LostByStage(ctx context.Context, from, to time.Time, scope AnalyticsScope, amphoe string) ([]ReasonRow, error)
}

// Row types สำหรับ SQL results
type RepReportRow struct {
	RepID     uuid.UUID
	Visits    int
	NewSites  int
	FollowUps int
}

type RepSiteRow struct {
	RepID     uuid.UUID
	Won       int
	Lost      int
	Following int
}

type TrendRow struct {
	Bucket string
	Value  int
}

type DetailedTrendRow struct {
	Bucket    string
	Visits    int
	NewSites  int
	FollowUps int
}

type AreaRow struct {
	Amphoe    string
	Tambon    string
	Visits    int
	Won       int
	Lost      int
	Following int
}

type ReasonRow struct {
	Name  string
	Count int
}

type ActivityRow struct {
	Date  string
	Count int
}

type RecentReportRow struct {
	ID         string
	SiteCode   string
	RepName    string
	ReportType string
	Note       string
	Status     string
	ReportDate time.Time
}

type LostSiteRow struct {
	SiteCode     string
	CustomerName string
	Amphoe       string
	RepID        string
	RepName      string
	ClosedAt     time.Time
	LostReason   string
	Competitor   string
	Stage        string
}
