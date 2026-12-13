package repositories

import (
	"context"
	"time"

	"line-sales-api/domain/models"

	"github.com/google/uuid"
)

type BillUploadRepository interface {
	Create(ctx context.Context, upload *models.BillUpload) error
	GetByID(ctx context.Context, id uuid.UUID) (*models.BillUpload, error)
	GetByDate(ctx context.Context, date time.Time) (*models.BillUpload, error)
	ListByMonth(ctx context.Context, year int, month int) ([]models.BillUpload, error)
	Delete(ctx context.Context, id uuid.UUID) error
	UpdateSentAt(ctx context.Context, id uuid.UUID, sentAt time.Time) error
	GetUnsent(ctx context.Context, date time.Time) (*models.BillUpload, error)
}
