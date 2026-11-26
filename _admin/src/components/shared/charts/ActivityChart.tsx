import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { keyLabel } from '@/lib/fmt'
import type { TrendPoint } from '@/features/analytics'

const config = {
  followUps: { label: 'ติดตาม', color: 'var(--chart-1)' },
  newSites: { label: 'งานใหม่', color: 'var(--chart-2)' },
} satisfies ChartConfig

interface Props {
  data: TrendPoint[]
  height?: number
}

/** กราฟวิ่งงาน area chart — ติดตาม + งานใหม่ */
export function ActivityChart({ data, height = 280 }: Props) {
  return (
    <ChartContainer config={config} className="w-full" style={{ height }}>
      <AreaChart data={data} margin={{ left: -16, right: 4, top: 8 }}>
        <defs>
          <linearGradient id="fillFollowUps" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.3} />
            <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id="fillNewSites" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-2)" stopOpacity={0.3} />
            <stop offset="100%" stopColor="var(--chart-2)" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="bucket" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} tickFormatter={keyLabel} />
        <YAxis tickLine={false} axisLine={false} width={40} allowDecimals={false} />
        <ChartTooltip
          content={<ChartTooltipContent labelFormatter={(v) => keyLabel(v as string)} />}
        />
        <ChartLegend content={<ChartLegendContent />} />
        <Area type="monotone" dataKey="followUps" stackId="1" stroke="var(--chart-1)" strokeWidth={2} fill="url(#fillFollowUps)" />
        <Area type="monotone" dataKey="newSites" stackId="1" stroke="var(--chart-2)" strokeWidth={2} fill="url(#fillNewSites)" />
      </AreaChart>
    </ChartContainer>
  )
}
