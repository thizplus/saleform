import * as React from 'react'
import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { cn } from 'cn'
import { StoreProvider, ME } from '@/lib/store'
import { sites } from '@/lib/data'
import { HomePage } from '@/features/home/HomePage'
import { SiteDetailPage } from '@/features/site/SiteDetailPage'
import { NewReportPage } from '@/features/report-new/NewReportPage'
import { SuccessPage } from '@/features/report-new/SuccessPage'
import { UpdatePage } from '@/features/report-followup/UpdatePage'
import { MyStatsPage } from '@/features/stats/MyStatsPage'
import { PendingPage, RegisterPage } from '@/features/auth/RegisterPage'

const demoSite = sites.find((s) => s.repId === ME.id && s.status === 'following')!

const SCREENS = [
  { to: '/', label: 'งานของฉัน', code: 'L4' },
  { to: '/new', label: 'รายงานงานใหม่', code: 'L5' },
  { to: `/sites/${demoSite.siteCode}`, label: 'รายละเอียดหน้างาน', code: 'L7' },
  { to: `/sites/${demoSite.siteCode}/update`, label: 'อัปเดตงาน', code: 'L9' },
  { to: '/stats', label: 'ผลงานของฉัน', code: 'L10' },
  { to: '/register', label: 'ลงทะเบียนครั้งแรก', code: 'L1' },
  { to: '/pending', label: 'รออนุมัติ', code: 'L2' },
]

function Screens() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/new" element={<NewReportPage />} />
      <Route path="/success" element={<SuccessPage />} />
      <Route path="/sites/:code" element={<SiteDetailPage />} />
      <Route path="/sites/:code/update" element={<UpdatePage />} />
      <Route path="/stats" element={<MyStatsPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/pending" element={<PendingPage />} />
      <Route path="*" element={<HomePage />} />
    </Routes>
  )
}

/**
 * บนมือถือ: แอปเต็มจอ
 * บนจอกว้าง (ไว้รีวิวต้นแบบ): กรอบโทรศัพท์ 390×844 + รายการหน้าจอด้านข้าง
 * transform ที่กรอบทำให้ปุ่ม fixed อยู่ในกรอบ ไม่ลอยไปขอบจอ
 */
function Shell() {
  const { pathname } = useLocation()
  const scroller = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => { scroller.current?.scrollTo(0, 0) }, [pathname])
  const app = <div ref={scroller} className="h-full overflow-y-auto overscroll-contain bg-background"><Screens /></div>

  return (
    <div className="min-h-dvh bg-background md:flex md:items-center md:justify-center md:gap-12 md:bg-muted/60 md:p-8">
      <aside className="hidden w-64 shrink-0 md:block">
        <div className="text-xs font-bold tracking-wide text-muted-foreground">ต้นแบบ LIFF · UP Steel</div>
        <h1 className="mt-1 text-2xl font-bold">รายงานหน้างาน</h1>
        <p className="mt-2 text-sm text-muted-foreground">ใช้งานจริงในกรอบโทรศัพท์ได้ทุกปุ่ม · ข้อมูลจำลอง ผู้ใช้คือ “{ME.nickname}”</p>
        <nav className="mt-6 space-y-1">
          {SCREENS.map((s) => (
            <NavLink key={s.to} to={s.to} end
              className={({ isActive }) => cn('flex items-center gap-3 rounded-lg px-3 py-2 text-sm', isActive ? 'bg-background font-bold shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
              <span className="num w-8 text-xs text-muted-foreground">{s.code}</span>{s.label}
            </NavLink>
          ))}
        </nav>
        <p className="mt-6 text-xs leading-relaxed text-muted-foreground">ลองกด “รายงานงานใหม่” — ตำแหน่งจำลองจะอยู่ใกล้งานเดิม ระบบเตือนงานซ้ำทันทีโดยไม่ต้องมีเบอร์ กดไอคอน ↻ เพื่อย้ายไปจุดที่ไม่มีงาน</p>
      </aside>

      <div className="h-dvh md:h-[844px] md:w-[390px] md:shrink-0 md:overflow-hidden md:rounded-[44px] md:border-[10px] md:border-neutral-900 md:shadow-2xl md:[transform:translateZ(0)]">
        {app}
      </div>
    </div>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <Shell />
      </HashRouter>
    </StoreProvider>
  )
}
