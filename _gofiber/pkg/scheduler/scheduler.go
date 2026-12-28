package scheduler

import (
	"context"
	"log/slog"
	"time"

	"line-sales-api/domain/services"

	"github.com/robfig/cron/v3"
)

const sendTimeout = 5 * time.Minute

// Scheduler เช็คทุกนาทีว่ามีกลุ่มไหนถึงเวลาส่งสรุปบิล
type Scheduler struct {
	cron        *cron.Cron
	billService services.BillService
}

func New(billService services.BillService) *Scheduler {
	loc, _ := time.LoadLocation("Asia/Bangkok")
	return &Scheduler{cron: cron.New(cron.WithLocation(loc)), billService: billService}
}

func (s *Scheduler) Start() error {
	_, err := s.cron.AddFunc("* * * * *", func() {
		ctx, cancel := context.WithTimeout(context.Background(), sendTimeout)
		defer cancel()
		s.billService.SendDue(ctx, time.Now())
	})
	if err != nil {
		return err
	}
	s.cron.Start()
	slog.Info("Scheduler started")
	return nil
}

func (s *Scheduler) Stop() {
	s.cron.Stop()
	slog.Info("Scheduler stopped")
}
