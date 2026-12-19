import { ChevronRight, Gavel, Menu } from 'lucide-react'
import { Button } from '../ui/button'
import type { Me } from '../../lib/format'

interface TopbarProps {
  me: Me | null
  page: string
  onOpenMobile: () => void
  onOpenLogin: () => void
}

export function Topbar({ me, page, onOpenMobile, onOpenLogin }: TopbarProps) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#e5e5ea] bg-white px-5 lg:px-8">
      {me ? (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobile}
            aria-label="Abrir menú"
            className="rounded-md p-1.5 text-[#6e6e73] transition-colors duration-150 hover:bg-[#f5f5f7] hover:text-[#1d1d1f] lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-1.5 text-xs text-[#6e6e73]">
            <span>Plataforma</span>
            <ChevronRight className="h-3.5 w-3.5 text-[#86868b]" />
            <span className="font-medium text-[#1d1d1f]">{page}</span>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2.5 text-[#1d1d1f]">
            <div className="grid h-7 w-7 place-items-center rounded-md bg-[#1d1d1f] text-white">
              <Gavel className="h-3.5 w-3.5" />
            </div>
            <span className="text-xs font-semibold tracking-[0.16em]">SUBASTA</span>
          </div>
          <nav className="hidden items-center gap-7 text-xs font-medium text-[#6e6e73] md:flex">
            <a href="#lotes" className="transition-colors duration-150 hover:text-[#1d1d1f]">
              Subastas
            </a>
            <a href="#como-funciona" className="transition-colors duration-150 hover:text-[#1d1d1f]">
              Cómo funciona
            </a>
          </nav>
          <Button size="sm" onClick={onOpenLogin}>
            Iniciar sesión
          </Button>
        </>
      )}
    </header>
  )
}
