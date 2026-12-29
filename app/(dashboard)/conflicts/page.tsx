import type { Metadata } from "next"
import { ConflictPanels, OilNews } from "@/components/conflicts/ConflictPanels"
import { Outlook } from "@/components/conflicts/Outlook"
import { StraitTraffic } from "@/components/conflicts/StraitTraffic"
import { PageHeader } from "@/components/dashboard/PageHeader"

export const metadata: Metadata = { title: "Wars & news · CrudeIQ" }

export default function ConflictsPage() {
  return (
    <main className="flex flex-col gap-4 pb-8">
      <PageHeader
        title="Wars and oil"
        description="What is happening in the wars that affect the oil price, and what people expect to happen next."
      />
      <Outlook />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-6">
        <ConflictPanels />
        <StraitTraffic />
        <OilNews />
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        News: sentences from Wikipedia’s{" "}
        <a href="https://en.wikipedia.org/wiki/Portal:Current_events" target="_blank" rel="noreferrer" className="underline underline-offset-2">
          Current events
        </a>{" "}
        pages, sorted automatically, under the{" "}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" className="underline underline-offset-2">
          CC BY-SA 4.0
        </a>{" "}
        licence. Volunteers write them from press reports, and early reports can be wrong. Chances: from Polymarket, a
        prediction market, where they follow from what people bet. They show what people expect, not what will happen.
        No forecast on this page comes from this site’s own models.
      </p>
    </main>
  )
}
