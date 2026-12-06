import * as React from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  BarChart3, Building2, CalendarClock, LayoutDashboard, MapPinned, Moon, SearchX, Settings, Sun, UserCog, Users,
} from 'lucide-react'
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader,
  SidebarInset, SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarRail, SidebarTrigger,
} from '@/components/ui/sidebar'
import { Separator } from '@/components/ui/separator'
import { Button } from '@/components/ui/button'
import { pipeline } from '@/lib/analytics'
import { reps } from '@/lib/data'

const NAV = [
  {
    label: 'รายงาน',
    items: [
      { to: '/', icon: LayoutDashboard, label: 'ภาพรวม' },
      { to: '/performance', icon: BarChart3, label: 'ผลงานเซลล์' },
      { to: '/areas', icon: MapPinned, label: 'พื้นที่' },
      { to: '/lost', icon: SearchX, label: 'สาเหตุจบที่อื่น' },
    ],
  },
  {
    label: 'งาน',
    items: [
      { to: '/sites', icon: Building2, label: 'หน้างาน' },
      { to: '/follow-ups', icon: CalendarClock, label: 'ต้องติดตาม', badge: 'overdue' as const },
    ],
  },
  {
    label: 'จัดการ',
    items: [
      { to: '/reps', icon: Users, label: 'เซลล์', badge: 'pending' as const },
      { to: '/options', icon: Settings, label: 'ตั้งค่าตัวเลือก', disabled: true },
      { to: '/users', icon: UserCog, label: 'ผู้ใช้ระบบ', disabled: true },
    ],
  },
]

export const PAGE_TITLES: Record<string, string> = {
  '': 'ภาพรวม', performance: 'ผลงานเซลล์', areas: 'พื้นที่', lost: 'สาเหตุจบที่อื่น', sites: 'หน้างาน',
  'follow-ups': 'ต้องติดตาม', reps: 'เซลล์',
}

function AppSidebar() {
  const { pathname } = useLocation()
  const badges = { overdue: pipeline({ repId: null, amphoe: null }).overdue, pending: reps.filter((r) => r.status === 'pending').length }
  const isActive = (to: string) => (to === '/' ? pathname === '/' : pathname.startsWith(to))
  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<NavLink to="/" />}>
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <span className="text-xs font-black">UP</span>
              </div>
              <div className="grid flex-1 text-left leading-tight">
                <span className="truncate text-sm font-bold">UP Steel</span>
                <span className="truncate text-xs text-muted-foreground">ระบบรายงานหน้างาน</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {NAV.map((g) => (
          <SidebarGroup key={g.label}>
            <SidebarGroupLabel>{g.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {g.items.map((item) => (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton
                      isActive={isActive(item.to)}
                      tooltip={item.label}
                      disabled={'disabled' in item && item.disabled}
                      className="data-[disabled]:opacity-50"
                      render={'disabled' in item && item.disabled ? undefined : <NavLink to={item.to} />}
                    >
                      <item.icon />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                    {'badge' in item && item.badge && badges[item.badge] > 0 && (
                      <SidebarMenuBadge className={item.badge === 'overdue' ? 'bg-warning-soft text-warning-ink' : 'bg-muted'}>
                        <span className="num">{badges[item.badge]}</span>
                      </SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg">
              <span className="flex size-8 items-center justify-center rounded-full bg-muted text-xs font-bold">อร</span>
              <div className="grid flex-1 text-left leading-tight">
                <span className="truncate text-sm font-bold">น้าอร</span>
                <span className="truncate text-xs text-muted-foreground">ผู้ดูแลระบบ</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

function ThemeToggle() {
  const [dark, setDark] = React.useState(() => document.documentElement.classList.contains('dark'))
  React.useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    try { localStorage.setItem('theme', dark ? 'dark' : 'light') } catch { /* storage อาจใช้ไม่ได้ */ }
  }, [dark])
  return (
    <Button variant="ghost" size="icon" onClick={() => setDark((d) => !d)} aria-label="สลับธีม">
      {dark ? <Sun /> : <Moon />}
    </Button>
  )
}

export function AppLayout() {
  const { pathname } = useLocation()
  const seg = pathname.split('/')[1] ?? ''
  const title = PAGE_TITLES[seg] ?? ''
  React.useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 rounded-t-xl border-b bg-background/90 px-4 backdrop-blur">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mx-1 h-4" />
          <nav className="flex min-w-0 items-center gap-1.5 text-sm">
            <span className="text-muted-foreground">UP Steel</span>
            <span className="text-muted-foreground">/</span>
            <span className="truncate font-bold">{title}</span>
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <span className="hidden rounded-md bg-warning-soft px-2 py-1 text-xs font-bold text-warning-ink sm:inline">ข้อมูลจำลอง</span>
            <ThemeToggle />
          </div>
        </header>
        <div className="mx-auto w-full max-w-[1400px] min-w-0 space-y-6 p-4 md:p-6">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
