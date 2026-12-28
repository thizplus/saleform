import * as React from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3, BookUser, Building2, CalendarCheck, CalendarClock, Contact, Database, LayoutDashboard, MapPinned, MessageSquare, MessagesSquare, SearchX, Settings, UserCog, Users,
  LogOut, ChevronsUpDown,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/stores/auth'
import { useGroupId } from '@/stores/group-filter'
import { apiClient } from '@/lib/api-client'
import { ADMIN_ROUTES } from '@/constants/api-routes'
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader,
  SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarRail,
} from '@/components/ui/sidebar'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'

// adminOnly: เฉพาะ admin เท่านั้น (office/viewer ไม่เห็น)
const NAV = [
  {
    label: 'รายงาน',
    items: [
      { to: '/', icon: LayoutDashboard, label: 'ภาพรวม' },
      { to: '/performance', icon: BarChart3, label: 'ผลงานเซลล์' },
      { to: '/areas', icon: MapPinned, label: 'พื้นที่' },
      { to: '/lost', icon: SearchX, label: 'เหตุผลปิดงานไม่สำเร็จ' },
    ],
  },
  {
    label: 'งาน',
    items: [
      { to: '/sites', icon: Building2, label: 'หน้างาน' },
      { to: '/follow-ups', icon: CalendarClock, label: 'ต้องติดตาม', badgeKey: 'overdue' as const },
      { to: '/contacts', icon: Contact, label: 'ผู้ติดต่อ' },
      { to: '/customers', icon: BookUser, label: 'ลูกค้า (Express)' },
    ],
  },
  {
    label: 'จัดการ',
    items: [
      { to: '/check-ins', icon: CalendarCheck, label: 'เช็คอิน' },
      { to: '/reps', icon: Users, label: 'เซลล์', badgeKey: 'pendingReps' as const, adminOnly: true },
      { to: '/groups', icon: MessagesSquare, label: 'กลุ่ม LINE', adminOnly: true },
      { to: '/express', icon: Database, label: 'Express', adminOnly: true },
      { to: '/daily-summary', icon: MessageSquare, label: 'สรุปประจำวัน' },
      { to: '/options', icon: Settings, label: 'ตั้งค่าตัวเลือก', adminOnly: true },
      { to: '/users', icon: UserCog, label: 'ผู้ใช้ระบบ', adminOnly: true },
    ],
  },
]

function useSidebarBadges() {
  const groupId = useGroupId()
  const { data: overdueData } = useQuery({
    queryKey: ['sidebar-badge', 'overdue', groupId],
    queryFn: async () => {
      const res = await apiClient.get<{ data: { total: number } }>(ADMIN_ROUTES.SITES, {
        params: { tab: 'overdue', limit: 1, groupId: groupId || undefined },
      })
      return res.data.data.total
    },
    refetchInterval: 60_000,
  })

  const { data: repsData } = useQuery({
    queryKey: ['sidebar-badge', 'pending-reps'],
    queryFn: async () => {
      const res = await apiClient.get<{ data: Array<{ status: string }> }>(ADMIN_ROUTES.REPS)
      return res.data.data.filter((r) => r.status === 'pending').length
    },
    refetchInterval: 60_000,
  })

  return { overdue: overdueData ?? 0, pendingReps: repsData ?? 0 }
}

export function AppSidebar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { user, clearAuth } = useAuthStore()
  const badges = useSidebarBadges()

  const isActive = (to: string) => (to === '/' ? pathname === '/' : pathname.startsWith(to))

  const initials = user?.displayName
    ? user.displayName.slice(0, 2).toUpperCase()
    : 'AD'

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<NavLink to="/" />}>
              <img src="/logo-upsteel.jpg" alt="UP Steel" className="size-8 rounded-lg object-cover" />
              <div className="grid flex-1 text-left leading-tight">
                <span className="truncate text-sm font-bold text-sidebar-foreground">UP STEEL SALES TEAM</span>
                <span className="truncate text-xs text-sidebar-foreground/60">ระบบรายงานหน้างาน</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {NAV.map((g) => {
          const visibleItems = g.items.filter((item) =>
            !('adminOnly' in item && item.adminOnly) || user?.role === 'admin'
          )
          if (!visibleItems.length) return null
          return (
          <SidebarGroup key={g.label}>
            <SidebarGroupLabel className="text-sidebar-foreground/50">{g.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {visibleItems.map((item) => {
                  const badgeCount = 'badgeKey' in item ? badges[item.badgeKey as keyof typeof badges] : undefined
                  const active = isActive(item.to)
                  return (
                    <SidebarMenuItem key={item.to}>
                      <SidebarMenuButton
                        isActive={active}
                        tooltip={item.label}
                        render={<NavLink to={item.to} />}
                        className={active ? 'bg-sidebar-accent text-sidebar-accent-foreground font-bold hover:bg-sidebar-accent/90' : ''}
                      >
                        <item.icon />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                      {badgeCount != null && badgeCount > 0 && (
                        <SidebarMenuBadge className="bg-sidebar-accent text-sidebar-accent-foreground">
                          <span className="num">{badgeCount}</span>
                        </SidebarMenuBadge>
                      )}
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          )
        })}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <SidebarMenuButton
                    size="lg"
                    className="data-[popup-open]:bg-sidebar-accent data-[popup-open]:text-sidebar-accent-foreground"
                  />
                }
              >
                <Avatar className="size-8 rounded-lg bg-sidebar-foreground/20">
                  <AvatarFallback className="rounded-lg text-xs bg-sidebar-foreground/20 text-sidebar-foreground">{initials}</AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold text-sidebar-foreground">{user?.displayName}</span>
                  <span className="truncate text-xs text-sidebar-foreground/60">
                    {user?.role === 'admin' ? 'แอดมิน' : user?.role === 'office' ? 'ออฟฟิศ' : 'ผู้ดู'}
                  </span>
                </div>
                <ChevronsUpDown className="ml-auto size-4 text-sidebar-foreground/40" />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="min-w-56 rounded-lg"
                side="bottom"
                align="end"
                sideOffset={4}
              >
                <DropdownMenuItem onClick={clearAuth}>
                  <LogOut />
                  ออกจากระบบ
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  )
}
