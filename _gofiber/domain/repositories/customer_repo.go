package repositories

import (
	"context"
	"time"

	"line-sales-api/domain/models"

	"github.com/google/uuid"
)

type CustomerListFilter struct {
	Search          string
	RepCode         string
	ExpressSourceID *uuid.UUID
	Tab             string // all, complete, incomplete
	Limit           int
	Offset          int
}

type CustomerRepository interface {
	Upsert(ctx context.Context, customer *models.Customer) error
	BulkUpsert(ctx context.Context, customers []models.Customer) (created int, updated int, err error)
	List(ctx context.Context, filter CustomerListFilter) ([]models.Customer, int64, error)
	// ListByCodes ลูกค้าที่มีรหัสเหล่านี้จากทุก Express
	ListByCodes(ctx context.Context, codes []string) ([]models.Customer, error)
	GetByID(ctx context.Context, id uuid.UUID) (*models.Customer, error)
	Count(ctx context.Context, expressID *uuid.UUID) (int64, error)
	// FirstSeenByCode วันเปิดบิลครั้งแรกของลูกค้าทุกรหัสใน Express (nil = ไม่ทราบ)
	FirstSeenByCode(ctx context.Context, expressID uuid.UUID) (map[string]*time.Time, error)
	// RepCodes รหัสพนักงานขายที่มีลูกค้าใน Express
	RepCodes(ctx context.Context, expressID *uuid.UUID) ([]string, error)
	Update(ctx context.Context, customer *models.Customer) error
}
