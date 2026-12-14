import { useNavigate, useSearchParams } from 'react-router-dom'
import { RefreshCw, Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { HeroHeader, SegmentedTabs } from '@/components/shared'
import { useAuthStore } from '@/stores/auth'
import { useSiteList } from '@/features/sites/hooks'
import { SiteCard } from '@/features/sites/components/SiteCard'
import type { SiteListParams } from '@/features/sites/types'

type TabValue = 'due_today' | 'following' | 'all'

const TAB_OPTIONS = [
  { value: 'all', label: 'ทั้งหมด' },
  { value: 'due_today', label: 'ต้องติดตาม' },
  { value: 'following', label: 'กำลังติดตาม' },
]

/** หน้าแรกสำหรับ Admin — เห็นทุกใบงาน */
export function AdminHomePage() {
  const navigate = useNavigate()
  const profile = useAuthStore((s) => s.profile)
  const [searchParams, setSearchParams] = useSearchParams()

  const activeTab = (searchParams.get('tab') || 'all') as TabValue
  const search = searchParams.get('q') || ''
  const params: SiteListParams = { tab: activeTab, q: search || undefined, page: 1, limit: 50 }

  const { data, isLoading, refetch } = useSiteList(params, true)

  function handleTabChange(tab: TabValue) {
    const sp = new URLSearchParams()
    if (tab !== 'all') sp.set('tab', tab)
    if (search) sp.set('q', search)
    setSearchParams(sp, { replace: true })
  }

  function handleSearch(q: string) {
    const sp = new URLSearchParams()
    if (activeTab !== 'all') sp.set('tab', activeTab)
    if (q) sp.set('q', q)
    setSearchParams(sp, { replace: true })
  }

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      {/* Hero Header กรมท่า */}
      <HeroHeader>
        <p className="text-xs text-[#C9D6EA]">ผู้ดูแลระบบ · ดูงานทั้งทีม</p>
      </HeroHeader>

      {/* Tabs + Search */}
      <div className="bg-card px-4 pt-3 pb-3 space-y-2 mt-2">
        <SegmentedTabs
          tabs={TAB_OPTIONS}
          value={activeTab}
          onChange={(v) => handleTabChange(v as TabValue)}
        />
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="ค้นหาชื่อ เบอร์ รหัสงาน ชื่อเซลล์"
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            className="pl-9 h-11 text-sm"
          />
        </div>
        {data?.total != null && (
          <p className="text-xs text-muted-foreground">พบ <b className="num">{data.total}</b> งาน</p>
        )}
      </div>

      {/* Site list */}
      <div className="flex-1 mt-2">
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
          <div className="text-center py-16">
            <p className="text-muted-foreground">ไม่พบใบงาน</p>
          </div>
        ) : (
          <div className="bg-card">
            {data.sites.map((site) => (
              <SiteCard
                key={site.siteCode}
                site={site}
                showOwner
                onTap={() => navigate(`/sites/${site.siteCode}`)}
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
    </div>
  )
}
