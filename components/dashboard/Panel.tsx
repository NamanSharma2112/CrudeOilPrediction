"use client"

import { useState } from "react"
import { ChartLine, Download, Table2 } from "lucide-react"
import { toCsv, type Column, type Row } from "@/app/libs/csv"
import { moment } from "@/app/libs/format"
import { cn } from "@/lib/utils"

/** What a panel shows, for its table view and CSV download. */
export interface PanelData {
  /** File name without ".csv". */
  file: string
  columns: Column[]
  rows: Row[]
  /** False when the panel is a table already, so it only needs the download. */
  table?: boolean
}

export function Panel({
  title,
  subtitle,
  actions,
  data,
  source,
  updated,
  className,
  children,
  delay = 0,
}: {
  title: string
  subtitle?: React.ReactNode
  actions?: React.ReactNode
  data?: PanelData
  source?: string
  /** When the data was last updated. */
  updated?: string
  className?: string
  children: React.ReactNode
  delay?: number
}) {
  const [showTable, setShowTable] = useState(false)
  const hasData = data !== undefined && data.rows.length > 0
  const footer = [updated && `Updated ${moment(updated)}`, source].filter(Boolean).join(" · ")

  return (
    <section
      className={cn(
        "animate-fade-in-down flex min-w-0 flex-col gap-4 rounded-xl border bg-primary-foreground p-4",
        className
      )}
      style={{ animationDelay: `${delay}ms` }}
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-medium leading-tight">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {(actions || hasData) && (
          <div className="flex flex-wrap items-center gap-1">
            {actions}
            {hasData && data.table !== false && (
              <IconButton
                label={showTable ? "Show as chart" : "Show as table"}
                onClick={() => setShowTable(!showTable)}
                icon={showTable ? ChartLine : Table2}
              />
            )}
            {hasData && <IconButton label="Download as CSV" onClick={() => download(data)} icon={Download} />}
          </div>
        )}
      </header>
      {hasData && showTable ? <DataTable data={data} /> : children}
      {footer && <p className="mt-auto text-xs text-muted-foreground">{footer}</p>}
    </section>
  )
}

function IconButton({
  label,
  onClick,
  icon: Icon,
}: {
  label: string
  onClick: () => void
  icon: React.ComponentType<{ className?: string }>
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className="rounded-md border p-1.5 text-muted-foreground transition-colors hover:text-foreground"
    >
      <Icon className="size-3.5" />
    </button>
  )
}

function download({ file, columns, rows }: PanelData) {
  const url = URL.createObjectURL(new Blob([toCsv(columns, rows)], { type: "text/csv;charset=utf-8" }))
  const link = Object.assign(document.createElement("a"), { href: url, download: `${file}.csv` })
  link.click()
  URL.revokeObjectURL(url)
}

/** The rows of a chart, latest first. */
function DataTable({ data: { columns, rows } }: { data: PanelData }) {
  return (
    <div className="max-h-80 overflow-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-muted text-xs text-muted-foreground">
          <tr>
            {columns.map(({ key, label }, i) => (
              <th key={key} scope="col" className={cn("px-3 py-2 font-medium", i === 0 ? "text-left" : "text-right")}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.toReversed().map((row, i) => (
            <tr key={i} className="border-t">
              {columns.map(({ key, digits = 2 }, column) => {
                const value = row[key]
                return (
                  <td
                    key={key}
                    className={cn(
                      "px-3 py-1.5 whitespace-nowrap",
                      column === 0 ? "text-left" : "text-right font-mono tabular-nums"
                    )}
                  >
                    {typeof value === "number" ? value.toFixed(digits) : String(value ?? "—")}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  format = (v) => String(v),
}: {
  options: readonly T[]
  value: T
  onChange: (v: T) => void
  format?: (v: T) => string
}) {
  return (
    <div className="inline-flex rounded-md border p-0.5">
      {options.map((o) => (
        <button
          key={String(o)}
          onClick={() => onChange(o)}
          aria-pressed={o === value}
          className={cn(
            "rounded px-2 py-0.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground",
            o === value && "bg-foreground text-background hover:text-background"
          )}
        >
          {format(o)}
        </button>
      ))}
    </div>
  )
}

export function PanelMessage({ children, error }: { children: React.ReactNode; error?: boolean }) {
  return (
    <div
      className={cn(
        "flex min-h-40 flex-1 items-center justify-center rounded-lg border border-dashed p-4 text-center text-sm",
        error ? "text-destructive" : "text-muted-foreground"
      )}
    >
      {children}
    </div>
  )
}

export const SERIES_COLORS = {
  wti: "#F59E0B",
  brent: "#38BDF8",
  spread: "#A78BFA",
  natgas: "#2DD4BF",
  dxy: "#A78BFA",
  gold: "#FACC15",
  spx: "#F472B6",
} as const

export const UP = "#10B981"
export const DOWN = "#EF4444"
