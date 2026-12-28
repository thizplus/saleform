package repoimpl

import (
	"context"

	"line-sales-api/domain/models"
	"line-sales-api/domain/repositories"
	"line-sales-api/infrastructure/postgres"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type expressSourceRepository struct {
	db *gorm.DB
}

func NewExpressSourceRepository(db *gorm.DB) *expressSourceRepository {
	return &expressSourceRepository{db: db}
}

func (r *expressSourceRepository) Create(ctx context.Context, source *models.ExpressSource) error {
	return postgres.GetDB(ctx, r.db).Create(source).Error
}

func (r *expressSourceRepository) GetByID(ctx context.Context, id uuid.UUID) (*models.ExpressSource, error) {
	var source models.ExpressSource
	err := postgres.GetDB(ctx, r.db).First(&source, id).Error
	return &source, err
}

func (r *expressSourceRepository) Update(ctx context.Context, source *models.ExpressSource) error {
	return postgres.GetDB(ctx, r.db).Save(source).Error
}

func (r *expressSourceRepository) List(ctx context.Context) ([]models.ExpressSource, error) {
	var sources []models.ExpressSource
	err := postgres.GetDB(ctx, r.db).Order("created_at ASC").Find(&sources).Error
	return sources, err
}

func (r *expressSourceRepository) GetDefault(ctx context.Context) (*models.ExpressSource, error) {
	var source models.ExpressSource
	err := postgres.GetDB(ctx, r.db).Where("is_active").Order("created_at ASC").Take(&source).Error
	return &source, err
}

func (r *expressSourceRepository) BillStats(ctx context.Context) ([]repositories.ExpressBillStat, error) {
	var stats []repositories.ExpressBillStat
	err := postgres.GetDB(ctx, r.db).
		Model(&models.BillUpload{}).
		Select("express_source_id, COUNT(*) AS bill_count, MAX(bill_date) AS last_bill_date").
		Where("express_source_id IS NOT NULL").
		Group("express_source_id").
		Scan(&stats).Error
	return stats, err
}
