# Multi LINE Group Support Plan

## สถานะปัจจุบัน

ระบบปัจจุบัน **รองรับแค่ 1 LINE group** สำหรับ push message

### จุดที่เป็น Single Group

| จุด | ไฟล์ | ปัญหา |
|-----|------|-------|
| Config model | `daily_summary_service.go:18-22` | `GroupID string` — เก็บได้ 1 group |
| Scheduler | `scheduler.go:25` | `entryID cron.EntryID` — 1 cron job |
| Daily Summary push | `daily_summary_service.go:398` | `PushMessage(ctx, groupID, ...)` — ส่ง 1 group |
| Admin handler | `admin_daily_summary.go:108` | `SendDailySummary(ctx, config.GroupID)` — 1 group |
| Evening Summary | `checkin_service.go` | `FindGroupIDByUser` return `Limit(1)` |
| FindGroupIDByUser | `line_event_repo.go:47-57` | `Limit(1)` คืนแค่ group ล่าสุด |
| Admin UI | `DailySummarySettingsPage.tsx` | Dropdown เลือก 1 group |

### จุดที่รองรับแล้ว

| จุด | รายละเอียด |
|-----|-----------|
| DB table `line_groups` | เก็บได้หลาย group |
| Webhook auto-capture | บันทึกทุก group ที่ bot อยู่ |
| Group listing API | `GET /admin/groups` คืนทุก group |
| Site model | `Site.GroupID` เก็บ group ที่สร้าง report — ไม่ต้องแก้ |

---

## แผนแก้ไข

### Phase 1: Backend Config รองรับหลาย Group

#### 1.1 แก้ DailySummaryConfig

```go
// daily_summary_service.go
// BEFORE
type DailySummaryConfig struct {
    Enabled bool   `json:"enabled"`
    Time    string `json:"time"`
    GroupID string `json:"groupId"`
}

// AFTER
type DailySummaryConfig struct {
    Enabled  bool     `json:"enabled"`
    Time     string   `json:"time"`
    GroupID  string   `json:"groupId"`  // backward compat — ถ้ามีค่า = group เดิม
    GroupIDs []string `json:"groupIds"` // ใหม่ — หลาย group
}

// helper method
func (c *DailySummaryConfig) ResolvedGroupIDs() []string {
    if len(c.GroupIDs) > 0 {
        return c.GroupIDs
    }
    if c.GroupID != "" {
        return []string{c.GroupID}
    }
    return nil
}
```

**Backward compatible**: config เดิมที่มี `groupId` อย่างเดียวยังทำงานได้

#### 1.2 แก้ SendDailySummary — loop หลาย group

```go
// daily_summary_service.go
// BEFORE
func (s *DailySummaryService) SendDailySummary(ctx context.Context, groupID string) error {
    // ... build messages ...
    s.lineMessenger.PushMessage(ctx, groupID, messages...)
}

// AFTER
func (s *DailySummaryService) SendDailySummary(ctx context.Context, groupIDs []string) error {
    // ... build messages (1 ครั้ง) ...
    for _, gid := range groupIDs {
        if err := s.lineMessenger.PushMessage(ctx, gid, messages...); err != nil {
            logger.WarnContext(ctx, "Failed to push daily summary",
                "group_id", gid, "error", err)
            // ไม่ return — ส่งต่อ group ถัดไป
        }
    }
}
```

#### 1.3 แก้ Scheduler — ใช้ ResolvedGroupIDs

```go
// scheduler.go
// BEFORE
groupID := cfg.GroupID
s.summaryService.SendDailySummary(ctx, groupID)

// AFTER
groupIDs := cfg.ResolvedGroupIDs()
s.summaryService.SendDailySummary(ctx, groupIDs)
```

Scheduler ยังเป็น 1 cron job (เวลาเดียวกัน) แต่ส่งหลาย group — ไม่ต้องซับซ้อน

#### 1.4 แก้ Admin Handler

```go
// admin_daily_summary.go — TestSend
// BEFORE
h.summaryService.SendDailySummary(ctx, config.GroupID)

// AFTER
groupIDs := config.ResolvedGroupIDs()
if len(groupIDs) == 0 {
    return error("ยังไม่ได้ตั้งค่า group ID")
}
h.summaryService.SendDailySummary(ctx, groupIDs)
```

---

### Phase 2: Evening Summary ส่งหลาย Group

#### 2.1 เพิ่ม FindAllGroupIDsByUser ใน repo

```go
// line_event_repo.go
// เพิ่ม method ใหม่ — ไม่แก้ของเดิม
func (r *lineEventRepository) FindAllGroupIDsByUser(ctx context.Context, lineUserID string) ([]string, error) {
    var groupIDs []string
    err := postgres.GetDB(ctx, r.db).
        Model(&models.LineEvent{}).
        Select("DISTINCT group_id").
        Where("user_id = ? AND group_id != '' AND group_id LIKE 'C%'", lineUserID).
        Scan(&groupIDs).Error
    return groupIDs, err
}
```

#### 2.2 เพิ่ม interface ใน repository

```go
// domain/repositories/line_event_repo.go
type LineEventRepository interface {
    // ... existing ...
    FindGroupIDByUser(ctx context.Context, lineUserID string) (string, error)
    FindAllGroupIDsByUser(ctx context.Context, lineUserID string) ([]string, error) // ใหม่
}
```

#### 2.3 แก้ checkin_service.go — loop push หลาย group

```go
// checkin_service.go — EveningSummary()
// BEFORE
groupID, err := s.lineEventRepo.FindGroupIDByUser(ctx, rep.LineUserID)
s.lineMessenger.PushMessage(ctx, groupID, msgs...)

// AFTER
groupIDs, err := s.lineEventRepo.FindAllGroupIDsByUser(ctx, rep.LineUserID)
if err == nil {
    for _, gid := range groupIDs {
        if err := s.lineMessenger.PushMessage(ctx, gid, msgs...); err != nil {
            logger.WarnContext(ctx, "Failed to push evening summary",
                "group_id", gid, "error", err)
        }
    }
}
```

---

### Phase 3: Admin UI — Multi-Select Group

#### 3.1 แก้ DailySummarySettingsPage.tsx

```
BEFORE: Dropdown เลือก 1 group (groupId: string)
AFTER:  Checkbox list / Multi-select (groupIds: string[])
```

- ใช้ shadcn `Checkbox` list แทน `Select` dropdown
- แสดง group name + group ID
- ปุ่ม "เลือกทั้งหมด" / "ไม่เลือก"
- Save ส่ง `groupIds: [...]` แทน `groupId: "..."`

#### 3.2 API Contract (backward compatible)

```json
// GET /admin/daily-summary response
{
  "enabled": true,
  "time": "18:00",
  "groupId": "C1234...",
  "groupIds": ["C1234...", "C5678..."]
}

// PUT /admin/daily-summary request
{
  "enabled": true,
  "time": "18:00",
  "groupIds": ["C1234...", "C5678..."]
}
```

---

### Phase 4 (Optional): Site Report ส่งหลาย Group

ปัจจุบัน site report ส่งเข้า **group ที่ sale เปิด LIFF** ซึ่งเป็น behavior ที่ถูกต้องแล้ว
(sale อยู่ group ไหน ก็ส่งเข้า group นั้น)

ถ้าต้องการ **broadcast report ไปทุก group** ด้วย:

```go
// site_service.go — CreateSiteReport()
// เพิ่ม: หลังส่ง group หลักแล้ว broadcast ไป group อื่นด้วย
groupIDs, _ := s.lineEventRepo.FindAllGroupIDsByUser(ctx, rep.LineUserID)
for _, gid := range groupIDs {
    if gid != resolvedGroupID { // ข้าม group ที่ส่งไปแล้ว
        s.pushMessagesGrouped(ctx, gid, messages)
    }
}
```

**คำแนะนำ**: ไม่จำเป็นต้องทำ phase นี้ เว้นแต่ลูกค้าต้องการ broadcast

---

## ลำดับการทำ

| ลำดับ | Phase | ความยาก | ผลกระทบ |
|-------|-------|---------|---------|
| 1 | Backend Config + Scheduler | ง่าย | Daily summary ส่งได้หลาย group |
| 2 | Evening Summary หลาย group | ง่าย | สรุปงานส่งทุก group ที่ sale อยู่ |
| 3 | Admin UI multi-select | ปานกลาง | แอดมินเลือกได้หลาย group |
| 4 | Site Report broadcast | ง่าย (optional) | Report ส่งทุก group |

**แนะนำ**: ทำ Phase 1 → 3 → 2 (UI ก่อนเพื่อให้ admin ตั้งค่าได้ แล้วค่อยทำ evening summary)

---

## Migration / Backward Compatibility

- Config เดิม `{ groupId: "C..." }` ยังทำงานผ่าน `ResolvedGroupIDs()` helper
- ไม่ต้อง migrate DB — ใช้ JSON config เดิมใน `app_configs` table
- Admin UI บันทึกใหม่จะส่ง `groupIds: [...]` แทน
- `FindGroupIDByUser` (Limit 1) ยังอยู่ — ไม่ลบ เผื่อที่อื่นใช้
