package repositories

import (
	"context"

	"line-sales-api/domain/models"

	"github.com/google/uuid"
)

type CustomerListFilter struct {
	Search  string
	RepCode string
	Tab     string // all, complete, incomplete
	Limit   int
	Offset  int
}

type CustomerRepository interface {
	Upsert(ctx context.Context, customer *models.Customer) error
	BulkUpsert(ctx context.Context, customers []models.Customer) (created int, updated int, err error)
	List(ctx context.Context, filter CustomerListFilter) ([]models.Customer, int64, error)
	GetByID(ctx context.Context, id uuid.UUID) (*models.Customer, error)
	GetByCode(ctx context.Context, code string) (*models.Customer, error)
	GetByPhone(ctx context.Context, phone string) (*models.Customer, error)
	Count(ctx context.Context) (int64, error)
	Update(ctx context.Context, customer *models.Customer) error
}
