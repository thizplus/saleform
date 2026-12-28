package postgres

import (
	"encoding/json"
	"fmt"
	"log/slog"

	"line-sales-api/domain/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

const billGroupsMigratedKey = "migrated_bill_groups"

// backfillBillGroups ย้ายการตั้งค่าส่ง LINE แบบรวมมาเป็นรายกลุ่ม และจัดบิลเดิมเข้ากลุ่มที่ใช้อยู่
// ทำครั้งเดียว — จำด้วย app_configs
func backfillBillGroups(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		var done int64
		if err := tx.Model(&models.AppConfig{}).Where("key = ?", billGroupsMigratedKey).Count(&done).Error; err != nil {
			return err
		}
		if done > 0 {
			return nil
		}
		if err := moveSummaryConfigToGroups(tx); err != nil {
			return err
		}
		if err := assignBillsToCurrentGroup(tx); err != nil {
			return err
		}
		return tx.Create(&models.AppConfig{Key: billGroupsMigratedKey, Value: "true"}).Error
	})
}

// moveSummaryConfigToGroups กลุ่มที่ติ๊กรับสรุปอยู่ เปิดแจ้งเตือนและใช้เวลาส่งเดิม
func moveSummaryConfigToGroups(tx *gorm.DB) error {
	var configs []models.AppConfig
	if err := tx.Where("key = ?", "daily_summary_config").Find(&configs).Error; err != nil {
		return err
	}
	if len(configs) == 0 {
		return nil
	}
	var cfg struct {
		Enabled  bool     `json:"enabled"`
		Time     string   `json:"time"`
		GroupID  string   `json:"groupId"`
		GroupIDs []string `json:"groupIds"`
	}
	if err := json.Unmarshal([]byte(configs[0].Value), &cfg); err != nil {
		return fmt.Errorf("read daily_summary_config: %w", err)
	}
	ids := cfg.GroupIDs
	if len(ids) == 0 && cfg.GroupID != "" {
		ids = []string{cfg.GroupID}
	}
	if len(ids) == 0 {
		return nil
	}
	summaryTime := ""
	if cfg.Enabled {
		summaryTime = cfg.Time
	}
	res := tx.Model(&models.LineGroup{}).Where("group_id IN ?", ids).
		Updates(map[string]any{"notify_enabled": true, "summary_time": summaryTime})
	slog.Info("Backfilled group notifications", "rows", res.RowsAffected)
	return res.Error
}

func assignBillsToCurrentGroup(tx *gorm.DB) error {
	groupID, err := currentLineGroupID(tx)
	if err != nil {
		return err
	}
	if groupID == nil {
		slog.Warn("Backfill: no single active LINE group, existing bills left without a group")
		return nil
	}
	var group models.LineGroup
	if err := tx.First(&group, *groupID).Error; err != nil {
		return err
	}
	if group.ExpressSourceID == nil {
		slog.Warn("Backfill: current LINE group has no Express, existing bills left without a group")
		return nil
	}
	expressID := *group.ExpressSourceID

	res := tx.Exec(`UPDATE bill_items i SET line_group_id = ? FROM bill_uploads u
		WHERE u.id = i.bill_upload_id AND u.express_source_id = ? AND i.line_group_id IS NULL`, group.ID, expressID)
	if res.Error != nil {
		return fmt.Errorf("backfill bill_items: %w", res.Error)
	}
	slog.Info("Backfilled", "table", "bill_items", "rows", res.RowsAffected)

	res = tx.Exec(`INSERT INTO bill_group_sends (id, created_at, updated_at, bill_upload_id, line_group_id, sent_at)
		SELECT gen_random_uuid(), now(), now(), id, ?, sent_at FROM bill_uploads
		WHERE sent_at IS NOT NULL AND express_source_id = ?`, group.ID, expressID)
	if res.Error != nil {
		return fmt.Errorf("backfill bill_group_sends: %w", res.Error)
	}
	slog.Info("Backfilled", "table", "bill_group_sends", "rows", res.RowsAffected)

	// รหัสที่ไม่ตรงกับเซลล์ (หน้าร้าน กรณีพิเศษ ฯลฯ) ให้อยู่กลุ่มเดิมต่อ ส่วนรหัสของเซลล์ใช้กลุ่มของเซลล์
	var rows []struct {
		RawCode      string
		RawName      string
		MatchedRepID *uuid.UUID
	}
	err = tx.Raw(`SELECT DISTINCT ON (i.raw_code) i.raw_code, i.raw_name, i.matched_rep_id FROM bill_items i
		JOIN bill_uploads u ON u.id = i.bill_upload_id
		WHERE u.express_source_id = ? AND u.deleted_at IS NULL AND i.deleted_at IS NULL
		ORDER BY i.raw_code, u.bill_date DESC`, expressID).Scan(&rows).Error
	if err != nil {
		return fmt.Errorf("read bill codes: %w", err)
	}
	codes := make([]models.ExpressRepCode, 0, len(rows))
	for _, r := range rows {
		code := models.ExpressRepCode{
			BaseModel:       models.BaseModel{ID: uuid.New()},
			ExpressSourceID: expressID,
			RawCode:         r.RawCode,
			RawName:         r.RawName,
		}
		if r.MatchedRepID == nil {
			code.LineGroupID = &group.ID
		}
		codes = append(codes, code)
	}
	if len(codes) > 0 {
		if err := tx.Create(&codes).Error; err != nil {
			return fmt.Errorf("backfill express_rep_codes: %w", err)
		}
	}
	slog.Info("Backfilled", "table", "express_rep_codes", "rows", len(codes))
	return nil
}

// applyExpressConstraints สิ่งที่ AutoMigrate ทำให้ไม่ได้ — รันซ้ำได้ทุกครั้งที่เริ่มระบบ
func applyExpressConstraints(db *gorm.DB) error {
	statements := []string{
		// รหัสลูกค้าห้ามซ้ำเฉพาะใน Express เดียวกัน (มี idx_customers_express_code แล้ว)
		`DROP INDEX IF EXISTS idx_customers_code`,
		`CREATE UNIQUE INDEX IF NOT EXISTS idx_bill_uploads_express_date ON bill_uploads (express_source_id, bill_date) WHERE deleted_at IS NULL`,
		`ALTER TABLE bill_uploads ALTER COLUMN express_source_id SET NOT NULL`,
		`ALTER TABLE customers ALTER COLUMN express_source_id SET NOT NULL`,
	}
	return db.Transaction(func(tx *gorm.DB) error {
		for _, sql := range statements {
			if err := tx.Exec(sql).Error; err != nil {
				return fmt.Errorf("%s: %w", sql, err)
			}
		}
		return nil
	})
}
