package services

import (
	"context"
	"io"

	"line-sales-api/domain/dto"

	"github.com/google/uuid"
)

type CustomerService interface {
	ImportXLSX(ctx context.Context, reader io.Reader) (*dto.CustomerImportResponse, error)
	List(ctx context.Context, filter *dto.CustomerListFilter) (*dto.CustomerListResponse, error)
	Update(ctx context.Context, id uuid.UUID, req *dto.UpdateCustomerRequest) error
	Count(ctx context.Context) (int64, error)
}
