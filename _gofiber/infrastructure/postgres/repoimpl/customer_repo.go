package repoimpl

import (
	"context"
	"strings"
	"time"

	"line-sales-api/domain/models"
	"line-sales-api/domain/repositories"
	"line-sales-api/infrastructure/postgres"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type customerRepository struct {
	db *gorm.DB
}

func NewCustomerRepository(db *gorm.DB) *customerRepository {
	return &customerRepository{db: db}
}

func (r *customerRepository) Upsert(ctx context.Context, customer *models.Customer) error {
	return postgres.GetDB(ctx, r.db).
		Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "express_source_id"}, {Name: "code"}},
			DoUpdates: clause.AssignmentColumns([]string{"name", "phones", "rep_code", "note", "first_seen_at", "updated_at"}),
		}).
		Create(customer).Error
}

// BulkUpsert ลูกค้าทั้งชุดต้องมาจาก Express เดียวกัน
func (r *customerRepository) BulkUpsert(ctx context.Context, customers []models.Customer) (int, int, error) {
	if len(customers) == 0 {
		return 0, 0, nil
	}
	db := postgres.GetDB(ctx, r.db)

	codes := make([]string, len(customers))
	for i, c := range customers {
		codes[i] = c.Code
	}
	var existing []models.Customer
	db.Where("express_source_id = ? AND code IN ?", customers[0].ExpressSourceID, codes).Select("code").Find(&existing)
	existingMap := make(map[string]bool, len(existing))
	for _, e := range existing {
		existingMap[e.Code] = true
	}

	created, updated := 0, 0
	batchSize := 500
	for i := 0; i < len(customers); i += batchSize {
		end := i + batchSize
		if end > len(customers) {
			end = len(customers)
		}
		batch := customers[i:end]

		err := db.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "express_source_id"}, {Name: "code"}},
			DoUpdates: clause.AssignmentColumns([]string{"name", "phones", "rep_code", "note", "first_seen_at", "updated_at"}),
		}).Create(&batch).Error
		if err != nil {
			return created, updated, err
		}
	}

	for _, c := range customers {
		if existingMap[c.Code] {
			updated++
		} else {
			created++
		}
	}
	return created, updated, nil
}

func (r *customerRepository) List(ctx context.Context, filter repositories.CustomerListFilter) ([]models.Customer, int64, error) {
	db := postgres.GetDB(ctx, r.db).Model(&models.Customer{})

	if filter.Search != "" {
		s := "%" + strings.ToLower(filter.Search) + "%"
		db = db.Where("LOWER(code) LIKE ? OR LOWER(name) LIKE ? OR phones::text LIKE ?", s, s, s)
	}
	if filter.ExpressSourceID != nil {
		db = db.Where("express_source_id = ?", *filter.ExpressSourceID)
	}
	if filter.RepCode != "" {
		db = db.Where("rep_code = ?", filter.RepCode)
	}
	switch filter.Tab {
	case "complete":
		db = db.Where("name != '' AND name IS NOT NULL")
	case "incomplete":
		db = db.Where("name = '' OR name IS NULL")
	}

	var total int64
	db.Count(&total)

	limit := filter.Limit
	if limit <= 0 || limit > 100 {
		limit = 50
	}

	var customers []models.Customer
	err := db.Order("code ASC").Limit(limit).Offset(filter.Offset).Find(&customers).Error
	return customers, total, err
}

func (r *customerRepository) ListByCodes(ctx context.Context, codes []string) ([]models.Customer, error) {
	var customers []models.Customer
	err := postgres.GetDB(ctx, r.db).Select("express_source_id, code, name, phones").
		Where("code IN ?", codes).Find(&customers).Error
	return customers, err
}

func (r *customerRepository) GetByID(ctx context.Context, id uuid.UUID) (*models.Customer, error) {
	var customer models.Customer
	err := postgres.GetDB(ctx, r.db).First(&customer, id).Error
	return &customer, err
}

func (r *customerRepository) Count(ctx context.Context, expressID *uuid.UUID) (int64, error) {
	db := postgres.GetDB(ctx, r.db).Model(&models.Customer{})
	if expressID != nil {
		db = db.Where("express_source_id = ?", *expressID)
	}
	var count int64
	err := db.Count(&count).Error
	return count, err
}

func (r *customerRepository) FirstSeenByCode(ctx context.Context, expressID uuid.UUID) (map[string]*time.Time, error) {
	var customers []models.Customer
	err := postgres.GetDB(ctx, r.db).Select("code, first_seen_at").
		Where("express_source_id = ?", expressID).Find(&customers).Error
	if err != nil {
		return nil, err
	}
	firstSeen := make(map[string]*time.Time, len(customers))
	for _, c := range customers {
		firstSeen[c.Code] = c.FirstSeenAt
	}
	return firstSeen, nil
}

func (r *customerRepository) RepCodes(ctx context.Context, expressID *uuid.UUID) ([]string, error) {
	db := postgres.GetDB(ctx, r.db).Model(&models.Customer{}).Where("rep_code <> ''")
	if expressID != nil {
		db = db.Where("express_source_id = ?", *expressID)
	}
	codes := []string{}
	err := db.Distinct("rep_code").Order("rep_code").Pluck("rep_code", &codes).Error
	return codes, err
}

func (r *customerRepository) Update(ctx context.Context, customer *models.Customer) error {
	return postgres.GetDB(ctx, r.db).Save(customer).Error
}
