import * as React from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Camera, Check, Plus, X } from 'lucide-react'
import { cn } from 'cn'
import type { SiteStatus } from '@/lib/data'

/* ------------------------------------------------------------ รูปตัวอย่าง */
const photoModules = import.meta.glob('@/assets/photos/*.jpg', { eager: true, import: 'default' }) as Record<string, string>
export const SAMPLE_PHOTOS = Object.keys(photoModules).sort().map((k) => photoModules[k])
/** รูปของรายงานจำลอง — เลือกจาก id ให้คงที่ */
export function samplePhotos(seed: string, count: number) {
  let h = 0
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return Array.from({ length: count }, (_, i) => SAMPLE_PHOTOS[(h + i * 5) % SAMPLE_PHOTOS.length])
}

/* ------------------------------------------------------------ แถบบนสุด (สูง 48px ไม่บังเนื้อหา) */
export function TopBar({ title, right, onBack }: { title?: React.ReactNode; right?: React.ReactNode; onBack?: () => void }) {
  const navigate = useNavigate()
  return (
    <header className="sticky top-0 z-20 flex h-12 items-center gap-1 border-b bg-background/95 px-1.5 backdrop-blur">
      <button type="button" onClick={onBack ?? (() => navigate(-1))} aria-label="กลับ"
        className="grid size-10 place-items-center rounded-full active:bg-muted">
        <ArrowLeft className="size-5" />
      </button>
      <div className="min-w-0 flex-1 truncate text-[15px] font-bold">{title}</div>
      {right}
    </header>
  )
}

/* ------------------------------------------------------------ สถานะ */
export function StatusBadge({ status, overdue, className }: { status: SiteStatus; overdue?: number | null; className?: string }) {
  let cls = 'bg-muted text-foreground', label = 'ตามต่อ'
  if (status === 'following' && overdue != null && overdue > 0) { cls = 'bg-warning-soft text-warning-ink'; label = `เลย ${overdue} วัน` }
  else if (status === 'following' && overdue === 0) { cls = 'bg-primary text-primary-foreground'; label = 'วันนี้' }
  else if (status === 'following' && overdue != null && overdue < 0) { cls = 'bg-muted text-muted-foreground'; label = overdue === -1 ? 'พรุ่งนี้' : `อีก ${-overdue} วัน` }
  else if (status === 'won') { cls = 'bg-success-soft text-success-ink'; label = 'จบได้' }
  else if (status === 'lost') { cls = 'bg-danger-soft text-danger-ink'; label = 'จบที่อื่น' }
  else if (status === 'cancelled') { cls = 'bg-muted text-muted-foreground'; label = 'ยกเลิก' }
  return <span className={cn('inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-bold whitespace-nowrap', cls, className)}>{label}</span>
}

/* ------------------------------------------------------------ Chip เลือกได้ (แทน dropdown) */
export function Chips<T extends string>({
  options, value, onChange, multiple, allowDeselect = true, size = 'md', className,
}: {
  options: readonly T[] | { value: T; label: React.ReactNode }[]
  value: T | T[] | null
  onChange: (v: T | null | T[]) => void
  multiple?: boolean
  allowDeselect?: boolean
  size?: 'sm' | 'md'
  className?: string
}) {
  const items = (options as (T | { value: T; label: React.ReactNode })[]).map((o) => (typeof o === 'string' ? { value: o, label: o } : o))
  const selected = (v: T) => (Array.isArray(value) ? value.includes(v) : value === v)
  return (
    <div className={cn('flex flex-wrap gap-2', className)} role={multiple ? 'group' : 'radiogroup'}>
      {items.map((o) => {
        const on = selected(o.value)
        return (
          <button
            key={o.value}
            type="button"
            role={multiple ? 'checkbox' : 'radio'}
            aria-checked={on}
            onClick={() => {
              if (multiple) {
                const arr = (value as T[]) ?? []
                onChange(on ? arr.filter((x) => x !== o.value) : [...arr, o.value])
              } else onChange(on && allowDeselect ? null : o.value)
            }}
            className={cn(
              'inline-flex items-center gap-1 rounded-full border text-sm transition-colors active:scale-[0.97]',
              size === 'md' ? 'h-10 px-4' : 'h-8 px-3',
              on ? 'border-primary bg-primary font-bold text-primary-foreground' : 'border-border bg-background text-foreground'
            )}
          >
            {on && multiple && <Check className="size-3.5" />}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------ กลุ่มฟอร์ม */
export function Field({ label, hint, required, children, className }: {
  label: React.ReactNode; hint?: React.ReactNode; required?: boolean; children: React.ReactNode; className?: string
}) {
  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-bold">{label}{required && <span className="ml-0.5 text-danger">*</span>}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
      {children}
    </div>
  )
}

export function Section({ title, step, done, children, className }: {
  title: string; step?: number; done?: boolean; children: React.ReactNode; className?: string
}) {
  return (
    <section className={cn('space-y-4 border-b px-4 py-5 last:border-b-0', className)}>
      <h2 className="flex items-center gap-2 text-base font-bold">
        {step !== undefined && (
          <span className={cn('num grid size-6 place-items-center rounded-full text-xs font-bold',
            done ? 'bg-success text-white' : 'bg-muted text-muted-foreground')}>
            {done ? <Check className="size-3.5" /> : step}
          </span>
        )}
        {title}
      </h2>
      {children}
    </section>
  )
}

/* ------------------------------------------------------------ รูป */
export function PhotoPicker({ photos, onChange, max = 6 }: { photos: string[]; onChange: (p: string[]) => void; max?: number }) {
  const input = React.useRef<HTMLInputElement>(null)
  return (
    <div className="grid grid-cols-4 gap-2">
      {photos.map((p, i) => (
        <div key={p + i} className="relative aspect-square overflow-hidden rounded-xl bg-muted">
          <img src={p} alt="" className="size-full object-cover" />
          <button type="button" onClick={() => onChange(photos.filter((_, k) => k !== i))} aria-label="ลบรูป"
            className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-black/60 text-white">
            <X className="size-3.5" />
          </button>
        </div>
      ))}
      {photos.length < max && (
        <button type="button" onClick={() => input.current?.click()}
          className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed text-muted-foreground active:bg-muted">
          {photos.length ? <Plus className="size-5" /> : <Camera className="size-6" />}
          <span className="text-xs">{photos.length ? 'เพิ่ม' : 'ถ่ายรูป'}</span>
        </button>
      )}
      <input ref={input} type="file" accept="image/*" multiple hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])].slice(0, max - photos.length)
          const urls = files.length ? files.map((f) => URL.createObjectURL(f)) : samplePhotos(String(Date.now()), 1)
          onChange([...photos, ...urls])
          e.target.value = ''
        }} />
    </div>
  )
}

/* ------------------------------------------------------------ แถบล่าง (ซ่อนตอนแป้นพิมพ์เปิด) */
export function BottomBar({ children, hidden }: { children: React.ReactNode; hidden?: boolean }) {
  return (
    <div className={cn(
      'fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 px-4 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] backdrop-blur transition-transform duration-200',
      hidden && 'translate-y-full'
    )}>
      {children}
    </div>
  )
}

/** true เมื่อมีช่องพิมพ์ถูกโฟกัส (แป้นพิมพ์มือถือเปิด) — ใช้ซ่อนแถบล่างไม่ให้บังช่องกรอก */
export function useKeyboardOpen() {
  const [open, setOpen] = React.useState(false)
  React.useEffect(() => {
    const typing = (el: EventTarget | null) =>
      el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !['checkbox', 'radio', 'button', 'file'].includes(el.type))
    let t: ReturnType<typeof setTimeout>
    const onIn = (e: FocusEvent) => { if (typing(e.target)) setOpen(true) }
    const onOut = () => { clearTimeout(t); t = setTimeout(() => setOpen(typing(document.activeElement)), 120) }
    document.addEventListener('focusin', onIn)
    document.addEventListener('focusout', onOut)
    return () => { clearTimeout(t); document.removeEventListener('focusin', onIn); document.removeEventListener('focusout', onOut) }
  }, [])
  return open
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const seg = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('th', { granularity: 'grapheme' }) : null
  const txt = seg ? [...seg.segment(name)].slice(0, 2).map((s) => s.segment).join('') : name.slice(0, 2)
  return <span className={cn('grid size-9 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground', className)}>{txt}</span>
}
