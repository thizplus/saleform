# Plan: Admin ใช้ LIFF + ผูก LINE Account

## สรุปความต้องการ (ตัดสินใจแล้ว)

1. **ผูก LINE ผ่าน Dashboard** — Admin Dashboard > ผู้ใช้ระบบ > เลือก LINE user จาก pending list
2. **Admin ไม่สร้างงาน** — แค่เข้าดู + แก้ไข + assign จาก surveyor → sales
3. **แสดงเป็น "ผู้ดูแลระบบ"** ใน LIFF
4. **/reps ไม่แสดง admin** — เช็คว่า LINE user ถูกผูกกับ admin → filter ออก

---

## Flow การผูก LINE กับ Admin

```
1. Admin เปิด LIFF ครั้งแรก
   → ระบบสร้าง SalesRep (pending) ตามปกติ
   → Admin เห็นหน้า "รออนุมัติ"

2. ใน Admin Dashboard > ผู้ใช้ระบบ > แก้ไข admin user
   → Dropdown "ผูก LINE" แสดง pending SalesReps
   → Admin เลือกตัวเอง (เห็นชื่อ LINE + รูป)
   → ระบบ copy LineUserID จาก SalesRep → AdminUser
   → ลบ SalesRep record ออก (ไม่ต้องการแล้ว)

3. Admin เปิด LIFF อีกครั้ง
   → LIFF Auth เช็ค admin_users ก่อน → เจอ!
   → JWT role="admin" → เข้า admin mode
   → ไม่ต้อง check-in, เห็นทุกใบงาน, แก้ไขได้ทุกงาน
```

---

## Admin ใน LIFF ทำอะไรได้บ้าง

| ฟีเจอร์ | Sales/Surveyor | Admin |
|---------|---------------|-------|
| Check-in | ต้องทำทุกวัน | ไม่ต้อง (skip) |
| หน้าแรก (site list) | เห็นเฉพาะงานตัวเอง | เห็นทุกใบงาน |
| สร้างงานใหม่ | ได้ | ไม่ได้ (ซ่อนปุ่ม) |
| แก้ไขงาน | เฉพาะงานตัวเอง | ทุกใบงาน |
| Follow-up / บันทึก | เฉพาะงานตัวเอง | ทุกใบงาน |
| Assign งาน | ไม่ได้ | ได้ (surveyor → sales) |
| Evening Summary | ต้องทำ | ไม่ต้อง |
| My Stats | สถิติตัวเอง | แสดงเป็น "ผู้ดูแลระบบ" |

---

## ไฟล์ที่ต้องแก้

### Backend (Go)

| # | File | Action |
|---|------|--------|
| 1 | `domain/models/admin_user.go` | เพิ่ม `LineUserID` field |
| 2 | `domain/dto/admin_user.go` | เพิ่ม `LineUserID` ใน response + update request |
| 3 | `domain/repositories/admin_user_repo.go` | เพิ่ม `GetByLineUserID()` |
| 4 | `infrastructure/postgres/repoimpl/admin_user_repo.go` | implement GetByLineUserID |
| 5 | `interfaces/api/handlers/admin_user.go` | UpdateUser: ผูก LINE (copy + ลบ SalesRep) |
| 6 | `application/serviceimpl/auth_service.go` | LIFFAuth: เช็ค admin_users ก่อน |
| 7 | `domain/dto/auth.go` | เพิ่ม `IsAdmin` ใน LIFFAuthResponse |
| 8 | `interfaces/api/handlers/liff_site.go` | admin mode: เห็นทุกงาน, skip ownership |
| 9 | `interfaces/api/handlers/liff_checkin.go` | admin: checkedIn = true เสมอ |
| 10 | `application/serviceimpl/rep_service.go` | List: filter out LINE IDs ที่ผูกกับ admin |

### Admin Frontend

| # | File | Action |
|---|------|--------|
| 11 | `features/users/pages/UsersPage.tsx` | เพิ่ม dropdown "ผูก LINE" ใน edit dialog |
| 12 | `features/users/service.ts` | เพิ่ม type + API |

### LIFF Frontend

| # | File | Action |
|---|------|--------|
| 13 | `stores/auth.ts` | เพิ่ม `isAdmin` ใน RepProfile |
| 14 | `features/auth/useBootstrapAuth.ts` | admin → skip check-in |
| 15 | `features/checkin/CheckInPage.tsx` | admin → auto skip |
| 16 | `features/sites/pages/HomePage.tsx` | admin → เห็นทุกใบงาน + ซ่อนปุ่มสร้างงาน |
| 17 | `features/sites/pages/SiteDetailPage.tsx` | admin → canEdit ทุกงาน + ปุ่ม assign |
| 18 | `features/site/UpdateSitePage.tsx` | admin → แก้ไขงานคนอื่นได้ |
| 19 | `routes/AppRoutes.tsx` | อาจปรับ guard สำหรับ admin |

---

## ลำดับการทำ

| # | งาน | ขนาด |
|---|-----|------|
| 1 | Backend: AdminUser + LineUserID + GetByLineUserID | เล็ก |
| 2 | Backend: LIFF Auth เช็ค admin ก่อน + JWT admin | เล็ก |
| 3 | Backend: Admin User handler ผูก LINE + ลบ SalesRep | กลาง |
| 4 | Backend: LIFF handlers admin mode (skip ownership, skip check-in) | กลาง |
| 5 | Backend: Rep List filter out admin-linked | เล็ก |
| 6 | Admin UI: ผูก LINE dropdown ใน Users page | กลาง |
| 7 | LIFF UI: admin mode (skip check-in, เห็นทุกงาน, assign) | กลาง |

**รวม: ~2-3 วัน**
