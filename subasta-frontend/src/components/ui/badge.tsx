import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../../lib/utils'

export const badgeVariants = cva(
  'inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium leading-none whitespace-nowrap',
  {
    variants: {
      tone: {
        slate: 'border-[#e5e5ea] bg-[#f5f5f7] text-[#6e6e73]',
        green: 'border-emerald-200/80 bg-emerald-50/70 text-emerald-800',
        amber: 'border-amber-200/80 bg-amber-50/70 text-amber-800',
        red: 'border-red-200/80 bg-red-50/70 text-red-700',
        blue: 'border-blue-200/80 bg-blue-50/70 text-[#0071e3]',
      },
    },
    defaultVariants: {
      tone: 'slate',
    },
  },
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />
}
