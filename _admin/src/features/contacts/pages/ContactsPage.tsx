import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Phone, ExternalLink, Star } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { PageHeader, Empty } from '@/components/shared'
import { formatPhone, formatThaiDate } from '@/lib/format-th'
import { useReps } from '@/features/analytics'
import { useContacts, type ContactListParams } from '../hooks'

export function ContactsPage() {
  const navigate = useNavigate()
  const { data: reps } = useReps()
  const [params, setParams] = useState<ContactListParams>({ page: 1, limit: 50 })
  const [search, setSearch] = useState('')

  const { data, isLoading } = useContacts(params)
  const contacts = data?.data ?? []
  const meta = data?.meta

  function handleSearch(q: string) {
    setSearch(q)
    setParams((p) => ({ ...p, q: q || undefined, page: 1 }))
  }

  function handleRepFilter(repId: string) {
    setParams((p) => ({ ...p, repId: repId === 'all' ? undefined : repId, page: 1 }))
  }

  function handlePage(page: number) {
    setParams((p) => ({ ...p, page }))
  }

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
        <Select value={params.repId || 'all'} onValueChange={handleRepFilter}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="ทุกเซลล์" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">ทุกเซลล์</SelectItem>
            {(reps ?? []).filter((r) => r.status === 'active').map((r) => (
              <SelectItem key={r.id} value={r.id}>{r.nickname || r.displayName}</SelectItem>
            ))}
          </SelectContent>
        </Select>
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
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 7 }).map((_, j) => (
                    <TableCell key={j}><Skeleton className="h-4 w-20" /></TableCell>
                  ))}
                </TableRow>
              ))
            ) : !contacts.length ? (
              <TableRow>
                <TableCell colSpan={7}><Empty>ไม่พบผู้ติดต่อ</Empty></TableCell>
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
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {meta && meta.total > meta.limit && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>แสดง {contacts.length} จาก {meta.total} รายการ</span>
          <div className="flex gap-1">
            <Button variant="outline" size="sm" disabled={meta.page <= 1} onClick={() => handlePage(meta.page - 1)}>
              ก่อนหน้า
            </Button>
            <Button variant="outline" size="sm" disabled={!meta.total || meta.page * meta.limit >= meta.total} onClick={() => handlePage(meta.page + 1)}>
              ถัดไป
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
