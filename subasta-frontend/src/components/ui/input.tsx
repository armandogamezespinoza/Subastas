import * as React from 'react'
import { cn } from '../../lib/utils'

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  inputRef?: (element: HTMLInputElement | null) => void
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', inputRef, ...props }, ref) => {
    const mergedRef = (node: HTMLInputElement | null) => {
      if (typeof ref === 'function') ref(node)
      else if (ref) ref.current = node
      if (inputRef) inputRef(node)
    }
    return (
      <input
        ref={mergedRef}
        type={type}
        className={cn(
          'flex h-9 w-full rounded-md border border-[#d2d2d7] bg-white px-3 py-1.5 text-sm text-[#1d1d1f] placeholder:text-[#86868b] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]/30 focus-visible:border-[#0071e3] disabled:cursor-not-allowed disabled:bg-[#f5f5f7] disabled:text-[#86868b]',
          className,
        )}
        {...props}
      />
    )
  },
)
Input.displayName = 'Input'
