package repoimpl

import (
	"context"

	"line-sales-api/domain/models"
	"line-sales-api/infrastructure/postgres"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type expressRepCodeRepository struct {
	db *gorm.DB
}

func NewExpressRepCodeRepository(db *gorm.DB) *expressRepCodeRepository {
	return &expressRepCodeRepository{db: db}
}

func (r *expressRepCodeRepository) List(ctx context.Context) ([]models.ExpressRepCode, error) {
	var codes []models.ExpressRepCode
	err := postgres.GetDB(ctx, r.db).Order("raw_code").Find(&codes).Error
	return codes, err
}

func (r *expressRepCodeRepository) Save(ctx context.Context, codes []models.ExpressRepCode) error {
	if len(codes) == 0 {
		return nil
	}
	return postgres.GetDB(ctx, r.db).
		Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "express_source_id"}, {Name: "raw_code"}},
			DoUpdates: clause.AssignmentColumns([]string{"raw_name", "line_group_id", "no_send", "updated_at"}),
		}).
		Create(&codes).Error
}
