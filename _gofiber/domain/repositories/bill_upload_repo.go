package repositories

import (
	"context"
	"time"

	"line-sales-api/domain/models"

	"github.com/google/uuid"
)

type BillUploadRepository interface {
	Create(ctx context.Context, upload *models.BillUpload) error
	GetByID(ctx context.Context, id uuid.UUID) (*models.BillUpload, error)
	GetByDate(ctx context.Context, date time.Time) (*models.BillUpload, error)
	ListByMonth(ctx context.Context, year int, month int) ([]models.BillUpload, error)
	Delete(ctx context.Context, id uuid.UUID) error
	UpdateSentAt(ctx context.Context, id uuid.UUID, sentAt time.Time) error
	GetUnsent(ctx context.Context, date time.Time) (*models.BillUpload, error)
	// GetMTDSalesByRep ยอดขายสะสมเดือน group by raw_code (วันที่ 1 ถึง billDate)
	GetMTDSalesByRep(ctx context.Context, billDate time.Time) (map[string]int64, error)
	// ListDailySalesByRep ยอดรายวันแยกตาม raw_code (รวมวัน from และ to)
	ListDailySalesByRep(ctx context.Context, from, to time.Time) ([]RepDailySales, error)
}

// RepDailySales ยอดขายของรหัสหนึ่งในวันหนึ่ง (สตางค์, หักลดหนี้แล้ว)
type RepDailySales struct {
	RawCode     string
	RawName     string
	BillDate    time.Time
	SalesAmount int64
	BillCount   int
	// CreditNoteAmount ยอดลดหนี้ (บวก) ที่หักไปแล้วใน SalesAmount
	CreditNoteAmount int64
}
