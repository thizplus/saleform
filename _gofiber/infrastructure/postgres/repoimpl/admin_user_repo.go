package repoimpl

import (
	"context"

	"line-sales-api/domain/models"
	"line-sales-api/infrastructure/postgres"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type adminUserRepository struct {
	db *gorm.DB
}

func NewAdminUserRepository(db *gorm.DB) *adminUserRepository {
	return &adminUserRepository{db: db}
}

func (r *adminUserRepository) Create(ctx context.Context, user *models.AdminUser) error {
	return postgres.GetDB(ctx, r.db).Create(user).Error
}

func (r *adminUserRepository) GetByID(ctx context.Context, id uuid.UUID) (*models.AdminUser, error) {
	var user models.AdminUser
	err := postgres.GetDB(ctx, r.db).First(&user, id).Error
	if err != nil {
		return nil, err
	}
	return &user, nil
}

func (r *adminUserRepository) GetByEmail(ctx context.Context, email string) (*models.AdminUser, error) {
	var user models.AdminUser
	err := postgres.GetDB(ctx, r.db).Where("email = ?", email).First(&user).Error
	if err != nil {
		return nil, err
	}
	return &user, nil
}

func (r *adminUserRepository) List(ctx context.Context) ([]models.AdminUser, error) {
	var users []models.AdminUser
	err := postgres.GetDB(ctx, r.db).Order("created_at ASC").Find(&users).Error
	return users, err
}

func (r *adminUserRepository) Update(ctx context.Context, user *models.AdminUser) error {
	return postgres.GetDB(ctx, r.db).Save(user).Error
}

func (r *adminUserRepository) GetByLineUserID(ctx context.Context, lineUserID string) (*models.AdminUser, error) {
	var user models.AdminUser
	err := postgres.GetDB(ctx, r.db).Where("line_user_id = ?", lineUserID).First(&user).Error
	if err != nil {
		return nil, err
	}
	return &user, nil
}

func (r *adminUserRepository) ListLinkedLineUserIDs(ctx context.Context) ([]string, error) {
	var ids []string
	err := postgres.GetDB(ctx, r.db).Model(&models.AdminUser{}).
		Where("line_user_id != '' AND line_user_id IS NOT NULL").
		Pluck("line_user_id", &ids).Error
	return ids, err
}
