"use client"

import { useForecasts, type Accuracy, type Crude } from "@/app/hooks/useForecast"
import { fullDay } from "@/app/libs/format"
import { cn } from "@/lib/utils"
import { NAMES } from "./CrudeSwitch"
import { Panel, PanelMessage } from "./Panel"

const CRUDES: Crude[] = ["wti", "brent"]
const NO_CHANGE = "No change"

function verdict({ published, luck }: Accuracy) {
  return published
    ? `the average of the three models beats “the price stays the same”. A lead this large has a ${(luck * 100).toFixed(1)}% chance of being luck, so it is published.`
    : "the models do not reliably beat “the price stays the same”, so none is published."
}

export default function ForecastAccuracy({ delay }: { delay?: number }) {
  const { data, isLoading, error } = useForecasts()
  const accuracy = data?.accuracy

  return (
    <Panel
      title="How good are the forecasts?"
      subtitle={
        accuracy &&
        `Average error of ${accuracy.wti.forecasts} forecasts for five trading days ahead, made from ${fullDay(accuracy.wti.from)} to ${fullDay(accuracy.wti.to)}. Lower is better.`
      }
      className="lg:col-span-full"
      delay={delay}
      updated={data?.generated_at}
      data={
        accuracy && {
          file: "forecast-accuracy",
          table: false,
          columns: [
            { key: "name", label: "Forecast" },
            ...CRUDES.flatMap((crude) => [
              { key: `${crude}_error`, label: `${NAMES[crude]} average error (%)` },
              { key: `${crude}_direction`, label: `${NAMES[crude]} direction right (%)` },
            ]),
          ],
          rows: accuracy.wti.models.map(({ name }, i) => ({
            name,
            ...Object.fromEntries(
              CRUDES.flatMap((crude) => [
                [`${crude}_error`, accuracy[crude].models[i].error_pct],
                [`${crude}_direction`, accuracy[crude].models[i].direction_pct],
              ])
            ),
          })),
        }
      }
    >
      {isLoading && <PanelMessage>Loading accuracy…</PanelMessage>}
      {error && <PanelMessage>{error.message}</PanelMessage>}

      {accuracy && (
        <>
          <ul className="flex flex-col gap-1 text-sm">
            {CRUDES.map((crude) => (
              <li key={crude}>
                <strong className="font-semibold">{NAMES[crude]}:</strong> {verdict(accuracy[crude])}
              </li>
            ))}
          </ul>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th rowSpan={2} scope="col" className="py-2 pr-3 pl-2 text-left align-bottom font-medium">
                    Forecast
                  </th>
                  {CRUDES.map((crude) => (
                    <th key={crude} colSpan={2} scope="colgroup" className="pt-2 pr-2 text-right font-medium text-foreground">
                      {NAMES[crude]}
                    </th>
                  ))}
                </tr>
                <tr className="border-b">
                  {CRUDES.flatMap((crude) => [
                    <th key={`${crude}-error`} scope="col" className="py-2 pl-3 text-right font-medium">
                      Error
                    </th>,
                    <th key={`${crude}-direction`} scope="col" className="py-2 pr-2 pl-3 text-right font-medium">
                      Direction
                    </th>,
                  ])}
                </tr>
              </thead>
              <tbody>
                {accuracy.wti.models.map(({ name }, i) => (
                  <tr key={name} className={cn("border-b last:border-0", name === NO_CHANGE && "bg-muted")}>
                    <th scope="row" className={cn("py-1.5 pr-3 pl-2 text-left", name === NO_CHANGE ? "font-semibold" : "font-normal")}>
                      {name === NO_CHANGE ? "“The price stays the same”" : name}
                    </th>
                    {CRUDES.flatMap((crude) => {
                      const { error_pct, direction_pct } = accuracy[crude].models[i]
                      return [
                        <td key={`${crude}-error`} className="py-1.5 pl-3 text-right font-mono tabular-nums">
                          {error_pct.toFixed(2)}%
                        </td>,
                        <td key={`${crude}-direction`} className="py-1.5 pr-2 pl-3 text-right font-mono tabular-nums">
                          {direction_pct === null ? "—" : `${direction_pct}%`}
                        </td>,
                      ]
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            Direction: how often it got rising or falling right. In the same test the price ended inside the likely range{" "}
            {CRUDES.map((crude) => `${Math.round(accuracy[crude].range_hit_rate * 100)}% of the time for ${NAMES[crude]}`).join(" and ")}
            . The range is made to contain it {Math.round(accuracy.wti.range_share * 100)}% of the time.
          </p>
        </>
      )}
    </Panel>
  )
}
