# Plan: ปรับ Contact + ลบผู้ตัดสินใจ + Check-in ส่ง LINE

## สรุปจากลูกค้า
1. เพิ่ม **role** (บทบาท) ในผู้ติดต่อ: เจ้าของ, ช่าง, ไม่แน่ใจ
2. เพิ่มตัวเลือก **"ไม่แน่ใจ"** ใน contactType (ประเภท) และ authority (สิทธิ์)
3. **ลบ "ผู้ตัดสินใจ"** จากฟอร์มแยก → ย้ายรวมเข้า contacts (ใช้ field authority แทน)
4. ตอน **เช็คอิน** ต้องส่งข้อมูลไป **LINE group** เหมือนสร้างงานใหม่

---

## สถานะปัจจุบัน (จาก code จริง)

### Contact fields ปัจจุบัน
```
contactType: ['ผู้มุ่งหวังใหม่', 'ลูกค้าเก่า', 'ไม่พบผู้มีอำนาจตัดสินใจ']
authority:   ['มีอำนาจตัดสินใจ', 'ไม่มีอำนาจ']
role:        ไม่มี (ยังไม่มี field นี้)
```

### ผู้ตัดสินใจ (decisionMaker)
- มีใน Site model + SiteReport model
- NewReportPage: เลือกจาก ChipRow (options.decisionMakers)
- UpdateSitePage: ส่งเป็น empty string (ไม่ได้ใช้)
- Admin SiteDetailPage: แสดง + แก้ไขได้
- LINE messages: **ไม่ได้ส่ง** decisionMaker ใน message เลย

### Check-in → LINE
- ปัจจุบัน: เช็คอินแล้ว **ไม่ส่งอะไรไป LINE เลย**
- Pattern ที่ใช้: backend สร้าง `chatMessages[]` → frontend ส่งผ่าน `liff.sendMessages()`

---

## แผนปรับปรุง

### A. เพิ่ม role + ปรับ options ใน Contact

#### 1. Backend — Contact Model
**File**: `_gofiber/domain/models/contact.go`
```diff
 type Contact struct {
     BaseModel
     SiteID      uuid.UUID
     Name        string
     Phone       string
     ContactType string
     Authority   string
+    Role        string    // เจ้าของ, ช่าง, ไม่แน่ใจ
     IsPrimary   bool
 }
```

#### 2. Backend — DTOs
**File**: `_gofiber/domain/dto/site.go`
```diff
 type ContactInput struct {
     Name        string `json:"name"`
     Phone       string `json:"phone"`
     ContactType string `json:"contactType"`
     Authority   string `json:"authority"`
+    Role        string `json:"role"`
 }

 type ContactBrief struct {
     ID          string `json:"id"`
     Name        string `json:"name"`
     Phone       string `json:"phone"`
     ContactType string `json:"contactType"`
     Authority   string `json:"authority"`
+    Role        string `json:"role"`
     IsPrimary   bool   `json:"isPrimary"`
 }
```

#### 3. Backend — Service (site_service.go)
- `createContactsForSite()`: เพิ่ม `Role: c.Role` ตอนสร้าง Contact
- `contactToDTO()`: เพิ่ม `Role: c.Role` ตอนแปลงเป็น DTO

#### 4. LIFF — ContactListEditor.tsx
```diff
 const CONTACT_TYPES = ['ผู้มุ่งหวังใหม่', 'ลูกค้าเก่า', 'ไม่แน่ใจ']
-const AUTHORITY_OPTIONS = ['มีอำนาจตัดสินใจ', 'ไม่มีอำนาจ']
+const AUTHORITY_OPTIONS = ['มีอำนาจตัดสินใจ', 'ไม่มีอำนาจ', 'ไม่แน่ใจ']
+const ROLE_OPTIONS = ['เจ้าของ', 'ช่าง', 'ไม่แน่ใจ']
```
- เพิ่ม field `role` ใน ContactInput type
- เพิ่ม ChipRow สำหรับ role ใน form

#### 5. LIFF — types.ts (report-new + sites)
```diff
 export interface ContactInput {
     name: string
     phone: string
     contactType: string
     authority: string
+    role: string
 }
```

#### 6. Admin — SiteDetailPage
- แสดง `role` ในกล่องผู้ติดต่อ

---

### B. ลบ "ผู้ตัดสินใจ" จากฟอร์มแยก

> ไม่ลบ field จาก DB/Model (backward compat) — แค่ลบจาก UI

#### 1. LIFF — NewReportPage.tsx
- ลบ ChipRow "ผู้ตัดสินใจ" (decisionMakers)
- ลบ `decisionMaker` จาก FormData + defaultForm
- ไม่ส่ง `decisionMaker` ไป API (หรือส่งเป็น empty string)

#### 2. LIFF — UpdateSitePage.tsx
- ปัจจุบันส่ง decisionMaker เป็น empty string อยู่แล้ว → ไม่ต้องแก้

#### 3. Admin — SiteDetailPage
- ลบแสดง "ผู้ตัดสินใจ" จาก info grid
- ลบจาก EditDialog form

#### 4. Backend
- ไม่ลบ field จาก model/DB (ข้อมูลเก่ายังอยู่)
- Options: ลบ `decisionMakers` จาก OptionsResponse (optional, ถ้าไม่มีที่ใช้แล้ว)

---

### C. เช็คอินส่ง LINE message

#### 1. Backend — message_builder.go
เพิ่มฟังก์ชัน `BuildCheckInMessages()`:
```go
func BuildCheckInMessages(repName, licensePlate string, mileage int, selfieURL string) []map[string]any {
    // ข้อความ: "เช็คอิน: ชื่อเซลล์ | ทะเบียน กข 1234 | ไมล์ 32,500"
    // + รูปเซลฟี่ (ถ้ามี)
}
```

#### 2. Backend — checkin_service.go
- สร้าง `chatMessages` ด้วย `BuildCheckInMessages()`
- Return chatMessages ใน response

#### 3. Backend — DTO (checkin)
```diff
 type CheckInResponse struct {
     ID           string    `json:"id"`
     CheckInDate  string    `json:"checkInDate"`
     LicensePlate string    `json:"licensePlate"`
     Mileage      int       `json:"mileage"`
     SelfieURL    string    `json:"selfieUrl"`
     DailyKM      *int      `json:"dailyKm"`
     CreatedAt    time.Time `json:"createdAt"`
+    ChatMessages []map[string]any `json:"chatMessages"`
 }
```

#### 4. LIFF — CheckInPage.tsx
```diff
 // หลัง checkInMutation สำเร็จ
+const result = await checkInMutation.mutateAsync({...})
+if (result.chatMessages?.length) {
+    await sendChatMessages(result.chatMessages)
+}
 toast.success('เช็คอินสำเร็จ!')
```

#### 5. LIFF — checkin/service.ts
- Update CheckInData type ให้มี `chatMessages`

---

## ไฟล์ที่ต้องแก้ (รวม ~15 ไฟล์)

### Backend (Go)
| # | File | Action |
|---|------|--------|
| 1 | `domain/models/contact.go` | เพิ่ม `Role` field |
| 2 | `domain/dto/site.go` | เพิ่ม `Role` ใน ContactInput + ContactBrief |
| 3 | `domain/dto/checkin.go` | เพิ่ม `ChatMessages` ใน CheckInResponse |
| 4 | `application/serviceimpl/site_service.go` | map Role ตอนสร้าง/แปลง contact |
| 5 | `application/serviceimpl/message_builder.go` | เพิ่ม `BuildCheckInMessages()` |
| 6 | `application/serviceimpl/checkin_service.go` | สร้าง chatMessages + ดึง repName |

### LIFF (React)
| # | File | Action |
|---|------|--------|
| 7 | `features/report-new/types.ts` | เพิ่ม `role` ใน ContactInput |
| 8 | `features/report-new/components/ContactListEditor.tsx` | เพิ่ม role chips + ปรับ options |
| 9 | `features/report-new/pages/NewReportPage.tsx` | ลบ decisionMaker ChipRow |
| 10 | `features/checkin/CheckInPage.tsx` | ส่ง chatMessages ไป LINE |
| 11 | `features/checkin/service.ts` | เพิ่ม chatMessages ใน type |
| 12 | `features/sites/types.ts` | เพิ่ม `role` ใน ContactBrief |
| 13 | `features/sites/pages/SiteDetailPage.tsx` | แสดง role |

### Admin (React)
| # | File | Action |
|---|------|--------|
| 14 | `features/sites/service.ts` | เพิ่ม `role` ใน types |
| 15 | `features/sites/pages/SiteDetailPage.tsx` | แสดง role, ลบ decisionMaker |

---

## Build & Test

```bash
docker compose up api liff admin --build -d
```

1. LIFF: สร้างงานใหม่ → ผู้ติดต่อต้องมี role (เจ้าของ/ช่าง/ไม่แน่ใจ) + ไม่มีผู้ตัดสินใจแยก
2. LIFF: เช็คอิน → ต้องส่งข้อความ+รูปเข้ากลุ่ม LINE
3. Admin: ดู site detail → ผู้ติดต่อแสดง role + ไม่มีผู้ตัดสินใจ
