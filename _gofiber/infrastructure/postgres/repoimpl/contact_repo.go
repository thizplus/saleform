package repoimpl

import (
	"context"
	"time"

	"line-sales-api/domain/models"
	"line-sales-api/domain/repositories"
	"line-sales-api/infrastructure/postgres"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type contactRepository struct {
	db *gorm.DB
}

func NewContactRepository(db *gorm.DB) *contactRepository {
	return &contactRepository{db: db}
}

func (r *contactRepository) Create(ctx context.Context, contact *models.Contact) error {
	return postgres.GetDB(ctx, r.db).Create(contact).Error
}

func (r *contactRepository) GetBySiteID(ctx context.Context, siteID uuid.UUID) ([]models.Contact, error) {
	var contacts []models.Contact
	err := postgres.GetDB(ctx, r.db).Where("site_id = ?", siteID).Find(&contacts).Error
	return contacts, err
}

func (r *contactRepository) GetByPhone(ctx context.Context, phone string) ([]models.Contact, error) {
	var contacts []models.Contact
	err := postgres.GetDB(ctx, r.db).Where("phone = ?", phone).Find(&contacts).Error
	return contacts, err
}

func (r *contactRepository) Delete(ctx context.Context, id uuid.UUID) error {
	return postgres.GetDB(ctx, r.db).Delete(&models.Contact{}, id).Error
}

func (r *contactRepository) DeleteBySiteID(ctx context.Context, siteID uuid.UUID) error {
	return postgres.GetDB(ctx, r.db).Where("site_id = ?", siteID).Delete(&models.Contact{}).Error
}

func (r *contactRepository) SetAdminHidden(ctx context.Context, id uuid.UUID, hiddenAt *time.Time) error {
	res := postgres.GetDB(ctx, r.db).Model(&models.Contact{}).Where("id = ?", id).
		Updates(map[string]any{"admin_hidden_at": hiddenAt})
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected == 0 {
		return gorm.ErrRecordNotFound
	}
	return nil
}

func (r *contactRepository) ListWithSite(ctx context.Context, filter repositories.ContactListFilter) ([]repositories.ContactWithSite, int64, error) {
	db := postgres.GetDB(ctx, r.db)

	query := db.Table("contacts").
		Select("contacts.*, sites.site_code, sites.customer_name, sites.owner_rep_id, sales_reps.nickname as rep_nickname, sales_reps.display_name as rep_display_name").
		Joins("JOIN sites ON sites.id = contacts.site_id AND sites.deleted_at IS NULL").
		Joins("LEFT JOIN sales_reps ON sales_reps.id = sites.owner_rep_id AND sales_reps.deleted_at IS NULL").
		Where("contacts.deleted_at IS NULL")

	if filter.Hidden {
		query = query.Where("contacts.admin_hidden_at IS NOT NULL")
	} else {
		query = query.Where("contacts.admin_hidden_at IS NULL")
	}
	if filter.RepID != nil {
		query = query.Where("sites.owner_rep_id = ?", *filter.RepID)
	}
	if filter.GroupID != nil {
		query = query.Where("sites.line_group_id = ?", *filter.GroupID)
	}
	if filter.Search != "" {
		s := "%" + filter.Search + "%"
		query = query.Where("contacts.name ILIKE ? OR contacts.phone ILIKE ? OR sites.customer_name ILIKE ? OR sites.site_code ILIKE ?", s, s, s, s)
	}

	var total int64
	query.Count(&total)

	var results []repositories.ContactWithSite
	limit := filter.Limit
	if limit <= 0 {
		limit = 50
	}
	err := query.Order("contacts.created_at DESC").Limit(limit).Offset(filter.Offset).Find(&results).Error
	return results, total, err
}
