package services

import (
	"context"

	"line-sales-api/domain/dto"

	"github.com/google/uuid"
)

type ExpressService interface {
	List(ctx context.Context) ([]dto.ExpressResponse, error)
	Create(ctx context.Context, req *dto.CreateExpressRequest) error
	Update(ctx context.Context, id uuid.UUID, req *dto.UpdateExpressRequest) error
}
