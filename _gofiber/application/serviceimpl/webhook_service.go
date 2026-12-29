package serviceimpl

import (
	"context"
	"errors"
	"time"

	"line-sales-api/domain/models"
	"line-sales-api/domain/ports"
	"line-sales-api/domain/repositories"
	"line-sales-api/domain/services"
	"line-sales-api/domain/webhook"
	"line-sales-api/pkg/config"
	"line-sales-api/pkg/logger"

	"github.com/google/uuid"
)

type webhookServiceImpl struct {
	cfg           config.LINEConfig
	lineEventRepo repositories.LineEventRepository
	lineGroupRepo repositories.LineGroupRepository
	salesRepRepo  repositories.SalesRepRepository
	groupService  services.GroupService
	lineMessenger ports.LineMessenger
}

func NewWebhookService(
	cfg config.LINEConfig,
	lineEventRepo repositories.LineEventRepository,
	lineGroupRepo repositories.LineGroupRepository,
	salesRepRepo repositories.SalesRepRepository,
	groupService services.GroupService,
	lineMessenger ports.LineMessenger,
) *webhookServiceImpl {
	return &webhookServiceImpl{
		cfg:           cfg,
		lineEventRepo: lineEventRepo,
		lineGroupRepo: lineGroupRepo,
		salesRepRepo:  salesRepRepo,
		groupService:  groupService,
		lineMessenger: lineMessenger,
	}
}

func (s *webhookServiceImpl) HandleEvent(ctx context.Context, body []byte, signature string) error {
	// 1. Verify signature
	if !webhook.VerifySignature(s.cfg.ChannelSecret, body, signature) {
		logger.WarnContext(ctx, "Invalid LINE webhook signature")
		return errors.New("invalid signature")
	}

	// 2. Parse events
	events, err := webhook.ParseEvents(body)
	if err != nil {
		logger.ErrorContext(ctx, "Failed to parse webhook events", "error", err)
		return err
	}

	// 3. Store each event
	for i := range events {
		event := &events[i]
		logger.InfoContext(ctx, "Received LINE event",
			"event_type", event.EventType,
			"message_type", event.MessageType,
			"user_id", event.UserID,
			"group_id", event.GroupID,
			"message_id", event.MessageID,
		)

		if err := s.lineEventRepo.Create(ctx, event); err != nil {
			logger.ErrorContext(ctx, "Failed to store LINE event", "error", err)
			// Continue processing other events
			continue
		}

		// เก็บ group ทุกครั้งที่ได้ event จากกลุ่ม (ไม่ใช่แค่ join)
		if event.GroupID != "" {
			s.syncGroup(ctx, event.GroupID, event.EventType)
		}
	}

	// ไม่ให้ LINE รอ: ต้องตอบ webhook เร็ว
	if userIDs := webhook.ParseChangedMembers(body); len(userIDs) > 0 {
		go s.syncMembers(context.WithoutCancel(ctx), userIDs)
	}

	return nil
}

const (
	// memberSyncDelay รอให้ LINE อัปเดตรายชื่อสมาชิกก่อนถามกลับ
	memberSyncDelay   = 3 * time.Second
	memberSyncTimeout = time.Minute
)

// syncMembers มีคนเข้าหรือออกจากกลุ่ม → ย้ายกลุ่มของเซลล์คนนั้นตาม LINE
func (s *webhookServiceImpl) syncMembers(ctx context.Context, userIDs []string) {
	defer func() {
		if r := recover(); r != nil {
			logger.ErrorContext(ctx, "Panic while syncing group members", "error", r)
		}
	}()
	time.Sleep(memberSyncDelay)
	ctx, cancel := context.WithTimeout(ctx, memberSyncTimeout)
	defer cancel()
	if _, err := s.groupService.SyncMembers(ctx, userIDs); err != nil {
		logger.ErrorContext(ctx, "Failed to sync group members", "error", err)
	}
}

// groupRefreshInterval ดึงชื่อกลุ่มและจำนวนสมาชิกใหม่อย่างมากวันละครั้งต่อกลุ่ม
const groupRefreshInterval = 24 * time.Hour

// syncGroup ให้ข้อมูลกลุ่มตรงกับ LINE: เพิ่มกลุ่มใหม่, กู้กลุ่มที่ลบเมื่อเชิญบอทกลับ, จำว่าบอทออกแล้ว
func (s *webhookServiceImpl) syncGroup(ctx context.Context, groupID, eventType string) {
	group, err := s.lineGroupRepo.FindByGroupID(ctx, groupID)
	if err != nil {
		logger.ErrorContext(ctx, "Failed to find line group", "error", err, "group_id", groupID)
		return
	}
	now := time.Now()

	if eventType == "leave" {
		if group == nil || group.DeletedAt.Valid {
			return
		}
		group.LeftAt = &now
		s.saveGroup(ctx, group)
		return
	}

	if group == nil {
		s.createGroup(ctx, groupID, now, eventType)
		return
	}

	joined := eventType == "join"
	if group.DeletedAt.Valid {
		// แอดมินลบไว้แล้วบอทยังอยู่ในกลุ่ม → ไม่เพิ่มกลับเอง จนกว่าจะเชิญบอทเข้าใหม่
		if !joined {
			return
		}
		if err := s.lineGroupRepo.Restore(ctx, group.ID); err != nil {
			logger.ErrorContext(ctx, "Failed to restore line group", "error", err, "group_id", groupID)
			return
		}
		group.DeletedAt.Valid = false
	}

	stale := group.GroupName == "" || now.Sub(group.UpdatedAt) > groupRefreshInterval
	if !joined && group.LeftAt == nil && !stale {
		return
	}
	if joined {
		group.BotJoinedAt = &now
	}
	// ได้รับ event จากกลุ่ม = บอทอยู่ในกลุ่ม
	group.LeftAt = nil
	s.refreshGroup(ctx, group)
	s.saveGroup(ctx, group)
}

func (s *webhookServiceImpl) createGroup(ctx context.Context, groupID string, now time.Time, eventType string) {
	group := &models.LineGroup{
		BaseModel: models.BaseModel{ID: uuid.New()},
		GroupID:   groupID,
	}
	if eventType == "join" {
		group.BotJoinedAt = &now
	}
	s.refreshGroup(ctx, group)

	if err := s.lineGroupRepo.Create(ctx, group); err != nil {
		logger.ErrorContext(ctx, "Failed to create line group", "error", err, "group_id", groupID)
		return
	}
	logger.InfoContext(ctx, "LINE group created", "group_id", groupID, "group_name", group.GroupName)
}

func (s *webhookServiceImpl) refreshGroup(ctx context.Context, group *models.LineGroup) {
	if s.lineMessenger == nil {
		return
	}
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	if err := refreshLineGroup(ctx, s.lineMessenger, group); err != nil {
		logger.WarnContext(ctx, "Failed to refresh line group", "group_id", group.GroupID, "error", err)
	}
}

func (s *webhookServiceImpl) saveGroup(ctx context.Context, group *models.LineGroup) {
	if err := s.lineGroupRepo.Update(ctx, group); err != nil {
		logger.WarnContext(ctx, "Failed to update line group", "group_id", group.GroupID, "error", err)
	}
}
