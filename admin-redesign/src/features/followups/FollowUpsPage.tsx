import * as React from 'react'
import { Link } from 'react-router-dom'
import { Check, Copy } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, PageHeader, RepAvatar, StatusBadge } from '@/components/shared'
import { AmphoeSelect, RepSelect } from '@/components/shared/filter-bar'
import { followUps } from '@/lib/analytics'
import { activeReps, repIndex, today } from '@/lib/data'
import { thDate, thDay } from '@/lib/fmt'

const TABS = [
  { id: 'today', label: 'ต้องตามวันนี้', test: (d: number) => d === 0 },
  { id: 'overdue', label: 'เลยกำหนด', test: (d: number) => d > 0 },
  { id: 'week', label: '7 วันข้างหน้า', test: (d: number) => d < 0 && d >= -7 },
] as const

export function FollowUpsPage() {
  const [tab, setTab] = React.useState<(typeof TABS)[number]['id']>('today')
  const [repId, setRepId] = React.useState<string | null>(null)
  const [amphoe, setAmphoe] = React.useState<string | null>(null)
  const [copied, setCopied] = React.useState(false)

  const all = followUps({ repId, amphoe })
  const active = TABS.find((t) => t.id === tab)!
  const items = all.filter((x) => active.test(x.overdue))
  const groups = activeReps
    .map((rep) => ({ rep, items: items.filter((x) => x.site.repId === rep.id).sort((a, b) => b.overdue - a.overdue) }))
    .filter((g) => g.items.length)

  const summary = [
    `📋 ${active.label} (${thDate(today())}) — ${items.length} งาน`,
    ...groups.map((g) => `\n${g.rep.nickname} ${g.items.length} งาน\n` +
      g.items.map((x) => `• #${x.site.siteCode} ${x.site.customerName} อ.${x.site.amphoe}${x.overdue > 0 ? ` (เลย ${x.overdue} วัน)` : ''}`).join('\n')),
  ].join('\n')

  return (
    <>
      <PageHeader title="ต้องติดตาม" description="งานที่ถึงวันนัด เลยกำหนด และที่จะถึงในสัปดาห์นี้ แยกตามเซลล์">
        <RepSelect value={repId} onChange={setRepId} />
        <AmphoeSelect value={amphoe} onChange={setAmphoe} />
        <Button
          variant="outline" className="h-9"
          onClick={() => {
            navigator.clipboard?.writeText(summary).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }).catch(() => {})
          }}
        >
          {copied ? <Check /> : <Copy />} คัดลอกสรุปส่งกลุ่ม LINE
        </Button>
      </PageHeader>

      <div className="grid grid-cols-3 gap-3">
        {TABS.map((t) => {
          const c = all.filter((x) => t.test(x.overdue)).length
          return (
            <button key={t.id} type="button" onClick={() => setTab(t.id)}
              className={cn('rounded-xl p-4 text-left ring-1 transition-colors',
                tab === t.id ? 'bg-primary text-primary-foreground ring-primary' : 'bg-card ring-foreground/10 hover:bg-muted/50')}>
              <div className={cn('text-sm', tab === t.id ? 'text-primary-foreground/70' : 'text-muted-foreground')}>{t.label}</div>
              <div className={cn('num mt-1 text-3xl font-bold', t.id === 'overdue' && tab !== t.id && c > 0 && 'text-warning-ink')}>{c}</div>
            </button>
          )
        })}
      </div>

      {groups.length === 0 ? (
        <Empty>ไม่มีงานในรายการนี้</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {groups.map(({ rep, items: list }) => (
            <Card key={rep.id} className="gap-3">
              <CardHeader className="flex-row">
                <CardTitle className="flex items-center gap-2.5 font-bold">
                  <RepAvatar name={rep.nickname} index={repIndex(rep.id)} />
                  <span>{rep.nickname}</span>
                  <span className="num text-sm font-normal text-muted-foreground">{list.length} งาน</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="px-0">
                <ul className="divide-y">
                  {list.map(({ site, overdue }) => (
                    <li key={site.id}>
                      <Link to={`/sites?code=${site.siteCode}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/40">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-bold">{site.customerName}</div>
                          <div className="truncate text-xs text-muted-foreground">
                            <span className="num">#{site.siteCode}</span> · ต.{site.tambon} อ.{site.amphoe} · {site.stage}
                          </div>
                        </div>
                        {overdue < 0 ? <span className="num text-xs text-muted-foreground">{thDay(site.nextFollowUp!)}</span> : <StatusBadge status="following" overdue={overdue} />}
                      </Link>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  )
}
