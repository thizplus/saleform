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
	// FindByDate ไฟล์ของ Express ในวันนั้น — คืน nil, nil ถ้ายังไม่มี
	FindByDate(ctx context.Context, expressID uuid.UUID, date time.Time) (*models.BillUpload, error)
	// LastGroupsByCode กลุ่มของแต่ละรหัสในไฟล์ล่าสุดของวันนั้น รวมไฟล์ที่ลบไปแล้ว
	LastGroupsByCode(ctx context.Context, expressID uuid.UUID, date time.Time) (map[string]uuid.UUID, error)
	ListByMonth(ctx context.Context, year int, month int) ([]models.BillUpload, error)
	Delete(ctx context.Context, id uuid.UUID) error
	UpdateSentAt(ctx context.Context, id uuid.UUID, sentAt time.Time) error
	// MarkGroupSent บันทึกว่าส่งเข้ากลุ่มนี้แล้ว (ส่งซ้ำ = อัปเดตเวลา)
	MarkGroupSent(ctx context.Context, uploadID, groupID uuid.UUID, sentAt time.Time) error
	// ListGroupSends เวลาที่ส่งสำเร็จของแต่ละกลุ่ม
	ListGroupSends(ctx context.Context, uploadID uuid.UUID) (map[uuid.UUID]time.Time, error)
	// GetMTDSalesByRep ยอดขายสะสมเดือน group by raw_code (วันที่ 1 ถึง billDate) ของ Express ชุดเดียว
	GetMTDSalesByRep(ctx context.Context, expressID uuid.UUID, billDate time.Time) (map[string]int64, error)
	// ListDailySalesByRep ยอดรายวันแยกตาม raw_code (รวมวัน from และ to) groupID nil = ทุกกลุ่ม
	ListDailySalesByRep(ctx context.Context, expressID uuid.UUID, groupID *uuid.UUID, from, to time.Time) ([]RepDailySales, error)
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
