package services

import (
	"context"
	"io"
	"time"

	"line-sales-api/domain/dto"

	"github.com/google/uuid"
)

type BillService interface {
	// PlanUpload อ่านไฟล์และบอกว่าจะเข้ากลุ่มไหนบ้าง ยังไม่บันทึก
	PlanUpload(ctx context.Context, reader io.Reader, fileName string, req *dto.BillUploadRequest) (*dto.BillUploadPlan, error)
	Upload(ctx context.Context, reader io.Reader, fileName string, req *dto.BillUploadRequest) (*dto.BillUploadDetail, error)
	GetByID(ctx context.Context, id uuid.UUID) (*dto.BillUploadDetail, error)
	ListByMonth(ctx context.Context, year, month int) ([]dto.BillUploadSummary, error)
	Delete(ctx context.Context, id uuid.UUID) error
	// SendToLINE ส่งสรุปให้แต่ละกลุ่มเห็นเฉพาะยอดของตัวเอง groupID nil = ทุกกลุ่มที่เปิดแจ้งเตือน
	SendToLINE(ctx context.Context, id uuid.UUID, groupID *uuid.UUID) (*dto.BillSendResult, error)
	// SendDue ส่งสรุปของวันนี้ให้กลุ่มที่ตั้งเวลาไว้ตรงกับ now และยังไม่ได้ส่ง
	SendDue(ctx context.Context, now time.Time)
	// PreviewMessage ข้อความเดียวกับที่ SendToLINE จะส่ง แต่ไม่ส่งจริง groupID nil = ทั้งไฟล์
	PreviewMessage(ctx context.Context, id uuid.UUID, groupID *uuid.UUID) (*dto.BillMessagePreview, error)
	// MonthByRep ยอดรวมเดือนรายเซลล์พร้อมยอดรายวัน ตั้งแต่วันที่ 1 ถึง to ของ Express ชุดเดียว
	MonthByRep(ctx context.Context, to time.Time, expressSourceID string, groupID *uuid.UUID) ([]dto.BillRepMonth, error)
}
