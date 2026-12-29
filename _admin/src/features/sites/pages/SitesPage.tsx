import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  createColumnHelper,
} from '@tanstack/react-table'
import { Search, UserCheck } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { formatThaiDate } from '@/lib/format-th'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import { useSiteList, siteKeys } from '../hooks'
import { siteService } from '../service'
import { useGroupReps, useReps } from '@/features/analytics/hooks'
import { useGroupName } from '@/features/groups'
import { GroupSelect } from '@/features/groups/components/GroupSelect'
import { useOptions } from '@/features/options'
import { useAuthStore } from '@/stores/auth'
import type { SiteBrief, SiteListParams } from '../service'

const STATUS_LABELS: Record<string, string> = {
  following: 'กำลังติดตาม',
  won: 'จบได้',
  lost: 'จบที่อื่น',
  cancelled: 'ยกเลิก',
}

const STATUS_STYLES: Record<string, string> = {
  following: 'status-following',
  won: 'status-success',
  lost: 'status-danger',
  cancelled: 'status-neutral',
}

function GroupNameCell({ id }: { id: string | null }) {
  return <span className="text-xs text-muted-foreground">{useGroupName()(id) ?? '-'}</span>
}

const ROLE_ITEMS = [
  { value: 'all', label: 'ทุกประเภท' },
  { value: 'sales', label: 'เซลล์' },
  { value: 'surveyor', label: 'สำรวจ' },
]

const columnHelper = createColumnHelper<SiteBrief>()

const columns = [
  columnHelper.accessor('createdAt', {
    header: 'วันที่',
    cell: (info) => (
      <span className="num text-xs text-muted-foreground whitespace-nowrap">
        {formatThaiDate(info.getValue())}
      </span>
    ),
    size: 90,
  }),
  columnHelper.accessor('siteCode', {
    header: 'รหัส',
    cell: (info) => (
      <span className="num text-xs font-medium whitespace-nowrap">
        {info.getValue()}
      </span>
    ),
    size: 100,
  }),
  columnHelper.accessor('customerName', {
    header: 'ชื่องาน',
    cell: (info) => (
      <span className="font-medium">{info.getValue()}</span>
    ),
    size: 140,
  }),
  columnHelper.accessor('ownerName', {
    header: 'เซลล์',
    cell: (info) => {
      const role = info.row.original.ownerRole
      return (
        <span>
          {info.getValue()}
          {role === 'surveyor' && (
            <span className="ml-1 text-[10px] px-1 py-0.5 rounded bg-muted text-muted-foreground">สำรวจ</span>
          )}
        </span>
      )
    },
    size: 120,
  }),
  columnHelper.accessor('lineGroupId', {
    header: 'กลุ่ม',
    cell: (info) => <GroupNameCell id={info.getValue()} />,
    size: 120,
  }),
  columnHelper.accessor('amphoe', {
    header: 'อำเภอ',
    cell: (info) => info.getValue() || '-',
    size: 100,
  }),
  columnHelper.accessor('stage', {
    header: 'ขั้นตอน',
    cell: (info) => {
      const val = info.getValue()
      return (
        <span className="text-muted-foreground text-xs">
          {val === 'new' ? 'ใหม่' : val || '-'}
        </span>
      )
    },
    size: 80,
  }),
  columnHelper.accessor('status', {
    header: 'สถานะ',
    cell: (info) => (
      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLES[info.getValue()] || ''}`}>
        {STATUS_LABELS[info.getValue()] || info.getValue()}
      </span>
    ),
    size: 100,
  }),
  columnHelper.accessor('nextFollowUpDate', {
    header: 'นัดติดตาม',
    cell: (info) => {
      const val = info.getValue()
      if (!val) return <span className="text-muted-foreground">-</span>
      return <span className="num text-xs whitespace-nowrap">{formatThaiDate(val)}</span>
    },
    size: 90,
  }),
  columnHelper.accessor('lastNote', {
    header: 'บันทึกล่าสุด',
    cell: (info) => {
      const val = info.getValue()
      if (!val) return <span className="text-muted-foreground text-xs">-</span>
      return <span className="text-xs text-muted-foreground line-clamp-1">{val}</span>
    },
    size: 160,
  }),
  columnHelper.accessor('reportCount', {
    header: 'รายงาน',
    cell: (info) => (
      <span className="num text-center block">{info.getValue()}</span>
    ),
    size: 60,
  }),
]

export function SitesPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuthStore()
  const isAdmin = user?.role === 'admin'
  const [params, setParams] = useState<SiteListParams>({ page: 1, limit: 50 })
  const [searchInput, setSearchInput] = useState('')
  const { data, isLoading } = useSiteList(params)
  const { data: reps } = useReps()
  const { data: groupReps } = useGroupReps()
  const { data: options } = useOptions()

  // Filter out admin from rep list + lookup display name
  const activeReps = (groupReps || []).filter((r) => r.status === 'active' && r.role !== 'admin' && !r.isAdmin)
  const selectedRep = activeReps.find((r) => r.id === params.repId)
  const repDisplayName = selectedRep ? (selectedRep.nickname || selectedRep.displayName) : 'เซลล์ทั้งหมด'

  // Bulk assign
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [assignOpen, setAssignOpen] = useState(false)
  const [assignRepId, setAssignRepId] = useState('')

  const bulkAssignMutation = useMutation({
    mutationFn: () => siteService.bulkAssign([...selected], assignRepId),
    onSuccess: (result) => {
      toast.success(`มอบงานแล้ว ${result.assigned} งาน`)
      setSelected(new Set())
      setAssignOpen(false)
      setAssignRepId('')
      queryClient.invalidateQueries({ queryKey: siteKeys.all })
    },
    onError: () => toast.error('ไม่สามารถมอบงานได้'),
  })

  function toggleSelect(code: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(code)) next.delete(code)
      else next.add(code)
      return next
    })
  }

  function toggleSelectAll() {
    if (!data?.sites) return
    const allCodes = data.sites.map((s) => s.siteCode)
    if (selected.size === allCodes.length) {
      setSelected(new Set())
    } else {
      setSelected(new Set(allCodes))
    }
  }

  const table = useReactTable({
    data: data?.sites ?? [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    pageCount: data ? Math.ceil(data.total / data.limit) : 0,
  })

  function handleSearch() {
    setParams((p) => ({ ...p, q: searchInput || undefined, page: 1 }))
  }

  function handleStatusChange(status: string) {
    setParams((p) => ({ ...p, status: status === 'all' ? undefined : status, page: 1 }))
  }

  function handleRepChange(repId: string) {
    setParams((p) => ({ ...p, repId: repId === 'all' ? undefined : repId, page: 1 }))
  }

  function handleStageChange(stage: string) {
    setParams((p) => ({ ...p, stage: stage === 'all' ? undefined : stage, page: 1 }))
  }

  function handleRepRoleChange(role: string) {
    setParams((p) => ({ ...p, repRole: role === 'all' ? undefined : role, page: 1 }))
  }

  const stageItems = [
    { value: 'all', label: 'ทุกขั้นตอน' },
    { value: 'new', label: 'ใหม่ (ยังไม่ระบุ)' },
    ...(options?.stages ?? []).map((s) => ({ value: s, label: s })),
  ]

  const currentPage = params.page || 1
  const totalPages = data ? Math.ceil(data.total / (data.limit || 50)) : 0
  const sc = data?.statusCounts

  return (
    <div className="space-y-4">
      {/* Status tabs with counts */}
      {sc && (
        <div className="flex gap-1 overflow-x-auto pb-1">
          {([
            { key: 'all', label: 'ทั้งหมด', count: sc.all },
            { key: 'following', label: 'กำลังติดตาม', count: sc.following },
            { key: 'won', label: 'จบได้', count: sc.won },
            { key: 'lost', label: 'ปิดไม่สำเร็จ', count: sc.lost },
            { key: 'cancelled', label: 'ยกเลิก', count: sc.cancelled },
          ] as const).map((tab) => {
            const active = (params.status || 'all') === tab.key
            return (
              <button
                key={tab.key}
                onClick={() => handleStatusChange(tab.key)}
                className={`shrink-0 flex items-center gap-1.5 h-8 px-3 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-muted/80'
                }`}
              >
                {tab.label}
                <span className={`num text-xs ${active ? 'text-primary-foreground/70' : 'text-muted-foreground/60'}`}>
                  {tab.count}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3">
        <FilterField label="ค้นหา">
          <div className="flex gap-1.5">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                placeholder="ชื่องาน / เบอร์ / ชื่อเซลล์ / รหัสเซลล์..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                className="pl-8 h-9 w-56"
              />
            </div>
            <Button variant="outline" size="sm" onClick={handleSearch} className="h-9">
              ค้นหา
            </Button>
          </div>
        </FilterField>

        <GroupSelect
          label="กลุ่ม"
          onChange={() => {
            // เซลล์ เลขหน้า และงานที่ติ๊กไว้เป็นของกลุ่มเดิม
            setParams((p) => ({ ...p, repId: undefined, page: 1 }))
            setSelected(new Set())
          }}
        />

        <FilterField label="เซลล์">
          <Select
            value={params.repId || 'all'}
            onValueChange={handleRepChange}
          >
            <SelectTrigger className="w-44 data-[size=default]:h-9">
              {repDisplayName}
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">เซลล์ทั้งหมด</SelectItem>
              {activeReps.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.nickname || r.displayName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterField>

        {options?.stages && options.stages.length > 0 && (
          <FilterField label="ขั้นตอน">
            <Select
              items={stageItems}
              value={params.stage || 'all'}
              onValueChange={handleStageChange}
            >
              <SelectTrigger className="w-40 data-[size=default]:h-9">
                <SelectValue placeholder="ทุกขั้นตอน" />
              </SelectTrigger>
              <SelectContent>
                {stageItems.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </FilterField>
        )}

        <FilterField label="ประเภท">
          <Select
            items={ROLE_ITEMS}
            value={params.repRole || 'all'}
            onValueChange={handleRepRoleChange}
          >
            <SelectTrigger className="w-36 data-[size=default]:h-9">
              <SelectValue placeholder="ทุกประเภท" />
            </SelectTrigger>
            <SelectContent>
              {ROLE_ITEMS.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </FilterField>

        {isAdmin && selected.size > 0 && (
          <Button size="sm" onClick={() => setAssignOpen(true)} className="gap-1">
            <UserCheck className="size-4" />
            มอบงาน ({selected.size})
          </Button>
        )}
      </div>

      {/* Data Table */}
      <div className="border rounded-lg overflow-x-auto">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {isAdmin && (
                  <TableHead className="w-10">
                    <Checkbox
                      checked={data?.sites?.length ? selected.size === data.sites.length : false}
                      onCheckedChange={toggleSelectAll}
                    />
                  </TableHead>
                )}
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    className="text-xs font-medium whitespace-nowrap"
                  >
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={columns.length + (isAdmin ? 1 : 0)} className="text-center py-12 text-muted-foreground">
                  กำลังโหลด...
                </TableCell>
              </TableRow>
            ) : !table.getRowModel().rows.length ? (
              <TableRow>
                <TableCell colSpan={columns.length + (isAdmin ? 1 : 0)} className="text-center py-12 text-muted-foreground">
                  ไม่พบข้อมูล
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id} className="cursor-pointer hover:bg-muted/50">
                  {isAdmin && (
                    <TableCell className="py-2" onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={selected.has(row.original.siteCode)}
                        onCheckedChange={() => toggleSelect(row.original.siteCode)}
                      />
                    </TableCell>
                  )}
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className="py-2 text-sm" onClick={() => navigate(`/sites/${row.original.siteCode}`)}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {data && data.total > 0 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>ทั้งหมด <span className="num font-medium text-foreground">{data.total}</span> งาน</span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => setParams((p) => ({ ...p, page: currentPage - 1 }))}
            >
              ก่อนหน้า
            </Button>
            <span className="num px-2">
              {currentPage} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages}
              onClick={() => setParams((p) => ({ ...p, page: currentPage + 1 }))}
            >
              ถัดไป
            </Button>
          </div>
        </div>
      )}

      {/* Bulk Assign Dialog */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>มอบงาน</DialogTitle>
            <DialogDescription>เลือกเซลล์ที่จะรับงาน {selected.size} งาน</DialogDescription>
          </DialogHeader>
          <Select
            items={(reps ?? []).map((r) => ({ value: r.id, label: r.nickname || r.displayName }))}
            value={assignRepId} onValueChange={setAssignRepId}>
            <SelectTrigger>
              <SelectValue placeholder="เลือกเซลล์..." />
            </SelectTrigger>
            <SelectContent>
              {reps?.filter((r) => r.status === 'active' && r.role !== 'surveyor' && r.role !== 'admin' && !r.isAdmin).map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.nickname || r.displayName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button
              onClick={() => bulkAssignMutation.mutate()}
              disabled={!assignRepId || bulkAssignMutation.isPending}
            >
              {bulkAssignMutation.isPending ? 'กำลังมอบงาน...' : 'มอบงาน'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** Label + control wrapper for filter row */
function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] text-muted-foreground font-medium leading-none">{label}</span>
      {children}
    </div>
  )
}
