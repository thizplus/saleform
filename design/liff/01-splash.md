# 01 · Splash / กำลังเข้าสู่ระบบ

> **Route:** (ก่อนเข้าแอป ทุกคน)  
> **ไฟล์โค้ด:** `features/auth/pages/LoadingPage.tsx`, `src/assets/logo-saleform.jpg`, `index.html (title, theme-color)`  
> **ต้นแบบบน canvas:** [กำลังเข้าสู่ระบบ](https://claude.ai/artifact/9d1QhH9M96nrFV7BNAGXyy#artboard-Splash) · [ช้า / ไม่สำเร็จ](https://claude.ai/artifact/9d1QhH9M96nrFV7BNAGXyy#artboard-SplashError)  
> **ก่อนเริ่ม:** อ่าน [00-design-system.md](00-design-system.md) และทำ component กลางให้เสร็จก่อน

## ดีไซน์ใหม่

| กำลังเข้าสู่ระบบ | ช้า / ไม่สำเร็จ |
| --- | --- |
| ![](screens/01-splash-splash.png) | ![](screens/01-splash-splasherror.png) |

## ตอนนี้ในโค้ด (ตรวจ 15 ธ.ค. 2569)

พื้นขาว โลโก้ **saleform** (ไฟล์ `logo-saleform.jpg` ตัวดำบนพื้นขาว กว้าง `w-36`) ไอคอนหมุนสีเทา + "กำลังเข้าสู่ระบบ..." · สถานะ `slow` / `error` แสดงข้อความเทา + ปุ่มหลัก (ดำ) "ลองอีกครั้ง" · `<title>` ของ `index.html` เป็น `liff`

## สิ่งที่ต้องเปลี่ยน — ตอนนี้ → ใหม่

_ทำให้ครบทุกแถว · ตรวจรับทีละแถว_

| # | ส่วน | ตอนนี้ | ใหม่ |
| --- | --- | --- | --- |
| 01.1 | พื้นหลัง | ขาว | **กรมท่า `#062152` เต็มจอ** (`min-h-dvh bg-primary`) |
| 01.2 | โลโก้ | โลโก้ saleform สีดำ | **โลโก้ UP STEEL** (`design/screens/logo-upsteel.jpg` → เก็บเป็น `src/assets/logo-upsteel.jpg`) ในกล่องขาว 112×112 มุม 10px เงา `0 8px 24px rgba(0,0,0,.18)` รูปข้างใน 92×84 `object-contain` |
| 01.3 | ชื่อระบบ | ไม่มี | ใต้โลโก้: **"UP STEEL"** ขาว + **"SALES TEAM"** ส้ม `#F79A5B` (Noto Sans Thai 20/700, letter-spacing .06em) · บรรทัดรอง "ระบบรายงานหน้างาน" `#C9D6EA` 13px |
| 01.4 | ตำแหน่ง | ทุกอย่างกองกลางจอ | โลโก้+ชื่อ อยู่กลางจอ · **สถานะ (spinner/ข้อความ/ปุ่ม) ชิดล่าง** ห่างขอบล่าง 56px |
| 01.5 | กำลังโหลด | `Loader2` สีเทา | วงหมุน 28px เส้น 3px ขาวโปร่ง `rgba(255,255,255,.25)` + หัวสีขาว · ข้อความ `#DCE5F2` 14px |
| 01.6 | slow / error | ข้อความเทา + ปุ่มดำ | หัวข้อขาว 16/600 ("เชื่อมต่อช้า" / "เข้าสู่ระบบไม่สำเร็จ") + คำอธิบาย `#C9D6EA` 13px + **ปุ่มเต็มกว้างพื้นขาว ตัวกรมท่า** 52px "ลองอีกครั้ง" (บนพื้นเข้มใช้ปุ่มขาวแทนปุ่มกรมท่า) |
| 01.7 | index.html | `<title>liff</title>` | `<title>UP STEEL SALES TEAM</title>` + `<meta name="theme-color" content="#062152">` (แถบบนของ LINE/มือถือเป็นสีเดียวกับ splash) |

## ข้อมูลที่ใช้ (ห้ามเปลี่ยน API)

| ข้อมูล | มาจาก | สถานะ |
| --- | --- | --- |
| status | `useBootstrapAuth()` → loading / slow / error | มีแล้ว |
| onRetry | prop เดิม | มีแล้ว |

## ขั้นตอนทำ

1. คัดลอก `design/screens/logo-upsteel.jpg` ไปไว้ที่ `src/assets/logo-upsteel.jpg` แล้วเปลี่ยน import ใน `LoadingPage.tsx` (ไม่ต้องลบไฟล์ saleform ถ้ายังใช้ที่อื่น — ตอนนี้ไม่มีที่อื่นใช้)
2. ห่อทั้งหน้าเป็น `div` พื้น `bg-primary` แบ่ง 2 ส่วน: บน `flex-1` จัดกลาง (โลโก้+ชื่อ) / ล่าง (สถานะ) `pb-14`
3. ทำกล่องโลโก้ตามตาราง · `alt="UP STEEL"`
4. ทำ 3 สถานะตามภาพ L0 และ L0b · ปุ่ม "ลองอีกครั้ง" ใช้ `variant` ใหม่ `inverse` (พื้นขาว ตัว primary) ใน `button.tsx`
5. แก้ `index.html` (title + theme-color)

## ต้องคงไว้ (ห้ามแตะ logic)

- logic `status` / `onRetry` เดิมทั้งหมด

## ตรวจรับ

- [ ] เทียบกับภาพด้านบนบนมือถือจริง (กว้าง 390px) ทุกแถวในตาราง 01.x ผ่าน
- [ ] เปิด LIFF แล้วเห็นพื้นกรมท่าตั้งแต่วินาทีแรก ไม่มีจอขาวกะพริบ (ถ้ามี ให้ใส่ `background:#062152` ที่ `body` ใน `index.html` ระหว่างโหลด JS)
- [ ] ไม่มีคำว่า saleform บนจอ
- [ ] ปุ่ม "ลองอีกครั้ง" กดแล้วเรียก `onRetry`
- [ ] ไม่มี `rounded-full` (ยกเว้น avatar/จุด), `rounded-xl`, สีเขียว/เหลือง/ส้มในหน้านี้
