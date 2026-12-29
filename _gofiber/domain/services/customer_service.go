package services

import (
	"context"
	"io"

	"line-sales-api/domain/dto"

	"github.com/google/uuid"
)

type CustomerService interface {
	// PlanImport ตรวจไฟล์ก่อนนำเข้า โดยยังไม่บันทึก
	PlanImport(ctx context.Context, reader io.Reader, expressSourceID string) (*dto.CustomerImportPlan, error)
	ImportXLSX(ctx context.Context, reader io.Reader, expressSourceID string) (*dto.CustomerImportResponse, error)
	List(ctx context.Context, filter *dto.CustomerListFilter) (*dto.CustomerListResponse, error)
	Update(ctx context.Context, id uuid.UUID, req *dto.UpdateCustomerRequest) error
	Count(ctx context.Context, expressSourceID string) (int64, error)
	RepCodes(ctx context.Context, expressSourceID string) ([]string, error)
}
