import Link from "next/link"
import { ArrowRight, Droplet, Github } from "lucide-react"
import { REPO_URL } from "@/app/libs/nav"
import { Bento } from "@/components/landing/Bento"
import { ModeToggle } from "@/components/theme"
import { Button } from "@/components/ui/button"

const STEPS = [
  {
    title: "Collect",
    text: "Prices come from Yahoo Finance, US stocks from the Energy Information Administration, ship counts from the IMF, news from Wikipedia and expectations from Polymarket.",
  },
  {
    title: "Check",
    text: "Scheduled jobs bring the data up to date, and test the price models again after every trading day.",
  },
  {
    title: "Show",
    text: "You see charts and plain sentences, with the source and the time of the last update. Most charts can be read as a table or downloaded.",
  },
]

export default function LandingPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col px-4">
      <header className="flex items-center justify-between gap-3 py-4">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <span className="flex size-8 items-center justify-center rounded-lg bg-amber-500 text-black">
            <Droplet className="size-4" />
          </span>
          CrudeIQ
        </Link>
        <div className="flex items-center gap-2">
          <ModeToggle />
          <Button variant="outline" size="icon" asChild>
            <a href={REPO_URL} target="_blank" rel="noreferrer" aria-label="Source code on GitHub">
              <Github className="size-[1.2rem]" />
            </a>
          </Button>
          <Button asChild className="max-sm:hidden">
            <Link href="/dashboard">Open the dashboard</Link>
          </Button>
        </div>
      </header>

      <main className="flex flex-col gap-20 pb-20">
        <section className="flex flex-col items-start gap-5 pt-14 sm:pt-20">
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
            See what moves the oil price
          </h1>
          <p className="max-w-2xl text-lg text-pretty text-muted-foreground">
            CrudeIQ brings together live oil prices, a forecast that is tested every weekday, tanker traffic and the
            wars that affect oil. It is free and needs no account.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg" className="px-4">
              <Link href="/dashboard">
                Open the dashboard <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="px-4">
              <a href="#how-it-works">How it works</a>
            </Button>
          </div>
        </section>

        <section className="flex flex-col gap-5">
          <h2 className="text-2xl font-semibold tracking-tight">What you find here</h2>
          <Bento />
        </section>

        <section id="how-it-works" className="flex scroll-mt-8 flex-col gap-5">
          <h2 className="text-2xl font-semibold tracking-tight">How it works</h2>
          <ol className="grid gap-4 md:grid-cols-3">
            {STEPS.map(({ title, text }, i) => (
              <li key={title} className="flex flex-col gap-2 rounded-xl border bg-primary-foreground p-5">
                <span className="font-mono text-sm text-amber-600 dark:text-amber-500">{i + 1}</span>
                <h3 className="font-medium">{title}</h3>
                <p className="text-sm text-muted-foreground">{text}</p>
              </li>
            ))}
          </ol>
          <p className="text-sm text-muted-foreground">
            Sources, schedule and method in detail:{" "}
            <Link href="/about" className="text-foreground underline underline-offset-2">
              About &amp; data
            </Link>
          </p>
        </section>

        <section className="flex flex-col items-start justify-between gap-5 rounded-xl border bg-primary-foreground p-6 sm:flex-row sm:items-center sm:p-8">
          <h2 className="text-xl font-semibold tracking-tight">Have a look at today’s market</h2>
          <Button asChild size="lg" className="px-4">
            <Link href="/dashboard">
              Open the dashboard <ArrowRight />
            </Link>
          </Button>
        </section>
      </main>

      <footer className="flex flex-wrap justify-between gap-x-6 gap-y-2 border-t py-6 text-xs text-muted-foreground">
        <p>For information only, not investment advice. Prices are delayed and may be wrong.</p>
        <a href={REPO_URL} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">
          Source code
        </a>
      </footer>
    </div>
  )
}
