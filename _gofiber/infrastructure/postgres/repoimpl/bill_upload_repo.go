package repoimpl

import (
	"context"
	"time"

	"line-sales-api/domain/models"
	"line-sales-api/domain/repositories"
	"line-sales-api/infrastructure/postgres"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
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

func (r *billUploadRepository) FindByDate(ctx context.Context, expressID uuid.UUID, date time.Time) (*models.BillUpload, error) {
	var uploads []models.BillUpload
	err := postgres.GetDB(ctx, r.db).Preload("Items").
		Where("express_source_id = ? AND bill_date = ?", expressID, date).
		Limit(1).Find(&uploads).Error
	if err != nil || len(uploads) == 0 {
		return nil, err
	}
	return &uploads[0], nil
}

func (r *billUploadRepository) LastGroupsByCode(ctx context.Context, expressID uuid.UUID, date time.Time) (map[string]uuid.UUID, error) {
	db := postgres.GetDB(ctx, r.db)
	latest := db.Unscoped().Model(&models.BillUpload{}).Select("id").
		Where("express_source_id = ? AND bill_date = ?", expressID, date).
		Order("created_at DESC").Limit(1)

	var items []models.BillItem
	err := db.Unscoped().Select("raw_code, line_group_id").
		Where("bill_upload_id = (?) AND line_group_id IS NOT NULL", latest).
		Find(&items).Error
	if err != nil {
		return nil, err
	}
	groups := make(map[string]uuid.UUID, len(items))
	for _, item := range items {
		groups[item.RawCode] = *item.LineGroupID
	}
	return groups, nil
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
	if err := db.Where("bill_upload_id = ?", id).Delete(&models.BillItem{}).Error; err != nil {
		return err
	}
	return db.Delete(&models.BillUpload{}, id).Error
}

func (r *billUploadRepository) UpdateSentAt(ctx context.Context, id uuid.UUID, sentAt time.Time) error {
	return postgres.GetDB(ctx, r.db).Model(&models.BillUpload{}).Where("id = ?", id).Update("sent_at", sentAt).Error
}

func (r *billUploadRepository) GetMTDSalesByRep(ctx context.Context, expressID uuid.UUID, billDate time.Time) (map[string]int64, error) {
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
		Where("bill_uploads.express_source_id = ?", expressID).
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

func (r *billUploadRepository) ListDailySalesByRep(ctx context.Context, expressID uuid.UUID, groupID *uuid.UUID, from, to time.Time) ([]repositories.RepDailySales, error) {
	query := postgres.GetDB(ctx, r.db).
		Table("bill_items").
		Select("bill_items.raw_code, MAX(bill_items.raw_name) AS raw_name, bill_uploads.bill_date, SUM(bill_items.sales_amount) AS sales_amount, SUM(bill_items.bill_count) AS bill_count, COALESCE(SUM(bill_items.credit_note_amount), 0) AS credit_note_amount").
		Joins("JOIN bill_uploads ON bill_uploads.id = bill_items.bill_upload_id").
		// เงื่อนไขต้องตรงกับ GetMTDSalesByRep เพื่อให้ผลรวมเท่ากับ "รวมเดือน" ในข้อความ LINE
		Where("bill_uploads.deleted_at IS NULL AND bill_items.deleted_at IS NULL").
		Where("bill_uploads.express_source_id = ?", expressID).
		Where("bill_uploads.bill_date >= ? AND bill_uploads.bill_date <= ?", from, to)
	if groupID != nil {
		query = query.Where("bill_items.line_group_id = ?", *groupID)
	}

	var rows []repositories.RepDailySales
	err := query.Group("bill_items.raw_code, bill_uploads.bill_date").
		Order("bill_items.raw_code, bill_uploads.bill_date").
		Scan(&rows).Error
	return rows, err
}

func (r *billUploadRepository) MarkGroupSent(ctx context.Context, uploadID, groupID uuid.UUID, sentAt time.Time) error {
	send := models.BillGroupSend{
		BaseModel:    models.BaseModel{ID: uuid.New()},
		BillUploadID: uploadID,
		LineGroupID:  groupID,
		SentAt:       sentAt,
	}
	return postgres.GetDB(ctx, r.db).
		Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "bill_upload_id"}, {Name: "line_group_id"}},
			DoUpdates: clause.AssignmentColumns([]string{"sent_at", "updated_at"}),
		}).
		Create(&send).Error
}

func (r *billUploadRepository) ListGroupSends(ctx context.Context, uploadID uuid.UUID) (map[uuid.UUID]time.Time, error) {
	var sends []models.BillGroupSend
	if err := postgres.GetDB(ctx, r.db).Where("bill_upload_id = ?", uploadID).Find(&sends).Error; err != nil {
		return nil, err
	}
	sentAt := make(map[uuid.UUID]time.Time, len(sends))
	for _, s := range sends {
		sentAt[s.LineGroupID] = s.SentAt
	}
	return sentAt, nil
}
