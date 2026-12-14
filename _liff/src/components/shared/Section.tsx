import { cn } from 'cn'

interface SectionProps {
  title?: string
  description?: string
  children: React.ReactNode
  className?: string
}

/** Section ขาวเต็มกว้าง — ใช้คั่นด้วย gap-2 บนพื้น bg-background */
export function Section({ title, description, children, className }: SectionProps) {
  return (
    <section className={cn('bg-card px-4 py-4 flex flex-col gap-3.5', className)}>
      {title && (
        <div>
          <h3 className="text-base font-semibold">{title}</h3>
          {description && (
            <p className="text-[13px] text-muted-foreground mt-0.5">{description}</p>
          )}
        </div>
      )}
      {children}
    </section>
  )
}
