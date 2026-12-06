# ประเมิน 5 ฟีเจอร์ใหม่ — ตรวจจากโค้ดจริง

> วิเคราะห์จาก codebase จริง 2 ธ.ค. 2569

---

## 1. ระบบ Role Surveyor + Admin Assign งาน

### โค้ดปัจจุบัน
- **Admin roles**: มีแค่ 2 ระดับ `admin` กับ `viewer` (`domain/models/admin_user.go`)
- **Sales rep**: ไม่มี role ภายใน มีแค่ status `active/inactive/pending` (`domain/models/sales_rep.go`)
- **Site ownership**: มี `OwnerRepID` (UUID) ผูกกับเซลล์ 1 คน (`domain/models/site.go:34`)
- **Auth middleware**: เช็ค JWT claim `role` = `sales` หรือ `admin` หรือ `viewer` (`middleware/auth.go`)
- **Admin update site**: DTO **ไม่มี** field `OwnerRepID` — assign ให้คนอื่นไม่ได้ (`dto/site.go:264-280`)

### วิธีทำ

#### 1.1 เพิ่ม role "surveyor" ใน SalesRep
```
SalesRep model เพิ่ม: Role string  // "sales" | "surveyor"
```
- Surveyor ใช้ LIFF เปิดใบงานได้เหมือน sales
- Backend เก็บว่า report นี้สร้างโดย surveyor

#### 1.2 Admin assign งานให้ sales
```
UpdateSiteRequest เพิ่ม: OwnerRepID *uuid.UUID
```
- Admin เลือก site ที่ surveyor สร้าง → assign ให้ sales
- แค่เพิ่ม 2-3 บรรทัดใน `site_service.go` Update()
- **โค้ดที่แก้**: `dto/site.go`, `site_service.go`

#### 1.3 Filter + Bulk assign (Admin UI)
- หน้า Sites เพิ่ม filter: "สร้างโดย surveyor" + date range
- Checkbox เลือกหลายงาน → assign ให้ sales คนเดียว
- ต้องเพิ่ม bulk assign API: `POST /admin/sites/assign` body: `{ siteCodes: [...], repId: "..." }`
- **โค้ดที่แก้**: `admin_site.go` (handler), `site_service.go`, Admin `SitesPage.tsx`

### ขนาดงาน: กลาง (2-3 วัน)
- Backend role + assign: 1 วัน
- Admin UI filter + bulk assign: 1-2 วัน

---

## 2. ระบบจัดการลูกค้า (Contact Management)

### โค้ดปัจจุบัน
- **Contact model** มีแล้ว แยก table (`domain/models/contact.go`)
  - Fields: Name, Phone, ContactType, Authority, Role, IsPrimary
  - ผูกกับ Site (SiteID) — 1 site มีหลาย contact ได้
- **Contact repository** มี CRUD (`repositories/contact_repo.go`)
  - Create, GetBySiteID, GetByPhone, Delete, DeleteBySiteID
- **ปัญหา**: ไม่มี API endpoint แยกสำหรับ contact — จัดการผ่าน site update เท่านั้น (replace ทั้งชุด)
- **ไม่มี**: หน้า "รายชื่อลูกค้า" ใน Admin, ไม่มี field "รหัสลูกค้า Express"

### วิธีทำ

#### 2.1 หน้า "ลูกค้า" ใน Admin sidebar (ใหม่)
- แสดง contact ทั้งหมดจากทุก site รวมกัน
- Filter ตามชื่อ/เบอร์/ประเภท/เซลล์
- กดดูว่า contact นี้อยู่ในใบงานไหนบ้าง
- **API ใหม่**: `GET /admin/contacts?q=&type=&page=&limit=`

#### 2.2 เพิ่ม field "รหัสลูกค้า Express"
```
Contact model เพิ่ม: ExpressCustomerCode string
Site model เพิ่ม: ExpressCustomerCode string
```
- ใช้ match กับระบบ Express billing

#### 2.3 API endpoints แยกสำหรับ contact
```
GET    /admin/contacts              — รายชื่อลูกค้าทั้งหมด
GET    /admin/contacts/:id          — รายละเอียด + sites ที่เกี่ยวข้อง
PATCH  /admin/contacts/:id          — แก้ไข contact
POST   /admin/sites/:code/contacts  — เพิ่ม contact ให้ site
DELETE /admin/sites/:code/contacts/:id — ลบ contact
```

### ขนาดงาน: กลาง (2-3 วัน)
- Backend API + repository: 1 วัน
- Admin UI หน้าลูกค้า: 1-2 วัน

---

## 3. Import ข้อมูลลูกค้าจาก Excel

### โค้ดปัจจุบัน
- **Export มีแล้ว**: `GET /admin/export/sites` ใช้ `excelize/v2` (`admin_export.go`)
- **Import ไม่มี**: ไม่มี handler สำหรับ upload Excel
- **Library พร้อม**: `excelize/v2` อยู่ใน go.mod แล้ว

### วิธีทำ

#### 3.1 Upload Excel → อัพเดทรหัสลูกค้า
```
POST /admin/import/contacts
- รับไฟล์ .xlsx
- คอลัมน์: ชื่อลูกค้า, เบอร์, รหัสลูกค้า Express, ประเภท (เก่า/ใหม่)
- Match ด้วย เบอร์โทร หรือ ชื่อ
- อัพเดท ExpressCustomerCode + CustomerType
```

#### 3.2 Flow
```
Office สรุป Excel จาก Express (ลูกค้าเก่า = เคยเปิดบิล)
    ↓
Admin อัพโหลดใน Admin → ระบบ parse
    ↓
Match เบอร์/ชื่อ → อัพเดท ประเภทลูกค้า + รหัส Express
    ↓
แสดงผลลัพธ์: match กี่ราย, ไม่เจอกี่ราย, error กี่ราย
```

### ขนาดงาน: กลาง (2-3 วัน)
- Parser + handler: 1 วัน
- Match logic + error handling: 1 วัน
- Admin UI upload: 0.5 วัน

---

## 4. ระบบ Role ใน Admin Dashboard

### โค้ดปัจจุบัน
- **Admin roles ตอนนี้**: `admin` (ทำได้ทุกอย่าง) + `viewer` (ดูอย่างเดียว GET only)
- **Auth middleware** (`middleware/auth.go`):
  - `role = "admin"` → ทุก method ผ่าน
  - `role = "viewer"` → เฉพาะ GET ผ่าน
  - ไม่มี fine-grained permission (เช่น แก้งานได้แต่ลบ user ไม่ได้)

### Role ที่ลูกค้าต้องการ
| Role | สิทธิ์ |
|------|--------|
| **Admin** (น้าอร, น้าทอม) | ทุกอย่าง — จัดการ user, ตั้งค่า, อนุมัติเซลล์, assign งาน, ดูทุกรายงาน |
| **Office** (user 1, 2) | ดูรายงาน, อัพโหลดบิล Express, จัดการลูกค้า — **ไม่ได้** จัดการ user/ตั้งค่า/อนุมัติเซลล์ |
| **Sales** | LIFF — เปิด/อัปเดตงานตัวเอง |
| **Surveyor** | LIFF — เปิดงาน (admin assign ให้ sales ทีหลัง) |

### วิธีทำ

#### 4.1 สรุปสิทธิ์ทั้งระบบก่อน
```
Admin endpoints ทั้งหมด (จาก routes.go):

ดู (GET):
  /admin/sites, /admin/sites/:code
  /admin/analytics/*
  /admin/reps, /admin/groups
  /admin/check-ins/*
  /admin/options
  /admin/daily-summary
  /admin/export/sites

แก้ไข (POST/PATCH/PUT/DELETE):
  PATCH /admin/sites/:code          — แก้ไขงาน
  POST  /admin/sites/:code/notes    — เพิ่มบันทึก
  PATCH /admin/sites/:code/reports  — แก้ไข report
  PATCH /admin/reps/:id             — แก้ไข/อนุมัติเซลล์
  PUT   /admin/options              — ตั้งค่าตัวเลือก
  POST/PATCH /admin/users           — จัดการผู้ใช้
  PUT   /admin/daily-summary        — ตั้งค่าสรุปประจำวัน
```

#### 4.2 Permission matrix
| Endpoint | Admin | Office | Viewer |
|----------|-------|--------|--------|
| GET analytics/* | ✅ | ✅ | ✅ |
| GET/PATCH sites | ✅ | ✅ | ✅ (GET only) |
| POST sites/notes | ✅ | ✅ | ❌ |
| PATCH reps (อนุมัติ) | ✅ | ❌ | ❌ |
| POST/PATCH users | ✅ | ❌ | ❌ |
| PUT options | ✅ | ❌ | ❌ |
| PUT daily-summary | ✅ | ✅ | ❌ |
| POST import/* | ✅ | ✅ | ❌ |
| GET export | ✅ | ✅ | ✅ |

#### 4.3 Implementation
- เพิ่ม role `office` ใน `AdminUser.Role` validate
- ปรับ auth middleware ให้เช็ค role + endpoint
- Admin UI: ซ่อนเมนูที่ role ไม่มีสิทธิ์

### ขนาดงาน: เล็ก-กลาง (1-2 วัน)
- Backend middleware: 0.5 วัน
- Admin UI conditional menu: 0.5 วัน

---

## 5. ระบบ Activity Logs (Audit Trail)

### โค้ดปัจจุบัน
- **Logger มีแล้ว** (`pkg/logger/logger.go`) — slog + JSON format
- **Request logging** (`middleware/logger.go`) — log ทุก HTTP request (method, path, status, duration, IP)
- **Request ID** (`middleware/request_id.go`) — UUID ต่อ request
- **Action logging** กระจายในโค้ด — เช่น `logger.InfoContext(ctx, "Site created", "site_code", code)`
- **ปัญหา**: log อยู่ในไฟล์ (`logs/app.log`) ค้นหายาก, ไม่เก็บใน DB, ไม่มี UI ดูย้อนหลัง

### วิธีทำ

#### 5.1 สร้าง AuditLog model
```go
type AuditLog struct {
    BaseModel
    RequestID    string     // trace request
    UserID       string     // ใครทำ (admin email หรือ sales rep ID)
    UserRole     string     // admin / office / sales / surveyor
    Action       string     // "SITE_CREATE" / "SITE_UPDATE" / "REP_APPROVE" / ...
    EntityType   string     // "site" / "admin_user" / "sales_rep" / "contact"
    EntityID     string     // site code หรือ user UUID
    Method       string     // GET / POST / PATCH / DELETE
    Path         string     // /admin/sites/691112-26
    Changes      string     // JSON: {"status": {"old": "following", "new": "won"}}
    IPAddress    string
    Timestamp    time.Time
}
```

#### 5.2 Audit middleware
- สร้าง middleware ที่ wrap ทุก POST/PATCH/PUT/DELETE
- จับ before/after state → เก็บ changes
- เก็บลง `audit_logs` table

#### 5.3 Admin UI หน้า "ประวัติการใช้งาน"
- ตาราง: เวลา, ผู้ใช้, action, entity, changes
- Filter: ตาม user, action type, date range
- **API**: `GET /admin/audit-logs?userId=&action=&from=&to=&page=&limit=`

### ขนาดงาน: กลาง (2-3 วัน)
- Model + migration: 0.5 วัน
- Audit middleware: 1 วัน
- Admin UI: 1 วัน

---

## สรุปรวม

| # | ฟีเจอร์ | ขนาด | ลำดับแนะนำ |
|---|---------|------|-----------|
| 1 | Surveyor role + Admin assign | 2-3 วัน | 1 (ลูกค้าต้องการเร่ง) |
| 4 | Admin role system (office) | 1-2 วัน | 2 (ทำคู่กับ #1) |
| 2 | จัดการลูกค้า | 2-3 วัน | 3 |
| 5 | Activity logs | 2-3 วัน | 4 |
| 3 | Import Excel ลูกค้า | 2-3 วัน | 5 (ทำหลัง #2 เสร็จ) |

**รวม: ~10-14 วัน** (ถ้าทำทั้ง 5 ฟีเจอร์)

---

## Dependencies

```
#1 Surveyor role ← ต้องทำ #4 Role system ก่อน/คู่กัน
#3 Import Excel ← ต้องทำ #2 Customer management ก่อน (ต้องมี field รหัส Express)
#5 Activity logs ← ทำเมื่อไหร่ก็ได้ (อิสระ)
```

## สิ่งที่มีพร้อมแล้ว (ไม่ต้องทำใหม่)
- Contact model + repository + multi-contact support
- Excel export (excelize library)
- Logger + request ID middleware
- JWT auth + role checking middleware
- Site ownership (OwnerRepID) — แค่เปิดให้ admin แก้ได้
