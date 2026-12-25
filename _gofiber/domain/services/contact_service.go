package services

import (
	"context"

	"line-sales-api/domain/dto"

	"github.com/google/uuid"
)

type ContactService interface {
	List(ctx context.Context, filter *dto.ContactListFilter) (*dto.ContactListResponse, error)
	// SetHidden ซ่อน/เลิกซ่อนจากหน้าผู้ติดต่อของแอดมิน — ไม่กระทบใบงาน
	SetHidden(ctx context.Context, id uuid.UUID, hidden bool) error
}
