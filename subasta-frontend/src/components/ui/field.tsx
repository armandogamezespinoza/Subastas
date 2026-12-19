import type { ReactNode } from 'react'
import { Label } from './label'

export function Field({
  label,
  htmlFor,
  children,
  error,
}: {
  label: string
  htmlFor?: string
  children: ReactNode
  error?: string
}) {
  return (
    <div className="grid min-w-0 gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error && <small className="text-[11px] font-medium text-[#d93025]">{error}</small>}
    </div>
  )
}

export function PageTitle({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#1d1d1f]">{title}</h1>
        {subtitle && <p className="mt-1 text-xs text-[#6e6e73]">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}
