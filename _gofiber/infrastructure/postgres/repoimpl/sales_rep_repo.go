package repoimpl

import (
	"context"
	"errors"

	"line-sales-api/domain/models"
	"line-sales-api/infrastructure/postgres"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type salesRepRepository struct {
	db *gorm.DB
}

func NewSalesRepRepository(db *gorm.DB) *salesRepRepository {
	return &salesRepRepository{db: db}
}

func (r *salesRepRepository) Create(ctx context.Context, rep *models.SalesRep) error {
	return postgres.GetDB(ctx, r.db).Create(rep).Error
}

func (r *salesRepRepository) GetByID(ctx context.Context, id uuid.UUID) (*models.SalesRep, error) {
	var rep models.SalesRep
	err := postgres.GetDB(ctx, r.db).First(&rep, id).Error
	return &rep, err
}

func (r *salesRepRepository) GetByLineUserID(ctx context.Context, lineUserID string) (*models.SalesRep, error) {
	var rep models.SalesRep
	err := postgres.GetDB(ctx, r.db).Where("line_user_id = ?", lineUserID).First(&rep).Error
	return &rep, err
}

func (r *salesRepRepository) Update(ctx context.Context, rep *models.SalesRep) error {
	return postgres.GetDB(ctx, r.db).Save(rep).Error
}

func (r *salesRepRepository) Delete(ctx context.Context, id uuid.UUID) error {
	return postgres.GetDB(ctx, r.db).Delete(&models.SalesRep{}, id).Error
}

func (r *salesRepRepository) List(ctx context.Context) ([]models.SalesRep, error) {
	var reps []models.SalesRep
	err := postgres.GetDB(ctx, r.db).Order("display_name ASC").Find(&reps).Error
	return reps, err
}

func (r *salesRepRepository) SetLineGroupMembers(ctx context.Context, groupID uuid.UUID, repIDs []uuid.UUID) error {
	return postgres.GetDB(ctx, r.db).Transaction(func(tx *gorm.DB) error {
		removed := tx.Model(&models.SalesRep{}).Where("line_group_id = ?", groupID)
		if len(repIDs) > 0 {
			removed = removed.Where("id NOT IN ?", repIDs)
		}
		if err := removed.Update("line_group_id", nil).Error; err != nil {
			return err
		}
		if len(repIDs) == 0 {
			return nil
		}
		res := tx.Model(&models.SalesRep{}).Where("id IN ?", repIDs).Update("line_group_id", groupID)
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected != int64(len(repIDs)) {
			return errors.New("ไม่พบเซลล์บางคนในรายการ")
		}
		return nil
	})
}

func (r *salesRepRepository) UpdateLineGroup(ctx context.Context, repID uuid.UUID, groupID *uuid.UUID, status string) error {
	return postgres.GetDB(ctx, r.db).Model(&models.SalesRep{}).Where("id = ?", repID).
		Updates(map[string]any{"line_group_id": groupID, "line_group_status": status}).Error
}

func (r *salesRepRepository) ListActive(ctx context.Context) ([]models.SalesRep, error) {
	var reps []models.SalesRep
	err := postgres.GetDB(ctx, r.db).Where("status = 'active'").Order("display_name ASC").Find(&reps).Error
	return reps, err
}
