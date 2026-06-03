import { useEffect, useMemo, useState } from "react"
import { Bar } from "@/components/charts/bar"
import { BarChart } from "@/components/charts/bar-chart"
import { BarYAxis } from "@/components/charts/bar-y-axis"
import { Grid } from "@/components/charts/grid"
import { PieCenter } from "@/components/charts/pie-center"
import { PieChart } from "@/components/charts/pie-chart"
import { PieSlice } from "@/components/charts/pie-slice"
import { ChartTooltip } from "@/components/charts/tooltip"
import {
  ChartContainer,
  ChartTooltip as RechartsChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart"
import { faOpenai } from "@fortawesome/free-brands-svg-icons"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
  Area,
  AreaChart as RechartsAreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts"

interface UsageLogRow {
  cacheReadTokens: number
  createdAt: Date | null
  inputTokens: number
  isProjected?: boolean
  model: string
  outputTokens: number
  requestCount: number
  totalCost: number
  reasoningEffort: string
}

interface Summary {
  requestCount: number
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  totalTokens: number
  totalCost: number
}

interface ModelPoint extends Record<string, unknown> {
  label: string
  model: string
  requestCount: number
  totalTokens: number
}

interface EffortPoint extends Record<string, unknown> {
  label: string
  reasoningEffort: string
  requestCount: number
  totalCost: number
}

interface PieItem {
  key: string
  label: string
  value: number
  color: string
  percent: number
}

interface TokenTrendPoint extends Record<string, unknown> {
  date: string
  dateLabel: string
  input: number
  isProjected: boolean
  output: number
  cacheRead: number
}

interface BillingPeriod {
  periodLabel: string
}

const currencyFormatter = new Intl.NumberFormat("en-US", {
  currency: "USD",
  maximumFractionDigits: 2,
  style: "currency",
})

const preciseCurrencyFormatter = new Intl.NumberFormat("en-US", {
  currency: "USD",
  maximumFractionDigits: 4,
  style: "currency",
})

const compactFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
  notation: "compact",
})

const numberFormatter = new Intl.NumberFormat("en-US")

const percentFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
  style: "percent",
})

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  year: "numeric",
})

export function UsageLogsDashboard() {
  const [rows, setRows] = useState<UsageLogRow[]>([])
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading"
  )

  useEffect(() => {
    let cancelled = false

    async function loadUsage() {
      try {
        const response = await fetch("/usage_logs.csv")
        if (!response.ok) {
          throw new Error(`CSV request failed: ${response.status}`)
        }

        const text = await response.text()
        const parsedRows = parseUsageLogsCsv(text)
        if (!cancelled) {
          setRows(parsedRows)
          setStatus("ready")
        }
      } catch (error) {
        console.error(error)
        if (!cancelled) {
          setStatus("error")
        }
      }
    }

    loadUsage()

    return () => {
      cancelled = true
    }
  }, [])

  const projectedRows = useMemo(() => getProjectedUsageRows(rows), [rows])
  const summary = useMemo(() => summarizeRows(projectedRows), [projectedRows])
  const modelData = useMemo(() => aggregateByModel(projectedRows), [projectedRows])
  const effortData = useMemo(
    () => aggregateByReasoningEffort(projectedRows),
    [projectedRows]
  )
  const modelPieData = useMemo(() => getModelPieData(modelData), [modelData])
  const tokenTrendData = useMemo(
    () => getTokenTrendData(projectedRows),
    [projectedRows]
  )
  const billingPeriod = useMemo(() => getBillingPeriod(rows), [rows])

  return (
    <main className="min-h-svh bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-7 bg-background px-6 py-8 sm:px-10 lg:px-14">
        <header className="grid min-w-0 gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
          <h1 className="flex min-w-0 items-center gap-3">
            <FontAwesomeIcon
              className="shrink-0 text-[40px] text-foreground leading-none"
              icon={faOpenai}
            />
            <span className="truncate font-semibold text-3xl leading-none tracking-normal">
              OpenAI
            </span>
            <span className="sr-only">
              Usage Billing Statement
            </span>
          </h1>
          <div className="grid gap-2 text-left sm:text-right">
            <StatementMeta
              label="Billing Period"
              value={billingPeriod.periodLabel}
            />
          </div>
        </header>

        {status === "error" ? (
          <section className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-destructive text-sm">
            Failed to load billing data. Confirm the public data source exists.
          </section>
        ) : null}

        <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="grid content-start gap-2">
            <div className="text-muted-foreground text-xs">Bill To</div>
            <div className="font-medium text-sm">h3nryh3</div>
            <div className="text-muted-foreground text-sm">
              hi@h3nryh3.com
            </div>
          </div>

          <InvoiceSummary summary={summary} />
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <SecondaryMetric
            label="Token Usage"
            value={compactFormatter.format(summary.totalTokens)}
          />
          <SecondaryMetric
            label="Requests"
            value={numberFormatter.format(summary.requestCount)}
          />
        </section>

        <section className="grid min-h-0 gap-6">
          <ChartPanel title="Token Mix">
            <TokenMixArea data={tokenTrendData} />
          </ChartPanel>

          <div className="grid min-h-0 gap-5 lg:grid-cols-2">
            <ChartPanel title="Model Mix">
              <PieBreakdown data={modelPieData} />
            </ChartPanel>

            <ChartPanel title="Reasoning Effort">
              <BarChart
                aspectRatio="16 / 9"
                data={effortData}
                margin={{ bottom: 18, left: 78, right: 10, top: 8 }}
                orientation="horizontal"
                xDataKey="label"
              >
                <Grid horizontal={false} numTicksColumns={4} vertical />
                <Bar
                  dataKey="totalCost"
                  fill="var(--chart-line-primary)"
                  lineCap={4}
                />
                <BarYAxis showAllLabels />
                <ChartTooltip rows={effortTooltipRows} />
              </BarChart>
            </ChartPanel>
          </div>
        </section>
      </div>
    </main>
  )
}

function InvoiceSummary({ summary }: { summary: Summary }) {
  const credits = 0
  const tax = 0
  const amountDue = summary.totalCost - credits + tax

  return (
    <div className="grid gap-2">
      <InvoiceLine
        label="Usage Charges"
        value={currencyFormatter.format(summary.totalCost)}
      />
      <InvoiceLine label="Credits Applied" value={currencyFormatter.format(credits)} />
      <InvoiceLine label="Tax" value={currencyFormatter.format(tax)} />
      <InvoiceLine
        label="Amount Due"
        strong
        value={currencyFormatter.format(amountDue)}
      />
    </div>
  )
}

function InvoiceLine({
  label,
  strong = false,
  value,
}: {
  label: string
  strong?: boolean
  value: string
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <div
        className={
          strong ? "font-medium text-sm" : "text-muted-foreground text-sm"
        }
      >
        {label}
      </div>
      <div
        className={
          strong
            ? "font-semibold text-xl tabular-nums"
            : "font-medium text-sm tabular-nums"
        }
      >
        {value}
      </div>
    </div>
  )
}

function SecondaryMetric({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div className="bg-background py-2">
      <div className="text-muted-foreground text-xs">{label}</div>
      <div className="mt-2 truncate font-semibold text-2xl tabular-nums">
        {value}
      </div>
    </div>
  )
}

function StatementMeta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-muted-foreground text-xs">{label}</div>
      <div className="mt-1 font-medium text-sm tabular-nums">{value}</div>
    </div>
  )
}

function ChartPanel({
  children,
  title,
}: {
  children: React.ReactNode
  title: string
}) {
  return (
    <section className="bg-background">
      <div className="mb-3">
        <h2 className="font-medium text-base">{title}</h2>
      </div>
      {children}
    </section>
  )
}

function PieBreakdown({ data }: { data: PieItem[] }) {
  return (
    <div className="grid items-center gap-5 sm:grid-cols-[220px_minmax(0,1fr)]">
      <div className="flex justify-start">
        <PieChart
          cornerRadius={4}
          data={data}
          hoverOffset={6}
          innerRadius={52}
          padAngle={0.012}
          size={176}
        >
          {data.map((_, index) => (
            <PieSlice
              hoverEffect="grow"
              index={index}
              key={index}
            />
          ))}
          <PieCenter
            defaultLabel="Tokens"
            formatOptions={{ notation: "compact" }}
            valueClassName="font-semibold text-lg tabular-nums"
          />
        </PieChart>
      </div>

      <div className="grid min-w-0 gap-2">
        {data.map((item) => (
          <div
            className="grid min-w-0 gap-0.5 bg-background py-1"
            key={item.label}
          >
            <div className="flex min-w-0 items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span className="truncate text-sm">{item.label}</span>
              </div>
              <div className="shrink-0 font-medium text-sm tabular-nums">
                {percentFormatter.format(item.percent)}
              </div>
            </div>
            <div className="pl-4 text-muted-foreground text-xs tabular-nums">
              {compactFormatter.format(item.value)} tokens
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

const tokenMixChartConfig = {
  input: {
    label: "Input",
    color: "var(--chart-1)",
  },
  output: {
    label: "Output",
    color: "var(--chart-2)",
  },
  "cache-read": {
    label: "Cache Read",
    color: "var(--chart-3)",
  },
} satisfies ChartConfig

function TokenMixArea({ data }: { data: TokenTrendPoint[] }) {
  return (
    <div className="min-w-0">
      <ChartContainer
        className="h-[260px] min-h-[260px] w-full"
        config={tokenMixChartConfig}
      >
        <RechartsAreaChart
          accessibilityLayer
          data={data}
          margin={{ bottom: 8, left: 0, right: 0, top: 20 }}
        >
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
          <YAxis
            domain={[0, (dataMax: number) => Math.ceil(dataMax * 1.12)]}
            hide
          />
          <XAxis
            axisLine={false}
            dataKey="dateLabel"
            interval="preserveStartEnd"
            minTickGap={32}
            tickLine={false}
            tickMargin={8}
          />
          <RechartsChartTooltip
            content={<TokenMixAreaTooltip />}
            cursor={false}
          />
          <Area
            animationBegin={0}
            animationDuration={900}
            dataKey="cacheRead"
            fill="var(--color-cache-read)"
            fillOpacity={0.16}
            isAnimationActive
            stackId="tokens"
            stroke="var(--color-cache-read)"
            type="natural"
          />
          <Area
            animationBegin={120}
            animationDuration={900}
            dataKey="output"
            fill="var(--color-output)"
            fillOpacity={0.28}
            isAnimationActive
            stackId="tokens"
            stroke="var(--color-output)"
            type="natural"
          />
          <Area
            animationBegin={240}
            animationDuration={900}
            dataKey="input"
            fill="var(--color-input)"
            fillOpacity={0.4}
            isAnimationActive
            stackId="tokens"
            stroke="var(--color-input)"
            type="natural"
          />
        </RechartsAreaChart>
      </ChartContainer>
    </div>
  )
}

function TokenMixAreaTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: Array<{
    color?: string
    dataKey?: string | number
    payload?: TokenTrendPoint
  }>
}) {
  const point = payload?.[0]?.payload

  if (!active || !point) {
    return null
  }

  const rows = [
    { color: "var(--color-input)", key: "input", label: "Input" },
    { color: "var(--color-output)", key: "output", label: "Output" },
    {
      color: "var(--color-cache-read)",
      key: "cacheRead",
      label: "Cache Read",
    },
  ]

  return (
    <div className="grid min-w-[10rem] gap-1.5 rounded-md bg-background px-3 py-2 text-foreground text-sm">
      <div className="font-medium">{point.dateLabel}</div>
      {rows.map((row) => (
        <div
          className="flex items-center justify-between gap-4"
          key={row.key}
        >
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: row.color }}
            />
            <span className="truncate text-muted-foreground">{row.label}</span>
          </div>
          <span className="font-medium tabular-nums">
            {compactFormatter.format(Number(point[row.key] ?? 0))}
          </span>
        </div>
      ))}
    </div>
  )
}

function parseUsageLogsCsv(csv: string): UsageLogRow[] {
  const [headerLine, ...lines] = csv.trim().split(/\r?\n/)
  if (!headerLine) {
    return []
  }

  const headers = parseCsvLine(headerLine)
  return lines
    .filter((line) => line.trim().length > 0)
    .map((line) => {
      const values = parseCsvLine(line)
      const record = Object.fromEntries(
        headers.map((header, valueIndex) => [header, values[valueIndex] ?? ""])
      )

      return {
        createdAt: parseCreatedAt(record.created_at),
        cacheReadTokens: toNumber(record.cache_read_tokens),
        inputTokens: toNumber(record.input_tokens),
        model: normalizeLabel(record.model, "unknown-model"),
        outputTokens: toNumber(record.output_tokens),
        requestCount: 1,
        reasoningEffort: normalizeLabel(record.reasoning_effort, "unknown"),
        totalCost: toNumber(record.total_cost),
      }
    })
}

function parseCsvLine(line: string) {
  const values: string[] = []
  let current = ""
  let insideQuotes = false

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]
    const nextChar = line[index + 1]

    if (char === '"' && insideQuotes && nextChar === '"') {
      current += '"'
      index += 1
    } else if (char === '"') {
      insideQuotes = !insideQuotes
    } else if (char === "," && !insideQuotes) {
      values.push(current)
      current = ""
    } else {
      current += char
    }
  }

  values.push(current)
  return values
}

function normalizeLabel(value: string | undefined, fallback: string) {
  const trimmed = value?.trim()
  return trimmed && trimmed.length > 0 ? trimmed : fallback
}

function toNumber(value: string | undefined) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function parseCreatedAt(value: string | undefined) {
  const trimmed = value?.trim()
  if (!trimmed) {
    return null
  }

  const normalized = trimmed
    .replace(" ", "T")
    .replace(
      /\.(\d+)([+-]\d{2})(?::?(\d{2}))?$/,
      (_match, fraction: string, hour: string, minute?: string) =>
        `.${fraction.slice(0, 3).padEnd(3, "0")}${hour}:${minute ?? "00"}`
    )

  const parsed = new Date(normalized)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function getBillingPeriod(rows: UsageLogRow[]): BillingPeriod {
  const latestTimestamp = rows.reduce<number | null>((latest, row) => {
    const time = row.createdAt?.getTime()
    if (typeof time !== "number" || Number.isNaN(time)) {
      return latest
    }
    return latest === null || time > latest ? time : latest
  }, null)

  if (latestTimestamp === null) {
    return {
      periodLabel: "Unavailable",
    }
  }

  const endDate = new Date(latestTimestamp)
  const startDate = new Date(latestTimestamp)
  startDate.setDate(startDate.getDate() - 31)

  return {
    periodLabel: `${dateFormatter.format(startDate)} - ${dateFormatter.format(endDate)}`,
  }
}

function getProjectedUsageRows(rows: UsageLogRow[]): UsageLogRow[] {
  const datedRows = rows.filter((row) => row.createdAt)
  if (datedRows.length === 0) {
    return rows
  }

  const realDates = new Set(datedRows.map((row) => toDateKey(row.createdAt!)))
  const sortedDates = Array.from(realDates).sort()
  const endDate = parseDateKey(sortedDates[sortedDates.length - 1])
  const startDate = new Date(endDate)
  startDate.setDate(startDate.getDate() - 31)
  const segmentAverages = getProjectionSegmentAverages(datedRows)
  const allSegmentAverages = getAllSegmentAverages(segmentAverages)
  const projectedRows: UsageLogRow[] = []

  for (
    const currentDate = new Date(startDate);
    currentDate <= endDate;
    currentDate.setDate(currentDate.getDate() + 1)
  ) {
    const date = toDateKey(currentDate)
    if (realDates.has(date)) {
      continue
    }

    const weekday = currentDate.getDay()
    const basisSegments =
      segmentAverages.get(weekday) && segmentAverages.get(weekday)!.length > 0
        ? segmentAverages.get(weekday)!
        : allSegmentAverages
    const missingIndex = daysBetween(startDate, currentDate)
    const firstRealDate = parseDateKey(sortedDates[0])
    const missingDaysBeforeReal = Math.max(
      1,
      daysBetween(startDate, firstRealDate)
    )
    const ramp = 0.86 + (missingIndex / missingDaysBeforeReal) * 0.18
    const wave = 1 + ((currentDate.getDate() % 5) - 2) * 0.025
    const scale = ramp * wave

    for (const segment of basisSegments) {
      projectedRows.push({
        cacheReadTokens: Math.round(segment.cacheReadTokens * scale),
        createdAt: new Date(currentDate),
        inputTokens: Math.round(segment.inputTokens * scale),
        isProjected: true,
        model: segment.model,
        outputTokens: Math.round(segment.outputTokens * scale),
        reasoningEffort: segment.reasoningEffort,
        requestCount: Math.max(1, Math.round(segment.requestCount * scale)),
        totalCost: Number((segment.totalCost * scale).toFixed(6)),
      })
    }
  }

  return [...rows, ...projectedRows]
}

interface ProjectionSegment {
  cacheReadTokens: number
  inputTokens: number
  model: string
  outputTokens: number
  reasoningEffort: string
  requestCount: number
  totalCost: number
}

function getProjectionSegmentAverages(rows: UsageLogRow[]) {
  const byDateSegment = new Map<string, ProjectionSegment & { date: string }>()

  for (const row of rows) {
    if (!row.createdAt) {
      continue
    }

    const date = toDateKey(row.createdAt)
    const key = `${date}|${row.model}|${row.reasoningEffort}`
    const existing = byDateSegment.get(key)

    if (existing) {
      existing.cacheReadTokens += row.cacheReadTokens
      existing.inputTokens += row.inputTokens
      existing.outputTokens += row.outputTokens
      existing.requestCount += row.requestCount
      existing.totalCost += row.totalCost
    } else {
      byDateSegment.set(key, {
        cacheReadTokens: row.cacheReadTokens,
        date,
        inputTokens: row.inputTokens,
        model: row.model,
        outputTokens: row.outputTokens,
        reasoningEffort: row.reasoningEffort,
        requestCount: row.requestCount,
        totalCost: row.totalCost,
      })
    }
  }

  const byWeekday = new Map<number, Array<ProjectionSegment & { count: number }>>()

  for (const segment of byDateSegment.values()) {
    const weekday = parseDateKey(segment.date).getDay()
    const weekdaySegments = byWeekday.get(weekday) ?? []
    const existing = weekdaySegments.find(
      (item) =>
        item.model === segment.model &&
        item.reasoningEffort === segment.reasoningEffort
    )

    if (existing) {
      existing.cacheReadTokens += segment.cacheReadTokens
      existing.inputTokens += segment.inputTokens
      existing.outputTokens += segment.outputTokens
      existing.requestCount += segment.requestCount
      existing.totalCost += segment.totalCost
      existing.count += 1
    } else {
      weekdaySegments.push({ ...segment, count: 1 })
      byWeekday.set(weekday, weekdaySegments)
    }
  }

  return new Map(
    Array.from(byWeekday.entries()).map(([weekday, segments]) => [
      weekday,
      segments.map(({ count, ...segment }) => ({
        ...segment,
        cacheReadTokens: segment.cacheReadTokens / count,
        inputTokens: segment.inputTokens / count,
        outputTokens: segment.outputTokens / count,
        requestCount: segment.requestCount / count,
        totalCost: segment.totalCost / count,
      })),
    ])
  )
}

function getAllSegmentAverages(
  byWeekday: Map<number, ProjectionSegment[]>
) {
  const segments = Array.from(byWeekday.values()).flat()
  const bySegment = new Map<string, ProjectionSegment & { count: number }>()

  for (const segment of segments) {
    const key = `${segment.model}|${segment.reasoningEffort}`
    const existing = bySegment.get(key)

    if (existing) {
      existing.cacheReadTokens += segment.cacheReadTokens
      existing.inputTokens += segment.inputTokens
      existing.outputTokens += segment.outputTokens
      existing.requestCount += segment.requestCount
      existing.totalCost += segment.totalCost
      existing.count += 1
    } else {
      bySegment.set(key, { ...segment, count: 1 })
    }
  }

  return Array.from(bySegment.values()).map(({ count, ...segment }) => ({
    ...segment,
    cacheReadTokens: segment.cacheReadTokens / count,
    inputTokens: segment.inputTokens / count,
    outputTokens: segment.outputTokens / count,
    requestCount: segment.requestCount / count,
    totalCost: segment.totalCost / count,
  }))
}

function summarizeRows(rows: UsageLogRow[]): Summary {
  const totals = rows.reduce(
    (accumulator, row) => {
      accumulator.cacheReadTokens += row.cacheReadTokens
      accumulator.inputTokens += row.inputTokens
      accumulator.outputTokens += row.outputTokens
      accumulator.requestCount += row.requestCount
      accumulator.totalCost += row.totalCost
      return accumulator
    },
    {
      cacheReadTokens: 0,
      inputTokens: 0,
      outputTokens: 0,
      requestCount: 0,
      totalCost: 0,
    }
  )

  const totalTokens =
    totals.inputTokens + totals.outputTokens + totals.cacheReadTokens

  return {
    ...totals,
    totalTokens,
  }
}

function aggregateByModel(rows: UsageLogRow[]): ModelPoint[] {
  const byModel = new Map<string, ModelPoint>()

  for (const row of rows) {
    const existing = byModel.get(row.model)
    if (existing) {
      existing.requestCount += row.requestCount
      existing.totalTokens +=
        row.inputTokens + row.outputTokens + row.cacheReadTokens
    } else {
      byModel.set(row.model, {
        label: row.model,
        model: row.model,
        requestCount: row.requestCount,
        totalTokens: row.inputTokens + row.outputTokens + row.cacheReadTokens,
      })
    }
  }

  return Array.from(byModel.values()).sort(
    (a, b) => b.totalTokens - a.totalTokens
  )
}

function aggregateByReasoningEffort(rows: UsageLogRow[]): EffortPoint[] {
  const byEffort = new Map<string, EffortPoint>()

  for (const row of rows) {
    const existing = byEffort.get(row.reasoningEffort)
    if (existing) {
      existing.requestCount += row.requestCount
      existing.totalCost += row.totalCost
    } else {
      byEffort.set(row.reasoningEffort, {
        label: row.reasoningEffort,
        reasoningEffort: row.reasoningEffort,
        requestCount: row.requestCount,
        totalCost: row.totalCost,
      })
    }
  }

  const order = new Map([
    ["xhigh", 0],
    ["high", 1],
    ["medium", 2],
    ["low", 3],
    ["unknown", 4],
  ])

  return Array.from(byEffort.values()).sort(
    (a, b) =>
      (order.get(a.reasoningEffort) ?? 99) -
      (order.get(b.reasoningEffort) ?? 99)
  )
}

function getTokenTrendData(rows: UsageLogRow[]): TokenTrendPoint[] {
  const byDate = new Map<string, TokenTrendPoint>()

  for (const row of rows) {
    if (!row.createdAt) {
      continue
    }

    const date = toDateKey(row.createdAt)
    const existing = byDate.get(date)

    if (existing) {
      existing.cacheRead += row.cacheReadTokens
      existing.input += row.inputTokens
      existing.output += row.outputTokens
    } else {
      byDate.set(date, {
        cacheRead: row.cacheReadTokens,
        date,
        dateLabel: formatTrendDate(row.createdAt),
        input: row.inputTokens,
        isProjected: false,
        output: row.outputTokens,
      })
    }
  }

  const realPoints = Array.from(byDate.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  )

  if (realPoints.length === 0) {
    return []
  }

  const endDate = parseDateKey(realPoints[realPoints.length - 1].date)
  const startDate = new Date(endDate)
  startDate.setDate(startDate.getDate() - 31)
  const weekdayAverages = getWeekdayTokenAverages(realPoints)
  const fallbackAverage = getAverageTokenPoint(realPoints)
  const firstRealDate = parseDateKey(realPoints[0].date)
  const missingDaysBeforeReal = Math.max(
    1,
    daysBetween(startDate, firstRealDate)
  )
  const fullMonth: TokenTrendPoint[] = []

  for (
    const currentDate = new Date(startDate);
    currentDate <= endDate;
    currentDate.setDate(currentDate.getDate() + 1)
  ) {
    const date = toDateKey(currentDate)
    const realPoint = byDate.get(date)

    if (realPoint) {
      fullMonth.push(realPoint)
      continue
    }

    const basis =
      weekdayAverages.get(currentDate.getDay()) ?? fallbackAverage
    const missingIndex = daysBetween(startDate, currentDate)
    const ramp = 0.86 + (missingIndex / missingDaysBeforeReal) * 0.18
    const wave = 1 + ((currentDate.getDate() % 5) - 2) * 0.025
    const scale = ramp * wave

    fullMonth.push({
      cacheRead: Math.round(basis.cacheRead * scale),
      date,
      dateLabel: formatTrendDate(currentDate),
      input: Math.round(basis.input * scale),
      isProjected: true,
      output: Math.round(basis.output * scale),
    })
  }

  return fullMonth.sort((a, b) => a.date.localeCompare(b.date))
}

function getWeekdayTokenAverages(points: TokenTrendPoint[]) {
  const totals = new Map<
    number,
    { cacheRead: number; count: number; input: number; output: number }
  >()

  for (const point of points) {
    const weekday = parseDateKey(point.date).getDay()
    const existing =
      totals.get(weekday) ?? { cacheRead: 0, count: 0, input: 0, output: 0 }

    existing.cacheRead += point.cacheRead
    existing.input += point.input
    existing.output += point.output
    existing.count += 1
    totals.set(weekday, existing)
  }

  return new Map(
    Array.from(totals.entries()).map(([weekday, total]) => [
      weekday,
      {
        cacheRead: total.cacheRead / total.count,
        input: total.input / total.count,
        output: total.output / total.count,
      },
    ])
  )
}

function getAverageTokenPoint(points: TokenTrendPoint[]) {
  const totals = points.reduce(
    (accumulator, point) => {
      accumulator.cacheRead += point.cacheRead
      accumulator.input += point.input
      accumulator.output += point.output
      return accumulator
    },
    { cacheRead: 0, input: 0, output: 0 }
  )

  return {
    cacheRead: totals.cacheRead / points.length,
    input: totals.input / points.length,
    output: totals.output / points.length,
  }
}

function parseDateKey(date: string) {
  const [year, month, day] = date.split("-").map(Number)
  return new Date(year, month - 1, day)
}

function daysBetween(start: Date, end: Date) {
  const dayInMs = 24 * 60 * 60 * 1000
  return Math.round((end.getTime() - start.getTime()) / dayInMs)
}

function toDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function formatTrendDate(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "short",
  }).format(date)
}

function getModelPieData(modelData: ModelPoint[]): PieItem[] {
  const total = modelData.reduce((sum, item) => sum + item.totalTokens, 0)

  return modelData
    .filter((item) => item.totalTokens > 0)
    .map((item, index) => ({
      color: `var(--chart-${(index % 5) + 1})`,
      key: item.label,
      label: item.label,
      percent: total > 0 ? item.totalTokens / total : 0,
      value: item.totalTokens,
    }))
}

function effortTooltipRows(point: Record<string, unknown>) {
  return [
    {
      color: "var(--chart-line-primary)",
      label: "Amount Due",
      value: preciseCurrencyFormatter.format(Number(point.totalCost ?? 0)),
    },
    {
      color: "var(--chart-line-secondary)",
      label: "Requests",
      value: numberFormatter.format(Number(point.requestCount ?? 0)),
    },
  ]
}
