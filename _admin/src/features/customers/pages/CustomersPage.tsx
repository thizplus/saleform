import { useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Search, Upload, Phone, FileSpreadsheet } from 'lucide-react'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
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
  Pagination, PaginationContent, PaginationItem, PaginationLink,
  PaginationNext, PaginationPrevious, PaginationEllipsis,
} from '@/components/ui/pagination'
import { PageHeader, Empty } from '@/components/shared'
import { formatPhone } from '@/lib/format-th'
import { useCustomers, useCustomerStats, customerKeys, type CustomerListParams } from '../hooks'
import { customerService } from '../service'

export function CustomersPage() {
  const queryClient = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const [searchParams, setSearchParams] = useSearchParams()

  const params: CustomerListParams = {
    q: searchParams.get('q') || undefined,
    repCode: searchParams.get('repCode') || undefined,
    page: Number(searchParams.get('page')) || 1,
    limit: 50,
  }
  const search = searchParams.get('q') || ''

  function setParams(updater: (prev: CustomerListParams) => CustomerListParams) {
    const next = updater(params)
    const sp = new URLSearchParams()
    if (next.q) sp.set('q', next.q)
    if (next.repCode) sp.set('repCode', next.repCode)
    if (next.page && next.page > 1) sp.set('page', String(next.page))
    setSearchParams(sp, { replace: true })
  }

  const { data, isLoading } = useCustomers(params)
  const { data: stats } = useCustomerStats()
  const customers = data?.data ?? []
  const meta = data?.meta

  const importMutation = useMutation({
    mutationFn: (file: File) => customerService.importXLSX(file),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: customerKeys.all })
      toast.success(`นำเข้าสำเร็จ — ใหม่ ${result.created} / อัปเดต ${result.updated} (รวม ${result.total} รายการ)`)
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'นำเข้าไม่สำเร็จ')
    },
  })

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      toast.error('กรุณาเลือกไฟล์ .xlsx เท่านั้น')
      return
    }
    importMutation.mutate(file)
    e.target.value = ''
  }

  function handleSearch(q: string) {
    setSearch(q)
    setParams((p) => ({ ...p, q: q || undefined, page: 1 }))
  }

  function handleRepFilter(repCode: string) {
    setParams((p) => ({ ...p, repCode: repCode === 'all' ? undefined : repCode, page: 1 }))
  }

  function handlePage(page: number) {
    setParams((p) => ({ ...p, page }))
  }

  // Rep codes จากข้อมูลที่รู้ (Express system)
  const repCodes = ['101', '102', '107', '108', '109', '200', '203', '204', '210', '211', '212', '213']

  return (
    <>
      <PageHeader
        title="ลูกค้า (Express)"
        description={`ฐานข้อมูลลูกค้าจากระบบบัญชี${stats ? ` — ${stats.total.toLocaleString()} รายการ` : ''}`}
      />

      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="ค้นหารหัส ชื่อ เบอร์โทร"
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            className="pl-8"
          />
        </div>
        <Select value={params.repCode || 'all'} onValueChange={handleRepFilter}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="ทุกพนักงาน" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">ทุกพนักงาน</SelectItem>
            {repCodes.map((code) => (
              <SelectItem key={code} value={code}>พนักงาน {code}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div>
          <input ref={fileRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={handleFileChange} />
          <Button
            variant="outline"
            onClick={() => fileRef.current?.click()}
            disabled={importMutation.isPending}
          >
            {importMutation.isPending ? (
              'กำลังนำเข้า...'
            ) : (
              <>
                <Upload className="size-4 mr-1.5" />
                นำเข้า XLSX
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="border rounded-lg overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-20">รหัส</TableHead>
              <TableHead>ชื่อ</TableHead>
              <TableHead>เบอร์โทร</TableHead>
              <TableHead className="w-20">พนง.</TableHead>
              <TableHead>หมายเหตุ</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 6 }).map((_, j) => (
                    <TableCell key={j}><Skeleton className="h-4 w-20" /></TableCell>
                  ))}
                </TableRow>
              ))
            ) : !customers.length ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <Empty>
                    {stats?.total === 0 ? (
                      <div className="space-y-3">
                        <FileSpreadsheet className="size-10 mx-auto text-muted-foreground" />
                        <p>ยังไม่มีข้อมูลลูกค้า</p>
                        <Button variant="outline" onClick={() => fileRef.current?.click()}>
                          <Upload className="size-4 mr-1.5" />
                          นำเข้าไฟล์ XLSX จาก Express
                        </Button>
                      </div>
                    ) : 'ไม่พบลูกค้าที่ตรงกัน'}
                  </Empty>
                </TableCell>
              </TableRow>
            ) : (
              customers.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <Badge variant="secondary" className="font-mono text-xs">{c.code}</Badge>
                  </TableCell>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell>
                    <div className="space-y-0.5">
                      {c.phones?.length > 0 ? c.phones.map((p, i) => (
                        <div key={i} className="flex items-center gap-1">
                          <a href={`tel:${p.phone}`} className="text-primary text-xs num hover:underline flex items-center gap-0.5">
                            <Phone className="size-3" />
                            {formatPhone(p.phone)}
                          </a>
                          {p.name && <span className="text-[10px] text-muted-foreground">({p.name})</span>}
                          {p.isPrimary && <span className="text-[10px] text-primary font-medium">หลัก</span>}
                        </div>
                      )) : '-'}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-xs num">{c.repCode}</Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground max-w-32 truncate">{c.note || '-'}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {meta && meta.total > meta.limit && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            แสดง {(meta.page - 1) * meta.limit + 1}-{Math.min(meta.page * meta.limit, meta.total)} จาก {meta.total}
          </span>
          <CustomerPagination page={meta.page} totalPages={Math.ceil(meta.total / meta.limit)} onPageChange={handlePage} />
        </div>
      )}
    </>
  )
}

function CustomerPagination({ page, totalPages, onPageChange }: { page: number; totalPages: number; onPageChange: (p: number) => void }) {
  function getPageNumbers() {
    const pages: (number | 'ellipsis')[] = []
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i)
    } else {
      pages.push(1)
      if (page > 3) pages.push('ellipsis')
      for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i)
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
            <PaginationItem key={`e${i}`}><PaginationEllipsis /></PaginationItem>
          ) : (
            <PaginationItem key={p}>
              <PaginationLink
                isActive={p === page}
                onClick={(e) => { e.preventDefault(); onPageChange(p) }}
                className="cursor-pointer"
              >{p}</PaginationLink>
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
