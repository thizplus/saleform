export const fmt = (n: number) => n.toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

export const toDateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const fromDateKey = (key: string) => new Date(key + 'T00:00:00')

export const thaiLongDate = (key: string) =>
  fromDateKey(key).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })
