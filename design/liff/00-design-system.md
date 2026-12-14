# 00 · Design system + component กลาง (ทำก่อนทุกหน้า)

> **ต้นแบบ:** https://claude.ai/artifact/9d1QhH9M96nrFV7BNAGXyy (canvas "UP Steel — LIFF Sales Redesign")
> **ตรวจโค้ดล่าสุด:** 15 ธ.ค. 2569 (commit `af743c9`). ตอนนี้ LIFF **ยังไม่ได้ใช้ดีไซน์ใหม่เลย**: สีหลักยังเป็นดำ `#0a0a0a`, ฟอนต์เป็น LINE Seed, `--radius: 0.625rem` แต่ใช้ `rounded-full` / `rounded-xl` ปนกัน

![Style guide](screens/00-styleguide.png)

## 1. สิ่งที่เปลี่ยนทั้งระบบ

| # | เรื่อง | ตอนนี้ในโค้ด | ใหม่ |
| --- | --- | --- | --- |
| G1 | สีหลัก | `--primary: #0a0a0a` (ดำ) | `#062152` (กรมท่า) |
| G2 | ฟอนต์ | `LINE Seed Sans TH` ตัวเดียว (`@font-face` ใน `index.css`) | หัวข้อ/ปุ่ม/ป้าย/label = **Noto Sans Thai** · เนื้อหา/ช่องกรอก = **Noto Sans Thai Looped** · ตัวเลข = **Inter** (`.num`) · ลบ LINE Seed |
| G3 | พื้นหลังแอป | ขาว | `#EEF0F3` (แถบเทาระหว่าง section) · section พื้นขาว |
| G4 | การจัดกลุ่ม | การ์ดกรอบ `border rounded-xl` / กล่อง `bg-muted` | **section ขาวเต็มกว้าง ไม่มีกรอบ ไม่มีมุม** คั่นแถบเทา 8px · ข้างในเว้นขอบ 16px |
| G5 | มุมโค้ง | `rounded-full`, `rounded-xl`, `rounded-2xl`, `rounded-lg` ปนกัน | **10px ทุกอย่าง** (ปุ่ม ช่องกรอก ชิป แท็บ รูป sheet) · ป้ายสถานะ 6px · วงกลมเฉพาะ avatar, จุด, ไอคอนสถานะ |
| G6 | ชิป/ตัวเลือก | `rounded-full` เลือกแล้วพื้นดำ | พื้นขาว กรอบ `#E5E5E5` · เลือก = **กรอบกรมท่า 1.5px + ตัวกรมท่าหนา** ไม่เติมพื้น |
| G7 | ปุ่ม | ปุ่มหลักดำ · "รายงานงานใหม่" เขียว | ปุ่มหลักกรมท่า **1 ปุ่มต่อหน้า** · รองขาวกรอบเทา · ghost · ไม่มีปุ่มเขียว/ส้ม · ปุ่มใหญ่ 52px ปกติ 44px |
| G8 | ป้ายสถานะ | พื้นอ่อนตัวเข้ม (`success-soft`, `warning`) | **พื้นเข้มตัวขาว** (ดูข้อ 3) |
| G9 | หัวหน้า | หัวขาวเส้นล่างทุกหน้า | หน้าแรก/เช็คอิน/ลงทะเบียน/สถานะ = **หัวกรมท่า + โลโก้ UP STEEL** · หน้าอื่น = หัวขาว (← + ชื่อ + บรรทัดรอง) |
| G10 | แถบล่าง | แต่ละหน้าไม่เหมือนกัน | `BottomBar` แบบเดียว ติดจอ พื้นขาว เส้นบน เงาบน |
| G11 | โลโก้ | `logo-saleform.jpg` (saleform สีดำ) | **โลโก้ UP STEEL** `screens/logo-upsteel.jpg` วางในกล่องขาวมุม 8–10px เสมอเมื่ออยู่บนพื้นกรมท่า |
| G12 | Label | มีไอคอนนำหน้า (Car, Gauge, …) และ label เล็กเทาซ้อน | 14/600 ไม่มีไอคอน · `*` แดง `#B42318` · คำช่วยใต้ช่อง 13px เทา |

## 2. Theme (`src/index.css`)

```css
@import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;500;600;700&family=Noto+Sans+Thai+Looped:wght@400;500;600&family=Inter:wght@400;500;600;700&display=swap');

:root {
  --radius: 0.625rem;            /* 10px */
  --background: #EEF0F3;         /* แถบเทาระหว่าง section */
  --card: #FFFFFF;
  --foreground: #0A0A0A;
  --primary: #062152;
  --primary-foreground: #FFFFFF;
  --secondary: #FFFFFF;
  --muted: #F2F3F5;              /* รางแท็บ, skeleton */
  --muted-foreground: #737373;
  --border: #E5E5E5;
  --input: #E5E5E5;
  --ring: #062152;
  --destructive: #B42318;
  --success: #067647;
  --divider: #F0F0F0;            /* เส้นคั่นแถวใน section */
  --font-heading: 'Noto Sans Thai', system-ui, sans-serif;
  --font-sans: 'Noto Sans Thai Looped', system-ui, sans-serif;
  --font-num: 'Inter', 'Noto Sans Thai Looped', sans-serif;
}
h1, h2, h3, label, button, .font-heading { font-family: var(--font-heading); }
.num { font-family: var(--font-num); font-variant-numeric: tabular-nums; letter-spacing: -0.01em; }
```

ลบ: `@font-face "LINE Seed Sans TH"` ทั้งหมด, บล็อก `.dark`, token `success-soft / warning / warning-soft / warning-ink` (เปลี่ยนที่ใช้ไปเป็นตามข้อ 3)

## 3. ป้ายสถานะ (`components/shared/StatusBadge.tsx`)

สูง 22px · padding 0 8px · มุม 6px · Noto Sans Thai 12/600 · **ตัวขาว** · ไอคอน 12px ได้

| สถานะ | ข้อความ | พื้น |
| --- | --- | --- |
| เลยกำหนด | เลย N วัน | `#B42318` |
| นัดวันนี้ | นัดวันนี้ | `#062152` |
| ตามต่อ (อนาคต / ไม่มีวันนัด) | กำลังติดตาม | `#062152` |
| จบได้ | จบได้ | `#067647` |
| จบที่อื่น | จบที่อื่น | `#B42318` |
| ยกเลิก | ยกเลิก | `#737373` |
| ป้ายข้อมูล (หลัก, ทะเบียน, งานของฉัน) | — | `#062152` |

## 4. Component กลางที่ต้องมี (สร้าง/แก้ใน `components/shared/`)

| Component | ใช้ที่หน้า | สเปก |
| --- | --- | --- |
| `Section` | ทุกหน้า | `<section class="bg-card px-4 py-4 flex flex-col gap-3.5">` · หัว 16/600 + คำอธิบาย 13px เทา · หน้าเรียง section ด้วย `gap-2` บนพื้น `--background` |
| `AppBar` | 08–15, 17 | สูง 56px ขาว เส้นล่าง · ปุ่ม ← 44×44 · ชื่อ 17/600 · บรรทัดรอง 12px เทา · ช่องขวา (ปุ่ม/ข้อความ) |
| `HeroHeader` | 03, 06, 07, 16 | พื้นกรมท่า · โลโก้ในกล่องขาว 40×36 มุม 8px + "UP STEEL SALES TEAM" 13/700 letter-spacing .04em · ตัวรอง `#C9D6EA` / `#DCE5F2` |
| `StatusLayout` | 02, 04, 05 | หัวกรมท่า (โลโก้) + เนื้อหากลางจอ: วงกลม 72px (กรมท่า หรือเทา) ไอคอนขาว 32px · หัวข้อ 20/700 · คำอธิบาย 15px เทา · `BottomBar` |
| `BottomBar` | เกือบทุกหน้า | `fixed bottom-0` ขาว เส้นบน `#E5E5E5` เงา `0 -6px 16px rgba(0,0,0,.05)` · padding 10/16 + safe-area · แถวเดียว: ปุ่มเดียวเต็มกว้าง หรือ 1 : 2 (รอง | หลัก) · บรรทัด "ยังขาด [ป้าย]" เหนือปุ่มได้ |
| `Button` | ทุกหน้า | variants: `default` (กรมท่าทึบ) · `outline` (ขาว กรอบเทา ตัวดำ — ปุ่มที่เป็นการกระทำหลักของแถวใช้ตัวกรมท่า) · `ghost` · `inverse` (ขาว ตัวกรมท่า — บนพื้นเข้ม) · sizes: `lg` 52px / `default` 44px / `sm` 36–40px · มุม 10px · ตัว 15–16/600 |
| `ChoiceChip` | 03, 08, 12, 13 | สูง 40px (ข้อความด่วน 36px) padding 0 14px มุม 10px · เลือก = กรอบ 1.5px กรมท่า ตัวกรมท่า 600 |
| `ChoiceGroup` | 08, 12, 13 | grid คอลัมน์เท่ากัน gap 8px · ปุ่มสูง ≥44px มุม 10px · เลือก = แบบ ChoiceChip · ใช้แทน Radio/Select ตัวเลือกสั้น |
| `SegmentedTabs` | 07, 15, 16 | ราง `#F2F3F5` มุม 10px padding 4 · ปุ่ม 40px มุม 8px · ที่เลือกพื้นขาว เงา `0 1px 2px rgba(0,0,0,.08)` ตัวดำ 600 · ตัวนับเป็นป้ายมุม 6px |
| `Stepper` | 14 | grid 52 / 1fr / 52 สูง 52px กรอบ มุม 10px · ปุ่ม − + พื้น `#F5F5F5` ตัวกรมท่า 22px · ค่า Inter 20/600 |
| `ListRow` | 11, 12, 17 | แถว ≥50px คั่นเส้น `#F0F0F0`: ไอคอนกรมท่า 18 · ชื่อ 14px · ค่าเทา 13px · › เทา |
| `KeyValueRow` (แทน `InfoRow`) | 11, 17 | แถว padding 10px 0 คั่นเส้น: ป้ายเทาซ้าย – ค่าขวา 14/500 · ค่าเตือนเป็นแดง · **ไม่มีไอคอน** |
| `SiteCard` (เขียนใหม่) | 07, 16 | แถวเต็มกว้าง (ดูหน้า 07, 16) · props เดิม + `showOwner`, `actions` |
| `PreviousSheet` | 12 | bottom sheet มุมบน 10px ที่จับ 40×4 · หัว + คำอธิบาย + รายการ (วันเวลา·เซลล์ / ข้อความ) + ปุ่มรอง "ปิด" |

## 5. ขนาดและระยะ

- จอออกแบบ 390px · เนื้อหาเว้นขอบ 16px · ช่องกรอกสูง 48px ตัว 16px (กัน iOS zoom)
- ระยะระหว่างช่องใน section 16–20px · label → ช่อง 8px · ช่อง → คำช่วย 6px
- ตัวอักษร: หัวหน้า (hero) 22–24/700 · หัว AppBar 17/600 · หัว section 16/600 · เนื้อหา 14–15 · รอง 12–13
- ปุ่มกด ≥44px ทุกจุด

## 6. คำสั่งตรวจรับทั้งโปรเจกต์ (รันใน `_liff/`)

```bash
grep -- "--primary:" src/index.css                                   # ต้องเห็น #062152
grep -c "LINE Seed" src/index.css                                    # 0
grep -rn "logo-saleform" src | wc -l                                 # 0
grep -rn "rounded-full" src/features src/components/shared | grep -v "size-\|avatar\|pictureUrl" | wc -l   # 0
grep -rn "rounded-xl\|rounded-2xl" src/features src/components/shared | wc -l   # 0
grep -rn "bg-emerald\|bg-green\|bg-amber\|bg-orange\|warning\|success-soft" src/features src/components/shared | wc -l   # 0
grep -rn "border rounded" src/features | wc -l                      # 0 (ไม่มีการ์ดกรอบ)
```

## 7. ไฟล์ที่ไม่มีใครใช้แล้ว (ลบได้หลังตรวจ)

`features/sites/components/SiteDetailSheet.tsx` และ `FollowUpSheet.tsx` (ไม่มีหน้าใด import `SiteDetailSheet`) · `features/auth/pages/LiffTestPage.tsx` (ไม่มี route)
