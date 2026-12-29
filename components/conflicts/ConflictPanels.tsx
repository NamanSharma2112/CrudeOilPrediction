"use client"

import { useNews, useOdds, type Question } from "@/app/hooks/useConflicts"
import { chance, CONFLICTS, otherWars } from "@/app/libs/conflicts"
import { fullDay } from "@/app/libs/format"
import { Panel, PanelMessage } from "@/components/dashboard/Panel"
import { EventLine, EventList } from "./EventList"

/** One card for each war that matters for oil, and one for all others. */
export function ConflictPanels() {
  const news = useNews()
  const odds = useOdds()
  const others = otherWars(news.data?.events ?? [])

  return (
    <>
      {CONFLICTS.map(({ id, title, why }, i) => {
        const events = news.data?.events.filter((event) => event.conflict === id)
        const questions = odds.data?.questions.filter((question) => question.conflict === id) ?? []
        return (
          <Panel key={id} title={title} subtitle={why} delay={i * 60} className="lg:col-span-3" updated={news.data?.generated_at} source={questions.length ? "Wikipedia, Polymarket" : "Wikipedia"}>
            <section className="flex flex-col gap-3">
              <h3 className="text-xs font-medium text-muted-foreground">Latest news</h3>
              {news.isLoading && <PanelMessage>Loading news…</PanelMessage>}
              {news.error && <PanelMessage>{news.error.message}</PanelMessage>}
              {events?.length === 0 && (
                <p className="text-sm text-muted-foreground">Nothing reported since {fullDay(news.data!.from)}.</p>
              )}
              {events && events.length > 0 && <EventList events={events} limit={3} markOil />}
            </section>
            {questions.length > 0 && (
              <section className="flex flex-col gap-3 border-t pt-4">
                <h3 className="text-xs font-medium text-muted-foreground">What may happen next, and how likely people think it is</h3>
                {questions.map((question) => (
                  <Chances key={question.question} {...question} />
                ))}
              </section>
            )}
          </Panel>
        )
      })}

      <Panel
        title="Other wars in the news"
        subtitle="The latest report on each in the last week"
        delay={CONFLICTS.length * 60}
        className="lg:col-span-3"
        updated={news.data?.generated_at}
        source="Wikipedia"
      >
        {news.isLoading && <PanelMessage>Loading news…</PanelMessage>}
        {news.error && <PanelMessage>{news.error.message}</PanelMessage>}
        {news.data && (
          <ul className="flex max-h-[32rem] flex-col gap-3 overflow-y-auto pr-1">
            {others.map(({ name, count, latest }) => (
              <li key={name} className="flex flex-col gap-1">
                <h3 className="text-sm font-medium">
                  {name}{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    {count} {count === 1 ? "report" : "reports"}
                  </span>
                </h3>
                <EventLine event={latest} />
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  )
}

/** The chance for each date, as a number and a bar. */
function Chances({ question, kind, chances }: Question) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-sm">{question}</p>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {chances.map(({ date, percent }) => (
          <li key={date} className="flex flex-col gap-1 rounded-lg border p-2">
            <span className="font-mono text-sm font-semibold tabular-nums">{chance(percent)}</span>
            <span className="h-1 rounded-full bg-muted">
              <span className="block h-full rounded-full bg-foreground/70" style={{ width: `${percent}%` }} />
            </span>
            <span className="text-xs text-muted-foreground">
              {kind} {fullDay(date)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function OilNews() {
  const { data, isLoading, error } = useNews()
  const events = data?.events.filter((event) => event.oil)

  return (
    <Panel title="Oil in the news" subtitle="Everything about oil, fuel and tankers in the last week" className="lg:col-span-2" updated={data?.generated_at} source="Wikipedia">
      {isLoading && <PanelMessage>Loading news…</PanelMessage>}
      {error && <PanelMessage>{error.message}</PanelMessage>}
      {events?.length === 0 && <PanelMessage>No oil news in the last week.</PanelMessage>}
      {events && events.length > 0 && <EventList events={events} limit={4} />}
    </Panel>
  )
}
