"use client"

import Link from "next/link"
import { ArrowRight, Bell, BrainCircuit, Factory, Globe2, LineChart, Newspaper, Scale, Ship, Warehouse, type LucideIcon } from "lucide-react"
import { useNews, useStraits } from "@/app/hooks/useConflicts"
import { useForecasts, useInventories } from "@/app/hooks/useForecast"
import { useHistory, useQuotes } from "@/app/hooks/useMarket"
import { CONFLICTS, traffic } from "@/app/libs/conflicts"
import { day, fullDay, usd, weekday } from "@/app/libs/format"
import { PRODUCTION_MBD, PRODUCTION_SHORT_NAMES } from "@/app/libs/oil-data"
import { PriceAreas } from "@/components/dashboard/MarketCharts"
import { StraitsGlobe } from "@/components/dashboard/Maps"
import { DOWN, UP } from "@/components/dashboard/Panel"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

/** What the site offers, one box for each part, filled with today's data. */
export function Bento() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
      <Prices />
      <WeekAhead />
      <Hormuz />
      <News />
      <Routes />
      <Inventories />
      <Producers />
      <Alerts />
      <Honesty />
    </div>
  )
}

function Box({
  icon: Icon,
  title,
  text,
  link,
  href,
  className,
  children,
}: {
  icon: LucideIcon
  title: string
  text: string
  link: string
  href: string
  className?: string
  children?: React.ReactNode
}) {
  return (
    <section
      className={cn(
        "group relative flex min-w-0 flex-col gap-4 rounded-xl border bg-primary-foreground p-5 transition-colors hover:border-foreground/30 lg:col-span-2",
        className
      )}
    >
      <header className="flex flex-col gap-1.5">
        <h3 className="flex items-center gap-2 font-medium">
          <Icon className="size-4 text-amber-500" />
          {title}
        </h3>
        <p className="text-sm text-muted-foreground">{text}</p>
      </header>
      {children}
      {/* Its ::after covers the box, so all of it is one link. */}
      <Link
        href={href}
        className="mt-auto inline-flex items-center gap-1 self-start text-sm font-medium outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
      >
        {link}
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </section>
  )
}

/** One number with a line below it. Without data the box still says what it is for. */
function Figure({ value, unit, note, loading }: { value?: string; unit?: string; note?: string; loading: boolean }) {
  if (loading) return <Skeleton className="h-14 w-40" />
  if (!value) return null
  return (
    <div>
      <p className="font-mono text-2xl font-semibold tabular-nums">
        {value} {unit && <span className="font-sans text-sm font-normal text-muted-foreground">{unit}</span>}
      </p>
      {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
    </div>
  )
}

function Prices() {
  const { data } = useQuotes()
  const history = useHistory("1Y")

  return (
    <Box
      icon={LineChart}
      title="Live prices"
      text="WTI and Brent, the two prices most of the world’s oil is measured by, next to natural gas, fuels, gold, the dollar and stocks."
      link="See the markets"
      href="/markets"
      className="sm:col-span-2 lg:col-span-4 lg:row-span-2"
    >
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        {["wti", "brent"].map((key) => {
          const quote = data?.quotes.find((quote) => quote.key === key)
          if (!quote?.price) return data ? null : <Skeleton key={key} className="h-16 w-28" />
          const change = quote.change_pct ?? 0
          return (
            <div key={key}>
              <p className="text-xs text-muted-foreground">{quote.name}</p>
              <p className="font-mono text-3xl font-semibold tabular-nums">{usd(quote.price)}</p>
              <p className="font-mono text-xs tabular-nums" style={{ color: change >= 0 ? UP : DOWN }}>
                {change > 0 ? "+" : ""}
                {change.toFixed(2)}% today
              </p>
            </div>
          )
        })}
      </div>
      {history.data ? (
        // Above the link that covers the box, so that the tooltip works.
        <div className="relative z-10">
          <PriceAreas range="1Y" rows={history.data.rows} className="h-[260px]" />
        </div>
      ) : (
        history.isLoading && <Skeleton className="h-[260px] w-full" />
      )}
    </Box>
  )
}

function WeekAhead() {
  const { data, isLoading } = useForecasts()
  const wti = data?.forecasts.wti

  return (
    <Box
      icon={BrainCircuit}
      title="The week ahead"
      text="Where the price will probably be in five trading days, and how sure we can be."
      link="See the forecast"
      href="/forecasting"
    >
      <Figure
        loading={isLoading}
        value={wti && `${usd(wti.lower.at(-1)!)} – ${usd(wti.upper.at(-1)!)}`}
        note={wti && `WTI on ${weekday(wti.dates.at(-1)!)}, ${Math.round(data.accuracy.wti.range_share * 10)} in 10 chance`}
      />
    </Box>
  )
}

function Hormuz() {
  const { data, isLoading } = useStraits()
  const strait = data?.straits.find(({ id }) => id === "hormuz")
  const now = strait && traffic(strait)

  return (
    <Box
      icon={Ship}
      title="Tanker traffic"
      text="How many tankers still pass the straits that oil has to get through."
      link="See all straits"
      href="/conflicts"
    >
      <Figure
        loading={isLoading}
        value={now?.now.toFixed(1)}
        unit="tankers a day"
        note={data && now && `Strait of Hormuz, week to ${fullDay(data.until)}. In ${data.usual_year} it was ${now.usual.toFixed(0)} a day.`}
      />
    </Box>
  )
}

function News() {
  const { data, isLoading } = useNews()
  // The latest event of each war, so that one war doesn't fill the box.
  const latest = CONFLICTS.flatMap(({ id }) => data?.events.find((event) => event.conflict === id) ?? [])
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 4)

  return (
    <Box
      icon={Newspaper}
      title="Wars and news"
      text="What happened this week in Iran, Ukraine, the Red Sea and other wars that affect oil, and how likely people think a ceasefire is."
      link="Read the latest"
      href="/conflicts"
      className="sm:col-span-2 lg:col-span-3"
    >
      {isLoading && <Skeleton className="h-40 w-full" />}
      {latest.length > 0 && (
        <ul className="flex flex-col divide-y">
          {latest.map((event) => (
            <li key={event.text} className="flex flex-col gap-0.5 py-2.5 first:pt-0">
              <span className="text-xs text-muted-foreground">
                {day(event.date)} · {CONFLICTS.find(({ id }) => id === event.conflict)?.title}
              </span>
              <span className="line-clamp-2 text-sm">{event.text}</span>
            </li>
          ))}
        </ul>
      )}
      {latest.length > 0 && (
        <p className="text-xs text-muted-foreground">
          From{" "}
          <a
            href="https://en.wikipedia.org/wiki/Portal:Current_events"
            target="_blank"
            rel="noreferrer"
            className="relative z-10 underline underline-offset-2 hover:text-foreground"
          >
            Wikipedia
          </a>
          , CC BY-SA 4.0
        </p>
      )}
    </Box>
  )
}

function Routes() {
  return (
    <Box
      icon={Globe2}
      title="Where oil travels"
      text="The sea routes tankers take, and the straits where a single event can hold up millions of barrels."
      link="Explore the routes"
      href="/supply-chain"
      className="sm:col-span-2 lg:col-span-3"
    >
      <StraitsGlobe />
    </Box>
  )
}

function compared(difference: number) {
  if (Math.abs(difference) < 1) return "About the same as"
  return `${Math.abs(difference).toFixed(0)}% ${difference < 0 ? "below" : "above"}`
}

function Inventories() {
  const { data, isLoading } = useInventories()
  const latest = data?.weeks.at(-1)
  const difference = latest && (latest.stocks / latest.average - 1) * 100

  return (
    <Box
      icon={Warehouse}
      title="Oil in storage"
      text="US stocks against the last five years. Low stocks make the price jump more easily."
      link="See inventories"
      href="/markets"
    >
      <Figure
        loading={isLoading}
        value={latest?.stocks.toFixed(0)}
        unit="million barrels"
        note={latest && `${compared(difference!)} the five-year average, week to ${day(latest.date)}`}
      />
    </Box>
  )
}

function Producers() {
  const top = Object.entries(PRODUCTION_MBD).slice(0, 4)

  return (
    <Box
      icon={Factory}
      title="Who produces it"
      text="Oil production by country on a world map."
      link="Open the map"
      href="/production"
    >
      <ul className="flex flex-col gap-2">
        {top.map(([country, barrels]) => (
          <li key={country} className="flex flex-col gap-1">
            <span className="flex justify-between text-xs">
              <span>{PRODUCTION_SHORT_NAMES[country] ?? country}</span>
              <span className="font-mono text-muted-foreground tabular-nums">{barrels.toFixed(1)}</span>
            </span>
            <span className="h-1 rounded-full bg-muted">
              <span className="block h-full rounded-full bg-amber-500" style={{ width: `${(barrels / top[0][1]) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">Million barrels a day, 2023</p>
    </Box>
  )
}

function Alerts() {
  return (
    <Box
      icon={Bell}
      title="Price alerts"
      text="Set a price for WTI or Brent with the bell at the top of the dashboard. While the site is open in a tab, it tells you when the price gets there."
      link="Set an alert"
      href="/dashboard"
      className="sm:col-span-2 lg:col-span-2"
    >
      <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
        For example: “Tell me when WTI falls below $75.”
      </p>
    </Box>
  )
}

function Honesty() {
  const { data } = useForecasts()
  const accuracy = data?.accuracy.wti

  return (
    <Box
      icon={Scale}
      title="Forecasts that have to prove themselves"
      text="Every weekday, three machine learning models are tested against the simplest forecast there is: the price stays the same. Only if they are clearly better is their forecast shown. Otherwise the site says that no model beats it."
      link="See the test results"
      href="/forecasting"
      className="border-amber-500/40 bg-amber-500/5 hover:border-amber-500/70 sm:col-span-2 lg:col-span-6"
    >
      {accuracy && (
        <p className="text-sm">
          {accuracy.published
            ? "Right now the models are ahead, so their forecast is shown."
            : "Right now no model beats it, so the site shows the last closing price and a likely range."}{" "}
          In the last two years the price ended inside that range {Math.round(accuracy.range_hit_rate * 100)}% of the time.
        </p>
      )}
    </Box>
  )
}
