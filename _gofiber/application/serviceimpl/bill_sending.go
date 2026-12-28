package serviceimpl

import (
	"context"
	"errors"
	"fmt"
	"time"

	"line-sales-api/domain/dto"
	"line-sales-api/domain/models"
	"line-sales-api/domain/ports"
	"line-sales-api/pkg/logger"

	"github.com/google/uuid"
)

func (s *billServiceImpl) SendToLINE(ctx context.Context, id uuid.UUID, groupID *uuid.UUID) (*dto.BillSendResult, error) {
	upload, err := s.billRepo.GetByID(ctx, id)
	if err != nil {
		return nil, errors.New("ไม่พบข้อมูลบิล")
	}
	groups, err := s.groupsInBill(ctx, upload)
	if err != nil {
		return nil, err
	}

	var targets []models.LineGroup
	for _, g := range groups {
		if groupID != nil && g.ID == *groupID || groupID == nil && g.NotifyEnabled {
			targets = append(targets, g)
		}
	}
	if len(targets) == 0 {
		if groupID != nil {
			return nil, errors.New("ไฟล์นี้ไม่มียอดของกลุ่มนี้")
		}
		return nil, errors.New("ยังไม่มีกลุ่มที่เปิดแจ้งเตือน — เปิดได้ที่เมนูกลุ่ม LINE")
	}

	result := &dto.BillSendResult{Sent: []string{}, Failed: []string{}}
	var lastErr error
	for i := range targets {
		if err := s.sendToGroup(ctx, upload, &targets[i]); err != nil {
			lastErr = err
			result.Failed = append(result.Failed, groupDisplayName(&targets[i]))
			continue
		}
		result.Sent = append(result.Sent, groupDisplayName(&targets[i]))
	}
	if len(result.Sent) == 0 {
		return nil, billSendError(lastErr)
	}
	s.markSentIfComplete(ctx, upload, groups)
	return result, nil
}

// SendDue กลุ่มหนึ่งส่งไม่ผ่านต้องไม่กระทบกลุ่มอื่น จึงแค่ log แล้วทำต่อ
func (s *billServiceImpl) SendDue(ctx context.Context, now time.Time) {
	loc, _ := time.LoadLocation("Asia/Bangkok")
	clock := now.In(loc).Format("15:04")

	groups, err := s.groupRepo.List(ctx)
	if err != nil {
		logger.ErrorContext(ctx, "Bill auto-send: cannot list groups", "error", err)
		return
	}
	for i := range groups {
		g := &groups[i]
		if g.SummaryTime != clock || !g.NotifyEnabled || g.LeftAt != nil || g.ExpressSourceID == nil {
			continue
		}
		if err := s.sendTodayToGroup(ctx, g, bangkokDate(now)); err != nil {
			logger.ErrorContext(ctx, "Bill auto-send failed", "group", groupDisplayName(g), "error", err)
		}
	}
}

func (s *billServiceImpl) sendTodayToGroup(ctx context.Context, group *models.LineGroup, date time.Time) error {
	upload, err := s.billRepo.FindByDate(ctx, *group.ExpressSourceID, date)
	if err != nil {
		return err
	}
	if upload == nil {
		logger.InfoContext(ctx, "Bill auto-send skipped: no file for today", "group", groupDisplayName(group))
		return nil
	}
	sentAt, err := s.billRepo.ListGroupSends(ctx, upload.ID)
	if err != nil {
		return err
	}
	if _, sent := sentAt[group.ID]; sent || len(billForGroup(upload, &group.ID).Items) == 0 {
		logger.InfoContext(ctx, "Bill auto-send skipped: already sent or nothing for this group", "group", groupDisplayName(group))
		return nil
	}
	if err := s.sendToGroup(ctx, upload, group); err != nil {
		return err
	}
	groups, err := s.groupsInBill(ctx, upload)
	if err != nil {
		return err
	}
	s.markSentIfComplete(ctx, upload, groups)
	return nil
}

// sendToGroup ส่งเฉพาะยอดของกลุ่มนี้ และจำว่าส่งแล้ว
func (s *billServiceImpl) sendToGroup(ctx context.Context, upload *models.BillUpload, group *models.LineGroup) error {
	if s.lineMessenger == nil {
		return errors.New("LINE messenger not configured")
	}
	message := s.buildBillMessage(ctx, billForGroup(upload, &group.ID))
	if err := s.lineMessenger.PushMessage(ctx, group.GroupID, message); err != nil {
		logger.WarnContext(ctx, "Failed to push bill summary", "group", groupDisplayName(group), "error", err)
		return err
	}
	if err := s.billRepo.MarkGroupSent(ctx, upload.ID, group.ID, time.Now()); err != nil {
		// ข้อความไปแล้ว — ห้ามรายงานว่าส่งไม่สำเร็จ ไม่งั้นแอดมินจะส่งซ้ำ
		logger.ErrorContext(ctx, "Bill summary sent but not recorded", "bill_id", upload.ID, "error", err)
	}
	logger.InfoContext(ctx, "Bill summary sent to LINE", "bill_id", upload.ID, "group", groupDisplayName(group))
	return nil
}

// markSentIfComplete ถือว่าไฟล์นี้ส่งแล้วเมื่อทุกกลุ่มที่เปิดแจ้งเตือนได้รับครบ
func (s *billServiceImpl) markSentIfComplete(ctx context.Context, upload *models.BillUpload, groups []models.LineGroup) {
	sentAt, err := s.billRepo.ListGroupSends(ctx, upload.ID)
	if err != nil {
		logger.WarnContext(ctx, "Cannot check bill send status", "error", err)
		return
	}
	for _, g := range groups {
		if _, sent := sentAt[g.ID]; !sent && g.NotifyEnabled && g.LeftAt == nil {
			return
		}
	}
	if err := s.billRepo.UpdateSentAt(ctx, upload.ID, time.Now()); err != nil {
		logger.WarnContext(ctx, "Cannot update bill send status", "error", err)
	}
}

// billSendError แปลง error จาก LINE เป็นข้อความที่แอดมินแก้ปัญหาต่อได้
func billSendError(err error) error {
	if errors.Is(err, ports.ErrLineQuotaExceeded) {
		return fmt.Errorf("โควตาข้อความ LINE ของเดือนนี้เต็มแล้ว — กด \"คัดลอกข้อความ\" แล้วส่งเข้ากลุ่มเองได้")
	}
	return fmt.Errorf("ส่งไม่สำเร็จ — ตรวจสอบว่า Bot อยู่ในกลุ่มหรือไม่")
}

// notifyBillUploaded แจ้งว่าอัปโหลดบิลแล้ว เฉพาะกลุ่มที่มียอดในไฟล์และเปิดแจ้งเตือน
func (s *billServiceImpl) notifyBillUploaded(ctx context.Context, upload *models.BillUpload, skipGroupIDs []string) {
	if s.lineMessenger == nil {
		return
	}
	groups, err := s.groupsInBill(ctx, upload)
	if err != nil {
		logger.WarnContext(ctx, "Cannot notify bill upload", "error", err)
		return
	}
	skip := make(map[string]bool, len(skipGroupIDs))
	for _, id := range skipGroupIDs {
		skip[id] = true
	}
	msg := map[string]any{
		"type": "text",
		"text": fmt.Sprintf("📋 อัพโหลดบิลประจำวันเรียบร้อยแล้ว\n📁 ไฟล์: %s\n📅 ประจำวันที่ %s", upload.FileName, thaiShortDate(upload.BillDate)),
	}
	for _, g := range groups {
		if !g.NotifyEnabled || g.LeftAt != nil || skip[g.ID.String()] {
			continue
		}
		if err := s.lineMessenger.PushMessage(ctx, g.GroupID, msg); err != nil {
			logger.WarnContext(ctx, "Failed to notify bill upload", "group", groupDisplayName(&g), "error", err)
		}
	}
}
