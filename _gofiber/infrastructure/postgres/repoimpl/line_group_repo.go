package repoimpl

import (
	"context"

	"line-sales-api/domain/models"
	"line-sales-api/infrastructure/postgres"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type lineGroupRepository struct {
	db *gorm.DB
}

func NewLineGroupRepository(db *gorm.DB) *lineGroupRepository {
	return &lineGroupRepository{db: db}
}

func (r *lineGroupRepository) Create(ctx context.Context, group *models.LineGroup) error {
	return postgres.GetDB(ctx, r.db).Create(group).Error
}

func (r *lineGroupRepository) GetByID(ctx context.Context, id uuid.UUID) (*models.LineGroup, error) {
	var group models.LineGroup
	err := postgres.GetDB(ctx, r.db).First(&group, id).Error
	return &group, err
}

func (r *lineGroupRepository) GetByGroupID(ctx context.Context, groupID string) (*models.LineGroup, error) {
	var group models.LineGroup
	err := postgres.GetDB(ctx, r.db).Where("group_id = ?", groupID).First(&group).Error
	return &group, err
}

func (r *lineGroupRepository) FindByGroupID(ctx context.Context, groupID string) (*models.LineGroup, error) {
	var groups []models.LineGroup
	err := postgres.GetDB(ctx, r.db).Unscoped().Where("group_id = ?", groupID).Limit(1).Find(&groups).Error
	if err != nil || len(groups) == 0 {
		return nil, err
	}
	return &groups[0], nil
}

func (r *lineGroupRepository) Restore(ctx context.Context, id uuid.UUID) error {
	return postgres.GetDB(ctx, r.db).Unscoped().Model(&models.LineGroup{}).Where("id = ?", id).Update("deleted_at", nil).Error
}

func (r *lineGroupRepository) Update(ctx context.Context, group *models.LineGroup) error {
	return postgres.GetDB(ctx, r.db).Save(group).Error
}

func (r *lineGroupRepository) Delete(ctx context.Context, id uuid.UUID) error {
	return postgres.GetDB(ctx, r.db).Delete(&models.LineGroup{}, id).Error
}

func (r *lineGroupRepository) List(ctx context.Context) ([]models.LineGroup, error) {
	var groups []models.LineGroup
	err := postgres.GetDB(ctx, r.db).Order("created_at DESC").Find(&groups).Error
	return groups, err
}
