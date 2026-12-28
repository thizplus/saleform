package postgres

import (
	"encoding/json"
	"fmt"
	"log/slog"

	"line-sales-api/domain/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// backfillExpressAndGroups ย้ายข้อมูลเดิมเข้า "Express 1" และกลุ่ม LINE ที่ใช้อยู่
// ทำครั้งเดียวตอนที่ยังไม่มี Express เลย — ครั้งถัดไปข้ามทั้งหมด
func backfillExpressAndGroups(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		var count int64
		if err := tx.Unscoped().Model(&models.ExpressSource{}).Count(&count).Error; err != nil {
			return err
		}
		if count > 0 {
			return nil
		}

		source := models.ExpressSource{BaseModel: models.BaseModel{ID: uuid.New()}, Name: "Express 1", IsActive: true}
		if err := tx.Create(&source).Error; err != nil {
			return err
		}
		// รวมแถวที่ลบแล้วด้วย เพื่อไม่ให้เหลือค่าว่าง
		for _, table := range []string{"bill_uploads", "customers"} {
			if err := fillColumn(tx, table, "express_source_id", source.ID, ""); err != nil {
				return err
			}
		}

		groupID, err := currentLineGroupID(tx)
		if err != nil {
			return err
		}
		if groupID == nil {
			slog.Warn("Backfill: no single active LINE group, reps and sites left without a group")
			return nil
		}
		// กลุ่มอื่นปล่อยว่างไว้ให้แอดมินเลือก Express เอง
		if err := fillColumn(tx, "line_groups", "express_source_id", source.ID, fmt.Sprintf(" AND id = '%s'", groupID)); err != nil {
			return err
		}
		if err := fillColumn(tx, "sales_reps", "line_group_id", *groupID, " AND status <> 'pending'"); err != nil {
			return err
		}
		for _, table := range []string{"sites", "site_reports", "daily_check_ins"} {
			if err := fillColumn(tx, table, "line_group_id", *groupID, ""); err != nil {
				return err
			}
		}
		return nil
	})
}

func fillColumn(tx *gorm.DB, table, column string, id uuid.UUID, extra string) error {
	res := tx.Exec(fmt.Sprintf("UPDATE %s SET %s = ? WHERE %s IS NULL%s", table, column, column, extra), id)
	if res.Error != nil {
		return fmt.Errorf("backfill %s: %w", table, res.Error)
	}
	slog.Info("Backfilled", "table", table, "column", column, "rows", res.RowsAffected)
	return nil
}

// currentLineGroupID กลุ่มที่ตั้งให้รับสรุปอยู่ — คืน nil ถ้าไม่ได้มีกลุ่มเดียวชัดเจน (ไม่เดา)
func currentLineGroupID(tx *gorm.DB) (*uuid.UUID, error) {
	var configs []models.AppConfig
	if err := tx.Where("key = ?", "daily_summary_config").Find(&configs).Error; err != nil {
		return nil, err
	}
	if len(configs) == 0 {
		return nil, nil
	}
	var cfg struct {
		GroupID  string   `json:"groupId"`
		GroupIDs []string `json:"groupIds"`
	}
	if err := json.Unmarshal([]byte(configs[0].Value), &cfg); err != nil {
		return nil, nil
	}
	ids := cfg.GroupIDs
	if len(ids) == 0 && cfg.GroupID != "" {
		ids = []string{cfg.GroupID}
	}
	if len(ids) != 1 {
		return nil, nil
	}
	var groups []models.LineGroup
	if err := tx.Where("group_id = ?", ids[0]).Find(&groups).Error; err != nil {
		return nil, err
	}
	if len(groups) != 1 {
		return nil, nil
	}
	return &groups[0].ID, nil
}
