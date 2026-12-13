package repositories

import (
	"context"

	"line-sales-api/domain/models"

	"github.com/google/uuid"
)

type ContactListFilter struct {
	RepID  *uuid.UUID
	Search string
	Limit  int
	Offset int
}

type ContactWithSite struct {
	models.Contact
	SiteCode     string
	CustomerName string
	OwnerRepID   uuid.UUID
	RepNickname  string
	RepDisplayName string
}

type ContactRepository interface {
	Create(ctx context.Context, contact *models.Contact) error
	GetBySiteID(ctx context.Context, siteID uuid.UUID) ([]models.Contact, error)
	GetByPhone(ctx context.Context, phone string) ([]models.Contact, error)
	Delete(ctx context.Context, id uuid.UUID) error
	DeleteBySiteID(ctx context.Context, siteID uuid.UUID) error
	ListWithSite(ctx context.Context, filter ContactListFilter) ([]ContactWithSite, int64, error)
}
