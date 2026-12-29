import type { Metadata } from "next"
import Link from "next/link"
import { REPO_URL } from "@/app/libs/nav"

export const metadata: Metadata = { title: "About & data · CrudeIQ" }

const SOURCES = [
  {
    name: "Yahoo Finance",
    what: "Futures prices for WTI, Brent, natural gas, gasoline and heating oil, plus the US dollar index, gold, the S&P 500 and the oil volatility index (OVX). The forecast is built from these prices as well.",
    when: "Fetched when you open the page and every minute after that; delayed exchange data.",
  },
  {
    name: "US Energy Information Administration: weekly stocks",
    what: "Commercial crude oil inventories in the United States, without the Strategic Petroleum Reserve.",
    when: "Published once a week; checked with every forecast.",
  },
  {
    name: "IMF PortWatch",
    what: "How many tankers pass the Strait of Hormuz, the Bab el-Mandeb, the Suez Canal and other straits, counted from the ships' position signals.",
    when: "Published once a week, with figures up to about a week earlier.",
  },
  {
    name: "Wikipedia: Current events",
    what: "What happened in the wars, in sentences written by volunteers from press reports, used under CC BY-SA 4.0. The site sorts them by war with a list of keywords, so some may end up in the wrong place.",
    when: "Several times a day.",
  },
  {
    name: "Polymarket",
    what: "How likely people think a ceasefire, an agreement or a closed strait is. The chances follow from what people bet on this prediction market. They are expectations, not facts, and not a forecast by this site.",
    when: "Several times a day.",
  },
  {
    name: "US Energy Information Administration: international statistics",
    what: "Oil production by country on the production map, approximate figures for 2023.",
    when: "Fixed reference figures.",
  },
]

const SCHEDULE = [
  ["Prices", "Live, every minute while the site is open"],
  ["Forecast, accuracy, seasonal pattern, inventories and tanker traffic", "Monday to Friday, around 22:20 UTC, after oil's trading day ends"],
  ["News and chances", "Several times a day"],
  ["Backup of the prices", "A few times a day, Monday to Friday"],
]

export default function AboutPage() {
  return (
    <main className="flex max-w-3xl flex-col gap-8 pb-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">About CrudeIQ</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          An oil market dashboard with tested price forecasts for WTI and Brent crude, and the wars that affect them.
        </p>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Data sources</h2>
        <ul className="flex flex-col divide-y rounded-xl border bg-primary-foreground">
          {SOURCES.map((s) => (
            <li key={s.name} className="flex flex-col gap-1 p-4">
              <span className="font-medium">{s.name}</span>
              <span className="text-sm text-muted-foreground">{s.what}</span>
              <span className="text-xs text-muted-foreground">{s.when}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Update schedule</h2>
        <div className="overflow-hidden rounded-xl border bg-primary-foreground">
          <table className="w-full text-sm">
            <tbody>
              {SCHEDULE.map(([job, when]) => (
                <tr key={job} className="border-b last:border-0">
                  <td className="p-3 font-medium">{job}</td>
                  <td className="p-3 text-muted-foreground">{when}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted-foreground">
          The scheduled updates run on GitHub Actions, which can start them late. They publish their results to the
          repository&apos;s <code>data</code> branch, which this site reads.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">How the forecast works</h2>
        <div className="flex flex-col gap-3 text-sm leading-relaxed text-muted-foreground">
          <p>
            Three models (Ridge regression, XGBoost and LightGBM) learn how the price moves over five trading days from
            the last five years of oil, gold, dollar and stock prices. The forecast is their average.
          </p>
          <p>
            Oil prices are close to unpredictable, so every day the models have to pass a test: over the last two years,
            would they have been closer to the real price than simply saying &ldquo;the price stays the same&rdquo;? Only
            if the answer is a clear yes is their forecast shown. Otherwise the site shows the last closing price and
            says so.
          </p>
          <p>
            The likely range comes from how far prices have really moved over the same number of days. It is made to
            contain the price 8 times out of 10. The{" "}
            <Link href="/forecasting" className="text-foreground underline underline-offset-2">
              Forecasting
            </Link>{" "}
            page shows how often it did.
          </p>
        </div>
      </section>

      <section className="flex flex-col gap-2 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4">
        <h2 className="font-medium">Not investment advice</h2>
        <p className="text-sm text-muted-foreground">
          Prices are delayed and forecasts are experimental. Nothing here is a recommendation to buy or sell anything.
        </p>
      </section>

      <p className="text-sm text-muted-foreground">
        Source code:{" "}
        <a href={REPO_URL} target="_blank" rel="noreferrer" className="text-foreground underline underline-offset-2">
          github.com/NamanSharma2112/CrudeOilPrediction
        </a>
      </p>
    </main>
  )
}
