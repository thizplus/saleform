# แก้ไขระบบเช็คอิน — ตาม feedback ลูกค้า (Orn)

## สรุป feedback
1. **ตอนเช็คอินไม่ต้องแสดง "วิ่งวันนี้" ใน LINE message** — ลบบรรทัด `📏 วิ่งวันนี้: X กม.` ออกจากข้อความเช็คอิน
2. **DailyKM ยังคำนวณเก็บใน DB ปกติ** — ดูจากหลังบ้าน (Admin) ได้ ไม่โชว์ใน LINE
3. **เลขไมล์ยังคงเป็นช่องบังคับ** ทั้งเช็คอินเช้าและสรุปงานเย็น (ตอนนี้บังคับอยู่แล้ว ไม่ต้องแก้)
4. **เพิ่มฟิลด์ "เส้นทางวิ่ง"** แทน "วิ่งวันนี้" — เซลล์กรอกโซน/พื้นที่ที่จะวิ่งวันนี้

## รายการแก้ไข

### 1. ลบ "วิ่งวันนี้" จาก LINE message เช็คอิน
**ไฟล์**: `_gofiber/application/serviceimpl/message_builder.go`
- **BuildCheckInMessages** (บรรทัด ~264-266): ลบบรรทัด `📏 วิ่งวันนี้: X กม.`
- DailyKM ยังคำนวณ + เก็บ DB เหมือนเดิม แค่ไม่ส่งใน LINE

### 2. เพิ่มฟิลด์ "เส้นทางวิ่ง" (Route) ในเช็คอิน
เซลล์กรอกว่าวันนี้จะวิ่งโซนไหน เช่น "โซนนครราชสีมา-ปากช่อง"

#### Backend
- **Model** `_gofiber/domain/models/checkin.go`: เพิ่ม `Route string` ใน DailyCheckIn
- **DTO** `_gofiber/domain/dto/checkin.go`:
  - `CheckInRequest`: เพิ่ม `Route string json:"route"`
  - `CheckInResponse`: เพิ่ม `Route string json:"route"`
  - `AdminCheckInRow`: เพิ่ม `Route string json:"route"`
- **Service** `_gofiber/application/serviceimpl/checkin_service.go`: map Route จาก request ไป model
- **Message Builder**: เพิ่มบรรทัด `🗺️ เส้นทาง: {route}` ใน BuildCheckInMessages (แทน วิ่งวันนี้)

#### Frontend (LIFF)
- **CheckInPage.tsx**: เพิ่ม input field "เส้นทางวิ่ง" (text, ไม่บังคับ)
- **service/hooks**: เพิ่ม `route` ใน request type

### 3. ไม่ต้องแก้ (ยืนยัน)
- เลขไมล์เช้า: บังคับอยู่แล้ว (`validate:"required,min=0"`)
- เลขไมล์เย็น: บังคับอยู่แล้ว (`validate:"required,min=0"`)
- DailyKM: ยังคำนวณ + เก็บ DB + แสดงใน Admin เหมือนเดิม
- สรุปงานเย็น (EveningSummaryPage): `วิ่งวันนี้` แสดงเฉพาะใน LIFF form ไม่ได้ส่ง LINE (ลูกค้าพูดถึงเฉพาะ LINE message)

### 4. สรุปงานเย็น — "วิ่งวันนี้" ใน LINE message
**ไฟล์**: `_gofiber/application/serviceimpl/message_builder.go`
- **BuildEveningSummaryMessages** (บรรทัด ~336-337): ยังมี `📏 ระยะทางวันนี้: X กม.`
- ลูกค้าพูดถึงเช็คอินเช้า แต่ต้องถามว่าตอนเย็นยังแสดงไหม? (น่าจะเก็บไว้เพราะเป็นสรุป)
