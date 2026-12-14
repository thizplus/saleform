# LIFF Redesign Summary

> สรุปจาก `design/liff/` ทั้ง 18 ไฟล์ (00-17) + rcm.txt
> วันที่: 15 ธ.ค. 2569

## หลักการสำคัญ

1. **ใช้ API + logic เดิมทั้งหมด** -- ห้ามเปลี่ยนข้อมูลที่ส่ง/รับ
2. **ข้อมูลที่ backend ยังไม่มี → ซ่อนไว้ก่อน** ห้ามใส่ค่าปลอม
3. **1 หน้า = 1 PR** ตั้งชื่อตามเลขไฟล์ เช่น `liff/07-sales-home`
4. **ทำ Design System (00) ก่อนทุกหน้า**
5. **Mockup ใช้ 10%** เน้น layout/flow ตามดีไซน์ แต่ข้อมูลจริงจาก code ปัจจุบัน

---

## Phase 1: Design System + Splash

### 00 - Design System (ทำก่อนสุด)

| หมวด | ตอนนี้ | ใหม่ |
|------|--------|------|
| สีหลัก | `#0a0a0a` (ดำ) | `#062152` (กรมท่า) |
| ฟอนต์ | LINE Seed Sans TH | หัว/ปุ่ม = **Noto Sans Thai**, เนื้อหา = **Noto Sans Thai Looped**, ตัวเลข = **Inter** |
| พื้นหลัง | ขาวทั้งหมด | `#EEF0F3` (เทา) คั่น section ขาว |
| การจัดกลุ่ม | การ์ดกรอบ rounded | **section ขาวเต็มกว้าง ไม่มีกรอบ** คั่นแถบเทา 8px |
| มุมโค้ง | ปนกัน (full/xl/2xl/lg) | **10px ทุกอย่าง**, ป้ายสถานะ 6px, วงกลมเฉพาะ avatar |
| ชิป | rounded-full พื้นดำ | พื้นขาว กรอบเทา, เลือก = กรอบกรมท่า 1.5px |
| ปุ่ม | ดำ + เขียว | กรมท่า 1 ปุ่ม/หน้า, ไม่มีเขียว/ส้ม |
| ป้ายสถานะ | พื้นอ่อนตัวเข้ม | **พื้นเข้มตัวขาว** |
| โลโก้ | saleform (ดำ) | **UP STEEL** (กล่องขาวบนพื้นกรมท่า) |

**Component กลาง 14 ตัว ต้องสร้าง/แก้:**

| Component | ใช้ที่ | สเปก |
|-----------|--------|------|
| `Section` | ทุกหน้า | bg-card px-4 py-4, หัว 16/600 |
| `AppBar` | 08-15, 17 | 56px ขาว เส้นล่าง, <- + ชื่อ 17/600 |
| `HeroHeader` | 03, 06, 07, 16 | พื้นกรมท่า + โลโก้ UP STEEL กล่องขาว |
| `StatusLayout` | 02, 04, 05 | หัวกรมท่า + เนื้อหากลางจอ (icon 72px + ข้อความ) |
| `BottomBar` | เกือบทุกหน้า | fixed bottom, ขาว, เงา, ปุ่ม 1:2 หรือเต็มกว้าง |
| `Button` | ทุกหน้า | default/outline/ghost/inverse, lg=52px/default=44px |
| `ChoiceChip` | 03, 08, 12, 13 | 40px สูง, 10px radius, เลือก = border กรมท่า |
| `ChoiceGroup` | 08, 12, 13 | grid คอลัมน์เท่ากัน, >= 44px |
| `SegmentedTabs` | 07, 15, 16 | ราง #F2F3F5, เลือก = ขาว + เงา |
| `Stepper` | 14 | grid -/value/+, 52px สูง |
| `ListRow` | 11, 12, 17 | แถว >= 50px, เส้นคั่น, ไม่มี icon |
| `KeyValueRow` | 11, 17 | label เทาซ้าย - ค่าขวา, ไม่มี icon (แทน InfoRow) |
| `SiteCard` | 07, 16 | เขียนใหม่: แถวเต็มกว้าง ไม่ใช่การ์ด |
| `PreviousSheet` | 12 | bottom sheet ประวัติครั้งก่อน |

**ต้องลบ:**
- `@font-face "LINE Seed Sans TH"` ทั้งหมด
- บล็อก `.dark`
- token `success-soft / warning / warning-soft`
- ไฟล์ที่ไม่ใช้: `SiteDetailSheet.tsx`, `FollowUpSheet.tsx`, `LiffTestPage.tsx`

### 01 - Splash

| ตอนนี้ | ใหม่ |
|--------|------|
| พื้นขาว + โลโก้ saleform ดำ | พื้นกรมท่าเต็มจอ + โลโก้ UP STEEL กล่องขาว 112x112 |
| spinner เทา | spinner ขาว 28px |
| ปุ่ม error สีดำ | ปุ่มขาว (inverse variant) |
| `<title>liff</title>` | `<title>UP STEEL SALES TEAM</title>` + `<meta theme-color="#062152">` |

---

## Phase 2: หน้าหลักเซลล์ + รายละเอียดงาน

### 07 - หน้าแรกเซลล์ (Sales Home)

| ตอนนี้ | ใหม่ |
|--------|------|
| หัวขาว + avatar 28px + ชิปเขียว | **หัวกรมท่า** + โลโก้ UP STEEL + ชื่อ + ปุ่มถ้วย -> /my-stats |
| ไม่มี checkin bar | แถบเช็คอิน: เวลา + ทะเบียน + ไมล์ |
| ไม่มีสถิติ | แถว 3 ช่อง: นัดวันนี้ / เลยกำหนด (แดง) / รายงานวันนี้ |
| ชิป rounded-full พื้นดำ | **SegmentedTabs** ราง #F2F3F5 |
| SiteCard เป็นการ์ดกรอบ | **แถวเต็มกว้าง** (badge + code / ชื่อ / อ.xxx / 2 ปุ่ม) |
| ปุ่มรายงานเขียว | **BottomBar**: "สรุปวัน" + "รายงานงานใหม่" (กรมท่า) |

### 11 - รายละเอียดหน้างาน (Sales)

| ตอนนี้ | ใหม่ |
|--------|------|
| หัวขาว + #code + badge | AppBar <- + #code + share button |
| InfoRow มี icon ในกล่อง | **KeyValueRow** label-value ไม่มี icon |
| ปุ่มโทร/นำทาง rounded-xl | **3 ปุ่ม 64px** (icon บน/text ล่าง): โทร + นำทาง + แก้ไข |
| 2 ปุ่มล่าง | ปุ่มเดียว "อัปเดตงานนี้" |

### 12 - อัปเดตงาน (ติดตาม)

| ตอนนี้ | ใหม่ |
|--------|------|
| ประวัติ collapsible ด้านบน | ประวัติครั้งก่อน collapsible + "ดูครั้งก่อน" bottom sheet |
| 3 ปุ่มผล (filled เมื่อเลือก) | 3 ปุ่ม 64px ขาว, เลือก = border 2px กรมท่า |
| FollowUp เลือกวัน | **ChoiceGroup** 4 กล่อง (พรุ่งนี้/3/7/14) |
| quick reply ไม่มี | quick-reply chips 36px เหนือ textarea |
| ข้อมูลเพิ่มเติมไม่มี | section "เพิ่มเติม (ไม่บังคับ)" แถว -> bottom sheet |

### 13 - แก้ไขข้อมูลงาน

| ตอนนี้ | ใหม่ |
|--------|------|
| header + ฟอร์มยาว | 3 section (ข้อมูลงาน / ผู้ติดต่อ / ติดตาม) |
| ContactEditor ไม่มี role choice | role เป็น **ChoiceGroup** 3 กล่อง |
| ปุ่มล่างเดี่ยว | **BottomBar** ยกเลิก + บันทึก (1:2) |

---

## Phase 3: รายงานใหม่ + ส่งสำเร็จ

### 08 - รายงานงานใหม่ (เปลี่ยนมากที่สุด!)

| ตอนนี้ | ใหม่ |
|--------|------|
| ฟอร์มยาวหน้าเดียว | **แบ่ง 4 ขั้น** (UI only, ส่ง API ครั้งเดียวเหมือนเดิม) |
| ไม่มี progress bar | 4 กล่อง progress bar 4px สูง |
| GPS + duplicate ในหน้าเดียว | ขั้น 1: GPS + รูป |
| ชื่อ + ผู้ติดต่อ ในหน้าเดียว | ขั้น 2: ชื่องาน + ผู้ติดต่อ |
| รายละเอียด ในหน้าเดียว | ขั้น 3: สถานะ/ตัวเลือก/สินค้า/รายละเอียด |
| ปิดงาน + นัด ในหน้าเดียว | ขั้น 4: ปิดงาน + วันนัด + **สรุปก่อนส่ง (ใหม่)** |
| ปุ่ม "บันทึก" เดียว | ขั้น 1-3: "ย้อนกลับ" + "ถัดไป", ขั้น 4: "บันทึกและส่งเข้ากลุ่ม" |

> **ข้อตัดสินใจ**: ทีมออกแบบ 4 ขั้น แต่ถ้าต้องการคงหน้าเดียว บอกได้ จะแก้เฉพาะหน้า 08

### 09 - งานซ้ำ (Bottom Sheet)

| ตอนนี้ | ใหม่ |
|--------|------|
| Drawer รายการงานซ้ำ | Bottom sheet 10px มุมบน + grab handle |
| ปุ่มเหมือนกันทุกงาน | งานของฉัน = ปุ่ม primary / ของคนอื่น = secondary |
| ไม่มีปุ่ม "ไม่ใช่" | ghost "ไม่ใช่ -- สร้างเป็นงานใหม่" |

### 10 - ส่งสำเร็จ

| ตอนนี้ | ใหม่ |
|--------|------|
| วงกลมเขียว + ข้อความ | วงกลมกรมท่า 80px + checkmark ขาว |
| ไม่มีการ์ดสรุป | **การ์ดสรุป**: #code + ชื่อ + badge นัด + จำนวนรูป/ผู้ติดต่อ |
| 2 สถานะ (sent/not sent) | ยังคง 2 สถานะ แต่ UI ใหม่ทั้งหมด |

---

## Phase 4: เช็คอิน + สรุปวัน + ผลงาน

### 06 - เช็คอิน

| ตอนนี้ | ใหม่ |
|--------|------|
| พื้นขาว + h1 | **HeroHeader** กรมท่า + วันที่ + "สวัสดีตอน{time}" |
| ไอคอนนำหน้า label | ไม่มีไอคอน, label 14/600 |
| กล่อง selfie dashed | 150px สูง, 10px radius, หลังถ่าย = รูปเต็ม + "ถ่ายใหม่" |
| ปุ่มเดี่ยว | **BottomBar** + "ยังขาด [labels]" เหนือปุ่ม |

### 14 - สรุปวัน

| ตอนนี้ | ใหม่ |
|--------|------|
| พื้นขาว + input mileage + call count | AppBar + sections แยก |
| call count เป็น input | **Stepper component** (-/N/+) |
| ไม่มีสถิติสรุป | 3 กล่องสถิติ (ซ่อนไว้ก่อน -- รอ API B-L4) |

### 15 - ผลงาน

| ตอนนี้ | ใหม่ |
|--------|------|
| ชิป rounded-full | **SegmentedTabs** 3 กล่อง (สัปดาห์/เดือน/ปี) |
| 4 การ์ด rounded-xl | 2x2 grid ไม่มีกรอบ, คั่นเส้น |
| แถบผลลัพธ์ | 3 ส่วน (เขียว/เทา/แดง) + badge |
| กล่องตรงเวลา | ring % 68px + badge เลยกำหนด + ปุ่ม "ดูงาน" |

---

## Phase 5: แอดมิน + ลงทะเบียน/สถานะ

### 16 - แอดมินหน้าแรก

| ตอนนี้ | ใหม่ |
|--------|------|
| หัวขาว + avatar + "Admin" badge | **หัวกรมท่า** + โลโก้ + "ผู้ดูแลระบบ" |
| ชิป round | **SegmentedTabs** (ไม่มีตัวนับ) |
| SiteCard มีปุ่ม | **แถว** ไม่มีปุ่ม กดแถว -> detail + แสดง avatar+ชื่อเซลล์ |

### 17 - แอดมินรายละเอียด

| ตอนนี้ | ใหม่ |
|--------|------|
| เหมือน 11 แต่มี outline "แก้ไข" | AppBar + "ดูอย่างเดียว" label |
| ไม่มีชื่อเซลล์ | แถวแรก "เจ้าของงาน (เซลล์)" |
| ปุ่ม primary | ปุ่ม **secondary** "แก้ไขข้อมูล" |

### 02-05 - ลงทะเบียน / สถานะบัญชี

| หน้า | สิ่งที่เปลี่ยน |
|------|---------------|
| 02 Not In LINE | เพิ่ม primary header + ใช้ `StatusLayout` |
| 03 Register | HeroHeader + avatar + input 48px + ChoiceChip 10px + BottomBar |
| 04 Pending | StatusLayout + info rows (avatar+ชื่อ, เบอร์, พื้นที่) |
| 05 Inactive | StatusLayout tone=muted + ไอคอน Lock เทา |

---

## Backend ที่ยังขาด (ซ่อนไว้ก่อน)

| รหัส | หน้า | ต้องการ | ระหว่างรอ |
|------|------|---------|-----------|
| B-L4 | 14 | `GET /liff/me/stats?period=today` | ซ่อน section ตัวเลข |
| B-L5 | 08, 11, 17 | Google Maps Static API key | ใช้พื้นลาย + หมุดแทน |
| B-L6 | 10 | ข้อมูลสรุปในการ์ด (นัด/รูป/ผู้ติดต่อ) | แสดงแค่ #code + ชื่อ |

---

## ขั้นตอนการทำงานแนะนำ

```
Phase 1 (Foundation)
  00 Design System    -- theme, fonts, 14 shared components
  01 Splash           -- logo UP STEEL, พื้นกรมท่า

Phase 2 (Core Sales Pages)
  07 Sales Home       -- SegmentedTabs, SiteCard ใหม่, stats row
  11 Site Detail      -- KeyValueRow, 3 ปุ่ม action
  12 Update Site      -- ChoiceGroup, PreviousSheet
  13 Edit Site        -- ContactListEditor, ChoiceGroup

Phase 3 (Report Flow)
  08 New Report       -- 4 ขั้น (ใหญ่สุด!)
  09 Duplicate Sheet  -- bottom sheet ใหม่
  10 Success          -- การ์ดสรุป, 2 สถานะ

Phase 4 (Daily Flow)
  06 Check-in         -- HeroHeader, selfie, BottomBar
  14 Evening Summary  -- Stepper, ซ่อนสถิติ
  15 My Stats         -- SegmentedTabs, ring chart

Phase 5 (Admin + Auth)
  16 Admin Home       -- reuse SiteCard + SegmentedTabs
  17 Admin Detail     -- reuse KeyValueRow, secondary CTA
  02-05 Auth pages    -- StatusLayout component
```

---

## สิ่งที่ต้องตัดสินใจ

1. **หน้า 08 (รายงานใหม่)**: ใช้ 4 ขั้นตามดีไซน์ หรือคงหน้าเดียว?
   - ดีไซน์: 4 ขั้น (เปลี่ยน UX เซลล์มากที่สุด)
   - ถ้าคงหน้าเดียว: แก้แค่ styling ตาม design system

2. **Google Maps**: ตั้ง `VITE_GOOGLE_MAPS_KEY` (มีค่าใช้จ่าย) หรือใช้พื้นลาย+หมุด?

3. **ลำดับ PR**: ทำตาม Phase 1-5 ตามที่ทีมแนะนำ หรือจัดลำดับใหม่?
