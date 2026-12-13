package services

import (
	"context"
	"io"

	"line-sales-api/domain/dto"

	"github.com/google/uuid"
)

type BillService interface {
	Upload(ctx context.Context, reader io.Reader, fileName string) (*dto.BillUploadResponse, error)
	GetByID(ctx context.Context, id uuid.UUID) (*dto.BillUploadDetail, error)
	ListByMonth(ctx context.Context, year, month int) ([]dto.BillUploadSummary, error)
	Delete(ctx context.Context, id uuid.UUID) error
	SendToLINE(ctx context.Context, id uuid.UUID) error
}
