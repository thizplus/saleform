package services

import (
	"context"

	"line-sales-api/domain/dto"
)

type ContactService interface {
	List(ctx context.Context, filter *dto.ContactListFilter) (*dto.ContactListResponse, error)
}
