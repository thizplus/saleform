import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, RefreshCw, Trophy, Search, ClipboardList } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { HeroHeader, SegmentedTabs, BottomBar } from '@/components/shared'
import { useAuthStore } from '@/stores/auth'
import { useCheckInStatus } from '@/features/checkin'
import { useSiteList } from '@/features/sites/hooks'
import { SiteCard } from '@/features/sites/components/SiteCard'
import type { SiteListParams } from '@/features/sites/types'

type TabValue = 'due_today' | 'following' | 'all'

const TAB_OPTIONS: { value: TabValue; label: string }[] = [
  { value: 'due_today', label: 'ต้องติดตาม' },
  { value: 'following', label: 'ติดตาม' },
  { value: 'all', label: 'ทั้งหมด' },
]

/** หน้าแรกสำหรับ Sales / Surveyor */
export function SalesHomePage() {
  const navigate = useNavigate()
  const profile = useAuthStore((s) => s.profile)
  const counts = profile?.counts

  const [activeTab, setActiveTab] = useState<TabValue>('due_today')
  const [search, setSearch] = useState('')
  const [params, setParams] = useState<SiteListParams>({ tab: 'due_today', page: 1, limit: 50 })

  const { data, isLoading, refetch } = useSiteList(params, true)
  const { data: checkInStatus } = useCheckInStatus()
  const showEveningSummary = checkInStatus?.checkedIn && !checkInStatus?.eveningSummaryDone

  function handleTabChange(tab: TabValue) {
    setActiveTab(tab)
    setParams((prev) => ({ ...prev, tab, page: 1 }))
  }

  function handleSearch(q: string) {
    setSearch(q)
    setParams((prev) => ({ ...prev, q: q || undefined, page: 1 }))
  }

  const dueCount = (counts?.dueToday || 0) + (counts?.overdue || 0)

  const tabs = TAB_OPTIONS.map((t) => ({
    ...t,
    count: t.value === 'due_today' ? dueCount
      : t.value === 'following' ? counts?.following
      : counts?.total,
  }))

  return (
    <div className="min-h-dvh bg-background flex flex-col pb-24">
      {/* Hero Header กรมท่า */}
      <HeroHeader>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-base font-semibold">{profile?.nickname || profile?.displayName}</p>
            {profile?.area && (
              <p className="text-xs text-[#C9D6EA]">{profile.area}</p>
            )}
          </div>
          <button
            onClick={() => navigate('/my-stats')}
            className="size-10 grid place-items-center rounded-[10px] active:bg-white/10"
            aria-label="ผลงาน"
          >
            <Trophy className="size-5 text-white" />
          </button>
        </div>

        {/* Checkin bar */}
        {checkInStatus?.checkedIn && (
          <div className="mt-2 text-xs text-white/70 bg-white/10 rounded-[10px] px-3 py-2">
            <span>เช็คอิน <b className="text-white num">{checkInStatus.checkInTime || ''}</b></span>
            {checkInStatus.plate && <span> · {checkInStatus.plate}</span>}
            {checkInStatus.mileage && <span> · ไมล์ <b className="text-white num">{checkInStatus.mileage?.toLocaleString()}</b></span>}
          </div>
        )}
      </HeroHeader>

      {/* Stats row */}
      <div className="bg-card px-4 py-3">
        <div className="grid grid-cols-3 text-center">
          <div>
            <p className="text-2xl font-bold num">{counts?.dueToday || 0}</p>
            <p className="text-xs text-muted-foreground">นัดวันนี้</p>
          </div>
          <div>
            <p className="text-2xl font-bold num text-destructive">{counts?.overdue || 0}</p>
            <p className="text-xs text-muted-foreground">เลยกำหนด</p>
          </div>
          <div>
            <p className="text-2xl font-bold num">{counts?.todayReports || 0}</p>
            <p className="text-xs text-muted-foreground">รายงานวันนี้</p>
          </div>
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="bg-card px-4 pt-2 pb-3 space-y-2 mt-2">
        <SegmentedTabs
          tabs={tabs}
          value={activeTab}
          onChange={(v) => handleTabChange(v as TabValue)}
        />
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="ค้นหาชื่องาน เบอร์ รหัส"
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            className="pl-9 h-11 text-sm"
          />
        </div>
      </div>

      {/* Site list */}
      <div className="mt-2">
        {isLoading ? (
          <div className="bg-card">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="px-4 py-3.5 border-b border-divider animate-pulse space-y-2">
                <div className="h-4 bg-muted rounded w-1/3" />
                <div className="h-5 bg-muted rounded w-2/3" />
                <div className="h-3 bg-muted rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : !data?.sites?.length ? (
          <div className="text-center py-16 space-y-3">
            <p className="text-muted-foreground">
              {activeTab === 'due_today' ? 'ไม่มีงานต้องติดตาม' : 'ไม่มีงาน'}
            </p>
            <Button variant="outline" onClick={() => navigate('/new')}>
              รายงานงานใหม่
            </Button>
          </div>
        ) : (
          <div className="bg-card">
            {data.sites.map((site) => (
              <SiteCard
                key={site.siteCode}
                site={site}
                onTap={() => navigate(`/sites/${site.siteCode}`)}
                onUpdate={() => navigate(`/sites/${site.siteCode}/update`)}
              />
            ))}
          </div>
        )}

        {!isLoading && (data?.sites?.length ?? 0) > 0 && (
          <button
            onClick={() => refetch()}
            className="w-full py-4 text-sm text-muted-foreground flex items-center justify-center gap-1.5"
          >
            <RefreshCw className="size-3.5" />
            โหลดใหม่
          </button>
        )}
      </div>

      {/* Bottom Bar */}
      <BottomBar>
        {showEveningSummary ? (
          <Button
            variant="outline"
            size="lg"
            onClick={() => navigate('/evening-summary')}
            className="flex-1"
          >
            <ClipboardList className="size-4 mr-1.5" />
            สรุปวัน
          </Button>
        ) : (
          <div className="flex-1" />
        )}
        <Button
          size="lg"
          onClick={() => navigate('/new')}
          className="flex-[2]"
        >
          <Plus className="size-5 mr-1" />
          รายงานงานใหม่
        </Button>
      </BottomBar>
    </div>
  )
}
