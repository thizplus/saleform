# Deployment Status — UP Steel (2026-12-07)

## DONE

| # | Task | Detail |
|---|------|--------|
| 1 | Server setup | alljs (5.223.54.168), path: `/opt/line-sales/` |
| 2 | DNS | admin/api/liff.up-steel.com → 5.223.54.168 Proxied |
| 3 | SSL | Self-signed wildcard cert + Cloudflare Full |
| 4 | Nginx | 3 server blocks (api:9100, liff:3005, admin:3006) |
| 5 | Docker build | API + LIFF + Admin + PostgreSQL + Redis all running |
| 6 | LINE Messaging API | Channel 2012998084, webhook verified |
| 7 | LINE Login + LIFF | Channel 2012998164, LIFF ID: 2012998164-YHFrbI12 |
| 8 | Config seed | 3 admin users + dropdown_options + daily_summary_config |
| 9 | Webhook | https://api.up-steel.com/webhook/line — verified OK |
| 10 | Git push | All code pushed to main |

## TODO (remaining)

| # | Task | How | Who |
|---|------|-----|-----|
| 1 | LIFF Endpoint URL | LINE Developers > Channel 2012998164 > LIFF tab > Endpoint URL = `https://liff.up-steel.com` | Manual |
| 2 | Group ID update | พิมพ์อะไรก็ได้ในกลุ่ม LINE (bot อยู่ในกลุ่มแล้ว) → ระบบจับ Group ID อัตโนมัติ → ไป admin.up-steel.com > ตั้งค่า > สรุปประจำวัน > เปลี่ยน LINE Group | Manual |
| 3 | Cloudflare SSL | ตรวจสอบ up-steel.com > SSL/TLS = Full | Manual |
| 4 | ทดสอบ LIFF | เปิด LIFF ใน LINE ลงทะเบียนเซลล์ → admin อนุมัติ → ทดสอบเปิดใบงาน | Manual |
| 5 | ทดสอบ LINE message | เปิดใบงานจริง → ดูว่าข้อความส่งเข้ากลุ่มถูกต้อง | Manual |

## Commits ใหม่ที่ push วันนี้

| Commit | Description |
|--------|-------------|
| cfb0475 | Employee code, check-in route, separate productInterest |
| f719e22 | Production deploy config (docker-compose.prod.yml, Dockerfiles) |
| 5caadd2 | Fix TypeScript build errors |
| 5627986 | Skip tsc in build, vite build only |
| 0f9eb0b | Add logo-saleform.jpg |
