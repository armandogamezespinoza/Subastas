import { CarFront, Clock3 } from 'lucide-react'
import { Badge } from '../../components/ui'
import { formatDate, money, statusLabel, type Lot } from '../../lib/format'

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'

interface LotCardProps {
  lot: Lot
  onClick: () => void
}

export function LotCard({ lot, onClick }: LotCardProps) {
  const coverUrl = lot.photos?.find(photo => photo.url)?.url

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex min-w-0 flex-col overflow-hidden rounded-lg border border-[#e5e5ea] bg-white text-left text-[#1d1d1f] transition-colors duration-150 hover:border-[#0071e3]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
    >
      <div className="relative flex h-36 w-full items-center justify-center overflow-hidden border-b border-[#e5e5ea] bg-[#f5f5f7]">
        {coverUrl ? (
          <img
            src={`${API_BASE}${coverUrl}`}
            alt={`Unidad ${lot.unitId.slice(0, 8)}`}
            className="h-full w-full object-cover"
          />
        ) : (
          <CarFront className="h-8 w-8 text-[#86868b]" />
        )}
        <div className="absolute left-2.5 top-2.5">
          <Badge tone={lot.status === 'EN_CURSO' ? 'green' : 'amber'}>
            {statusLabel(lot.status)}
          </Badge>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2">
          <b className="truncate text-xs font-semibold text-[#1d1d1f]">
            Unidad <span className="font-mono">{lot.unitId.slice(0, 8)}</span>
          </b>
        </div>

        <div className="mt-3 flex items-end justify-between gap-2 border-t border-[#f5f5f7] pt-3">
          <div>
            <small className="block text-[10px] font-medium uppercase tracking-wider text-[#6e6e73]">
              Puja actual
            </small>
            <b className="mt-0.5 block font-mono text-sm font-semibold text-[#1d1d1f] tabular-nums">
              {money(lot.currentBid ?? lot.startingPrice)}
            </b>
          </div>
          <div className="text-right text-[10px] text-[#6e6e73]">
            <span className="inline-flex items-center gap-1">
              <Clock3 className="h-3 w-3" />
              Cierre
            </span>
            <b className="block font-mono font-medium tabular-nums text-[#1d1d1f]">{formatDate(lot.closesAt)}</b>
          </div>
        </div>

        <div className="mt-3 border-t border-[#f5f5f7] pt-2.5 text-[11px] font-medium text-[#0071e3] group-hover:underline">
          Ver unidad
        </div>
      </div>
    </button>
  )
}

