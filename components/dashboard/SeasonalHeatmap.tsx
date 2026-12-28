"use client"

import { useState } from "react"
import { useSeasonality, type Crude } from "@/app/hooks/useForecast"
import { fullDay, signedPercent } from "@/app/libs/format"
import { cn } from "@/lib/utils"
import { CrudeSwitch, NAMES } from "./CrudeSwitch"
import { Panel, PanelMessage } from "./Panel"

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const STRONGEST = 20 // percent; larger moves get the same colour

function heat(move: number): string {
  const strength = Math.min(Math.abs(move) / STRONGEST, 1) * 75
  return `color-mix(in oklab, var(${move > 0 ? "--heat-up" : "--heat-down"}) ${strength.toFixed(0)}%, var(--heat-middle))`
}

export default function SeasonalHeatmap({ delay }: { delay?: number }) {
  const [crude, setCrude] = useState<Crude>("wti")
  const { data, isLoading, error } = useSeasonality()
  const moves = data?.monthly_moves[crude] ?? []
  const years = [...new Set(moves.map(({ year }) => year))].reverse()
  const move = (year: number, month: number) => moves.find((m) => m.year === year && m.month === month)?.move_pct

  // The month that `until` falls in still runs, so it doesn't count for the average.
  const running = data?.until.slice(0, 7)
  const isRunning = (year: number, month: number) => running === `${year}-${String(month).padStart(2, "0")}`
  const average = (month: number) => {
    const past = moves.filter((m) => m.month === month && !isRunning(m.year, month))
    return past.length ? past.reduce((sum, m) => sum + m.move_pct, 0) / past.length : undefined
  }
  const rows = [
    { label: "Average", values: MONTHS.map((_, i) => average(i + 1)) },
    ...years.map((year) => ({ label: String(year), values: MONTHS.map((_, i) => move(year, i + 1)) })),
  ]

  return (
    <Panel
      title="Seasonal pattern"
      subtitle={`${NAMES[crude]} price change per month, without the jumps between futures contracts`}
      className="lg:col-span-full"
      delay={delay}
      actions={<CrudeSwitch value={crude} onChange={setCrude} />}
      updated={data?.generated_at}
      data={{
        file: `${crude}-monthly-moves`,
        table: false,
        columns: [{ key: "year", label: "Year" }, ...MONTHS.map((month) => ({ key: month, label: `${month} (%)` }))],
        rows: years.map((year) => ({
          year,
          ...Object.fromEntries(MONTHS.map((month, i) => [month, move(year, i + 1)])),
        })),
      }}
    >
      {isLoading && <PanelMessage>Loading monthly changes…</PanelMessage>}
      {error && <PanelMessage>{error.message}</PanelMessage>}

      {data && (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] table-fixed border-separate border-spacing-0.5 text-xs">
              <thead className="text-muted-foreground">
                <tr>
                  <td className="sticky left-0 z-10 w-16 bg-primary-foreground" />
                  {MONTHS.map((month) => (
                    <th key={month} scope="col" className="py-1 font-medium">
                      {month}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(({ label, values }, i) => (
                  <tr key={label} className={cn(i === 0 && "font-semibold")}>
                    <th scope="row" className="sticky left-0 z-10 bg-primary-foreground pr-2 text-left font-medium">
                      {label}
                    </th>
                    {values.map((value, m) => (
                      <td
                        key={m}
                        className={cn(
                          "h-8 rounded-sm text-center font-mono tabular-nums",
                          isRunning(Number(label), m + 1) && "outline-1 -outline-offset-1 outline-foreground outline-dashed"
                        )}
                        style={value === undefined ? undefined : { background: heat(value) }}
                      >
                        {value === undefined ? "" : signedPercent(value)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-2">
              −{STRONGEST}% or more
              <span
                className="h-2.5 w-32 rounded-sm"
                style={{ background: `linear-gradient(to right, ${heat(-STRONGEST)}, var(--heat-middle), ${heat(STRONGEST)})` }}
              />
              +{STRONGEST}% or more
            </span>
            <span>
              Dashed: up to {fullDay(data.until)}. {years.length} years are too few to predict the next one.
            </span>
          </div>
        </>
      )}
    </Panel>
  )
}
