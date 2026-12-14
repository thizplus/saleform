# LIFF (เซลล์ + แอดมิน) — คู่มือ Refactor ตามดีไซน์ใหม่ แยกทีละหน้า

> อัปเดต 15 ธ.ค. 2569 · ตรวจกับโค้ด `_liff` ล่าสุด (commit `af743c9`) ทีละหน้า
> ต้นแบบ (canvas): https://claude.ai/artifact/9d1QhH9M96nrFV7BNAGXyy
> โฟลเดอร์นี้ **ใช้แทน** `design/REDESIGN_PLAN_LIFF.md` (ไฟล์เก่าเก็บไว้อ้างอิงเท่านั้น)

## กติกา

1. **ทำ [00-design-system.md](00-design-system.md) ให้เสร็จก่อน** (theme, ฟอนต์, โลโก้, component กลาง) แล้วค่อยทำทีละหน้า
2. **1 หน้า = 1 PR** ตั้งชื่อ PR ตามเลขไฟล์ เช่น `liff/07-sales-home` · แนบภาพก่อน/หลังบนมือถือ
3. ทุกหน้าทำตามตาราง **"ตอนนี้ → ใหม่"** ให้ครบทุกแถว (มีเลขกำกับ เช่น 07.3) · ตรวจรับอ้างเลขแถว
4. **ใช้ API และ logic เดิม** — หน้า redesign ห้ามเปลี่ยนข้อมูลที่ส่ง/รับ · ถ้าดีไซน์ต้องใช้ข้อมูลที่ API ยังไม่มี (สถานะ "ยังไม่มี" ในตาราง "ข้อมูลที่ใช้") ให้ **ซ่อนส่วนนั้นไว้ก่อน** แล้วแจ้งเจ้าของระบบ อย่าใส่ค่าปลอม
5. อย่าให้ AI สรุปว่า "ตรงแล้ว" — เทียบกับภาพในโฟลเดอร์ `screens/` บนมือถือจริงกว้าง 390px และรันคำสั่งตรวจในข้อ 6 ของ 00-design-system

## ลำดับทำ

| Phase | หน้า |
| --- | --- |
| 1 | 00 design system + component กลาง → 01 Splash (โลโก้ใหม่) |
| 2 | 07 หน้าแรกเซลล์ · 11 รายละเอียดงาน · 12 อัปเดตงาน · 13 แก้ไขข้อมูล |
| 3 | 08 รายงานใหม่ (4 ขั้น) · 09 งานซ้ำ · 10 ส่งสำเร็จ |
| 4 | 06 เช็คอิน · 14 สรุปวัน · 15 ผลงาน |
| 5 | 16–17 แอดมิน (ใช้ component จากหน้า 07, 11) · 02–05 ลงทะเบียน/สถานะบัญชี |

## รายการหน้า

| ไฟล์ | หน้า | Route / เงื่อนไข | โค้ดหลัก |
| --- | --- | --- | --- |
| [01](01-splash.md) | Splash / กำลังเข้าสู่ระบบ | (ก่อนเข้าแอป ทุกคน) | `features/auth/pages/LoadingPage.tsx` |
| [02](02-not-in-line.md) | เปิดจากกลุ่ม LINE | status = not-in-line | `features/auth/pages/NotInLinePage.tsx` |
| [03](03-register.md) | ลงทะเบียน | status = register | `features/auth/pages/RegisterPage.tsx` |
| [04](04-pending.md) | รอแอดมินอนุมัติ | status = pending | `features/auth/pages/PendingPage.tsx` |
| [05](05-inactive.md) | บัญชีถูกปิดใช้งาน | status = inactive | `features/auth/pages/InactivePage.tsx` |
| [06](06-checkin.md) | เช็คอินก่อนเริ่มงาน | (gate ก่อนเข้าแอป — เฉพาะเซลล์ แอดมินข้าม) | `features/checkin/CheckInPage.tsx` |
| [07](07-sales-home.md) | หน้าแรกเซลล์ (งานของฉัน) | `/` (เซลล์) | `features/sales/pages/SalesHomePage.tsx` |
| [08](08-new-report.md) | รายงานงานใหม่ (4 ขั้น) | `/new` | `features/report-new/pages/NewReportPage.tsx` |
| [09](09-duplicate.md) | Bottom sheet งานที่อาจซ้ำ | (sheet ในหน้า /new) | `features/report-new/components/DuplicateDialog.tsx` |
| [10](10-success.md) | ส่งสำเร็จ | `/success?code&name&sent` | `features/report-new/pages/SuccessPage.tsx` |
| [11](11-site-detail.md) | รายละเอียดหน้างาน (เซลล์) | `/sites/:code` | `features/sites/pages/SiteDetailPage.tsx` |
| [12](12-update-site.md) | อัปเดตงาน (ติดตาม) | `/sites/:code/update` | `features/sites/pages/UpdateSitePage.tsx` |
| [13](13-edit-site.md) | แก้ไขข้อมูลงาน (เซลล์ + แอดมิน) | `/sites/:code/edit` | `features/sites/pages/EditSitePage.tsx` |
| [14](14-evening.md) | สรุปงานประจำวัน | `/evening-summary` | `features/checkin/EveningSummaryPage.tsx` |
| [15](15-my-stats.md) | ผลงานของฉัน | `/my-stats` | `features/sites/pages/MyStatsPage.tsx` |
| [16](16-admin-home.md) | แอดมิน — งานทั้งหมด | `/` (เมื่อ `profile.isAdmin`) | `features/admin-liff/pages/AdminHomePage.tsx` |
| [17](17-admin-site-detail.md) | แอดมิน — รายละเอียดหน้างาน | `/sites/:code` (admin) | `features/admin-liff/pages/AdminSiteDetailPage.tsx` |

## ข้อมูลที่ backend ยังไม่มี (ซ่อนไว้ก่อน)

| รหัส | หน้า | ต้องการ | ระหว่างรอ |
| --- | --- | --- | --- |
| B-L4 | 14 สรุปวัน | ตัวเลขวันนี้ (วิ่งงาน / งานใหม่ / ติดตาม) — `GET /liff/me/stats?period=today` | ซ่อน section ตัวเลข |
| B-L5 | 08, 11, 17 | ภาพแผนที่ย่อ — ต้องตั้ง `VITE_GOOGLE_MAPS_KEY` (Static Maps มีค่าใช้จ่าย) | ใช้พื้นลาย + หมุด |
| B-L6 | 10 ส่งสำเร็จ | ป้ายนัด / จำนวนรูป / ผู้ติดต่อ ในการ์ดสรุป — ไม่อยู่ใน query string | แสดงแค่ #รหัส + ชื่อ หรือดึง `GET /liff/sites/:code` |

## สิ่งที่โค้ดเปลี่ยนไปหลังทำดีไซน์รอบแรก (ปรับดีไซน์ตามแล้ว)

- โหมดแอดมินใน LIFF (`AdminRoutes`): หน้า 16, 17 + ใช้หน้า 13 ร่วมกัน · แอดมินไม่ต้องเช็คอิน
- เช็คอินมีช่อง "เส้นทางวิ่ง" (06)
- สรุปวันตัดยอดบิลออก เหลือไมล์ + จำนวนโทร (14)
- อัปเดตงาน: 3 ผล, ประวัติครั้งก่อน, "ดูครั้งก่อน" 3 ช่อง, แยก "สินค้าที่สนใจ" จากความคืบหน้า, คาดว่าจะสั่งของ (12)
- ลงทะเบียน: เบอร์โทร + พื้นที่หลายอำเภอ (03)
- Splash ใช้โลโก้ saleform → เปลี่ยนเป็นโลโก้ UP STEEL บนพื้นกรมท่า (01)
