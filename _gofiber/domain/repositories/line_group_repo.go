package repositories

import (
	"context"

	"line-sales-api/domain/models"

	"github.com/google/uuid"
)

type LineGroupRepository interface {
	Create(ctx context.Context, group *models.LineGroup) error
	GetByID(ctx context.Context, id uuid.UUID) (*models.LineGroup, error)
	GetByGroupID(ctx context.Context, groupID string) (*models.LineGroup, error)
	// FindByGroupID รวมกลุ่มที่ลบแล้ว — คืน nil, nil ถ้าไม่เคยมี
	FindByGroupID(ctx context.Context, groupID string) (*models.LineGroup, error)
	Restore(ctx context.Context, id uuid.UUID) error
	Update(ctx context.Context, group *models.LineGroup) error
	Delete(ctx context.Context, id uuid.UUID) error
	List(ctx context.Context) ([]models.LineGroup, error)
}
