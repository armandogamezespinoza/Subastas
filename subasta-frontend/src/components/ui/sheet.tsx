import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '../../lib/utils'

interface SheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
}

export function Sheet({ open, onOpenChange, children }: SheetProps) {
  useEffect(() => {
    if (!open) return
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onOpenChange(false)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onOpenChange])

  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/30"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onOpenChange(false)
      }}
    >
      {children}
    </div>
  )
}

export function SheetContent({
  className,
  children,
  onClose,
  ariaLabelledBy,
}: {
  className?: string
  children: ReactNode
  onClose?: () => void
  ariaLabelledBy?: string
}) {
  return (
    <aside
      role="dialog"
      aria-modal="true"
      aria-labelledby={ariaLabelledBy}
      className={cn(
        'relative flex h-full w-full max-w-4xl flex-col overflow-y-auto border-l border-[#e5e5ea] bg-white p-6 text-[#1d1d1f] shadow-xl',
        className,
      )}
    >
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar panel"
          className="absolute right-5 top-5 rounded-md p-1.5 text-[#6e6e73] transition-colors duration-150 hover:bg-[#f5f5f7] hover:text-[#1d1d1f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
        >
          <X className="h-4 w-4" />
        </button>
      )}
      {children}
    </aside>
  )
}

export function SheetHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('border-b border-[#e5e5ea] pb-4 pr-10', className)} {...props} />
}

export function SheetTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={cn('text-lg font-semibold tracking-tight text-[#1d1d1f]', className)} {...props} />
}

export function SheetDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('mt-1 text-xs text-[#6e6e73]', className)} {...props} />
}
