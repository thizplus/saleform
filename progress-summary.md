# Progress Summary — 20 ต.ค. 2569

## สิ่งที่ทำเสร็จวันนี้

### 1. Code Review Fix (17 issues)
ตรวจสอบ rcm.txt จาก reviewer → ยืนยัน 17/20 ข้อเป็นจริง → แก้ทั้งหมด

| กลุ่ม | สิ่งที่แก้ |
|-------|-----------|
| **ด่วน** | Register route fix, GetByEmail nil pointer, upload limit 6, expectedOrderDate รับ text, idempotency wired |
| **สำคัญ** | closed_at on admin status change, timezone Bangkok ทั้งระบบ, week bucket, isMine in duplicate check, cache invalidation, Thai error messages |
| **ปรับปรุง** | Auth middleware check DB status, photo ownership, overdue filter by rep, area visits date range, RepResponse createdAt, retry LINE send |

### 2. ผู้ติดต่อหลายคน (Client Request)
- Contact model: เพิ่ม name, contactType (ผู้มุ่งหวังใหม่/ลูกค้าเก่า/ไม่พบผู้มีอำนาจ), authority (มีอำนาจ/ไม่มีอำนาจ)
- LIFF NewReportPage: แยก "ข้อมูลหน้างาน" (ชื่องาน+อำเภอ) ออกจาก "ผู้ติดต่อ" (ContactListEditor)
- LIFF UpdateSitePage: pre-fill contacts → แก้ไข/เพิ่ม/ลบ → ส่งพร้อม follow-up
- Admin SiteDetailPage: แสดงผู้ติดต่อพร้อม ประเภท + สิทธิ์
- ชื่อช่าง ลบออกจาก site info → เป็นผู้ติดต่อคนหนึ่งแทน
- Seed mock data: บาง site มี 1 คน, บาง site มี 2-3 คน พร้อมข้อมูลครบ

### 3. Daily Check-in (Client Request)
- LIFF: CheckInPage (ทะเบียน pre-fill + ไมล์ + เซลฟี่) → gate ก่อนเข้าแอป
- Backend: DailyCheckIn model + คำนวณ dailyKM อัตโนมัติ + ป้องกันเช็คอินซ้ำ
- Admin: CheckInsPage 2 tabs
  - Tab 1 "Log": date picker, ตารางเช็คอิน, KPI (เช็คอินแล้ว/ยังไม่), รายชื่อที่ยังไม่เช็คอิน
  - Tab 2 "สรุประยะทาง": เลือก สัปดาห์/เดือน/ปี, ตาราง ranked by km
- Seed mock check-in data ย้อนหลัง 3 วัน สำหรับ 2 reps

---

## Commits วันนี้

| Commit | รายละเอียด |
|--------|-----------|
| `54337aa` | Fix 17 issues from code review |
| `ad54f56` | Multi-contact per site |
| `535f9dc` | Daily check-in: LIFF + Backend |
| `efa3116` | Admin check-in dashboard |
| `7b5447d` | Fix contact form layout |
| `c73f11e` | Show contact type/authority labels |
| `993c19c` | Simplify site info (remove ชื่อช่าง) |
| `58026ca` | UpdateSitePage: contacts editor |

---

## สิ่งที่ยังไม่ได้ทำ (ทำต่อพรุ่งนี้)

### Admin หน้าที่ยังเป็นแบบเก่า
- หน้างาน (Sites) — ยังไม่ได้ยกดีไซน์ใหม่
- ต้องติดตาม (Follow-ups) — ยังเป็นแบบเก่า
- ตั้งค่า (Options) — ยังเป็นแบบเก่า
- ผู้ใช้ (Users) — ยังเป็นแบบเก่า
- หน้ารายบุคคล — ยังไม่ได้ยก

### LIFF เพิ่มเติม
- สถิติเช็คอินตัวเอง (optional) — เพิ่มในหน้า MyStats
- หน้า SiteDetailSheet — อาจเพิ่มปุ่มแก้ไข contacts ตรงนี้ด้วย

### ไฟล์ที่ยังไม่ได้ใช้
- `admin-redesign/` — design reference สำหรับหน้าที่ยังเป็นแบบเก่า
- `liff-redesign/` — design reference สำหรับ LIFF
- `seed/` — seed data scripts

---

## APIs ทั้งหมดที่มี (65 handlers)

### LIFF (ต้อง JWT role=sales)
| Method | Route | หน้าที่ |
|--------|-------|--------|
| POST | /liff/auth | Login + Register (รวมใน endpoint เดียว) |
| GET | /liff/options | ตัวเลือก dropdown |
| GET | /liff/me/stats | สถิติผลงานของฉัน |
| GET | /liff/sites | รายการงาน |
| GET | /liff/sites/check-duplicate | ตรวจงานซ้ำ |
| GET | /liff/sites/:code | รายละเอียดงาน (+ contacts) |
| POST | /liff/sites | สร้างงานใหม่ (+ contacts[]) |
| POST | /liff/sites/:code/follow-ups | อัปเดตงาน (+ contacts[]) |
| POST | /liff/uploads | อัปโหลดรูป |
| GET | /liff/check-in/status | เช็ควันนี้เช็คอินแล้วหรือยัง |
| POST | /liff/check-in | เช็คอินประจำวัน |

### Admin (ต้อง JWT role=admin)
| Method | Route | หน้าที่ |
|--------|-------|--------|
| POST | /admin/auth | Login |
| GET | /admin/sites | รายการงาน |
| GET | /admin/sites/:code | รายละเอียดงาน (+ contacts) |
| PATCH | /admin/sites/:code | แก้ไขงาน (+ contacts[]) |
| GET | /admin/reps | รายการเซลล์ |
| PATCH | /admin/reps/:id | แก้ไขเซลล์ |
| GET/PUT | /admin/options | ตั้งค่าตัวเลือก |
| GET/POST/PATCH | /admin/users | จัดการผู้ใช้ระบบ |
| GET | /admin/export/sites | Export Excel |
| GET | /admin/analytics/* | Summary, ByRep, Trend, ByArea, LostReasons, Activity |
| GET | /admin/check-ins | Log เช็คอินตามวัน |
| GET | /admin/check-ins/summary | สรุประยะทางทีม |
| GET | /admin/check-ins/summary/:repId | สรุประยะทางรายคน |
