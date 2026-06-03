"use client"

import * as React from "react"
import * as RechartsPrimitive from "recharts"

import { cn } from "@/lib/utils"

export type ChartConfig = {
  [key: string]: {
    label?: React.ReactNode
    color?: string
  }
}

const ChartContext = React.createContext<{ config: ChartConfig } | null>(null)

function useChart() {
  const context = React.useContext(ChartContext)

  if (!context) {
    throw new Error("useChart must be used within a <ChartContainer />")
  }

  return context
}

function ChartContainer({
  children,
  className,
  config,
  ...props
}: React.ComponentProps<"div"> & {
  config: ChartConfig
}) {
  const id = React.useId()
  const chartId = `chart-${id.replace(/:/g, "")}`

  return (
    <ChartContext.Provider value={{ config }}>
      <div
        className={cn(
          "[&_.recharts-sector:focus]:outline-none [&_.recharts-surface]:outline-none",
          className
        )}
        data-chart={chartId}
        {...props}
      >
        <ChartStyle config={config} id={chartId} />
        <RechartsPrimitive.ResponsiveContainer minHeight={0} minWidth={0}>
          {children}
        </RechartsPrimitive.ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  )
}

function ChartStyle({ config, id }: { config: ChartConfig; id: string }) {
  const colorConfig = Object.entries(config).filter(([, item]) => item.color)

  if (!colorConfig.length) {
    return null
  }

  return (
    <style
      dangerouslySetInnerHTML={{
        __html: `
[data-chart=${id}] {
${colorConfig
  .map(([key, item]) => `  --color-${key}: ${item.color};`)
  .join("\n")}
}
`,
      }}
    />
  )
}

const ChartTooltip = RechartsPrimitive.Tooltip

function ChartTooltipContent({
  active,
  className,
  hideLabel = false,
  nameKey,
  payload,
}: React.ComponentProps<"div"> & {
    active?: boolean
    hideLabel?: boolean
    nameKey?: string
    payload?: TooltipItem[]
  }) {
  const { config } = useChart()

  if (!active || !payload?.length) {
    return null
  }

  return (
    <div
      className={cn(
        "grid min-w-[8rem] gap-1.5 rounded-md bg-background px-3 py-2 text-sm text-foreground",
        className
      )}
    >
      {!hideLabel ? (
        <div className="font-medium">
          {getTooltipLabel(config, payload[0], nameKey)}
        </div>
      ) : null}
      <div className="grid gap-1.5">
        {payload.map((item: TooltipItem) => {
          const label = getTooltipLabel(config, item, nameKey)
          const value =
            typeof item.value === "number"
              ? item.value.toLocaleString("en-US")
              : item.value

          return (
            <div
              className="flex min-w-0 items-center justify-between gap-4"
              key={`${item.dataKey}-${label}`}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span className="truncate text-muted-foreground">{label}</span>
              </div>
              <span className="font-medium tabular-nums">{value}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function getTooltipLabel(
  config: ChartConfig,
  payloadItem: TooltipItem,
  nameKey?: string
) {
  const payload = payloadItem.payload as Record<string, unknown> | undefined
  const key =
    (nameKey && typeof payload?.[nameKey] === "string"
      ? payload[nameKey]
      : payloadItem.name) ?? payloadItem.dataKey

  const configItem =
    typeof key === "string" ? config[key] : config[String(key ?? "")]

  return configItem?.label ?? String(key ?? "")
}

interface TooltipItem {
  color?: string
  dataKey?: string | number
  name?: string | number
  payload?: Record<string, unknown>
  value?: number | string
}

export { ChartContainer, ChartTooltip, ChartTooltipContent }
