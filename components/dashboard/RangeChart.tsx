"use client"

import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, XAxis, YAxis } from "recharts"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import { day, weekday } from "@/app/libs/format"

export interface RangePoint {
  date: string
  line?: number
  middle?: number
  range?: [number, number]
}

/** A line, and the range it was or is expected in with its middle. */
export function RangeChart({
  points,
  labels,
  color,
  format,
  marker,
}: {
  points: RangePoint[]
  labels: { line: string; middle: string; range: string }
  color: string
  format: (value: number) => string
  /** A vertical line at one date. */
  marker?: { date: string; label: string }
}) {
  return (
    <div className="flex flex-col gap-2">
      <ChartContainer config={{}} className="aspect-auto h-[240px] w-full">
        <ComposedChart data={points} margin={{ top: 16, left: 0, right: 8 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} minTickGap={32} tickFormatter={(v) => day(v)} />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={44}
            domain={["auto", "auto"]}
            tickFormatter={(v: number) => format(v).replace(/\.0+$/, "")}
          />
          <ChartTooltip
            isAnimationActive={false}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <PointDetails point={payload[0].payload as RangePoint} labels={labels} color={color} format={format} />
              ) : null
            }
          />
          <Area dataKey="range" stroke="none" fill="var(--muted-foreground)" fillOpacity={0.2} isAnimationActive={false} activeDot={false} />
          {marker && (
            <ReferenceLine
              x={marker.date}
              stroke="var(--muted-foreground)"
              strokeOpacity={0.6}
              label={{ value: marker.label, position: "insideTopRight", fill: "var(--muted-foreground)", fontSize: 11, dy: -16 }}
            />
          )}
          <Line dataKey="middle" stroke="var(--muted-foreground)" strokeWidth={1.5} strokeDasharray="4 3" dot={false} isAnimationActive={false} />
          <Line dataKey="line" stroke={color} strokeWidth={2} dot={false} isAnimationActive={false} />
        </ComposedChart>
      </ChartContainer>
      <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
        <li className="flex items-center gap-1.5">
          <LineKey color={color} /> {labels.line}
        </li>
        <li className="flex items-center gap-1.5">
          <LineKey color="var(--muted-foreground)" dashed /> {labels.middle}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-2.5 w-3.5 rounded-[2px] bg-muted-foreground/30" /> {labels.range}
        </li>
      </ul>
    </div>
  )
}

function LineKey({ color, dashed }: { color: string; dashed?: boolean }) {
  return <span className="w-3.5 border-t-2" style={{ borderColor: color, borderTopStyle: dashed ? "dashed" : "solid" }} />
}

function PointDetails({
  point,
  labels,
  color,
  format,
}: {
  point: RangePoint
  labels: { line: string; middle: string; range: string }
  color: string
  format: (value: number) => string
}) {
  const rows = [
    point.line !== undefined && { label: labels.line, value: format(point.line), key: <LineKey color={color} /> },
    point.middle !== undefined && {
      label: labels.middle,
      value: format(point.middle),
      key: <LineKey color="var(--muted-foreground)" dashed />,
    },
    point.range && {
      label: labels.range,
      value: `${format(point.range[0])} – ${format(point.range[1])}`,
      key: <span className="h-2.5 w-3.5 rounded-[2px] bg-muted-foreground/30" />,
    },
  ].filter((row) => row !== false && row !== undefined)

  return (
    <div className="grid gap-1.5 rounded-lg border bg-background px-2.5 py-1.5 text-xs shadow-xl">
      <div className="font-medium">{weekday(point.date)}</div>
      {rows.map(({ label, value, key }) => (
        <div key={label} className="flex items-center gap-2">
          {key}
          <span className="text-muted-foreground">{label}</span>
          <span className="ml-auto pl-3 font-mono font-medium tabular-nums">{value}</span>
        </div>
      ))}
    </div>
  )
}
