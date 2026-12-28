"use client"

import { useState } from "react"
import { useForecasts, type Crude } from "@/app/hooks/useForecast"
import { usd, weekday } from "@/app/libs/format"
import { CrudeSwitch, NAMES } from "./CrudeSwitch"
import { Panel, PanelMessage, SERIES_COLORS } from "./Panel"
import { RangeChart, type RangePoint } from "./RangeChart"

export default function ForecastCard({ delay }: { delay?: number }) {
  const [crude, setCrude] = useState<Crude>("wti")
  const { data, isLoading, error } = useForecasts()
  const forecast = data?.forecasts[crude]
  const accuracy = data?.accuracy[crude]

  return (
    <Panel
      title="Price forecast"
      subtitle="The next five trading days"
      delay={delay}
      actions={<CrudeSwitch value={crude} onChange={setCrude} />}
      updated={data?.generated_at}
      data={
        forecast && {
          file: `${crude}-forecast-${forecast.base_date}`,
          columns: [
            { key: "date", label: "Date" },
            { key: "forecast", label: "Forecast ($)" },
            { key: "lower", label: "Low ($)" },
            { key: "upper", label: "High ($)" },
          ],
          rows: forecast.dates.map((date, i) => ({
            date,
            forecast: forecast.forecast[i],
            lower: forecast.lower[i],
            upper: forecast.upper[i],
          })),
        }
      }
    >
      {isLoading && <PanelMessage>Loading forecast…</PanelMessage>}
      {error && <PanelMessage>{error.message}</PanelMessage>}

      {forecast && accuracy && (
        <>
          <div>
            <p className="font-mono text-2xl font-semibold tabular-nums">
              {accuracy.published
                ? usd(forecast.forecast.at(-1)!)
                : `${usd(forecast.lower.at(-1)!)} – ${usd(forecast.upper.at(-1)!)}`}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {accuracy.published ? "Forecast" : "Likely range"} for {NAMES[crude]} on {weekday(forecast.dates.at(-1)!)}
              {accuracy.published
                ? `. Likely between ${usd(forecast.lower.at(-1)!)} and ${usd(forecast.upper.at(-1)!)}.`
                : ` (${Math.round(accuracy.range_share * 10)} in 10 chance)`}
            </p>
          </div>
          <RangeChart
            points={[
              ...forecast.recent.slice(0, -1).map(({ date, price }): RangePoint => ({ date, line: price })),
              {
                date: forecast.base_date,
                line: forecast.base_price,
                middle: forecast.base_price,
                range: [forecast.base_price, forecast.base_price],
              },
              ...forecast.dates.map((date, i): RangePoint => ({
                date,
                middle: forecast.forecast[i],
                range: [forecast.lower[i], forecast.upper[i]],
              })),
            ]}
            labels={{ line: NAMES[crude], middle: "Forecast", range: "Likely range" }}
            color={SERIES_COLORS[crude]}
            format={usd}
            marker={{ date: forecast.base_date, label: "Last close" }}
          />
          <p className="text-xs text-muted-foreground">
            {accuracy.published
              ? "The average of three models, which beat “the price stays the same” over the last two years."
              : `No model currently beats “the price stays the same”, so the forecast is the last closing price, ${usd(forecast.base_price)}.`}
          </p>
        </>
      )}
    </Panel>
  )
}
