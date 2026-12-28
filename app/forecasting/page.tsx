import ForecastAccuracy from "@/components/dashboard/ForecastAccuracy"
import ForecastCard from "@/components/dashboard/ForecastCard"
import { PageHeader } from "@/components/dashboard/PageHeader"
import PastForecasts from "@/components/dashboard/PastForecasts"

export default function ForecastingPage() {
  return (
    <main className="flex flex-col gap-4 pb-8">
      <PageHeader
        title="Price forecasting"
        description="Tested again every weekday after oil closes. A model is shown only if it beats “the price stays the same”."
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <ForecastCard delay={0} />
        <PastForecasts delay={80} />
        <ForecastAccuracy delay={160} />
      </div>
    </main>
  )
}
