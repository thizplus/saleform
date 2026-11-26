# แผนแก้ไขฟอร์มติดตามงาน — ให้พร้อมใช้จริง

> สรุปจากข้อความลูกค้า (Orn) 23 พ.ย. 2569
> หยุด redesign Admin UI ไว้ก่อน — focus ให้เซลล์ใช้งานได้จริงเดือนหน้า

---

## สถานะปัจจุบัน (อะไรเสร็จแล้ว / อะไรยังขาด)

### ✅ เสร็จแล้ว — ไม่ต้องแก้

| ฟีเจอร์ | ตำแหน่งในโค้ด |
|---------|--------------|
| ตัวเลือก 4 สถานะ: ตามต่อ / จบได้ / จบที่อื่น / ยกเลิก | `UpdateSitePage.tsx:21-26` STATUS_OPTIONS |
| ความคืบหน้า + Quick Notes (โทรตามแล้ว, เข้าหน้างาน ฯลฯ) | `UpdateSitePage.tsx:189-206` |
| สินค้าที่สนใจ + ปุ่มกดเร็ว (ดึงจาก Options) | `UpdateSitePage.tsx:208-225` |
| ผู้ติดต่อ — แก้ไข/เพิ่ม/ลบ | `UpdateSitePage.tsx:227-231` |
| ตัวเลือกงานอื่นๆ (สำรวจ, เสนอราคา ฯลฯ) ดึงจาก Options | `UpdateSitePage.tsx:233-260` |
| รายละเอียดหน้างาน (textarea) | `UpdateSitePage.tsx:262-272` |
| รูปเพิ่มเติม | `UpdateSitePage.tsx:274-278` |
| ขั้นตอน (chip select จาก Options) — เฉพาะ "ตามต่อ" | `UpdateSitePage.tsx:283-303` |
| วันติดตามถัดไป (chip + calendar) — เฉพาะ "ตามต่อ" | `UpdateSitePage.tsx:305-308` |
| ยอดเปิดบิล (ทศนิยมได้) — เฉพาะ "จบได้" | `UpdateSitePage.tsx:313-325` |
| เหตุผลปิดงานไม่สำเร็จ (ดึงจาก closeReasons Options) | `UpdateSitePage.tsx:331-348` |
| คู่แข่ง (ดึงจาก competitors Options) — เฉพาะ "จบที่อื่น" | `UpdateSitePage.tsx:350+` |
| ปิดงานแล้วไม่ต้องติดตาม (nextFollowUpDate = null) | `site_service.go` AddFollowUp — won/lost/cancelled |
| wonValue ส่ง backend (closeStatus + closeAmount) | `UpdateSitePage.tsx:128-129` + DTO |
| แก้ไขข้อมูลงาน (ไม่ต้องกรอกฟอร์มติดตาม) | `EditSitePage.tsx` + `PATCH /liff/sites/:code` |
| Admin แก้ไข report เก่า | `PATCH /admin/sites/:code/reports/:reportId` |
| Admin เพิ่มบันทึกติดตาม | `POST /admin/sites/:code/notes` |

### ❌ สิ่งที่ต้องปรับตาม feedback ลูกค้า

| # | งาน | รายละเอียด | ขนาด |
|---|------|-----------|------|
| 1 | **เปลี่ยน label สถานะ** | ลูกค้าขอ: "ตามต่อ / ปิดงาน-สำเร็จ / ปิดงาน-ไม่สำเร็จ" (3 ตัวเลือก ไม่มี "ยกเลิก") แต่ backend ใช้ following/won/lost/cancelled → เปลี่ยนแค่ label ไม่เปลี่ยน value | เล็ก |
| 2 | **ตัวเลือก 3 → ลด "ยกเลิก" ออก** | ลูกค้าไม่ได้พูดถึง "ยกเลิก" → ซ่อนออกจาก LIFF (เก็บไว้ใน Admin) | เล็ก |
| 3 | **แสดง คู่แข่ง + เหตุผล ตอนปิดไม่สำเร็จ** | ✅ มีแล้ว — แต่ต้องเช็คว่า competitor chips แสดงถูกต้อง | ตรวจ |
| 4 | **ปิดสำเร็จ → ซ่อนขั้นตอน/สินค้า?** | ลูกค้าบอก "ปิดงานแล้วไม่ต้องติดตาม" → ตอนเลือก "ปิดงาน-สำเร็จ" ควรซ่อน field ที่ไม่จำเป็น (ขั้นตอน, วันติดตาม) เหลือแค่ยอดบิล | เล็ก |
| 5 | **ปิดไม่สำเร็จ → ซ่อนขั้นตอน/สินค้า/ยอดบิล** | เหมือน NewReportPage ที่ซ่อน stage/jobType เมื่อ closeFailed | เล็ก |
| 6 | **ตรวจว่า LINE message แสดงข้อมูลปิดงานครบ** | ตอน follow-up ปิดงาน สำเร็จ/ไม่สำเร็จ → message ต้องแสดง ยอดบิล/เหตุผล/คู่แข่ง | ตรวจ |

---

## แผนลำดับงาน

### Step 1: เปลี่ยน label + ซ่อนยกเลิก (5 นาที)
- **ไฟล์**: `_liff/src/features/site/UpdateSitePage.tsx`
- เปลี่ยน STATUS_OPTIONS:
  - `'จบได้'` → `'ปิดงาน-สำเร็จ'`
  - `'จบที่อื่น'` → `'ปิดงาน-ไม่สำเร็จ'`
  - ลบ `'ยกเลิก'` ออก
- เปลี่ยน grid จาก `grid-cols-4` → `grid-cols-3`

### Step 2: ซ่อน field ตามสถานะ (10 นาที)
- **ปิดงาน-สำเร็จ (won)**: แสดง ยอดบิล + ความคืบหน้า + รูป — ซ่อน ขั้นตอน/วันติดตาม
- **ปิดงาน-ไม่สำเร็จ (lost)**: แสดง เหตุผล + คู่แข่ง + ความคืบหน้า + รูป — ซ่อน ขั้นตอน/วันติดตาม/ยอดบิล/สินค้า
- **ตามต่อ (following)**: แสดงทุก field (เหมือนปัจจุบัน)

### Step 3: ตรวจ LINE message (10 นาที)
- **ไฟล์**: `_gofiber/application/serviceimpl/message_builder.go`
- ตรวจว่า BuildFollowUpMessages แสดง:
  - ยอดบิลเมื่อ closeStatus=success
  - เหตุผล + คู่แข่งเมื่อ status=lost
- แก้ถ้ายังไม่แสดง

### Step 4: ทดสอบ + rebuild (5 นาที)
- tsc --noEmit
- docker compose up --build -d
- ทดสอบจาก LIFF จริง

---

## ไม่ต้องทำ (เสร็จแล้ว / ไม่เกี่ยว)

| รายการ | เหตุผล |
|--------|--------|
| Redesign Admin UI | หยุดไว้ก่อน ค่อยทำทีหลัง |
| Office role | ทำทีหลังได้ |
| Surveyor role | ต้องออกแบบก่อน ยังไม่เร่ง |
| สรุปประจำวัน | เสร็จแล้ว |
| GPS duplicate check | เสร็จแล้ว |
| สินค้าที่สนใจ options | เสร็จแล้ว |
| ทศนิยมยอดบิล | เสร็จแล้ว |

---

## เวลาประมาณ: 30 นาที (ไม่รวม rebuild)
