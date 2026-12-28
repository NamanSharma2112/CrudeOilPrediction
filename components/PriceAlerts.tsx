"use client"

import { useEffect, useMemo, useState, useSyncExternalStore } from "react"
import { Bell, X } from "lucide-react"
import type { Crude } from "@/app/hooks/useForecast"
import { useQuotes } from "@/app/hooks/useMarket"
import { alertStore, checkAlerts, parseAlerts, type PriceAlert, type Prices } from "@/app/libs/alerts"
import { moment, usd } from "@/app/libs/format"
import { CrudeSwitch, NAMES } from "@/components/dashboard/CrudeSwitch"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

const condition = ({ crude, rising, target }: PriceAlert) =>
  `${NAMES[crude]} ${rising ? "rises" : "falls"} to ${usd(target)}`

function notify({ id, crude, rising, target, reached }: PriceAlert) {
  try {
    new Notification(`${NAMES[crude]} is at ${usd(reached!.price)}`, {
      body: `It ${rising ? "rose" : "fell"} to your alert at ${usd(target)}.`,
      tag: id, // several open tabs show it only once
    })
  } catch {
    // Not allowed or not supported, as on most phones. The message on the page remains.
  }
}

/** The bell in the navbar. It is on every page, so alerts are checked on all of them. */
export function PriceAlerts() {
  const stored = useSyncExternalStore(alertStore.subscribe, alertStore.read, alertStore.readOnServer)
  const alerts = useMemo(() => parseAlerts(stored), [stored])
  const reached = alerts.filter((alert) => alert.reached)
  const waiting = alerts.filter((alert) => !alert.reached)

  const [open, setOpen] = useState(false)
  const { data } = useQuotes({ enabled: open || waiting.length > 0, inBackground: waiting.length > 0 })
  const prices = useMemo(() => {
    const found: Prices = {}
    for (const { key, price } of data?.quotes ?? []) {
      if ((key === "wti" || key === "brent") && price !== null) found[key] = price
    }
    return found
  }, [data])

  useEffect(() => {
    const checked = checkAlerts(alerts, prices, new Date())
    if (checked === alerts) return
    alertStore.write(checked)
    checked.filter((alert, i) => alert !== alerts[i]).forEach(notify)
  }, [alerts, prices])

  const remove = (id: string) => alertStore.write(alerts.filter((alert) => alert.id !== id))

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="icon" aria-label="Price alerts" className="relative">
            <Bell className="size-[1.2rem]" />
            {waiting.length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full bg-amber-500 text-[10px] font-semibold text-black">
                {waiting.length}
              </span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80 max-w-[calc(100vw-2rem)]">
          <h2 className="font-medium">Price alerts</h2>
          <NewAlert prices={prices} onAdd={(alert) => alertStore.write([...alerts, alert])} />
          {waiting.length > 0 && (
            <ul className="flex flex-col divide-y rounded-md border">
              {waiting.map((alert) => (
                <li key={alert.id} className="flex items-center justify-between gap-2 py-1 pr-1 pl-3">
                  When {condition(alert)}
                  <RemoveButton label={`Remove alert: ${condition(alert)}`} onClick={() => remove(alert.id)} />
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted-foreground">
            Prices are checked every minute, but only while this site is open in a browser tab. Alerts are saved in this
            browser.
          </p>
        </PopoverContent>
      </Popover>

      {reached.length > 0 && (
        <ul role="status" className="fixed right-4 bottom-4 z-50 flex max-w-[calc(100vw-2rem)] flex-col gap-2">
          {reached.map((alert) => (
            <li
              key={alert.id}
              className="flex items-start gap-3 rounded-lg border border-amber-500 bg-popover py-3 pr-2 pl-4 text-sm shadow-lg"
            >
              <Bell className="mt-0.5 size-4 shrink-0 text-amber-500" />
              <span>
                <span className="font-medium">
                  {NAMES[alert.crude]} {alert.rising ? "rose" : "fell"} to {usd(alert.target)}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {usd(alert.reached!.price)} on {moment(alert.reached!.at)}
                </span>
              </span>
              <RemoveButton label="Dismiss" onClick={() => remove(alert.id)} />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function NewAlert({ prices, onAdd }: { prices: Prices; onAdd: (alert: PriceAlert) => void }) {
  const [crude, setCrude] = useState<Crude>("wti")
  const [input, setInput] = useState("")
  const current = prices[crude]
  const target = Number(input)

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (current === undefined || !(target > 0) || target === current) return
    onAdd({ id: crypto.randomUUID(), crude, target, rising: target > current })
    setInput("")
    // Browsers only allow this question right after a click.
    if ("Notification" in window && Notification.permission === "default") Notification.requestPermission()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <CrudeSwitch value={crude} onChange={setCrude} />
        <span className="text-xs text-muted-foreground">{current === undefined ? "Loading price…" : `Now ${usd(current)}`}</span>
      </div>
      <div className="flex gap-2">
        <Input
          type="number"
          inputMode="decimal"
          min="0.01"
          step="0.01"
          required
          placeholder="Price in $"
          aria-label="Alert price in dollars"
          value={input}
          onChange={(event) => setInput(event.target.value)}
        />
        <Button type="submit" disabled={current === undefined}>
          Add alert
        </Button>
      </div>
    </form>
  )
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} className="rounded p-1.5 text-muted-foreground hover:text-foreground">
      <X className="size-4" />
    </button>
  )
}
