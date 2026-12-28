package repositories

import (
	"context"

	"line-sales-api/domain/models"
)

type ExpressRepCodeRepository interface {
	// List รหัสของทุก Express
	List(ctx context.Context) ([]models.ExpressRepCode, error)
	// Save เพิ่มหรืออัปเดตตาม Express + รหัส
	Save(ctx context.Context, codes []models.ExpressRepCode) error
}
