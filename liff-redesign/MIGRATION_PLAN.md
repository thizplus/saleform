# LIFF Migration Plan — ปรับปรุง _liff จาก redesign

> **หลักการ**: `_liff` ใช้งานได้อยู่แล้ว (API, GPS, Upload, React Query ครบ)
> ไม่ rewrite ทั้งหมด — เอาเฉพาะ **UX improvements** จาก redesign มาใส่
> ปุ่ม OUTCOMES ใน UpdateSitePage **เป็น grid-cols-4 อยู่แล้ว** ไม่ต้องแก้

---

## เปรียบเทียบ _liff vs redesign

| ส่วน | _liff (ปัจจุบัน) | redesign (prototype) | ต่างกัน? |
|------|------------------|---------------------|----------|
| **Data layer** | React Query + API จริง | Mock store (in-memory) | _liff ดีกว่า |
| **GPS** | `navigator.geolocation` จริง | Demo spots จำลอง | _liff ดีกว่า |
| **Photo** | Compress + Upload R2 + Progress | `URL.createObjectURL` จำลอง | _liff ดีกว่า |
| **Duplicate check** | Drawer dialog, เช็คเบอร์+GPS on submit | Inline card, เช็ค GPS ทันที | redesign ดีกว่า |
| **Upload progress** | UploadProgressSheet (step-by-step) | ไม่มี | _liff ดีกว่า |
| **Idempotency** | มี (crypto.randomUUID) | ไม่มี | _liff ดีกว่า |
| **LINE messaging** | liff.sendMessages() + backend push | ไม่มี (mock) | _liff ดีกว่า |
| **Update status buttons** | `grid-cols-4` อยู่แล้ว | `grid-cols-2` (ใหญ่กว่า) | _liff ตรงตามต้องการ |

---

## สิ่งที่ต้องทำ (เฉพาะ UX improvements)

### 1. Backend — แก้ validation (ทำก่อน)

#### 1.1 เอา required ออกจาก phone
- **ไฟล์**: `_gofiber/domain/dto/site.go:7`
- ลบ `validate:"required"` จาก `CreateSiteRequest.Phone`
- เพิ่ม custom validation: ต้องมีอย่างน้อย 1 อย่าง — phone, customerName, contractorName, หรือ lat/lng
- รองรับกรณี "ยังไม่เจอใครที่หน้างาน"

#### 1.2 รับ tambon/amphoe ใน CreateSiteRequest
- `_liff` ส่ง `tambon` และ `amphoe` อยู่แล้ว (NewReportPage:182-183)
- แต่ `CreateSiteRequest` ไม่มี field `Tambon` / `Amphoe` → **เพิ่ม**
- ตรวจ service/mapper ว่าบันทึกลง DB จริงไหม

#### 1.3 เพิ่ม contact เมื่ออัปเดตงานเดิม
- เมื่อเลือก "อัปเดตงานเดิมแทน" แล้วมีเบอร์ใหม่ → เพิ่มลง contacts
- เพิ่ม `NewPhone string json:"newPhone"` ใน `CreateFollowUpRequest`

---

### 2. NewReportPage — เพิ่ม UX จาก redesign

#### 2.1 ปุ่ม "ยังไม่เจอใครที่หน้างาน"
- เพิ่ม chip "ยังไม่เจอใครที่หน้างาน" ในส่วนผู้ติดต่อ
- เมื่อเลือก → ซ่อน fields เบอร์/ชื่อ, แสดงข้อความ "ระบบใช้ GPS ตรวจงานซ้ำแทน"
- แก้ validation: ไม่บังคับเบอร์/ชื่อเมื่อเลือกตัวเลือกนี้
- **ไฟล์**: `_liff/src/features/report-new/pages/NewReportPage.tsx`

#### 2.2 ปุ่มลัดเติมสินค้า
- เพิ่มปุ่ม quick-add: `+ เหล็กเส้น`, `+ H-beam`, `+ เหล็กกล่อง` ฯลฯ เหนือ textarea หมายเหตุ
- กดแล้วต่อท้ายข้อความ
- **ไฟล์**: `_liff/src/features/report-new/pages/NewReportPage.tsx`

#### 2.3 GPS-based duplicate check ทันที
- **เดิม**: เช็คซ้ำตอน submit เท่านั้น
- **ใหม่**: เช็คทันทีที่ได้ GPS (รัศมี 150 ม.) → แสดง inline warning card
- ยังเก็บ Drawer ไว้สำหรับตอน submit ก็ได้ หรือเปลี่ยนเป็น inline card
- **ไฟล์**: `_liff/src/features/report-new/pages/NewReportPage.tsx`

#### 2.4 BottomBar ซ่อนตอนแป้นพิมพ์เปิด
- เพิ่ม `useKeyboardOpen()` hook
- ซ่อน sticky bottom bar เมื่อแป้นพิมพ์เปิด (ไม่ให้บังช่องกรอก)
- แสดง "ยังขาด..." ใน bottom bar (มีอยู่แล้วบางส่วน)
- **ไฟล์**: `_liff/src/features/report-new/pages/NewReportPage.tsx`

#### 2.5 Step indicators (optional)
- เพิ่มตัวเลข/checkmark ที่หัว section (เหมือน redesign)
- เป็น nice-to-have ไม่จำเป็นต้องทำ

---

### 3. UpdateSitePage — เพิ่ม UX

#### 3.1 ปุ่มลัดเติมข้อความ (Quick Notes)
- เพิ่มปุ่ม: `+ โทรตามแล้ว`, `+ เข้าหน้างาน`, `+ ส่งใบเสนอราคาแล้ว` ฯลฯ
- กดแล้วต่อท้าย note
- **ไฟล์**: `_liff/src/features/site/UpdateSitePage.tsx`

#### 3.2 BottomBar ซ่อนตอนแป้นพิมพ์เปิด
- เหมือน NewReportPage — ใช้ `useKeyboardOpen()` ร่วมกัน

---

### ~~4. SuccessPage — Flex Preview~~ ❌ ตัดออก

> **เหตุผล**: ระบบไม่ได้ใช้ Flex card ทั้งใบส่งลงกลุ่มแล้ว
> ข้อความส่งเป็น **text + Flex รูปภาพ carousel + location** (สร้างจาก backend `message_builder.go`)
> Code ส่ง message ดีอยู่แล้ว ไม่ต้องแก้
> ลบ TODO comment ใน SuccessPage แทน

---

### 5. RegisterPage — เพิ่ม chip select อำเภอ

#### 5.1 แทน text input ด้วย chip multi-select
- **เดิม**: พื้นที่ = text input คั่นด้วย `,` (TODO comment อยู่แล้ว line 26)
- **ใหม่**: ใช้ Chips component เลือกได้หลายอำเภอ
- ดึงรายชื่ออำเภอจาก API หรือ hardcode
- **ไฟล์**: `_liff/src/features/auth/pages/RegisterPage.tsx`

---

### 6. LoadingPage — ใช้ logo saleform

#### 6.1 ย้าย logo เข้า project
- ต้นทาง: `___LINE_DATA/Gemini_Generated_Image_nuocxhnuocxhnuoc.jpg`
- ปลายทาง: `_liff/src/assets/logo-saleform.png` (crop/convert ถ้าจำเป็น)

#### 6.2 ปรับ LoadingPage
- **เดิม**: แค่ข้อความ "UP Sales" + spinner
- **ใหม่**: logo "saleform" ตรงกลาง (120-160px) + spinner เล็กใต้ + ข้อความ
- กรณี error/slow: ปุ่ม "ลองอีกครั้ง" ใต้ logo
- **ไฟล์**: `_liff/src/features/auth/pages/LoadingPage.tsx`

---

### 7. SiteDetailPage — ปรับเล็กน้อย (optional)

#### 7.1 เพิ่มปุ่มคัดลอกเบอร์
- เพิ่ม copy button ข้างเบอร์โทร
- **ไฟล์**: `_liff/src/features/sites/pages/SiteDetailPage.tsx`

#### 7.2 แสดง tambon
- เดิมแสดงแค่ อำเภอ → เพิ่ม ตำบล ถ้ามี

---

## สิ่งที่ไม่ต้องทำ (มีอยู่แล้ว / ไม่จำเป็น)

| Item | เหตุผล |
|------|--------|
| เปลี่ยน data layer | React Query + API ดีอยู่แล้ว |
| เปลี่ยน GPS component | ใช้ของจริงอยู่แล้ว |
| เปลี่ยน PhotoPicker | มี compress + upload อยู่แล้ว |
| เปลี่ยน UploadProgressSheet | redesign ไม่มี ของเดิมดีกว่า |
| เปลี่ยน DuplicateDialog | Drawer ใช้ได้ดี (อาจปรับเป็น inline ถ้าอยาก) |
| แก้ UpdateSitePage grid | **เป็น grid-cols-4 อยู่แล้ว!** |
| เปลี่ยน Router | ใช้ react-router-dom อยู่แล้ว ถูกต้อง |
| คัดลอก shared components ทั้งหมด | ของเดิมใช้ได้ เพิ่มแค่ที่ขาด |
| Rewrite HomePage | ใช้งานได้ดี ปรับ minor ถ้าต้องการ |

---

## ลำดับการทำงาน

### Phase A: Backend (ทำก่อน ไม่งั้น "ยังไม่เจอใคร" ส่งไม่ได้)
1. แก้ CreateSiteRequest — ลบ required phone, เพิ่ม tambon/amphoe fields
2. เพิ่ม custom validation
3. เพิ่ม contact จาก follow-up

### Phase B: Frontend — เพิ่ม UX
4. LoadingPage + logo saleform
5. NewReportPage — "ยังไม่เจอใคร" + ปุ่มลัดสินค้า + BottomBar keyboard hide
6. UpdateSitePage — ปุ่มลัด quick notes + BottomBar keyboard hide
7. RegisterPage — chip select อำเภอ
~~8. SuccessPage — Flex card preview~~ ❌ ตัดออก (ไม่ใช้ Flex card ทั้งใบแล้ว)

### Phase C: Optional Polish
9. GPS-based duplicate check ทันที (ถ้ามีเวลา)
10. SiteDetailPage — copy เบอร์ + แสดง tambon
