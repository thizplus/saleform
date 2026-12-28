package repositories

import (
	"context"
	"time"

	"line-sales-api/domain/models"

	"github.com/google/uuid"
)

type ExpressSourceRepository interface {
	Create(ctx context.Context, source *models.ExpressSource) error
	GetByID(ctx context.Context, id uuid.UUID) (*models.ExpressSource, error)
	Update(ctx context.Context, source *models.ExpressSource) error
	// List เรียงตามลำดับที่เพิ่ม
	List(ctx context.Context) ([]models.ExpressSource, error)
	// GetDefault ชุดแรกที่เปิดใช้งาน — ใช้กับบิลและลูกค้าจนกว่าจะเลือก Express ตอนอัปโหลดได้
	GetDefault(ctx context.Context) (*models.ExpressSource, error)
	BillStats(ctx context.Context) ([]ExpressBillStat, error)
}

// ExpressBillStat จำนวนไฟล์บิลของ Express แต่ละชุด
type ExpressBillStat struct {
	ExpressSourceID uuid.UUID
	BillCount       int
	LastBillDate    time.Time
}
