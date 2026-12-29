import { useState, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Search, Upload, Phone, FileSpreadsheet, Pencil, Plus, Trash2, GripVertical, ArrowUp, ArrowDown } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose, DialogDescription,
} from '@/components/ui/dialog'
import {
  Pagination, PaginationContent, PaginationItem, PaginationLink,
  PaginationNext, PaginationPrevious, PaginationEllipsis,
} from '@/components/ui/pagination'
import { PageHeader, Empty } from '@/components/shared'
import { formatPhone, formatThaiDate } from '@/lib/format-th'
import { useExpressSources } from '@/features/express'
import { apiErrorMessage } from '@/lib/api-error'
import { useCustomers, useCustomerRepCodes, useCustomerStats, useIncompleteCount, customerKeys } from '../hooks'
import { ImportConfirmDialog } from '../components/ImportConfirmDialog'
import { customerService, type ImportPlan, type CustomerItem, type CustomerPhone, type CustomerListParams } from '../service'

const TABS = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'complete', label: 'มีข้อมูลครบ' },
  { id: 'incomplete', label: 'ยังไม่มีข้อมูล' },
]

export function CustomersPage() {
  const queryClient = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const [editCustomer, setEditCustomer] = useState<CustomerItem | null>(null)

  const { data: sources } = useExpressSources()
  const expressId = searchParams.get('express') || sources?.find((s) => s.isActive)?.id
  const express = sources?.find((s) => s.id === expressId)
  const expressItems = (sources ?? []).map((s) => ({ value: s.id, label: s.name }))

  const params: CustomerListParams = {
    expressSourceId: expressId,
    q: searchParams.get('q') || undefined,
    repCode: searchParams.get('repCode') || undefined,
    tab: searchParams.get('tab') || 'all',
    page: Number(searchParams.get('page')) || 1,
    limit: 50,
  }
  const search = searchParams.get('q') || ''
  const activeTab = params.tab || 'all'

  function setParams(updater: (prev: CustomerListParams) => CustomerListParams) {
    const next = updater(params)
    const sp = new URLSearchParams()
    if (searchParams.get('express') && next.expressSourceId) sp.set('express', next.expressSourceId)
    if (next.q) sp.set('q', next.q)
    if (next.repCode) sp.set('repCode', next.repCode)
    if (next.tab && next.tab !== 'all') sp.set('tab', next.tab)
    if (next.page && next.page > 1) sp.set('page', String(next.page))
    setSearchParams(sp, { replace: true })
  }

  const { data, isLoading } = useCustomers(params)
  const { data: stats } = useCustomerStats(expressId)
  const { data: incompleteCount } = useIncompleteCount(expressId)
  const customers = data?.data ?? []
  const meta = data?.meta

  // ตรวจไฟล์ก่อน แล้วให้ยืนยันในหน้าต่างถัดไป
  const [pendingImport, setPendingImport] = useState<{ file: File; plan: ImportPlan } | null>(null)
  const planMutation = useMutation({
    mutationFn: (file: File) => customerService.planImport(file, expressId!),
    onSuccess: (plan, file) => setPendingImport({ file, plan }),
    onError: (err) => toast.error(apiErrorMessage(err, 'อ่านไฟล์ไม่สำเร็จ')),
  })

  const { data: repCodes } = useCustomerRepCodes(expressId)
  const repItems = [{ value: 'all', label: 'ทุกพนักงาน' }, ...(repCodes ?? []).map((c) => ({ value: c, label: `พนักงาน ${c}` }))]

  return (
    <>
      <PageHeader
        title="ลูกค้า (Express)"
        description={`ฐานข้อมูลลูกค้าจากระบบบัญชี${stats ? ` — ${stats.total.toLocaleString()} รายการ` : ''}`}
      />

      {/* Tabs */}
      <div className="flex gap-1 border-b">
        {TABS.map((t) => {
          const badge = t.id === 'incomplete' && incompleteCount ? incompleteCount : null
          return (
            <button key={t.id} type="button"
              onClick={() => setParams((p) => ({ ...p, tab: t.id, page: 1 }))}
              className={cn('-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm',
                activeTab === t.id ? 'border-foreground font-bold' : 'border-transparent text-muted-foreground hover:text-foreground')}>
              {t.label}
              {badge ? <span className={cn('num rounded px-1.5 text-xs', activeTab === t.id ? 'bg-muted' : 'bg-destructive/10 text-destructive')}>{badge}</span> : null}
            </button>
          )
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        {expressItems.length > 1 && (
          <Select items={expressItems} value={expressId ?? null} onValueChange={(v) => { if (v) setSearchParams(new URLSearchParams({ express: v }), { replace: true }) }}>
            <SelectTrigger className="w-40" aria-label="Express"><SelectValue /></SelectTrigger>
            <SelectContent>
              {expressItems.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input placeholder="ค้นหารหัส ชื่อ เบอร์โทร" value={search}
            onChange={(e) => setParams((p) => ({ ...p, q: e.target.value || undefined, page: 1 }))}
            className="pl-8" />
        </div>
        <Select items={repItems} value={params.repCode || 'all'} onValueChange={(v) => setParams((p) => ({ ...p, repCode: v === 'all' ? undefined : v, page: 1 }))}>
          <SelectTrigger className="w-40"><SelectValue placeholder="ทุกพนักงาน" /></SelectTrigger>
          <SelectContent>
            {repItems.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <div>
          <input ref={fileRef} type="file" accept=".xlsx,.xls" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) planMutation.mutate(f); e.target.value = '' }} />
          <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={planMutation.isPending || !expressId}>
            {planMutation.isPending ? 'กำลังตรวจไฟล์...' : <><Upload className="size-4 mr-1.5" /> นำเข้า XLSX{expressItems.length > 1 && express && ` เข้า ${express.name}`}</>}
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="border rounded-lg overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-20">รหัส</TableHead>
              <TableHead>ชื่อ</TableHead>
              <TableHead>เบอร์โทร</TableHead>
              <TableHead className="w-20">พนง.</TableHead>
              <TableHead className="w-24">บิลแรก</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <TableRow key={i}>{Array.from({ length: 6 }).map((_, j) => <TableCell key={j}><Skeleton className="h-4 w-20" /></TableCell>)}</TableRow>
              ))
            ) : !customers.length ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <Empty>{activeTab === 'incomplete' ? 'ไม่มีลูกค้าที่ยังขาดข้อมูล' : 'ไม่พบลูกค้า'}</Empty>
                </TableCell>
              </TableRow>
            ) : (
              customers.map((c) => (
                <TableRow key={c.id} className={!c.isComplete ? 'bg-amber-50/50 dark:bg-amber-950/10' : ''}>
                  <TableCell><Badge variant="secondary" className="font-mono text-xs">{c.code}</Badge></TableCell>
                  <TableCell className="font-medium">{c.name || <span className="text-muted-foreground italic">ยังไม่มีชื่อ</span>}</TableCell>
                  <TableCell>
                    <div className="space-y-0.5">
                      {c.phones?.length > 0 ? c.phones.map((p, i) => (
                        <div key={i} className="flex items-center gap-1">
                          <a href={`tel:${p.phone}`} className="text-primary text-xs num hover:underline flex items-center gap-0.5">
                            <Phone className="size-3" />{formatPhone(p.phone)}
                          </a>
                          {p.name && <span className="text-[10px] text-muted-foreground">({p.name})</span>}
                          {p.isPrimary && <span className="text-[10px] text-primary font-medium">หลัก</span>}
                        </div>
                      )) : <span className="text-xs text-muted-foreground">-</span>}
                    </div>
                  </TableCell>
                  <TableCell><Badge variant="outline" className="text-xs num">{c.repCode || '-'}</Badge></TableCell>
                  <TableCell className="text-xs text-muted-foreground num">{c.firstSeenAt ? formatThaiDate(c.firstSeenAt) : '-'}</TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon-sm" onClick={() => setEditCustomer(c)}><Pencil className="size-3.5" /></Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {meta && meta.total > meta.limit && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            แสดง {(meta.page - 1) * meta.limit + 1}-{Math.min(meta.page * meta.limit, meta.total)} จาก {meta.total}
          </span>
          <SimplePagination page={meta.page} totalPages={Math.ceil(meta.total / meta.limit)}
            onPageChange={(p) => setParams((prev) => ({ ...prev, page: p }))} />
        </div>
      )}

      {pendingImport && (
        <ImportConfirmDialog
          file={pendingImport.file}
          plan={pendingImport.plan}
          onClose={() => setPendingImport(null)}
          onImported={() => {
            setPendingImport(null)
            queryClient.invalidateQueries({ queryKey: customerKeys.all })
          }}
        />
      )}

      {/* Edit Dialog */}
      {editCustomer && (
        <EditCustomerDialog customer={editCustomer} open={!!editCustomer}
          onOpenChange={(v) => { if (!v) setEditCustomer(null) }} />
      )}
    </>
  )
}

// ─── Edit Dialog ───

function EditCustomerDialog({ customer, open, onOpenChange }: { customer: CustomerItem; open: boolean; onOpenChange: (v: boolean) => void }) {
  const queryClient = useQueryClient()
  const [name, setName] = useState(customer.name)
  const [repCode, setRepCode] = useState(customer.repCode)
  const [note, setNote] = useState(customer.note)
  const [phones, setPhones] = useState<CustomerPhone[]>(customer.phones?.length ? [...customer.phones] : [])

  const mutation = useMutation({
    mutationFn: () => customerService.update(customer.id, { name, phones, repCode, note }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customerKeys.all })
      toast.success('บันทึกแล้ว')
      onOpenChange(false)
    },
    onError: () => toast.error('บันทึกไม่สำเร็จ'),
  })

  function addPhone() {
    setPhones([...phones, { phone: '', name: '', isPrimary: phones.length === 0 }])
  }

  function removePhone(idx: number) {
    const next = phones.filter((_, i) => i !== idx)
    // ถ้าลบตัว primary → ตั้งตัวแรกเป็น primary
    if (next.length > 0 && !next.some((p) => p.isPrimary)) {
      next[0].isPrimary = true
    }
    setPhones(next)
  }

  function movePhone(idx: number, dir: -1 | 1) {
    const next = [...phones]
    const target = idx + dir
    if (target < 0 || target >= next.length) return
    ;[next[idx], next[target]] = [next[target], next[idx]]
    // ตัวแรกเป็น primary เสมอ
    next.forEach((p, i) => { p.isPrimary = i === 0 })
    setPhones(next)
  }

  function updatePhone(idx: number, field: 'phone' | 'name', value: string) {
    const next = [...phones]
    next[idx] = { ...next[idx], [field]: value }
    setPhones(next)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>แก้ไขลูกค้า {customer.code}</DialogTitle>
          <DialogDescription className="sr-only">แก้ไขข้อมูลลูกค้า</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
          <div className="space-y-1.5">
            <Label>ชื่อ-สกุล</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="ชื่อลูกค้า" />
          </div>

          {/* Phones */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>เบอร์โทร ({phones.length})</Label>
              <Button variant="ghost" size="xs" onClick={addPhone}><Plus className="size-3 mr-1" /> เพิ่มเบอร์</Button>
            </div>
            {phones.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-2">ยังไม่มีเบอร์โทร</p>
            )}
            {phones.map((p, i) => (
              <div key={i} className="flex items-center gap-1.5 border rounded-lg p-2">
                <div className="flex flex-col gap-0.5">
                  <button type="button" onClick={() => movePhone(i, -1)} disabled={i === 0}
                    className="text-muted-foreground hover:text-foreground disabled:opacity-20"><ArrowUp className="size-3" /></button>
                  <button type="button" onClick={() => movePhone(i, 1)} disabled={i === phones.length - 1}
                    className="text-muted-foreground hover:text-foreground disabled:opacity-20"><ArrowDown className="size-3" /></button>
                </div>
                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <Input value={p.phone} onChange={(e) => updatePhone(i, 'phone', e.target.value)}
                      placeholder="0812345678" className="h-8 text-sm num flex-1" />
                    {p.isPrimary && <Badge className="text-[10px] shrink-0">หลัก</Badge>}
                  </div>
                  <Input value={p.name} onChange={(e) => updatePhone(i, 'name', e.target.value)}
                    placeholder="ชื่อผู้ติดต่อ (ถ้ามี)" className="h-7 text-xs" />
                </div>
                <button type="button" onClick={() => removePhone(i)} className="text-muted-foreground hover:text-destructive p-1">
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))}
            <p className="text-[10px] text-muted-foreground">ลำดับบน = เบอร์หลัก กดลูกศร ↑↓ เพื่อสลับ</p>
          </div>

          <div className="space-y-1.5">
            <Label>รหัสพนักงานขาย</Label>
            <Input value={repCode} onChange={(e) => setRepCode(e.target.value)} placeholder="เช่น 211" className="w-32" />
          </div>
          <div className="space-y-1.5">
            <Label>หมายเหตุ</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="หมายเหตุ" />
          </div>
        </div>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>ยกเลิก</DialogClose>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
            {mutation.isPending ? 'กำลังบันทึก...' : 'บันทึก'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Pagination ───

function SimplePagination({ page, totalPages, onPageChange }: { page: number; totalPages: number; onPageChange: (p: number) => void }) {
  function getPages() {
    const pages: (number | 'e')[] = []
    if (totalPages <= 7) { for (let i = 1; i <= totalPages; i++) pages.push(i) }
    else {
      pages.push(1)
      if (page > 3) pages.push('e')
      for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i)
      if (page < totalPages - 2) pages.push('e')
      pages.push(totalPages)
    }
    return pages
  }
  return (
    <Pagination>
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious text="ก่อนหน้า" onClick={(e) => { e.preventDefault(); if (page > 1) onPageChange(page - 1) }}
            className={page <= 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'} />
        </PaginationItem>
        {getPages().map((p, i) => p === 'e' ? (
          <PaginationItem key={`e${i}`}><PaginationEllipsis /></PaginationItem>
        ) : (
          <PaginationItem key={p}><PaginationLink isActive={p === page} onClick={(e) => { e.preventDefault(); onPageChange(p) }} className="cursor-pointer">{p}</PaginationLink></PaginationItem>
        ))}
        <PaginationItem>
          <PaginationNext text="ถัดไป" onClick={(e) => { e.preventDefault(); if (page < totalPages) onPageChange(page + 1) }}
            className={page >= totalPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'} />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  )
}
