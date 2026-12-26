package repoimpl

import (
	"context"
	"time"

	"line-sales-api/domain/models"
	"line-sales-api/domain/repositories"
	"line-sales-api/infrastructure/postgres"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type billUploadRepository struct {
	db *gorm.DB
}

func NewBillUploadRepository(db *gorm.DB) *billUploadRepository {
	return &billUploadRepository{db: db}
}

func (r *billUploadRepository) Create(ctx context.Context, upload *models.BillUpload) error {
	return postgres.GetDB(ctx, r.db).Create(upload).Error
}

func (r *billUploadRepository) GetByID(ctx context.Context, id uuid.UUID) (*models.BillUpload, error) {
	var upload models.BillUpload
	err := postgres.GetDB(ctx, r.db).Preload("Items").First(&upload, id).Error
	return &upload, err
}

func (r *billUploadRepository) GetByDate(ctx context.Context, date time.Time) (*models.BillUpload, error) {
	var upload models.BillUpload
	err := postgres.GetDB(ctx, r.db).Preload("Items").Where("bill_date = ?", date).First(&upload).Error
	return &upload, err
}

func (r *billUploadRepository) ListByMonth(ctx context.Context, year int, month int) ([]models.BillUpload, error) {
	start := time.Date(year, time.Month(month), 1, 0, 0, 0, 0, time.UTC)
	end := start.AddDate(0, 1, 0)

	var uploads []models.BillUpload
	err := postgres.GetDB(ctx, r.db).
		Where("bill_date >= ? AND bill_date < ?", start, end).
		Order("bill_date ASC").
		Find(&uploads).Error
	return uploads, err
}

func (r *billUploadRepository) Delete(ctx context.Context, id uuid.UUID) error {
	db := postgres.GetDB(ctx, r.db)
	// ลบ items ก่อน
	db.Where("bill_upload_id = ?", id).Delete(&models.BillItem{})
	return db.Delete(&models.BillUpload{}, id).Error
}

func (r *billUploadRepository) UpdateSentAt(ctx context.Context, id uuid.UUID, sentAt time.Time) error {
	return postgres.GetDB(ctx, r.db).Model(&models.BillUpload{}).Where("id = ?", id).Update("sent_at", sentAt).Error
}

func (r *billUploadRepository) GetMTDSalesByRep(ctx context.Context, billDate time.Time) (map[string]int64, error) {
	monthStart := time.Date(billDate.Year(), billDate.Month(), 1, 0, 0, 0, 0, time.UTC)

	type result struct {
		RawCode     string
		TotalSales  int64
	}
	var results []result
	err := postgres.GetDB(ctx, r.db).
		Table("bill_items").
		Select("bill_items.raw_code, SUM(bill_items.sales_amount) as total_sales").
		Joins("JOIN bill_uploads ON bill_uploads.id = bill_items.bill_upload_id").
		// Table() ไม่กรอง soft delete ให้ — ต้องข้ามไฟล์ที่ถูกลบหรือถูกอัปโหลดทับเอง
		Where("bill_uploads.deleted_at IS NULL AND bill_items.deleted_at IS NULL").
		Where("bill_uploads.bill_date >= ? AND bill_uploads.bill_date <= ?", monthStart, billDate).
		Group("bill_items.raw_code").
		Scan(&results).Error
	if err != nil {
		return nil, err
	}

	m := make(map[string]int64, len(results))
	for _, r := range results {
		m[r.RawCode] = r.TotalSales
	}
	return m, nil
}

func (r *billUploadRepository) ListDailySalesByRep(ctx context.Context, from, to time.Time) ([]repositories.RepDailySales, error) {
	var rows []repositories.RepDailySales
	err := postgres.GetDB(ctx, r.db).
		Table("bill_items").
		Select("bill_items.raw_code, MAX(bill_items.raw_name) AS raw_name, bill_uploads.bill_date, SUM(bill_items.sales_amount) AS sales_amount, SUM(bill_items.bill_count) AS bill_count, COALESCE(SUM(bill_items.credit_note_amount), 0) AS credit_note_amount").
		Joins("JOIN bill_uploads ON bill_uploads.id = bill_items.bill_upload_id").
		// เงื่อนไขต้องตรงกับ GetMTDSalesByRep เพื่อให้ผลรวมเท่ากับ "รวมเดือน" ในข้อความ LINE
		Where("bill_uploads.deleted_at IS NULL AND bill_items.deleted_at IS NULL").
		Where("bill_uploads.bill_date >= ? AND bill_uploads.bill_date <= ?", from, to).
		Group("bill_items.raw_code, bill_uploads.bill_date").
		Order("bill_items.raw_code, bill_uploads.bill_date").
		Scan(&rows).Error
	return rows, err
}

func (r *billUploadRepository) GetUnsent(ctx context.Context, date time.Time) (*models.BillUpload, error) {
	var upload models.BillUpload
	err := postgres.GetDB(ctx, r.db).Preload("Items").
		Where("bill_date = ? AND sent_at IS NULL", date).
		First(&upload).Error
	return &upload, err
}
