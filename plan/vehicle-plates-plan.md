# Plan: ทะเบียนรถบริษัท (Vehicle Plates) — Select ใน Check-in

## สรุป
เพิ่มหมวด "ทะเบียนรถ" (`vehiclePlates`) ในระบบ Options เดิม
- **Admin**: เพิ่ม tab ใหม่ในหน้า Options — จัดการทะเบียนรถบริษัท (เพิ่ม/ลบ/เรียงลำดับ)
- **LIFF**: เปลี่ยน CheckInPage จาก `<Input>` เป็น `<Select>` เลือกทะเบียนจาก options
- **Backend**: เพิ่ม field `vehiclePlates` ใน OptionsResponse DTO

## Architecture ที่ต้องรักษา

```
Admin OptionsPage → PUT /admin/options → OptionsService → AppConfigRepository → DB (JSONB)
LIFF  CheckInPage → GET /liff/options  → OptionsService → AppConfigRepository → DB (JSONB)
```

- Options ทั้งหมดเก็บเป็น JSON ใน `app_configs` table (key: `dropdown_options`)
- ไม่ต้องสร้าง table ใหม่, ไม่ต้องแก้ migration
- ใช้ pattern เดียวกับ options อื่น (stages, competitors, amphoes ฯลฯ)

---

## Layer-by-Layer Changes

### 1. Backend — DTO
**File**: `_gofiber/domain/dto/options.go`

```diff
 type OptionsResponse struct {
     CustomerTypes  []string `json:"customerTypes"`
     DecisionMakers []string `json:"decisionMakers"`
     Stages         []string `json:"stages"`
     LostReasons    []string `json:"lostReasons"`
     Competitors    []string `json:"competitors"`
     Amphoes        []string `json:"amphoes"`
+    VehiclePlates  []string `json:"vehiclePlates"`
 }
```

### 2. Backend — Service Implementation
**File**: `_gofiber/application/serviceimpl/options_service.go`

- เพิ่ม `VehiclePlates: []string{}` ใน `defaultOptions`
- เพิ่ม merge logic:
```go
if len(dbOpts.VehiclePlates) > 0 {
    resp.VehiclePlates = dbOpts.VehiclePlates
}
```

> ไม่ต้องแก้ service interface, handler, routes, DI — เพราะใช้ struct เดิม (OptionsResponse)

### 3. Admin Frontend — Service/Types
**File**: `_admin/src/features/options/service.ts`

```diff
 export interface DropdownOptions {
     customerTypes: string[]
     decisionMakers: string[]
     stages: string[]
     lostReasons: string[]
     competitors: string[]
     amphoes: string[]
+    vehiclePlates: string[]
 }
```

### 4. Admin Frontend — OptionsPage
**File**: `_admin/src/features/options/pages/OptionsPage.tsx`

เพิ่ม 1 item ใน `FIELDS` array:
```diff
 const FIELDS = [
     { key: 'stages', label: 'ขั้นตอน', description: 'สถานะงานก่อสร้าง' },
     { key: 'customerTypes', label: 'ประเภทลูกค้า', description: 'ประเภทของลูกค้า/หน้างาน' },
     { key: 'decisionMakers', label: 'ผู้ตัดสินใจ', description: 'บทบาทผู้มีอำนาจ' },
     { key: 'lostReasons', label: 'สาเหตุจบที่อื่น', description: 'เหตุผลที่ไม่ได้งาน' },
     { key: 'competitors', label: 'คู่แข่ง', description: 'ชื่อร้าน/แบรนด์คู่แข่ง' },
     { key: 'amphoes', label: 'เขตพื้นที่', description: 'พื้นที่รับผิดชอบของเซลล์' },
+    { key: 'vehiclePlates', label: 'ทะเบียนรถ', description: 'ทะเบียนรถบริษัทสำหรับเช็คอิน' },
 ]
```

> Tab UI, drag-reorder, add/remove ทำงานอัตโนมัติตาม FIELDS array (ไม่ต้องเขียน UI ใหม่)

### 5. LIFF Frontend — Types
**File**: `_liff/src/features/report-new/types.ts`

```diff
 export interface OptionsData {
     customerTypes: string[]
     decisionMakers: string[]
     stages: string[]
     lostReasons: string[]
     competitors: string[]
+    vehiclePlates: string[]
 }
```

### 6. LIFF Frontend — CheckInPage
**File**: `_liff/src/features/checkin/CheckInPage.tsx`

เปลี่ยนจาก free-text `<Input>` เป็น `<Select>` dropdown:

```diff
- import { Input } from '@/components/ui/input'
+ import { Input } from '@/components/ui/input'
+ import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
+ import { useOptions } from '@/features/report-new/hooks'

  export function CheckInPage({ onDone }: CheckInPageProps) {
    const { data: status, isLoading } = useCheckInStatus()
+   const { data: options } = useOptions()
    ...

-   {/* ทะเบียนรถ — free text */}
-   <Input
-     id="plate"
-     value={plate}
-     onChange={(e) => setPlate(e.target.value)}
-     placeholder="เช่น กข 1234"
-   />

+   {/* ทะเบียนรถ — select จาก options */}
+   <Select value={plate} onValueChange={setPlate}>
+     <SelectTrigger className="h-12 text-base">
+       <SelectValue placeholder="เลือกทะเบียนรถ" />
+     </SelectTrigger>
+     <SelectContent>
+       {(options?.vehiclePlates || []).map((p) => (
+         <SelectItem key={p} value={p}>{p}</SelectItem>
+       ))}
+     </SelectContent>
+   </Select>
```

- ลบ pre-fill logic สำหรับ plate (ไม่จำเป็นแล้ว เพราะเป็น select)
- ถ้ามีรถคันเดียว อาจ auto-select ให้เลย

---

## ไฟล์ที่ต้องแก้ (รวม 6 ไฟล์)

| # | Layer | File | Action |
|---|-------|------|--------|
| 1 | Backend DTO | `_gofiber/domain/dto/options.go` | เพิ่ม field `VehiclePlates` |
| 2 | Backend Service | `_gofiber/application/serviceimpl/options_service.go` | เพิ่ม default + merge logic |
| 3 | Admin Types | `_admin/src/features/options/service.ts` | เพิ่ม `vehiclePlates` ใน interface |
| 4 | Admin Page | `_admin/src/features/options/pages/OptionsPage.tsx` | เพิ่ม 1 item ใน FIELDS |
| 5 | LIFF Types | `_liff/src/features/report-new/types.ts` | เพิ่ม `vehiclePlates` ใน interface |
| 6 | LIFF CheckIn | `_liff/src/features/checkin/CheckInPage.tsx` | เปลี่ยน Input เป็น Select + fetch options |

## ไฟล์ที่ไม่ต้องแก้

| Layer | File | เหตุผล |
|-------|------|--------|
| Backend Model | `domain/models/app_config.go` | เก็บเป็น JSONB อยู่แล้ว |
| Backend Repo | `infrastructure/postgres/repoimpl/app_config_repo.go` | Get/Set generic อยู่แล้ว |
| Backend Service Interface | `domain/services/options_service.go` | ใช้ `*dto.OptionsResponse` เดิม |
| Backend Handlers | `interfaces/api/handlers/admin_options.go` | Parse body เป็น OptionsResponse เดิม |
| Backend Routes | `interfaces/api/routes/routes.go` | Endpoint เดิม |
| Backend DI | `pkg/di/container.go` | Wiring เดิม |
| Migration | ไม่มี | JSONB รองรับ field ใหม่อัตโนมัติ |
| LIFF Service | `features/report-new/service.ts` | ใช้ endpoint เดิม |
| LIFF Hooks | `features/report-new/hooks.ts` | ใช้ hook เดิม (`useOptions`) |

## Build & Test

```bash
docker compose up api liff admin --build -d
```

1. Admin: เข้าหน้า Options > tab "ทะเบียนรถ" > เพิ่มทะเบียน > Save
2. LIFF: เปิด Check-in > dropdown ต้องแสดงทะเบียนที่เพิ่มไว้
