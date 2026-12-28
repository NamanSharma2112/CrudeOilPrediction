"use client"

import { useState } from "react"
import { useForecasts, type Crude } from "@/app/hooks/useForecast"
import { usd } from "@/app/libs/format"
import { CrudeSwitch, NAMES } from "./CrudeSwitch"
import { Panel, PanelMessage, SERIES_COLORS } from "./Panel"
import { RangeChart } from "./RangeChart"

export default function PastForecasts({ delay }: { delay?: number }) {
  const [crude, setCrude] = useState<Crude>("wti")
  const { data, isLoading, error } = useForecasts()
  const past = data?.past[crude]
  const inside = past?.filter(({ actual, lower, upper }) => lower <= actual && actual <= upper).length
  const published = past?.filter((row) => row.published).length

  return (
    <Panel
      title="Forecast vs. actual price"
      subtitle="Each day's price next to what was forecast for it five trading days earlier"
      className="lg:col-span-2"
      delay={delay}
      actions={<CrudeSwitch value={crude} onChange={setCrude} />}
      updated={data?.generated_at}
      data={
        past && {
          file: `${crude}-forecast-vs-actual`,
          columns: [
            { key: "date", label: "Date" },
            { key: "actual", label: "Actual ($)" },
            { key: "forecast", label: "Forecast ($)" },
            { key: "lower", label: "Low ($)" },
            { key: "upper", label: "High ($)" },
            { key: "kind", label: "Forecast was" },
          ],
          rows: past.map((row) => ({ ...row, kind: row.published ? "published" : "calculated later" })),
        }
      }
    >
      {isLoading && <PanelMessage>Loading past forecasts…</PanelMessage>}
      {error && <PanelMessage>{error.message}</PanelMessage>}

      {past && (
        <>
          <p className="text-sm">
            The price ended inside the likely range on{" "}
            <strong className="font-semibold">
              {inside} of {past.length} days
            </strong>{" "}
            ({Math.round((inside! / past.length) * 100)}%, aiming for {Math.round(data.accuracy[crude].range_share * 100)}%).
          </p>
          <RangeChart
            points={past.map(({ date, actual, forecast, lower, upper }) => ({
              date,
              line: actual,
              middle: forecast,
              range: [lower, upper],
            }))}
            labels={{ line: `${NAMES[crude]}, actual`, middle: "Forecast", range: "Likely range" }}
            color={SERIES_COLORS[crude]}
            format={usd}
          />
          <p className="text-xs text-muted-foreground">
            {published
              ? `${published} of these forecasts were published here at the time. The others are what this method would have said`
              : "This method is new, so these are the forecasts it would have made"}
            , using only prices known at the time.
          </p>
        </>
      )}
    </Panel>
  )
}
