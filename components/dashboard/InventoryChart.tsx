"use client"

import { useInventories } from "@/app/hooks/useForecast"
import { fullDay } from "@/app/libs/format"
import { Panel, PanelMessage } from "./Panel"
import { RangeChart } from "./RangeChart"

const barrels = (value: number) => value.toFixed(1)

export default function InventoryChart({ delay }: { delay?: number }) {
  const { data, isLoading, error } = useInventories()
  const latest = data?.weeks.at(-1)
  const difference = latest && ((latest.stocks - latest.average) / latest.average) * 100

  return (
    <Panel
      title="US crude inventories"
      subtitle="Commercial stocks against the same week in the five years before"
      className="lg:col-span-full"
      delay={delay}
      updated={data?.generated_at}
      source="US Energy Information Administration, weekly"
      data={
        data && {
          file: "us-crude-inventories",
          columns: [
            { key: "date", label: "Week to" },
            { key: "stocks", label: "Stocks (million barrels)", digits: 1 },
            { key: "low", label: "5-year low", digits: 1 },
            { key: "average", label: "5-year average", digits: 1 },
            { key: "high", label: "5-year high", digits: 1 },
          ],
          rows: data.weeks.map((week) => ({ ...week })),
        }
      }
    >
      {isLoading && <PanelMessage>Loading inventories…</PanelMessage>}
      {error && <PanelMessage>{error.message}</PanelMessage>}

      {data && latest && difference !== undefined && (
        <>
          <div>
            <p className="font-mono text-2xl font-semibold tabular-nums">
              {barrels(latest.stocks)} <span className="font-sans text-sm font-normal text-muted-foreground">million barrels</span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {Math.abs(difference).toFixed(1)}% {difference < 0 ? "below" : "above"} the five-year average, week to{" "}
              {fullDay(latest.date)}
            </p>
          </div>
          <RangeChart
            points={data.weeks.map(({ date, stocks, low, average, high }) => ({
              date,
              line: stocks,
              middle: average,
              range: [low, high],
            }))}
            labels={{ line: "Stocks", middle: "Five-year average", range: "Five-year range" }}
            color="var(--foreground)"
            format={barrels}
          />
        </>
      )}
    </Panel>
  )
}
