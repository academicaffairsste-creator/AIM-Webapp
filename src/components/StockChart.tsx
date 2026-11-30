import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartTip } from './ui'
import { prefersReducedMotion } from './feedback'
import { fmtInt } from '../core/format'
import { C } from '../styles/palette'

interface Point {
  label: string
  balance: number
}

export default function StockChart({ data, safety, reorder, unit }: { data: Point[]; safety: number; reorder: number; unit: string }) {
  return (
    <ResponsiveContainer>
      <AreaChart data={data}>
        <defs>
          <linearGradient id="gB" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={C.amber} stopOpacity={0.4} />
            <stop offset="100%" stopColor={C.amber} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} interval={14} />
        <YAxis tickLine={false} axisLine={false} width={42} />
        <Tooltip content={<ChartTip fmt={(v) => `${fmtInt(v)} ${unit}`} />} />
        <Area type="stepAfter" dataKey="balance" name="Tồn cuối ngày" stroke={C.amber} strokeWidth={2} fill="url(#gB)" isAnimationActive={!prefersReducedMotion()} animationDuration={500} animationEasing="ease-out" />
        <ReferenceLine y={safety} stroke={C.crit} strokeDasharray="4 4" label={{ value: 'Tồn AT', fill: C.crit, fontSize: 11, position: 'insideTopLeft' }} />
        <ReferenceLine y={reorder} stroke={C.sea} strokeDasharray="4 4" label={{ value: 'ROP', fill: C.sea, fontSize: 11, position: 'insideTopRight' }} />
      </AreaChart>
    </ResponsiveContainer>
  )
}
