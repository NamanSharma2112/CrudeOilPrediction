import type { Crude } from "@/app/hooks/useForecast"
import { Segmented } from "./Panel"

export const NAMES: Record<Crude, string> = { wti: "WTI", brent: "Brent" }

export function CrudeSwitch({ value, onChange }: { value: Crude; onChange: (crude: Crude) => void }) {
  return <Segmented options={["wti", "brent"] as const} value={value} onChange={onChange} format={(crude) => NAMES[crude]} />
}
