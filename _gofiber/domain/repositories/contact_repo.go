package repositories

import (
	"context"
	"time"

	"line-sales-api/domain/models"

	"github.com/google/uuid"
)

type ContactListFilter struct {
	RepID   *uuid.UUID
	GroupID *uuid.UUID
	Search  string
	Hidden  bool // true = เฉพาะที่แอดมินซ่อนไว้, false = เฉพาะที่ไม่ซ่อน
	Limit   int
	Offset  int
}

type ContactWithSite struct {
	models.Contact
	SiteCode       string
	CustomerName   string
	OwnerRepID     uuid.UUID
	RepNickname    string
	RepDisplayName string
}

type ContactRepository interface {
	Create(ctx context.Context, contact *models.Contact) error
	GetBySiteID(ctx context.Context, siteID uuid.UUID) ([]models.Contact, error)
	GetByPhone(ctx context.Context, phone string) ([]models.Contact, error)
	Delete(ctx context.Context, id uuid.UUID) error
	DeleteBySiteID(ctx context.Context, siteID uuid.UUID) error
	// SetAdminHidden ซ่อน/เลิกซ่อนจากหน้าผู้ติดต่อของแอดมิน (nil = เลิกซ่อน)
	SetAdminHidden(ctx context.Context, id uuid.UUID, hiddenAt *time.Time) error
	ListWithSite(ctx context.Context, filter ContactListFilter) ([]ContactWithSite, int64, error)
}
