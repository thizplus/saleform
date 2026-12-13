# Plan: สรุปยอดบิล + จัดการลูกค้า/ผู้ติดต่อ

## ภาพรวม

ระบบปัจจุบัน "สรุปประจำวัน" (daily-summary) สรุปข้อมูลจากที่ sale กรอกเอง
→ เปลี่ยนเป็นระบบใหม่ที่ admin/officer **อัปโหลดไฟล์ยอดบิล** จากระบบบัญชี
แล้วสรุปส่ง LINE group พร้อม **matching ลูกค้าเก่า/ใหม่** จากฐานข้อมูลผู้ติดต่อ

---

## ไฟล์ข้อมูล

### 1. ไฟล์ยอดบิล (TXT — TIS-620 encoding)
- ไฟล์จากระบบบัญชี (Express) — `722 12.12.69.TXT`
- เนื้อหา: **วิเคราะห์ยอดขาย แยกตามเขตการขาย/พนักงานขาย**

| ข้อมูล | ตัวอย่าง |
|--------|----------|
| ช่วงวันที่ | 1 ธ.ค. 2569 ถึง 12 ธ.ค. 2569 |
| ชื่อพนักงาน + รหัส | กฤติมา (ฝน) /211 |
| เงินมัดจำ | 71,434.50 |
| มูลค่าสินค้า | 529,235.32 |
| VAT | 0.00 |
| รวมทั้งสิ้น | 529,235.32 |
| ยอดขาย | 600,669.82 |
| ต้นทุน | 434,296.16 |
| กำไรขั้นต้น | 166,373.66 |
| %กำไร | 27.70% |
| **รวมเขต** | ยอดขาย 1,245,329.88 / กำไร 384,869.20 (30.91%) |

### 2. ไฟล์ข้อมูลลูกค้า (XLSX)
- ฐานข้อมูลลูกค้าจากระบบ — `ข้อมูลลูกค้า update 18.11.69.xlsx`
- **~2,400 รายชื่อ**

| Column | หัวข้อ | ตัวอย่าง |
|--------|--------|----------|
| A | รหัสลูกค้า | ก001 |
| B | ชื่อ-สกุล | คุณ กฤษดา ทนหมื่นไวย |
| C | เบอร์โทรหลัก | 0989091400 |
| D | เบอร์โทรสำรอง | 0808802343 |
| E | พนักงานขาย (รหัส) | 101 |
| F | Update | 19.12.67 |
| G | หมายเหตุ | - |

---

## สิ่งที่ต้องสร้าง

### Feature 1: ฐานข้อมูลลูกค้า (Customer Master)

> จัดการรายชื่อลูกค้าที่ **มียอดซื้อในระบบบัญชี** เพื่อใช้ matching กับ contact ที่ sale กรอก

#### Backend
| งาน | รายละเอียด |
|-----|-----------|
| Model `Customer` | `code`, `name`, `phone`, `phone2`, `repCode`, `note`, `updatedAt` |
| Import API | `POST /admin/customers/import` — รับ XLSX, parse, upsert by `code` |
| List API | `GET /admin/customers` — ค้นหา/filter |
| Match API | `GET /admin/customers/match?phone=xxx` — matching by phone |

#### Frontend (Admin)
| งาน | รายละเอียด |
|-----|-----------|
| หน้า "ลูกค้า" | table แสดงรายชื่อ + ค้นหา + filter ตาม rep |
| ปุ่ม "นำเข้า XLSX" | upload dialog → preview → confirm import |
| Badge ลูกค้าเก่า/ใหม่ | match phone กับ contact ของ sale |

#### Matching Logic (ลูกค้าเก่า vs ใหม่)
```
Contact ที่ sale กรอก (sites.contacts)
  ↓ เบอร์โทร
Customer Master (จาก XLSX)
  ↓ match by phone (normalize 0xx → +66xx)

ผลลัพธ์:
- ✅ เจอ → "ลูกค้าเก่า" (แสดง code + ชื่อจากระบบ)
- ❌ ไม่เจอ → "ลูกค้าใหม่"
```

---

### Feature 2: สรุปยอดบิล (Bill Summary)

> Admin อัปโหลดไฟล์ TXT จากระบบบัญชี → parse → สรุปส่ง LINE group

#### Backend
| งาน | รายละเอียด |
|-----|-----------|
| Parse TXT | อ่าน TIS-620, extract ข้อมูลรายพนักงาน + รวมเขต |
| Match Rep | จับคู่ชื่อ/รหัสพนักงานในไฟล์ กับ SalesRep ในระบบ (by employeeCode or nickname) |
| Upload API | `POST /admin/bill-summary/upload` — รับ TXT, parse, return preview |
| Send API | `POST /admin/bill-summary/send` — ส่ง LINE message ไป group |
| Model `BillSummary` | `dateFrom`, `dateTo`, `totalSales`, `totalCost`, `totalProfit`, `profitPct`, `items[]` |
| Model `BillSummaryItem` | `repName`, `repCode`, `deposit`, `salesAmount`, `vat`, `cost`, `profit`, `profitPct`, `matchedRepId` |

#### Frontend (Admin)
| งาน | รายละเอียด |
|-----|-----------|
| เปลี่ยนหน้า "สรุปประจำวัน" | จาก config เดิม → หน้าอัปโหลด + preview + ส่ง |
| Upload area | ลาก TXT มาวาง หรือเลือกไฟล์ |
| Preview table | แสดงข้อมูลรายพนักงาน + จับคู่กับ rep ในระบบ |
| ปุ่ม "ส่งสรุปเข้ากลุ่ม" | เลือก LINE group → ส่ง message |

#### LINE Message Format (ตัวอย่าง)
```
📊 สรุปยอดบิล 1-12 ธ.ค. 69

👤 ฝน (211): ยอด 600,669 | กำไร 166,373 (27.7%)
👤 พัช (210): ยอด 227,955 | กำไร 88,186 (38.7%)
👤 เติ้ล (200): ยอด 278,864 | กำไร 76,962 (27.6%)
👤 บอม (212): ยอด 79,074 | กำไร 31,007 (39.2%)
...

💰 รวม: ยอด 1,245,329 | กำไร 384,869 (30.9%)
```

---

### Feature 3: หน้าผู้ติดต่อ (Contact Management)

> แสดง contact ทั้งหมดที่ sale กรอกจากใบงาน + แสดงสถานะ ลูกค้าเก่า/ใหม่

#### Frontend (Admin)
| งาน | รายละเอียด |
|-----|-----------|
| หน้า "ผู้ติดต่อ" (เมนูใหม่) | table: ชื่อ, เบอร์, จากงาน, เซลล์, สถานะ(เก่า/ใหม่) |
| Filter | ตาม rep, ตามสถานะ (เก่า/ใหม่), ค้นหา |
| Badge | 🟢 ลูกค้าเก่า (มีใน customer master) / 🟡 ลูกค้าใหม่ |
| Link ไปงาน | กดชื่อ → เปิดงานที่เกี่ยวข้อง |

#### Backend
| งาน | รายละเอียด |
|-----|-----------|
| List contacts API | `GET /admin/contacts` — ดึง contacts จาก sites + match กับ customer master |
| Enrich response | เพิ่ม `isExistingCustomer`, `customerCode`, `customerName` |

---

## ลำดับการทำ

### Phase 1: ฐานข้อมูลลูกค้า (Customer Master)
1. สร้าง Model + Migration
2. สร้าง Import XLSX API (parse + upsert)
3. สร้างหน้า Admin "ลูกค้า" + upload
4. สร้าง matching API (by phone)

### Phase 2: สรุปยอดบิล (Bill Summary)
5. สร้าง TXT parser (TIS-620 → struct)
6. สร้าง Upload + Preview API
7. สร้าง Send to LINE API
8. เปลี่ยนหน้า "สรุปประจำวัน" → upload + preview + send

### Phase 3: หน้าผู้ติดต่อ
9. สร้าง Admin contacts API (+ matching)
10. สร้างหน้า "ผู้ติดต่อ" ใน admin

---

## สิ่งที่ไม่ต้องแก้

- LIFF — sale กรอก contact เหมือนเดิม
- Backend sites/reports — ไม่เปลี่ยน
- Daily summary push (cron เดิม) — อาจจะลบทีหลังถ้าไม่ใช้แล้ว

## หมายเหตุ

- ไฟล์ TXT จากระบบบัญชีใช้ encoding **TIS-620 (Windows-874)** ต้อง decode ก่อน parse
- รหัสพนักงานในไฟล์ TXT (เช่น /211) ต้อง match กับ `SalesRep.EmployeeCode` ในระบบ
- เบอร์โทรต้อง normalize (ตัด -, เติม 0 นำหน้า) ก่อน matching
- ข้อมูลลูกค้า ~2,400 รายชื่อ — ใช้ bulk upsert
