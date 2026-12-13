# Plan: สรุปยอดบิลรายวัน (Bill Upload + Daily Summary)

## ภาพรวม

**เปลี่ยนจาก**: ระบบสรุปข้อมูลจากที่ sale กรอก (cron ส่ง 18:00)
**เปลี่ยนเป็น**: Officer อัปโหลดไฟล์ TXT จาก Express ทุกวัน → ระบบรวมข้อมูลจาก LIFF + ข้อมูลบิล → สรุปส่ง LINE group อัตโนมัติ

---

## ข้อมูลรายวันต่อเซลล์ (Daily Rep Summary)

ตาราง reference จากภาพตัวอย่าง "พัช ธันวาคม 2569":

```
┌────────┬──────────────────┬────────┬──────────────┬───────────────────────────────────┬───────┬──────────┐
│ ว/ด/ป  │ การวิ่งงาน       │โทรหา   │ การจบงาน     │ เป็นเงิน                          │   %   │จำนวนบิล  │
│        │ ใหม่ │ เก่า │ รวม │ลูกค้า  │ เก่า │ ใหม่  │ ลูกค้าเก่า │ ลูกค้าใหม่ │  รวม   │       │ที่เปิด   │
├────────┼──────┼──────┼─────┼────────┼──────┼───────┼────────────┼────────────┼────────┼───────┼──────────┤
│1/12/69 │  5   │  4   │  9  │  10    │  1   │   -   │   5,640    │     -      │ 5,640  │26.08% │    1     │
│2/12/69 │  2   │  -   │  2  │  10    │  6   │   1   │  13,331    │  2,255     │15,586  │37.73% │    7     │
│...     │      │      │     │        │      │       │            │            │        │       │          │
│ รวม    │ 33   │ 10   │ 43  │  82    │ 26   │   2   │ 182,152    │ 17,493     │199,645 │38.79% │          │
└────────┴──────┴──────┴─────┴────────┴──────┴───────┴────────────┴────────────┴────────┴───────┴──────────┘
```

### แหล่งข้อมูล

| Column | ที่มา | วิธีดึง |
|--------|------|--------|
| **งานใหม่** | LIFF | นับ reports ที่ `report_type = 'new'` ของ rep ในวันนั้น |
| **ตามงานเก่า** | LIFF | นับ reports ที่ `report_type = 'follow_up'` ของ rep ในวันนั้น |
| **โทรหาลูกค้า** | LIFF | นับ follow-ups ที่มี note ประเภท "โทร" (หรือ field แยก — ต้องตรวจสอบ) |
| **การจบงาน ลูกค้าเก่า** | LIFF | นับ sites ที่ `status = 'won'` + `customer_type = 'เก่า'` ในวันนั้น |
| **การจบงาน ลูกค้าใหม่** | LIFF | นับ sites ที่ `status = 'won'` + `customer_type = 'ใหม่'` ในวันนั้น |
| **เป็นเงิน ลูกค้าเก่า** | Express TXT | ยอดขายลูกค้าเก่าจากไฟล์ (ต้องแยกได้ — **ตรวจสอบว่า TXT แยกเก่า/ใหม่ได้ไหม**) |
| **เป็นเงิน ลูกค้าใหม่** | Express TXT | ยอดขายลูกค้าใหม่จากไฟล์ |
| **เป็นเงิน รวม** | Express TXT | ยอดขายรวมของ rep ในวันนั้น |
| **%** | Express TXT | %กำไร (profit margin) |
| **จำนวนบิลที่เปิด** | Express TXT | จำนวน invoice ของ rep ในวันนั้น |

> ⚠️ **คำถามสำคัญ**: ไฟล์ TXT จาก Express ที่ export มา...
> 1. เป็นข้อมูล **1 วัน** ต่อ 1 ไฟล์ ใช่ไหม? (เช่น export วันที่ 1 ธ.ค. ถึง 1 ธ.ค.)
> 2. แยก **ลูกค้าเก่า/ใหม่** ได้ไหม? หรือมีแค่ยอดรวม?
> 3. มี **จำนวนบิล** ต่อพนักงานในไฟล์ไหม? (ไฟล์ตัวอย่างที่ได้มามีแค่ยอดเงิน ไม่เห็นจำนวนบิล)

---

## Flow

```
ทุกวัน:
  1. Officer export TXT จาก Express (ข้อมูลวันนั้น)
  2. อัปโหลดใน Admin Dashboard
  3. Backend parse TXT → match รหัส sale → เก็บ DB
  4. ถึงเวลา (เช่น 18:00):
     - ดึงข้อมูลบิลจาก bill_uploads (วันนี้)
     - ดึงข้อมูล LIFF จาก reports/sites (วันนี้)
     - รวม 2 แหล่ง → สร้าง message
     - ส่ง LINE group
```

---

## Database

### ตาราง `bill_uploads`
| Column | Type | Description |
|--------|------|-------------|
| id | UUID | PK |
| bill_date | DATE | **วันที่ของข้อมูลบิล** (unique per day) |
| date_from | DATE | วันที่เริ่ม (จาก header ไฟล์) |
| date_to | DATE | วันที่สิ้นสุด |
| file_name | TEXT | ชื่อไฟล์ต้นฉบับ |
| total_sales | BIGINT | ยอดขายรวม (satang) |
| total_cost | BIGINT | ต้นทุนรวม |
| total_profit | BIGINT | กำไรรวม |
| profit_pct | FLOAT | %กำไร |
| sent_at | TIMESTAMP | เวลาที่ส่ง LINE (null = ยังไม่ส่ง) |
| uploaded_by_id | UUID | FK → admin_users |
| created_at, updated_at, deleted_at | | GORM soft delete |

### ตาราง `bill_items`
| Column | Type | Description |
|--------|------|-------------|
| id | UUID | PK |
| bill_upload_id | UUID | FK → bill_uploads |
| raw_name | TEXT | ชื่อจากไฟล์ เช่น "กฤติมา (ฝน)" |
| raw_code | TEXT | รหัสจากไฟล์ เช่น "211" |
| matched_rep_id | UUID | FK → sales_reps (nullable — null ถ้า match ไม่ได้) |
| deposit | BIGINT | เงินมัดจำ (satang) |
| sales_amount | BIGINT | ยอดขาย (satang) |
| cost | BIGINT | ต้นทุน (satang) |
| profit | BIGINT | กำไร (satang) |
| profit_pct | FLOAT | %กำไร |
| created_at, updated_at, deleted_at | | |

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/admin/bill-summary/upload` | อัปโหลด TXT → parse → เก็บ DB → return preview |
| GET | `/admin/bill-summary` | ดึงรายการอัปโหลดทั้งหมด (สำหรับปฏิทิน) |
| GET | `/admin/bill-summary/:id` | ดูรายละเอียดบิลที่อัปโหลด + items |
| POST | `/admin/bill-summary/:id/send` | ส่งสรุปเข้า LINE group ทันที (รวมข้อมูล LIFF) |
| DELETE | `/admin/bill-summary/:id` | ลบบิลที่อัปโหลดผิด |

---

## Frontend (Admin Dashboard)

### เปลี่ยนหน้า "สรุปประจำวัน" ทั้งหมด

```
┌─────────────────────────────────────────────────────────┐
│  📊 สรุปประจำวัน                                        │
│  ตั้งค่า: ส่ง 18:00 | กลุ่ม LINE: 2 กลุ่ม  [⚙️ ตั้งค่า] │
├──────────────┬──────────────────────────────────────────┤
│              │                                          │
│  📅 ธ.ค. 69  │  📋 วันที่ 10 ธ.ค. 2569                   │
│  < ธ.ค.  >   │                                          │
│              │  ไฟล์: 722 10.12.69.TXT ✅                │
│  จ อ พ พ ศ ส อ│                                          │
│  1  2  3  4  5│  ┌──────────────────────────────────────┐│
│  🟢🟢🟢🟢🟢 │  │ เซลล์   วิ่งงาน  โทร  จบ  ยอดบิล  บิล ││
│  6  7  8  9 10│  │ ฝน       8     12   2   35,049   5  ││
│  🔴🔴🟢🟢🟢 │  │ พัช      5      8   1   28,000   3  ││
│  ...         │  │ เติ้ล    3      5   -   15,200   2  ││
│              │  │ ...                                  ││
│  🟢 = อัปโหลด│  │ ──────────────────────────────────── ││
│  ✅ = ส่งแล้ว │  │ รวม     30     45   5  150,000  20  ││
│  🔴 = ไม่มี  │  └──────────────────────────────────────┘│
│  ○ = อนาคต   │                                          │
│              │  [📤 ส่งเข้ากลุ่ม] [🗑️ ลบไฟล์]           │
├──────────────┴──────────────────────────────────────────┤
│  ⬆️ อัปโหลดไฟล์ TXT จาก Express                         │
│  [ลากไฟล์มาวาง หรือ คลิกเลือกไฟล์]                       │
└─────────────────────────────────────────────────────────┘
```

#### ปฏิทิน (ซ้าย)
- แสดงเดือน เลื่อนเดือนได้
- 🟢 = อัปโหลดแล้ว (ยังไม่ส่ง)
- ✅ = อัปโหลด + ส่ง LINE แล้ว
- 🔴 = วันทำงาน แต่ยังไม่อัปโหลด (เสาร์-อาทิตย์ skip)
- คลิกวัน → แสดงรายละเอียดด้านขวา

#### รายละเอียด (ขวา) — **รวม LIFF + Express**
| Column | ที่มา |
|--------|------|
| เซลล์ | SalesRep (matched จาก bill_items) |
| วิ่งงาน | LIFF: count reports วันนั้น |
| โทร | LIFF: count calls วันนั้น (ถ้ามี field) |
| จบ | LIFF: count won วันนั้น |
| ยอดบิล | Express TXT: sales_amount |
| จำนวนบิล | Express TXT: bill_count (ถ้ามีในไฟล์) |
| %กำไร | Express TXT: profit_pct |

---

## LINE Message Format (รวม LIFF + Express)

```
📊 สรุปประจำวัน 10 ธ.ค. 69

👤 ฝน (211)
   วิ่ง 8 งาน | โทร 12 | จบ 2 งาน
   💰 ยอดบิล 35,049 ฿ (5 บิล) | กำไร 34.75%

👤 พัช (210)
   วิ่ง 5 งาน | โทร 8 | จบ 1 งาน
   💰 ยอดบิล 28,000 ฿ (3 บิล) | กำไร 38.69%

👤 เติ้ล (200)
   วิ่ง 3 งาน | โทร 5
   💰 ยอดบิล 15,200 ฿ (2 บิล) | กำไร 27.60%

...

─────────────────
📈 รวมทีม: วิ่ง 30 | จบ 5 | ยอด 150,000 ฿ | กำไร 30.9%
```

---

## Matching Logic

### Express TXT → SalesRep

```
ไฟล์: "กฤติมา (ฝน) /211"
                        └── รหัส 211

Match ลำดับ:
1. SalesRep.EmployeeCode = "211"  →  ✅ เจอ
2. ถ้าไม่เจอ → SalesRep.Nickname = "ฝน"  →  ✅ เจอ
3. ถ้ายังไม่เจอ → matched_rep_id = NULL (แสดง ❌ ใน preview)
```

---

## ลำดับการทำ

### Phase 1: Backend — Model + TXT Parser + API
1. สร้าง Model `BillUpload` + `BillItem` + migration
2. สร้าง Repository interface + implementation
3. สร้าง TXT Parser (Windows-874 → struct)
4. สร้าง Matching logic (repCode/nickname → SalesRep)
5. สร้าง Service interface + implementation (BillSummaryService)
6. สร้าง Handler + Routes
7. DI wiring

### Phase 2: Frontend — Upload + Calendar + Preview
8. สร้าง feature `bill-summary/`
9. Upload zone (drag & drop TXT)
10. Calendar component (เดือน + สถานะจุดสี)
11. Detail panel (table รวม LIFF + Express data)
12. Settings section (เวลา + กลุ่ม LINE)

### Phase 3: Cron — Auto Send LINE
13. แก้ cron job → ดึง bill_uploads + LIFF data วันนี้
14. สร้าง combined LINE message formatter
15. ส่ง + อัปเดต sent_at

---

## คำถามที่ต้องตอบก่อนทำ

1. **ไฟล์ TXT จาก Express export เป็นรายวัน (1 วัน ต่อ 1 ไฟล์) ใช่ไหม?**
   - ถ้าใช่ → ใช้ bill_date = วันนั้น
   - ถ้าเป็นช่วง → ต้อง handle date range

2. **ไฟล์ TXT มีจำนวนบิลต่อพนักงานไหม?**
   - ไฟล์ตัวอย่างที่ได้มามีแค่ยอดเงิน ไม่มีจำนวนบิล
   - ถ้าไม่มี → ต้อง export อีกรูปแบบ หรือกรอกเอง?

3. **ข้อมูล "โทรหาลูกค้า" เก็บอยู่ใน field ไหนของ LIFF?**
   - เป็น field แยกใน follow-up? หรือนับจาก note?

4. **แยกลูกค้าเก่า/ใหม่ ในยอดบิล (Express) ได้ไหม?**
   - ไฟล์ตัวอย่างมีแค่ยอดรวม ไม่แยกเก่า/ใหม่
   - ถ้าต้องแยก → ต้อง matching กับ Customer Master (Phase ถัดไป)

---

## หมายเหตุ

- ไฟล์ TXT ใช้ encoding **Windows-874** → decode ด้วย `golang.org/x/text/encoding/charmap`
- ตัวเลขเงินมี comma → parse เป็น float → แปลง satang (×100)
- รหัสพนักงานอยู่หลัง `/` เช่น `/211` → match `SalesRep.EmployeeCode`
- Fallback match ด้วยชื่อเล่นในวงเล็บ `(ฝน)` → `SalesRep.Nickname`
- วันเสาร์-อาทิตย์ ไม่ต้องอัปโหลด (ปฏิทินแสดงเป็นสีเทา)
- ถ้าวันนั้นมีข้อมูลอยู่แล้ว → ถามว่าจะ replace ไหม
