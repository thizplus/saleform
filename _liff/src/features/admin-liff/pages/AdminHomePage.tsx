import { useNavigate, useSearchParams } from 'react-router-dom'
import { RefreshCw, Search, Shield } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { useAuthStore } from '@/stores/auth'
import { useSiteList } from '@/features/sites/hooks'
import { SiteCard } from '@/features/sites/components/SiteCard'
import type { SiteListParams } from '@/features/sites/types'

type TabValue = 'due_today' | 'following' | 'all'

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

  const tabs: { value: TabValue; label: string }[] = [
    { value: 'all', label: 'ทั้งหมด' },
    { value: 'due_today', label: 'ต้องติดตาม' },
    { value: 'following', label: 'กำลังติดตาม' },
  ]

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      <header className="sticky top-0 z-10 bg-background border-b">
        <div className="flex items-center gap-2.5 px-4 h-12">
          {profile?.pictureUrl && (
            <img src={profile.pictureUrl} alt="" className="size-7 rounded-full shrink-0" />
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold truncate">{profile?.nickname || profile?.displayName}</p>
            <p className="text-xs text-primary font-medium flex items-center gap-1">
              <Shield className="size-3" />
              ผู้ดูแลระบบ
            </p>
          </div>
        </div>

        <nav className="flex gap-1.5 px-3 pb-2 overflow-x-auto" aria-label="กรองงาน">
          {tabs.map((t) => {
            const active = activeTab === t.value
            return (
              <button
                key={t.value}
                onClick={() => handleTabChange(t.value)}
                className={`shrink-0 h-8 px-3 rounded-full text-sm flex items-center gap-1.5 border transition-colors ${
                  active
                    ? 'bg-primary text-primary-foreground border-primary font-bold'
                    : 'bg-background border-border text-foreground'
                }`}
              >
                {t.label}
              </button>
            )
          })}
        </nav>

        <div className="px-3 pb-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              placeholder="ค้นหาชื่อ เบอร์ รหัสงาน ชื่อเซลล์"
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-8 h-9 text-sm"
            />
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2 pb-6">
        {isLoading ? (
          <>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="border rounded-xl p-3 space-y-2 animate-pulse">
                <div className="h-4 bg-muted rounded w-1/2" />
                <div className="h-3 bg-muted rounded w-2/3" />
                <div className="h-3 bg-muted rounded w-1/3" />
              </div>
            ))}
          </>
        ) : !data?.sites?.length ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">ไม่พบใบงาน</p>
          </div>
        ) : (
          data.sites.map((site) => (
            <SiteCard
              key={site.siteCode}
              site={site}
              showOwner
              onTap={() => navigate(`/sites/${site.siteCode}`)}
            />
          ))
        )}

        {!isLoading && (data?.sites?.length ?? 0) > 0 && (
          <button
            onClick={() => refetch()}
            className="w-full py-3 text-sm text-muted-foreground flex items-center justify-center gap-1"
          >
            <RefreshCw className="size-3.5" />
            โหลดใหม่
          </button>
        )}
      </div>
    </div>
  )
}
