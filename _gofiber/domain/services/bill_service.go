package services

import (
	"context"
	"io"
	"time"

	"line-sales-api/domain/dto"

	"github.com/google/uuid"
)

type BillService interface {
	Upload(ctx context.Context, reader io.Reader, fileName string) (*dto.BillUploadResponse, error)
	GetByID(ctx context.Context, id uuid.UUID) (*dto.BillUploadDetail, error)
	ListByMonth(ctx context.Context, year, month int) ([]dto.BillUploadSummary, error)
	Delete(ctx context.Context, id uuid.UUID) error
	SendToLINE(ctx context.Context, id uuid.UUID) error
	// PreviewMessage ข้อความเดียวกับที่ SendToLINE จะส่ง แต่ไม่ส่งจริง
	PreviewMessage(ctx context.Context, id uuid.UUID) (*dto.BillMessagePreview, error)
	// MonthByRep ยอดรวมเดือนรายเซลล์พร้อมยอดรายวัน ตั้งแต่วันที่ 1 ถึง to
	MonthByRep(ctx context.Context, to time.Time) ([]dto.BillRepMonth, error)
}
