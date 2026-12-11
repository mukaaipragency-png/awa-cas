'use client'

import * as React from 'react'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { STATUS_LABELS, type AnyStatus } from '@/lib/club/types'

export function StatusBadge({ status }: { status: AnyStatus }) {
  const s = STATUS_LABELS[status]
  return <Badge variant={s?.variant ?? 'outline'}>{s?.label ?? status}</Badge>
}

export function PageHeader({ title, description, children }: {
  title: string
  description?: string
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {description && <p className="text-muted-foreground text-sm mt-1">{description}</p>}
      </div>
      {children}
    </div>
  )
}

export function Field({ label, htmlFor, children, hint }: {
  label: string
  htmlFor: string
  children: React.ReactNode
  hint?: string
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

export const NativeSelect = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        className
      )}
      {...props}
    >
      {children}
    </select>
  )
)
NativeSelect.displayName = 'NativeSelect'

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-muted-foreground py-4 text-center">{children}</p>
}

export function SampleNote({ children }: { children: React.ReactNode }) {
  return <p className="text-xs text-muted-foreground italic">{children}</p>
}

export function ChipFilter({ options, value, onChange }: {
  options: string[]
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filter">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={value === o}
          onClick={() => onChange(o)}
          className={cn(
            'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
            value === o ? 'bg-primary text-primary-foreground border-primary' : 'hover:bg-accent'
          )}
        >
          {o}
        </button>
      ))}
    </div>
  )
}

/** Avoids a flash of sample data before the saved preview data loads from the browser. */
export function useHydrated() {
  const [ready, setReady] = React.useState(false)
  React.useEffect(() => setReady(true), [])
  return ready
}

/** Reads a form, then resets it. */
export function readForm(e: React.FormEvent<HTMLFormElement>) {
  e.preventDefault()
  const form = e.currentTarget
  const data = new FormData(form)
  const get = (k: string) => String(data.get(k) ?? '').trim()
  return { data, get, reset: () => form.reset() }
}
