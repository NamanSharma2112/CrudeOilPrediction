"use client"

import { useOdds, useStraits } from "@/app/hooks/useConflicts"
import { useQuotes } from "@/app/hooks/useMarket"
import { chance, expectedMove, STRAIT_NAMES, traffic } from "@/app/libs/conflicts"
import { fullDay } from "@/app/libs/format"

/** Four numbers that sum up where things stand. */
export function Outlook() {
  const straits = useStraits()
  const odds = useOdds()
  const quotes = useQuotes()

  const ovx = quotes.data?.quotes.find((quote) => quote.key === "ovx")?.price
  const record = odds.data?.questions.find((question) => question.conflict === "oil")
  const last = record?.chances.at(-1)

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {["hormuz", "bab-el-mandeb"].map((id) => {
        const strait = straits.data?.straits.find((strait) => strait.id === id)
        const { now, usual, state } = strait ? traffic(strait) : {}
        return (
          <Tile
            key={id}
            label={`Tankers through the ${STRAIT_NAMES[id]}`}
            value={now === undefined ? undefined : now.toFixed(1)}
            unit="a day"
            note={
              state
                ? `${state}: ${usual!.toFixed(0)} a day in ${straits.data!.usual_year}. Week to ${fullDay(straits.data!.until)}.`
                : (straits.error?.message ?? "Loading…")
            }
          />
        )
      })}
      <Tile
        label="Expected swing of the oil price"
        value={ovx ? `±${expectedMove(ovx).toFixed(1)}%` : undefined}
        unit="in a week"
        note={
          ovx
            ? "Traders of oil options expect the price to stay within this about two times out of three."
            : quotes.isLoading
              ? "Loading…"
              : "Not available right now."
        }
      />
      <Tile
        label="Chance of a record oil price"
        value={last && chance(last.percent)}
        unit={last && `by ${fullDay(last.date)}`}
        note={record ? `${record.question}, according to Polymarket.` : (odds.error?.message ?? (odds.isLoading ? "Loading…" : "Not available right now."))}
      />
    </div>
  )
}

function Tile({ label, value, unit, note }: { label: string; value?: string; unit?: string; note: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-xl border bg-primary-foreground p-4">
      <h2 className="text-xs font-medium text-muted-foreground">{label}</h2>
      <p className="font-mono text-2xl font-semibold tabular-nums">
        {value ?? "—"}{" "}
        {value && <span className="font-sans text-sm font-normal text-muted-foreground">{unit}</span>}
      </p>
      <p className="text-xs text-muted-foreground">{note}</p>
    </div>
  )
}
