import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Search, Phone, ExternalLink, Star, Eye, EyeOff } from 'lucide-react'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  Pagination, PaginationContent, PaginationItem, PaginationLink,
  PaginationNext, PaginationPrevious, PaginationEllipsis,
} from '@/components/ui/pagination'
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { PageHeader, Empty } from '@/components/shared'
import { formatPhone, formatThaiDate } from '@/lib/format-th'
import { useGroupReps } from '@/features/analytics'
import { GroupSelect } from '@/features/groups/components/GroupSelect'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/stores/auth'
import { useContacts, useSetContactHidden } from '../hooks'
import type { ContactItem, ContactListParams } from '../service'

export function ContactsPage() {
  const navigate = useNavigate()
  const { data: reps } = useGroupReps()
  const [searchParams, setSearchParams] = useSearchParams()

  const isAdmin = useAuthStore((s) => s.user?.role === 'admin')
  const setHidden = useSetContactHidden()
  const [hideTarget, setHideTarget] = useState<ContactItem | null>(null)
  const [hideOpen, setHideOpen] = useState(false)
  const showHidden = searchParams.get('hidden') === '1'
  const colCount = isAdmin ? 8 : 7

  const params: ContactListParams = {
    q: searchParams.get('q') || undefined,
    repId: searchParams.get('repId') || undefined,
    hidden: showHidden || undefined,
    page: Number(searchParams.get('page')) || 1,
    limit: 50,
  }
  const search = searchParams.get('q') || ''

  function setParams(updater: (prev: ContactListParams) => ContactListParams) {
    const next = updater(params)
    const sp = new URLSearchParams()
    if (next.q) sp.set('q', next.q)
    if (next.repId) sp.set('repId', next.repId)
    if (next.hidden) sp.set('hidden', '1')
    if (next.page && next.page > 1) sp.set('page', String(next.page))
    setSearchParams(sp, { replace: true })
  }

  const { data, isLoading } = useContacts(params)
  const contacts = data?.data ?? []
  const meta = data?.meta

  function handleSearch(q: string) {
    setParams((p) => ({ ...p, q: q || undefined, page: 1 }))
  }

  function handleRepFilter(repId: string) {
    setParams((p) => ({ ...p, repId: repId === 'all' ? undefined : repId, page: 1 }))
  }

  function handlePage(page: number) {
    setParams((p) => ({ ...p, page }))
  }

  function saveHidden(c: ContactItem, hidden: boolean) {
    setHidden.mutate({ id: c.id, hidden }, {
      onSuccess: () => {
        setHideOpen(false)
        toast.success(hidden ? 'ซ่อนแล้ว' : 'นำกลับมาแสดงแล้ว')
      },
      onError: (err) => toast.error(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ'),
    })
  }

  // ซ่อน → ถามยืนยันก่อน, เลิกซ่อน → ทำทันที
  function handleToggleHidden(c: ContactItem) {
    if (showHidden) {
      saveHidden(c, false)
      return
    }
    setHideTarget(c)
    setHideOpen(true)
  }

  const repItems = [
    { value: 'all', label: 'ทุกเซลล์' },
    ...(reps ?? []).filter((r) => r.status === 'active' && r.role !== 'admin' && !r.isAdmin)
      .map((r) => ({ value: r.id, label: r.nickname || r.displayName })),
  ]

  return (
    <>
      <PageHeader title="ผู้ติดต่อ" description="รายชื่อผู้ติดต่อทั้งหมดที่เซลล์กรอกจากใบงาน" />

      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="ค้นหาชื่อ เบอร์ รหัสงาน"
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            className="pl-8"
          />
        </div>
        <GroupSelect onChange={() => setParams((p) => ({ ...p, repId: undefined, page: 1 }))} />
        <Select items={repItems} value={params.repId || 'all'} onValueChange={handleRepFilter}>
          <SelectTrigger className="w-48 data-[size=default]:h-9">
            <SelectValue placeholder="ทุกเซลล์" />
          </SelectTrigger>
          <SelectContent>
            {repItems.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
          </SelectContent>
        </Select>
        {isAdmin && (
          <Button
            variant={showHidden ? 'default' : 'outline'}
            onClick={() => setParams((p) => ({ ...p, hidden: !showHidden || undefined, page: 1 }))}
          >
            {showHidden ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
            {showHidden ? 'กลับไปรายชื่อปกติ' : 'ดูที่ซ่อนไว้'}
          </Button>
        )}
      </div>

      <div className="border rounded-lg overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ชื่อผู้ติดต่อ</TableHead>
              <TableHead>เบอร์โทร</TableHead>
              <TableHead>ประเภท</TableHead>
              <TableHead>บทบาท</TableHead>
              <TableHead>ใบงาน</TableHead>
              <TableHead>เซลล์</TableHead>
              <TableHead>วันที่</TableHead>
              {isAdmin && <TableHead className="w-28" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: colCount }).map((_, j) => (
                    <TableCell key={j}><Skeleton className="h-4 w-20" /></TableCell>
                  ))}
                </TableRow>
              ))
            ) : !contacts.length ? (
              <TableRow>
                <TableCell colSpan={colCount}><Empty>{showHidden ? 'ไม่มีผู้ติดต่อที่ซ่อนไว้' : 'ไม่พบผู้ติดต่อ'}</Empty></TableCell>
              </TableRow>
            ) : (
              contacts.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium">{c.name || '-'}</span>
                      {c.isPrimary && <Star className="size-3 text-amber-500 fill-amber-500" />}
                    </div>
                  </TableCell>
                  <TableCell>
                    {c.phone ? (
                      <a href={`tel:${c.phone}`} className="flex items-center gap-1 text-primary text-xs num hover:underline">
                        <Phone className="size-3" />
                        {formatPhone(c.phone)}
                      </a>
                    ) : (
                      <span className="text-muted-foreground text-xs">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {c.contactType && (
                      <Badge variant="secondary" className="text-xs">{c.contactType}</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {c.role || '-'}
                    {c.authority && c.authority !== 'ไม่แน่ใจ' && (
                      <span className="block text-[10px]">{c.authority}</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="link"
                      size="sm"
                      className="h-auto p-0 text-xs gap-1"
                      onClick={() => navigate(`/sites/${c.siteCode}`)}
                    >
                      #{c.siteCode}
                      <ExternalLink className="size-3" />
                    </Button>
                    {c.customerName && (
                      <span className="block text-xs text-muted-foreground truncate max-w-32">{c.customerName}</span>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{c.repNickname || '-'}</TableCell>
                  <TableCell className="text-xs text-muted-foreground num">{formatThaiDate(c.createdAt)}</TableCell>
                  {isAdmin && (
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs text-muted-foreground"
                        disabled={setHidden.isPending}
                        onClick={() => handleToggleHidden(c)}
                      >
                        {showHidden ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                        {showHidden ? 'เลิกซ่อน' : 'ซ่อน'}
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* ยืนยันซ่อนผู้ติดต่อ */}
      <Dialog open={hideOpen} onOpenChange={setHideOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>ซ่อนผู้ติดต่อ</DialogTitle>
            <DialogDescription>
              ซ่อน <b className="text-foreground">{hideTarget?.name || formatPhone(hideTarget?.phone ?? '') || 'ผู้ติดต่อนี้'}</b> จากหน้าผู้ติดต่อ
              โดยใบงาน #{hideTarget?.siteCode} ยังเห็นชื่อและเบอร์ตามปกติ
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>ยกเลิก</DialogClose>
            <Button onClick={() => hideTarget && saveHidden(hideTarget, true)} disabled={setHidden.isPending}>
              {setHidden.isPending ? 'กำลังซ่อน...' : 'ซ่อน'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Pagination */}
      {meta && meta.total > meta.limit && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            แสดง {(meta.page - 1) * meta.limit + 1}-{Math.min(meta.page * meta.limit, meta.total)} จาก {meta.total} รายการ
          </span>
          <ContactPagination
            page={meta.page}
            totalPages={Math.ceil(meta.total / meta.limit)}
            onPageChange={handlePage}
          />
        </div>
      )}
    </>
  )
}

/** Pagination ใช้ shadcn/ui */
function ContactPagination({ page, totalPages, onPageChange }: { page: number; totalPages: number; onPageChange: (p: number) => void }) {
  // สร้างช่วงหน้าที่จะแสดง
  function getPageNumbers() {
    const pages: (number | 'ellipsis')[] = []
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i)
    } else {
      pages.push(1)
      if (page > 3) pages.push('ellipsis')
      for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) {
        pages.push(i)
      }
      if (page < totalPages - 2) pages.push('ellipsis')
      pages.push(totalPages)
    }
    return pages
  }

  return (
    <Pagination>
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious
            text="ก่อนหน้า"
            onClick={(e) => { e.preventDefault(); if (page > 1) onPageChange(page - 1) }}
            className={page <= 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
          />
        </PaginationItem>
        {getPageNumbers().map((p, i) =>
          p === 'ellipsis' ? (
            <PaginationItem key={`e${i}`}>
              <PaginationEllipsis />
            </PaginationItem>
          ) : (
            <PaginationItem key={p}>
              <PaginationLink
                isActive={p === page}
                onClick={(e) => { e.preventDefault(); onPageChange(p) }}
                className="cursor-pointer"
              >
                {p}
              </PaginationLink>
            </PaginationItem>
          ),
        )}
        <PaginationItem>
          <PaginationNext
            text="ถัดไป"
            onClick={(e) => { e.preventDefault(); if (page < totalPages) onPageChange(page + 1) }}
            className={page >= totalPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
          />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  )
}
