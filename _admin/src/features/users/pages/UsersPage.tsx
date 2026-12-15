import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Shield, Eye, EyeOff, Building, KeyRound } from 'lucide-react'
import { toast } from 'sonner'
import { formatThaiDate } from '@/lib/format-th'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose, DialogDescription,
} from '@/components/ui/dialog'
import { useUsers, userKeys } from '../hooks'
import { userService } from '../service'

export function UsersPage() {
  const queryClient = useQueryClient()
  const { data: users, isLoading } = useUsers()
  const [addOpen, setAddOpen] = useState(false)
  const [pwUserId, setPwUserId] = useState<string | null>(null)
  const [pwUserName, setPwUserName] = useState('')

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      userService.update(id, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: userKeys.all })
      toast.success('อัปเดตแล้ว')
    },
  })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold">ผู้ใช้ระบบ</h1>
          <p className="text-sm text-muted-foreground">จัดการผู้ใช้ Admin Dashboard (login ด้วย email/password)</p>
        </div>
        <Button size="sm" onClick={() => setAddOpen(true)}>
          <Plus className="size-4 mr-1" />
          เพิ่มผู้ใช้
        </Button>
      </div>

      <div className="rounded-lg border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
        💡 การตั้งแอดมิน LIFF (เห็นทุกใบงาน) → ไปที่หน้า <strong>เซลล์</strong> แล้วเปิด toggle "แอดมิน LIFF"
      </div>

      <div className="border rounded-lg overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ชื่อ</TableHead>
              <TableHead>อีเมล</TableHead>
              <TableHead>สิทธิ์</TableHead>
              <TableHead>สร้างเมื่อ</TableHead>
              <TableHead className="text-center">เปิดใช้งาน</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">กำลังโหลด...</TableCell>
              </TableRow>
            ) : !users?.length ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">ยังไม่มีผู้ใช้</TableCell>
              </TableRow>
            ) : (
              users.map((user) => (
                <TableRow key={user.id} className={!user.isActive ? 'opacity-50' : ''}>
                  <TableCell className="font-medium">{user.displayName}</TableCell>
                  <TableCell className="text-muted-foreground">{user.email}</TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="text-xs gap-1">
                      {user.role === 'admin' ? <Shield className="size-3" /> : user.role === 'office' ? <Building className="size-3" /> : <Eye className="size-3" />}
                      {user.role === 'admin' ? 'แอดมิน' : user.role === 'office' ? 'ออฟฟิศ' : 'ผู้ดู'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-xs num">
                    {formatThaiDate(user.createdAt)}
                  </TableCell>
                  <TableCell className="text-center">
                    <Switch
                      checked={user.isActive}
                      onCheckedChange={(checked) => toggleMutation.mutate({ id: user.id, isActive: checked })}
                      disabled={toggleMutation.isPending}
                    />
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="xs"
                      className="text-xs gap-1"
                      onClick={() => { setPwUserId(user.id); setPwUserName(user.displayName) }}
                    >
                      <KeyRound className="size-3" />
                      เปลี่ยนรหัส
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <AddUserDialog open={addOpen} onOpenChange={setAddOpen} />
      <ChangePasswordDialog
        open={!!pwUserId}
        onOpenChange={(v) => { if (!v) setPwUserId(null) }}
        userId={pwUserId || ''}
        userName={pwUserName}
      />
    </div>
  )
}

function AddUserDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const queryClient = useQueryClient()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [displayName, setDisplayName] = useState('')
  const [role, setRole] = useState('viewer')

  const createMutation = useMutation({
    mutationFn: () => userService.create({ email, password, displayName, role }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: userKeys.all })
      toast.success(`เพิ่มผู้ใช้แล้ว — อีเมล: ${email} / รหัส: ${password}`, { duration: 10000 })
      onOpenChange(false)
      setEmail('')
      setPassword('')
      setShowPw(false)
      setDisplayName('')
      setRole('viewer')
    },
    onError: () => {
      toast.error('ไม่สามารถเพิ่มผู้ใช้ได้')
    },
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>เพิ่มผู้ใช้</DialogTitle>
          <DialogDescription className="sr-only">เพิ่มผู้ใช้ระบบแอดมิน</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>ชื่อ</Label>
            <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="ชื่อแสดง" />
          </div>
          <div className="space-y-1.5">
            <Label>อีเมล</Label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@example.com" />
          </div>
          <div className="space-y-1.5">
            <Label>รหัสผ่าน</Label>
            <div className="relative">
              <Input type={showPw ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="อย่างน้อย 6 ตัวอักษร" className="pr-10" />
              <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>สิทธิ์</Label>
            <Select value={role} onValueChange={(v) => v && setRole(v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">แอดมิน (จัดการทั้งหมด)</SelectItem>
                <SelectItem value="office">ออฟฟิศ (ดูรายงาน, จัดการงาน)</SelectItem>
                <SelectItem value="viewer">ผู้ดู (ดูอย่างเดียว)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            ยกเลิก
          </DialogClose>
          <Button
            onClick={() => createMutation.mutate()}
            disabled={!email || !password || !displayName || createMutation.isPending}
          >
            เพิ่มผู้ใช้
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ChangePasswordDialog({ open, onOpenChange, userId, userName }: {
  open: boolean; onOpenChange: (v: boolean) => void; userId: string; userName: string
}) {
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)

  const mutation = useMutation({
    mutationFn: () => userService.update(userId, { password }),
    onSuccess: () => {
      toast.success(`เปลี่ยนรหัสผ่านแล้ว — รหัสใหม่: ${password}`, { duration: 10000 })
      onOpenChange(false)
      setPassword('')
      setShowPw(false)
    },
    onError: () => toast.error('เปลี่ยนรหัสผ่านไม่สำเร็จ'),
  })

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setPassword('') }}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>เปลี่ยนรหัสผ่าน</DialogTitle>
          <DialogDescription>{userName}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label>รหัสผ่านใหม่</Label>
          <div className="relative">
            <Input
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="อย่างน้อย 6 ตัวอักษร"
              className="pr-10"
              onKeyDown={(e) => { if (e.key === 'Enter' && password.length >= 6) mutation.mutate() }}
            />
            <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            ยกเลิก
          </DialogClose>
          <Button
            onClick={() => mutation.mutate()}
            disabled={password.length < 6 || mutation.isPending}
          >
            {mutation.isPending ? 'กำลังบันทึก...' : 'บันทึก'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
