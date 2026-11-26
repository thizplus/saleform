# แผนนำเข้าข้อมูลบิลจาก Express — แทนการกรอกมือ

> จากข้อความลูกค้า 23 พ.ย. 2569
> ไฟล์ตัวอย่าง: `ARSA_ASD 17.11.69 SDF file.txt`

---

## สรุปความต้องการ

1. **Admin อัพโหลดไฟล์จาก Express** ทุกวัน (text report ยอดขาย)
2. **ระบบ parse ไฟล์** → แยก invoice/ยอด/พนักงาน
3. **สรุปประจำวัน** ใช้ยอดจาก Express **แทนที่เซลล์กรอกเอง** (ไม่ต้องกรอกยอดบิลตอนสรุปเย็นอีก)
4. **Map Invoice → ใบงาน** ถ้ามีเปิดบิล ใบงานนั้นแสดงเลข Invoice ได้
5. **Admin กำหนดรหัสพนักงาน Express** ให้เซลล์แต่ละคน

---

## วิเคราะห์ไฟล์ Express

### Encoding
- **TIS-620** (ไม่ใช่ UTF-8) — ต้องแปลงก่อน parse
- Go: ใช้ `golang.org/x/text/encoding/charmap` แปลง TIS-620 → UTF-8

### โครงสร้างไฟล์ (fixed-width text report)

```
หัวรายงาน: "อาร์ซ่าอัพสตีลจำกัด (สำนักงานใหญ่)"
วันที่: 17 พ.ย. 2569 ถึง 17 พ.ย. 2569

กลุ่มตามพนักงานขาย:
  พนักงานขาย : กิตติกร(กก)/211        ← ชื่อ(ชื่อเล่น)/รหัส

  เลขใบ        วันที่   ลูกค้า  V  ส่วนลด    เงินหัก    ราคาเต็ม   VAT    รวม      วันครบ   อ้างอิง  สถานะ   ราคาเต็ม    ต้นทุน     กำไร    (%กำไร)
  IV6911163    17/11/69  ค099    0           0.00        82.50     0.00    82.50   17/11/69          Y        82.50       0.00     82.50  (100.00)
  IV6911168    17/11/69  ค229    0           0.00    20,687.00     0.00 20,687.00  17/11/69          N     20,687.00  10,445.26 10,241.74  (49.51)
  ...
  รวม กิตติกร(กก)/211                       0.00    54,157.12     0.00 54,157.12                   54,157.12  33,555.31 20,601.81  (38.04)

รวมทั้งหมด                                15,605.10  139,549.22    0.00 139,549.22               155,154.32 100,283.13 54,871.19  (35.37)
```

### ข้อมูลที่ parse ได้

| Field | ตัวอย่าง | ใช้ทำอะไร |
|-------|---------|----------|
| รหัสพนักงาน | /211 | match กับเซลล์ในระบบ |
| ชื่อพนักงาน | กิตติกร(กก) | ยืนยัน match |
| เลข Invoice | IV6911163 | เก็บอ้างอิง + ผูกกับใบงาน |
| วันที่ | 17/11/69 | วันที่บิล |
| รหัสลูกค้า | ค099 | match กับ site (ถ้ามี) |
| ยอดขาย | 82.50 | ยอดบิล |
| ต้นทุน | 0.00 | (optional) |
| กำไร | 82.50 | (optional) |
| % กำไร | 100.00 | (optional) |

---

## สิ่งที่ต้องทำ

### Phase 1: Backend — Parse + เก็บข้อมูล

#### 1.1 DB Model

```go
// ข้อมูลบิลรายวันจาก Express
type DailyBilling struct {
    BaseModel
    ImportDate    time.Time  // วันที่ import
    BillingDate   time.Time  // วันที่บิล (จากไฟล์)
    InvoiceNo     string     // เลข invoice เช่น IV6911163
    ExpressRepCode string    // รหัสพนักงาน Express เช่น /211
    RepID         *uuid.UUID // match กับเซลล์ในระบบ (null ถ้ายัง match ไม่ได้)
    SiteID        *uuid.UUID // match กับใบงาน (null ถ้ายัง match ไม่ได้)
    CustomerCode  string     // รหัสลูกค้า Express เช่น ค099
    Amount        float64    // ยอดขาย
    CostAmount    float64    // ต้นทุน
    ProfitAmount  float64    // กำไร
    ProfitPct     float64    // % กำไร
    RawLine       string     // บรรทัดดิบ (เก็บไว้ debug)
}
```

#### 1.2 เพิ่ม field ที่ SalesRep

```go
// เพิ่มใน models/sales_rep.go
ExpressCode string // รหัสพนักงาน Express เช่น "211"
```

#### 1.3 เพิ่ม field ที่ Site (optional)

```go
// เพิ่มใน models/site.go
ExpressCustomerCode string // รหัสลูกค้า Express เช่น "ค099"
```

#### 1.4 Parser

```go
// pkg/expressparser/parser.go
// - อ่านไฟล์ TIS-620 → แปลง UTF-8
// - Parse fixed-width format
// - แยกกลุ่มตามพนักงาน
// - return []ExpressInvoice
```

#### 1.5 API Endpoints

| Method | Endpoint | ทำอะไร |
|--------|----------|--------|
| POST | `/admin/billing/upload` | อัพโหลดไฟล์ Express → parse → เก็บ |
| GET | `/admin/billing?date=YYYY-MM-DD` | ดูบิลที่ import แล้ว |
| PATCH | `/admin/billing/:id` | แก้ไข match (เช่น ผูกกับ site) |

### Phase 2: Admin UI

#### 2.1 หน้า "นำเข้าบิล" (ใหม่)
- ปุ่ม "เลือกไฟล์" → อัพโหลด
- แสดงผลลัพธ์: จำนวน invoice, ยอดรวม, แยกรายพนักงาน
- แสดง warning ถ้า match พนักงานไม่ได้ (รหัสไม่ตรง)

#### 2.2 เพิ่ม "รหัส Express" ในหน้าเซลล์ (Admin)
- เพิ่ม field "รหัสพนักงาน Express" ในตาราง/แก้ไขเซลล์
- ใช้ตอน match invoice กับเซลล์

#### 2.3 แสดง Invoice ในใบงาน (optional)
- ถ้า site มี expressCustomerCode → แสดง invoices ที่ match
- หรือ Admin ผูก invoice กับ site ด้วยมือ

### Phase 3: ปรับสรุปประจำวัน

#### 3.1 ใช้ยอดจาก Express แทนการกรอก
- สรุปประจำวัน LINE: ยอดบิลดึงจาก `daily_billing` แทน `daily_check_ins`
- จำนวนบิล = COUNT invoices ของวันนั้น

#### 3.2 สรุปเย็น (LIFF)
- **ตัดยอดบิลออก** จากฟอร์มสรุปเย็น (ไม่ต้องกรอกแล้ว)
- เหลือแค่: ไมล์เย็น, โทรติดตามกี่ราย

---

## ลำดับการทำงาน

| Step | งาน | ขนาด |
|------|------|------|
| 1 | เพิ่ม `ExpressCode` ใน SalesRep model + Admin UI | เล็ก |
| 2 | สร้าง `DailyBilling` model + migration | เล็ก |
| 3 | สร้าง Express file parser (TIS-620 → parse invoices) | กลาง |
| 4 | สร้าง upload API + match logic | กลาง |
| 5 | สร้าง Admin UI หน้า "นำเข้าบิล" | กลาง |
| 6 | ปรับสรุปประจำวัน ใช้ยอดจาก Express | เล็ก |
| 7 | ปรับ LIFF สรุปเย็น ตัด field ยอดบิล | เล็ก |
| 8 | (Optional) Map invoice → site | กลาง |

---

## คำถามที่ต้องถามลูกค้า

1. **ไฟล์ export ชื่อเดียวกันทุกวันไหม?** หรือมี pattern เช่น `ARSA_ASD DD.MM.YY SDF file.txt`
2. **รหัสพนักงานใน Express (/101, /211 ฯลฯ)** — ตรงกับเซลล์คนไหนบ้าง? (ต้อง map ครั้งแรก)
3. **รหัสลูกค้า (ค099, ค229)** — ใช้ระบบเดียวกับที่จะผูกกับใบงานไหม? หรือเป็นคนละระบบ?
4. **ยอดที่ใช้สรุป**: ใช้ "ราคาเต็ม" (ยอดขาย) หรือ "กำไร" หรือ "รวม VAT"?
5. **เวลา upload**: Upload ก่อนสรุปประจำวัน หรือ upload ตอนไหนก็ได้?
