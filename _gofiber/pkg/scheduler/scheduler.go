package scheduler

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"sync"
	"time"

	"line-sales-api/application/serviceimpl"
	"line-sales-api/domain/repositories"
	"line-sales-api/domain/services"

	"github.com/robfig/cron/v3"
)

const configKey = "daily_summary_config"

// Scheduler จัดการ cron jobs สำหรับ bill summary auto-send
type Scheduler struct {
	cron           *cron.Cron
	configRepo     repositories.AppConfigRepository
	billService    services.BillService
	billUploadRepo repositories.BillUploadRepository
	mu             sync.Mutex
	entryID        cron.EntryID
}

func New(configRepo repositories.AppConfigRepository, billService services.BillService, billUploadRepo repositories.BillUploadRepository) *Scheduler {
	loc, _ := time.LoadLocation("Asia/Bangkok")
	c := cron.New(cron.WithLocation(loc))

	return &Scheduler{
		cron:           c,
		configRepo:     configRepo,
		billService:    billService,
		billUploadRepo: billUploadRepo,
	}
}

// Start อ่าน config จาก DB แล้ว schedule job
func (s *Scheduler) Start() {
	s.Reload()
	s.cron.Start()
	slog.Info("Scheduler started")
}

// Stop หยุด scheduler
func (s *Scheduler) Stop() {
	s.cron.Stop()
	slog.Info("Scheduler stopped")
}

// Reload อ่าน config ใหม่แล้ว reschedule
func (s *Scheduler) Reload() {
	s.mu.Lock()
	defer s.mu.Unlock()

	// ลบ job เดิม
	if s.entryID != 0 {
		s.cron.Remove(s.entryID)
		s.entryID = 0
	}

	cfg := s.loadConfig()
	if cfg == nil || !cfg.Enabled || cfg.Time == "" {
		slog.Info("Bill summary auto-send disabled or not configured")
		return
	}

	groupIDs := cfg.ResolvedGroupIDs()
	if len(groupIDs) == 0 {
		slog.Info("Bill summary has no group IDs configured")
		return
	}

	// Parse time "HH:MM" → cron expression "MM HH * * *"
	var hour, minute int
	if _, err := fmt.Sscanf(cfg.Time, "%d:%d", &hour, &minute); err != nil {
		slog.Error("Invalid bill summary time format", "time", cfg.Time, "error", err)
		return
	}

	cronExpr := fmt.Sprintf("%d %d * * *", minute, hour)

	id, err := s.cron.AddFunc(cronExpr, func() {
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		defer cancel()

		loc, _ := time.LoadLocation("Asia/Bangkok")
		today := time.Now().In(loc)
		todayDate := time.Date(today.Year(), today.Month(), today.Day(), 0, 0, 0, 0, time.UTC)

		// ดึง bill upload ของวันนี้ที่ยังไม่ส่ง
		upload, err := s.billUploadRepo.GetUnsent(ctx, todayDate)
		if err != nil || upload == nil {
			slog.Info("No unsent bill upload for today, skipping auto-send")
			return
		}

		slog.Info("Auto-sending bill summary", "bill_id", upload.ID, "date", todayDate)
		if err := s.billService.SendToLINE(ctx, upload.ID); err != nil {
			slog.Error("Bill summary auto-send failed", "error", err)
		} else {
			slog.Info("Bill summary auto-sent successfully", "bill_id", upload.ID)
		}
	})
	if err != nil {
		slog.Error("Failed to schedule bill summary", "error", err, "cron", cronExpr)
		return
	}

	s.entryID = id
	slog.Info("Bill summary scheduled", "time", cfg.Time, "cron", cronExpr, "group_count", len(groupIDs))
}

func (s *Scheduler) loadConfig() *serviceimpl.DailySummaryConfig {
	ctx := context.Background()
	cfg, err := s.configRepo.Get(ctx, configKey)
	if err != nil {
		return nil
	}
	var config serviceimpl.DailySummaryConfig
	if err := json.Unmarshal([]byte(cfg.Value), &config); err != nil {
		return nil
	}
	return &config
}
