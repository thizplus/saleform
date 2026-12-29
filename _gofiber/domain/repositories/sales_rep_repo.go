package repositories

import (
	"context"

	"line-sales-api/domain/models"

	"github.com/google/uuid"
)

type SalesRepRepository interface {
	Create(ctx context.Context, rep *models.SalesRep) error
	GetByID(ctx context.Context, id uuid.UUID) (*models.SalesRep, error)
	GetByLineUserID(ctx context.Context, lineUserID string) (*models.SalesRep, error)
	Update(ctx context.Context, rep *models.SalesRep) error
	Delete(ctx context.Context, id uuid.UUID) error
	List(ctx context.Context) ([]models.SalesRep, error)
	// SetLineGroupMembers กำหนดเซลล์ทั้งหมดของกลุ่ม: คนในรายการย้ายเข้า คนที่ไม่อยู่ในรายการออก
	SetLineGroupMembers(ctx context.Context, groupID uuid.UUID, repIDs []uuid.UUID) error
	UpdateLineGroup(ctx context.Context, repID uuid.UUID, groupID *uuid.UUID, status string) error
	ListActive(ctx context.Context) ([]models.SalesRep, error)
}
