# Plan: Refactor LIFF — แยก Role Structure

## ปัญหาปัจจุบัน

1. **if (isAdmin) กระจายทั่ว** — HomePage, App.tsx, liff_site handler ใช้เช็ค role inline
2. **features/site กับ features/sites แยกกัน** — สับสน (singular = edit/update, plural = list/detail)
3. **ทุก role ใช้ route เดียวกัน** — admin เห็นปุ่มที่ไม่ควรเห็น ต้อง hide ทีหลัง
4. **ไม่มีโครงสร้างรองรับ admin-specific features** เช่น assign งาน, เห็นทุกงาน

---

## โครงสร้างปัจจุบัน

```
features/
├── auth/           ← ทุก role ใช้ร่วม (OK)
├── checkin/        ← sales/surveyor เท่านั้น (admin skip)
├── sites/          ← list + detail + stats (ทุก role ใช้ร่วม)
│   ├── types.ts, service.ts, hooks.ts
│   ├── pages/HomePage.tsx        ← มี if(isAdmin) ซ่อนปุ่ม
│   ├── pages/SiteDetailPage.tsx
│   └── pages/MyStatsPage.tsx
├── site/           ← edit + update (ชื่อ confusing)
│   ├── EditSitePage.tsx
│   └── UpdateSitePage.tsx
└── report-new/     ← sales/surveyor เท่านั้น (admin block)
```

---

## โครงสร้างใหม่ที่เสนอ

### แนวคิด: แยก Layout + แชร์ Components

```
features/
├── auth/                   ← ทุก role (ไม่เปลี่ยน)
│   ├── service.ts
│   ├── hooks.ts
│   ├── useBootstrapAuth.ts
│   └── pages/

├── checkin/                ← sales/surveyor (ไม่เปลี่ยน)

├── sites/                  ← shared types, service, hooks, components
│   ├── types.ts            ← SiteBrief, SiteDetail, ContactBrief, etc.
│   ├── service.ts          ← API calls (ใช้ร่วมทุก role)
│   ├── hooks.ts            ← React Query hooks
│   ├── components/         ← shared components
│   │   ├── SiteCard.tsx         ← ย้ายจาก HomePage (reuse)
│   │   ├── SiteInfoGrid.tsx     ← ย้ายจาก SiteDetailPage
│   │   ├── ReportTimeline.tsx   ← ย้ายจาก SiteDetailPage
│   │   ├── FollowUpSheet.tsx
│   │   └── SiteDetailSheet.tsx
│   └── index.ts

├── sales/                  ← sales + surveyor layout & pages
│   ├── pages/
│   │   ├── SalesHomePage.tsx        ← "งานของฉัน" + ปุ่มรายงานใหม่
│   │   ├── SiteDetailPage.tsx       ← ดูงานตัวเอง + ปุ่ม edit/update
│   │   ├── EditSitePage.tsx         ← ย้ายจาก features/site/
│   │   ├── UpdateSitePage.tsx       ← ย้ายจาก features/site/
│   │   └── MyStatsPage.tsx          ← สถิติตัวเอง
│   └── index.ts

├── admin-liff/             ← admin layout & pages (ใหม่)
│   ├── pages/
│   │   ├── AdminHomePage.tsx        ← "ทุกใบงาน" + filter + assign
│   │   ├── AdminSiteDetailPage.tsx  ← ดูงาน + แก้ไข + assign
│   │   └── AdminEditSitePage.tsx    ← แก้ไขงาน (ไม่มี ownership check)
│   └── index.ts

└── report-new/             ← sales/surveyor เท่านั้น (ไม่เปลี่ยน)
```

### Routes แยกตาม Role

```typescript
// routes/AppRoutes.tsx
function AppRoutes() {
  const isAdmin = useAuthStore((s) => s.profile?.isAdmin)

  if (isAdmin) return <AdminRoutes />
  return <SalesRoutes />
}

// routes/SalesRoutes.tsx — เหมือนเดิม
<Routes>
  <Route path="/" element={<SalesHomePage />} />
  <Route path="/new" element={<NewReportPage />} />
  <Route path="/sites/:code" element={<SiteDetailPage />} />
  <Route path="/sites/:code/edit" element={<EditSitePage />} />
  <Route path="/sites/:code/update" element={<UpdateSitePage />} />
  <Route path="/my-stats" element={<MyStatsPage />} />
  <Route path="/evening-summary" element={<EveningSummaryPage />} />
</Routes>

// routes/AdminRoutes.tsx — admin เท่านั้น
<Routes>
  <Route path="/" element={<AdminHomePage />} />
  <Route path="/sites/:code" element={<AdminSiteDetailPage />} />
  <Route path="/sites/:code/edit" element={<AdminEditSitePage />} />
</Routes>
```

---

## สิ่งที่ต้องทำ (Step by step)

### Phase 1: แยก Route ตาม Role (ไม่กระทบ UI)
| # | งาน | ขนาด |
|---|-----|------|
| 1 | สร้าง `routes/SalesRoutes.tsx` ย้าย route เดิมไป | เล็ก |
| 2 | สร้าง `routes/AdminRoutes.tsx` route สำหรับ admin | เล็ก |
| 3 | `AppRoutes.tsx` เช็ค isAdmin แล้ว render route ที่ถูกต้อง | เล็ก |

### Phase 2: แยก Pages ตาม Role
| # | งาน | ขนาด |
|---|-----|------|
| 4 | Extract shared components จาก HomePage → `SiteCard.tsx` | เล็ก |
| 5 | สร้าง `sales/pages/SalesHomePage.tsx` (เอา HomePage มา ลบ isAdmin check) | เล็ก |
| 6 | สร้าง `admin-liff/pages/AdminHomePage.tsx` (ทุกใบงาน + filter) | กลาง |
| 7 | ย้าย `site/EditSitePage.tsx` → `sales/pages/EditSitePage.tsx` | เล็ก |
| 8 | ย้าย `site/UpdateSitePage.tsx` → `sales/pages/UpdateSitePage.tsx` | เล็ก |
| 9 | สร้าง `admin-liff/pages/AdminSiteDetailPage.tsx` (canEdit ทุกงาน + assign) | กลาง |
| 10 | สร้าง `admin-liff/pages/AdminEditSitePage.tsx` (ไม่เช็ค ownership) | กลาง |

### Phase 3: Extract Shared Components
| # | งาน | ขนาด |
|---|-----|------|
| 11 | Extract `SiteInfoGrid` จาก SiteDetailPage | เล็ก |
| 12 | Extract `ReportTimeline` จาก SiteDetailPage | เล็ก |
| 13 | Extract `ContactList` display component | เล็ก |

### Phase 4: Cleanup
| # | งาน | ขนาด |
|---|-----|------|
| 14 | ลบ `features/site/` folder (ย้ายไป sales/ แล้ว) | เล็ก |
| 15 | ลบ if(isAdmin) checks จาก pages ที่ย้ายแล้ว | เล็ก |
| 16 | อัปเดต barrel exports (index.ts) | เล็ก |

---

## ข้อดีของโครงสร้างใหม่

| ก่อน | หลัง |
|------|------|
| `if (isAdmin)` กระจาย 5+ ไฟล์ | แต่ละ role มี page แยก |
| features/site vs features/sites สับสน | sales/ รวม page ของ sales ไว้ที่เดียว |
| admin ต้อง hide ปุ่มสร้างงาน | admin ไม่มีปุ่มสร้างงานตั้งแต่แรก |
| แก้ feature admin อาจ break sales | แยก page → แก้ได้อิสระ |
| Shared logic อยู่ใน page | Extract เป็น component → reuse |

## สิ่งที่ไม่ต้องแก้

- `features/auth/` — ทุก role ใช้ร่วม
- `features/checkin/` — sales/surveyor ใช้ (admin skip ที่ App.tsx)
- `features/report-new/` — sales/surveyor ใช้
- `features/sites/types.ts, service.ts, hooks.ts` — shared data layer
- `stores/auth.ts` — shared
- `constants/` — shared
- Backend — ไม่ต้องแก้เลย (เป็น refactor frontend อย่างเดียว)
