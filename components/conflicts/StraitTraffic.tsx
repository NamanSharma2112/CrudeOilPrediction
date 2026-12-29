"use client"

import { useState } from "react"
import { useStraits } from "@/app/hooks/useConflicts"
import { STRAIT_NAMES, traffic } from "@/app/libs/conflicts"
import { fullDay } from "@/app/libs/format"
import { Panel, PanelMessage } from "@/components/dashboard/Panel"
import { RangeChart } from "@/components/dashboard/RangeChart"
import { cn } from "@/lib/utils"

const perDay = (value: number) => value.toFixed(1)

export function StraitTraffic() {
  const [selected, setSelected] = useState("hormuz")
  const { data, isLoading, error } = useStraits()
  const strait = data?.straits.find(({ id }) => id === selected)

  return (
    <Panel
      title="Tankers through the straits"
      subtitle="Oil and gas tankers a day, average of each week. Pick a strait to see its history."
      className="lg:col-span-4"
      updated={data?.generated_at}
      source={data && `IMF PortWatch, figures up to ${fullDay(data.until)}`}
      data={
        data &&
        strait && {
          file: `tankers-${strait.id}`,
          columns: [
            { key: "date", label: "Week to" },
            { key: "tankers", label: `${STRAIT_NAMES[strait.id]} (tankers a day)`, digits: 1 },
          ],
          rows: strait.weeks.map((week) => ({ ...week })),
        }
      }
    >
      {isLoading && <PanelMessage>Loading tanker traffic…</PanelMessage>}
      {error && <PanelMessage>{error.message}</PanelMessage>}
      {data && strait && (
        <>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {data.straits.map((option) => {
              const { now, change, state } = traffic(option)
              return (
                <li key={option.id}>
                  <button
                    onClick={() => setSelected(option.id)}
                    aria-pressed={option.id === selected}
                    className={cn(
                      "flex size-full flex-col gap-0.5 rounded-lg border p-2 text-left transition-colors hover:border-foreground/40",
                      option.id === selected && "border-foreground"
                    )}
                  >
                    <span className="text-xs text-muted-foreground">{STRAIT_NAMES[option.id]}</span>
                    <span className="font-mono text-lg font-semibold tabular-nums">{perDay(now)}</span>
                    <span className="text-xs text-muted-foreground">
                      {state} ({change > 0 ? "+" : "−"}
                      {Math.abs(change).toFixed(0)}%)
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          <RangeChart
            points={strait.weeks.map(({ date, tankers }) => ({ date, line: tankers, middle: strait.usual }))}
            labels={{ line: `${STRAIT_NAMES[strait.id]}, tankers a day`, middle: `Average in ${data.usual_year}` }}
            color="var(--foreground)"
            format={perDay}
            fromZero
            years
          />
          <p className="text-xs text-muted-foreground">
            “Usual” is the average in {data.usual_year}, before most of the attacks on ships in the Red Sea. Ships that
            switch off their position signal aren’t counted, so in dangerous waters the real number can be higher.
          </p>
        </>
      )}
    </Panel>
  )
}
