import {
  Activity,
  CarFront,
  FileCheck2,
  Gavel,
  LayoutDashboard,
  LogOut,
  Users,
  WalletCards,
  X,
} from 'lucide-react'
import { statusLabel, type Me } from '../../lib/format'
import { cn } from '../../lib/utils'

interface SidebarProps {
  me: Me
  nav: string[]
  page: string
  pendingReviewsCount?: number
  mobileOpen: boolean
  onCloseMobile: () => void
  onSelectPage: (page: string) => void
  onLogout: () => void
}

function NavIcon({ label }: { label: string }) {
  if (label.includes('Resumen')) return <LayoutDashboard className="h-4 w-4 shrink-0" />
  if (label.includes('unidades') || label.includes('auto')) return <CarFront className="h-4 w-4 shrink-0" />
  if (label.includes('Subasta') || label.includes('lotes')) return <Gavel className="h-4 w-4 shrink-0" />
  if (label.includes('Tesorería') || label.includes('mayor') || label.includes('Dispersiones')) {
    return <WalletCards className="h-4 w-4 shrink-0" />
  }
  if (label.includes('Solicitudes') || label.includes('Usuarios')) return <Users className="h-4 w-4 shrink-0" />
  if (label.includes('Entrega')) return <FileCheck2 className="h-4 w-4 shrink-0" />
  return <Activity className="h-4 w-4 shrink-0" />
}

export function Sidebar({
  me,
  nav,
  page,
  pendingReviewsCount,
  mobileOpen,
  onCloseMobile,
  onSelectPage,
  onLogout,
}: SidebarProps) {
  return (
    <aside
      aria-label="Navegación principal"
      className={cn(
        'fixed inset-y-0 left-0 z-30 flex w-60 flex-col border-r border-[#e5e5ea] bg-white px-3 py-5 text-[#1d1d1f] transition-transform duration-150 lg:translate-x-0',
        mobileOpen ? 'translate-x-0 shadow-xl' : '-translate-x-full',
      )}
    >
      <div className="mb-6 flex items-center justify-between px-2.5">
        <div className="flex items-center gap-2.5">
          <div className="grid h-7 w-7 place-items-center rounded-md bg-[#1d1d1f] text-white">
            <Gavel className="h-3.5 w-3.5" />
          </div>
          <span className="text-xs font-semibold tracking-[0.16em] text-[#1d1d1f]">SUBASTA</span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Cerrar menú"
          className="rounded-md p-1 text-[#6e6e73] transition-colors duration-150 hover:bg-[#f5f5f7] hover:text-[#1d1d1f] lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-0.5">
        {nav.map(item => {
          const active = page === item
          return (
            <button
              key={item}
              type="button"
              onClick={() => onSelectPage(item)}
              className={cn(
                'flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]',
                active
                  ? 'bg-[#0071e3]/10 font-semibold text-[#0071e3]'
                  : 'font-medium text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#1d1d1f]',
              )}
            >
              <NavIcon label={item} />
              <span className="flex-1 truncate">{item}</span>
              {item.includes('Solicitudes') && typeof pendingReviewsCount === 'number' && (
                <span className="rounded-md bg-[#f5f5f7] px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-[#1d1d1f]">
                  {pendingReviewsCount}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      <div className="mt-auto border-t border-[#e5e5ea] pt-3">
        <div className="flex items-center gap-2.5 px-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-[#1d1d1f]">{me.email}</p>
            <p className="truncate text-[11px] text-[#6e6e73]">{statusLabel(me.role)}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            className="rounded-md p-1.5 text-[#6e6e73] transition-colors duration-150 hover:bg-[#f5f5f7] hover:text-[#1d1d1f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  )
}
