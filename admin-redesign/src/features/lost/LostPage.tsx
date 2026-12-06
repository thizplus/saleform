import * as React from 'react'
import { Link } from 'react-router-dom'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { BarList, Empty, KpiCard, PageHeader, Panel, RepAvatar } from '@/components/shared'
import { FilterBar } from '@/components/shared/filter-bar'
import { lostBreakdown, previousRange, totals } from '@/lib/analytics'
import { activeReps, repById, repIndex, siteReports } from '@/lib/data'
import { useFilters } from '@/lib/filters'
import { delta, n, thDate, thRange } from '@/lib/fmt'

export function LostPage() {
  const f = useFilters()
  const [reason, setReason] = React.useState<string | null>(null)
  const [competitor, setCompetitor] = React.useState<string | null>(null)
  const [limit, setLimit] = React.useState(15)

  const data = lostBreakdown(f)
  const cur = totals(f)
  const prev = totals(f, previousRange(f.range))
  const share = cur.won + cur.lost ? Math.round((cur.lost / (cur.won + cur.lost)) * 100) : null
  const reasonNames = data.reasons.map((r) => r.name)

  const matrix = activeReps.filter((r) => !f.repId || r.id === f.repId).map((rep) => {
    const mine = data.sites.filter((s) => s.repId === rep.id)
    return { rep, total: mine.length, cells: reasonNames.map((rn) => mine.filter((s) => s.lostReason === rn).length) }
  })
  const mMax = Math.max(1, ...matrix.flatMap((m) => m.cells))

  const list = data.sites.filter((s) => (!reason || s.lostReason === reason) && (!competitor || s.competitor === competitor))

  return (
    <>
      <PageHeader title="สาเหตุที่จบที่อื่น" description={`ทำไมเสียงาน และเสียให้ใคร · ${thRange(f.range.from, f.range.to)}`}>
        <FilterBar />
      </PageHeader>

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard label="จบที่อื่น" tone="lost" value={n(data.total)} unit="งาน" delta={delta(cur.lost, prev.lost)} deltaInverse />
        <KpiCard label="สัดส่วนจากงานที่ปิด" value={share ?? '–'} unit={share !== null ? '%' : undefined} hint={<>จบได้ {cur.won} · จบที่อื่น {cur.lost}</>} />
        <KpiCard label="สาเหตุอันดับ 1" value={data.reasons[0]?.name ?? '–'} hint={data.reasons[0] && <><b className="num">{data.reasons[0].count}</b> งาน ({Math.round((data.reasons[0].count / data.total) * 100)}%)</>} />
        <KpiCard label="คู่แข่งที่ได้งานมากสุด" value={<span className="text-xl">{data.competitors[0]?.name ?? '–'}</span>} hint={data.competitors[0] && <><b className="num">{data.competitors[0].count}</b> งาน</>} />
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <Panel title="สาเหตุ" description="คลิกเพื่อกรองรายการด้านล่าง">
          {data.total ? <BarList data={data.reasons} barClass="bg-lost/15" onSelect={(r) => setReason((x) => (x === r ? null : r))} /> : <Empty>ไม่มีข้อมูล</Empty>}
        </Panel>
        <Panel title="ร้านที่ได้งานไป" description="เฉพาะงานที่เซลล์ระบุชื่อร้าน">
          {data.competitors.length ? <BarList data={data.competitors} barClass="bg-foreground/10" onSelect={(c) => setCompetitor((x) => (x === c ? null : c))} /> : <Empty>ไม่มีข้อมูล</Empty>}
        </Panel>
        <Panel title="เสียงานตอนอยู่ขั้นไหน" description="ขั้นตอนหน้างานล่าสุดก่อนจบที่อื่น">
          {data.byStage.length ? <BarList data={data.byStage} barClass="bg-foreground/10" /> : <Empty>ไม่มีข้อมูล</Empty>}
        </Panel>
      </section>

      <Panel title="เซลล์ × สาเหตุ" description="จำนวนงานที่จบที่อื่นของแต่ละคน แยกตามสาเหตุ" contentClassName="overflow-x-auto">
        <table className="w-full border-separate border-spacing-1 text-sm">
          <thead>
            <tr>
              <th />
              {reasonNames.map((r) => <th key={r} className="px-1 pb-1 text-left text-xs font-normal whitespace-nowrap text-muted-foreground">{r}</th>)}
              <th className="px-1 pb-1 text-right text-xs font-normal text-muted-foreground">รวม</th>
            </tr>
          </thead>
          <tbody>
            {matrix.map(({ rep, cells, total }) => (
              <tr key={rep.id}>
                <td className="pr-2 whitespace-nowrap"><span className="flex items-center gap-2 font-bold"><RepAvatar name={rep.nickname} index={repIndex(rep.id)} size="sm" />{rep.nickname}</span></td>
                {cells.map((v, i) => (
                  <td key={i}>
                    <div className="num flex h-9 min-w-14 items-center justify-center rounded-md text-xs font-bold"
                      style={{ background: v ? `color-mix(in oklab, var(--lost) ${Math.round(10 + (v / mMax) * 70)}%, transparent)` : 'var(--muted)', color: v / mMax > 0.5 ? '#fff' : v ? undefined : 'var(--muted-foreground)' }}>
                      {v || '·'}
                    </div>
                  </td>
                ))}
                <td className="num px-2 text-right font-bold">{total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>

      <Panel
        title="รายการงานที่จบที่อื่น"
        description={`${list.length} งาน`}
        action={(reason || competitor) && (
          <div className="flex flex-wrap gap-1.5">
            {reason && <Button variant="secondary" size="sm" onClick={() => setReason(null)}>{reason} <X /></Button>}
            {competitor && <Button variant="secondary" size="sm" onClick={() => setCompetitor(null)}>{competitor} <X /></Button>}
          </div>
        )}
        contentClassName="px-0"
      >
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-4">วันที่ปิด</TableHead>
              <TableHead>หน้างาน</TableHead>
              <TableHead>เซลล์</TableHead>
              <TableHead>สาเหตุ</TableHead>
              <TableHead>ร้านที่ได้งาน</TableHead>
              <TableHead className="pr-4">บันทึกของเซลล์</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.slice(0, limit).map((s) => (
              <TableRow key={s.id}>
                <TableCell className="num pl-4 whitespace-nowrap">{thDate(s.closedAt!)}</TableCell>
                <TableCell>
                  <Link to={`/sites?code=${s.siteCode}`} className="font-bold hover:underline">{s.customerName}</Link>
                  <div className="text-xs text-muted-foreground"><span className="num">#{s.siteCode}</span> · อ.{s.amphoe}</div>
                </TableCell>
                <TableCell>{repById.get(s.repId)!.nickname}</TableCell>
                <TableCell><span className="rounded-full bg-danger-soft px-2 py-0.5 text-xs font-bold whitespace-nowrap text-danger-ink">{s.lostReason}</span></TableCell>
                <TableCell className="text-muted-foreground">{s.competitor ?? '–'}</TableCell>
                <TableCell className="max-w-72 truncate pr-4 text-muted-foreground">{siteReports(s.id)[0]?.note}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {list.length > limit && (
          <div className="border-t px-4 pt-3 text-center">
            <Button variant="ghost" size="sm" onClick={() => setLimit((l) => l + 30)}>แสดงเพิ่ม ({list.length - limit} งาน)</Button>
          </div>
        )}
      </Panel>
    </>
  )
}
