import { useState } from "react"
import { Droplet } from "lucide-react"
import type { NewsEvent } from "@/app/hooks/useConflicts"
import { day } from "@/app/libs/format"

/** News events, latest first, with links to the reports they are based on. */
export function EventList({ events, limit, markOil }: { events: NewsEvent[]; limit: number; markOil?: boolean }) {
  const [showAll, setShowAll] = useState(false)

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3">
        {events.slice(0, showAll ? undefined : limit).map((event) => (
          <li key={event.text} className="flex flex-col gap-1">
            <EventLine event={event} label={event.topic} markOil={markOil} />
          </li>
        ))}
      </ul>
      {events.length > limit && (
        <button
          onClick={() => setShowAll(!showAll)}
          aria-expanded={showAll}
          className="self-start rounded-md border px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          {showAll ? "Show fewer" : `Show all ${events.length}`}
        </button>
      )}
    </div>
  )
}

export function EventLine({ event, label, markOil }: { event: NewsEvent; label?: string; markOil?: boolean }) {
  return (
    <>
      <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{day(event.date)}</span>
        {label && <span>· {label}</span>}
        {markOil && event.oil && (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-1.5 text-foreground">
            <Droplet className="size-3 text-amber-500" /> Oil
          </span>
        )}
      </p>
      <p className="text-sm">{event.text}</p>
      <p className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
        {event.sources.map(({ name, url }) => (
          <a key={url} href={url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">
            {name}
          </a>
        ))}
      </p>
    </>
  )
}
