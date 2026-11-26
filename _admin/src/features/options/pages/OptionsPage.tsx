import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowUp, ArrowDown, Pencil, Plus, X, User, Check } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { useOptions, optionKeys } from '../hooks'
import { optionsService, type DropdownOptions } from '../service'
import { useReps } from '@/features/analytics'

const FIELDS: { key: keyof DropdownOptions; label: string; description: string }[] = [
  { key: 'stages', label: 'สถานะงาน', description: 'สถานะงานก่อสร้าง' },
  { key: 'jobTypes', label: 'ตัวเลือกงานอื่นๆ', description: 'ประเภทงานที่เซลล์ทำ เช่น สำรวจ, เสนอราคา' },
  { key: 'customerTypes', label: 'ประเภทลูกค้า', description: 'ประเภทของลูกค้า/หน้างาน' },
  { key: 'lostReasons', label: 'เหตุผลปิดงานไม่สำเร็จ', description: 'เหตุผลที่ปิดงานไม่สำเร็จ' },
  { key: 'competitors', label: 'คู่แข่ง', description: 'ชื่อร้าน/แบรนด์คู่แข่ง' },
  { key: 'amphoes', label: 'เขตพื้นที่', description: 'พื้นที่รับผิดชอบของเซลล์' },
  { key: 'vehiclePlates', label: 'ทะเบียนรถ', description: 'ทะเบียนรถบริษัทสำหรับเช็คอิน' },
  { key: 'closeReasons', label: 'เหตุผลปิดงานไม่สำเร็จ', description: 'เหตุผลที่ปิดงานไม่สำเร็จ (เลือก 1 จากรายการ)' },
  { key: 'products', label: 'สินค้า', description: 'รายการสินค้าสำหรับปุ่มกดเร็ว "สินค้าที่สนใจ"' },
]

export function OptionsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('tab') || 'stages'
  const queryClient = useQueryClient()
  const { data, isLoading } = useOptions()
  const { data: reps } = useReps()
  const [options, setOptions] = useState<DropdownOptions | null>(null)

  useEffect(() => {
    if (data) setOptions({ ...data })
  }, [data])

  const saveMutation = useMutation({
    mutationFn: () => optionsService.save(options!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: optionKeys.all })
      toast.success('บันทึกสำเร็จ')
    },
  })

  const updateItems = useCallback((key: keyof DropdownOptions, items: string[]) => {
    setOptions((prev) => prev ? { ...prev, [key]: items } : prev)
  }, [])

  // สร้าง map อำเภอ → รายชื่อ sale ที่รับผิดชอบ
  const amphoeRepMap = buildAmphoeRepMap(reps)

  if (isLoading || !options) {
    return <p className="text-sm text-muted-foreground text-center py-12">กำลังโหลด...</p>
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold">ตั้งค่าตัวเลือก</h1>
          <p className="text-sm text-muted-foreground">ลากเพื่อเรียงลำดับ เพิ่ม/ลบรายการได้</p>
        </div>
        <Button
          onClick={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
        >
          {saveMutation.isPending ? 'กำลังบันทึก...' : 'บันทึก'}
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setSearchParams({ tab: v })}>
        <TabsList className="w-full justify-start">
          {FIELDS.map(({ key, label }) => (
            <TabsTrigger key={key} value={key}>{label}</TabsTrigger>
          ))}
        </TabsList>

        {FIELDS.map(({ key, description }) => (
          <TabsContent key={key} value={key}>
            <div className="mt-4 max-w-xl">
              <p className="mb-3 text-sm text-muted-foreground">{description}</p>
              <OptionList
                items={options[key] ?? []}
                onChange={(items) => updateItems(key, items)}
                amphoeRepMap={key === 'amphoes' ? amphoeRepMap : undefined}
              />
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  )
}

// --- Helpers ---

interface RepInfo { nickname: string; displayName: string }

function buildAmphoeRepMap(reps?: { nickname: string; displayName: string; area: string; status: string }[]) {
  const map = new Map<string, RepInfo[]>()
  if (!reps) return map
  for (const rep of reps) {
    if (rep.status !== 'active' || !rep.area) continue
    const amphoes = rep.area.split(',').map(s => s.trim()).filter(Boolean)
    for (const a of amphoes) {
      if (!map.has(a)) map.set(a, [])
      map.get(a)!.push({ nickname: rep.nickname, displayName: rep.displayName })
    }
  }
  return map
}

// --- OptionList component ---

function OptionList({ items, onChange, amphoeRepMap }: {
  items: string[]
  onChange: (items: string[]) => void
  amphoeRepMap?: Map<string, RepInfo[]>
}) {
  const [newItem, setNewItem] = useState('')
  const [editIdx, setEditIdx] = useState<number | null>(null)
  const [editValue, setEditValue] = useState('')

  function addItem() {
    const trimmed = newItem.trim()
    if (!trimmed || items.includes(trimmed)) return
    onChange([...items, trimmed])
    setNewItem('')
  }

  function removeItem(idx: number) {
    onChange(items.filter((_, i) => i !== idx))
    if (editIdx === idx) setEditIdx(null)
  }

  function moveItem(idx: number, direction: -1 | 1) {
    const newIdx = idx + direction
    if (newIdx < 0 || newIdx >= items.length) return
    const reordered = [...items]
    ;[reordered[idx], reordered[newIdx]] = [reordered[newIdx], reordered[idx]]
    onChange(reordered)
  }

  function startEdit(idx: number) {
    setEditIdx(idx)
    setEditValue(items[idx])
  }

  function confirmEdit() {
    if (editIdx === null) return
    const trimmed = editValue.trim()
    if (!trimmed) return
    const updated = [...items]
    updated[editIdx] = trimmed
    onChange(updated)
    setEditIdx(null)
  }

  return (
    <div className="space-y-1">
      {items.map((item, idx) => {
        const assignedReps = amphoeRepMap?.get(item)
        const isEditing = editIdx === idx
        return (
          <div
            key={`${item}-${idx}`}
            className="flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-sm bg-background"
          >
            {/* ปุ่มขึ้น/ลง */}
            <div className="flex flex-col shrink-0">
              <button
                onClick={() => moveItem(idx, -1)}
                disabled={idx === 0}
                className="text-muted-foreground hover:text-foreground disabled:opacity-20"
              >
                <ArrowUp className="size-3.5" />
              </button>
              <button
                onClick={() => moveItem(idx, 1)}
                disabled={idx === items.length - 1}
                className="text-muted-foreground hover:text-foreground disabled:opacity-20"
              >
                <ArrowDown className="size-3.5" />
              </button>
            </div>

            {/* ชื่อรายการ หรือ input แก้ไข */}
            {isEditing ? (
              <Input
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && confirmEdit()}
                className="h-7 text-sm flex-1"
                autoFocus
              />
            ) : (
              <span className="flex-1 truncate">{item}</span>
            )}

            {/* แสดง sale ที่รับผิดชอบอำเภอนี้ */}
            {amphoeRepMap && !isEditing && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                {assignedReps && assignedReps.length > 0 ? (
                  <>
                    <User className="size-3" />
                    {assignedReps.map(r => r.nickname || r.displayName).join(', ')}
                  </>
                ) : (
                  <span className="text-destructive">ยังไม่มีเซลล์</span>
                )}
              </span>
            )}

            {/* ปุ่ม แก้ไข / ยืนยัน */}
            {isEditing ? (
              <button onClick={confirmEdit} className="text-primary hover:text-primary/80 shrink-0">
                <Check className="size-4" />
              </button>
            ) : (
              <button onClick={() => startEdit(idx)} className="text-muted-foreground hover:text-foreground shrink-0">
                <Pencil className="size-3.5" />
              </button>
            )}

            {/* ปุ่มลบ */}
            <button
              onClick={() => removeItem(idx)}
              className="text-muted-foreground hover:text-destructive shrink-0"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )
      })}

      {/* Add new */}
      <div className="flex gap-2 pt-2">
        <Input
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addItem()}
          placeholder="เพิ่มรายการ..."
          className="h-8 text-sm"
        />
        <Button variant="outline" size="sm" onClick={addItem} className="shrink-0">
          <Plus className="size-4" />
        </Button>
      </div>
    </div>
  )
}
