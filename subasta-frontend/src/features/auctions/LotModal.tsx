import { useQuery } from '@tanstack/react-query'
import { CarFront } from 'lucide-react'
import { request } from '../../api/client'
import { Badge, Button, Dialog, DialogContent } from '../../components/ui'
import { formatDate, money, statusLabel, type Lot } from '../../lib/format'

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'

interface LotModalProps {
  lot: Lot
  onClose: () => void
  onLogin: () => void
}

export function LotModal({ lot, onClose, onLogin }: LotModalProps) {
  const detail = useQuery({
    queryKey: ['lot', lot.id],
    queryFn: () => request<Lot>(`/lots/${lot.id}`),
  })
  const photos = detail.data?.photos ?? lot.photos ?? []
  const firstPhoto = photos.find(p => p.url)?.url

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose() }}>
      <DialogContent onClose={onClose} ariaLabelledBy="lot-modal-title" className="max-w-xl p-0 overflow-hidden">
        <div className="flex h-56 w-full items-center justify-center border-b border-slate-200 bg-slate-100">
          {firstPhoto ? (
            <img
              src={`${API_BASE}${firstPhoto}`}
              alt={`Unidad ${lot.unitId.slice(0, 8)}`}
              className="h-full w-full object-cover"
            />
          ) : (
            <CarFront className="h-10 w-10 text-slate-400" />
          )}
        </div>

        <div className="grid gap-4 p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="lot-modal-title" className="text-lg font-semibold text-slate-900">
                Unidad <span className="font-mono">{lot.unitId.slice(0, 8)}</span>
              </h2>
              <p className="mt-0.5 font-mono text-xs text-slate-500">
                Lote {lot.id.slice(0, 8)} · Cierre {formatDate(lot.closesAt)}
              </p>
            </div>
            <Badge tone={lot.status === 'EN_CURSO' ? 'green' : 'amber'}>
              {statusLabel(lot.status)}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-3 border-y border-slate-200 py-3">
            <div>
              <small className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Puja actual
              </small>
              <b className="mt-0.5 block font-mono text-xl text-slate-900 tabular-nums">
                {money(lot.currentBid ?? lot.startingPrice)}
              </b>
            </div>
            <div>
              <small className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Incremento mínimo
              </small>
              <b className="mt-0.5 block font-mono text-xl text-slate-900 tabular-nums">
                {money(lot.minimumIncrement)}
              </b>
            </div>
          </div>

          {photos.some(p => p.url) && (
            <div className="grid grid-cols-7 gap-1.5">
              {photos.slice(0, 14).map((photo, i) => (
                <div
                  key={photo.slot ?? i}
                  className="flex h-11 items-center justify-center overflow-hidden rounded border border-slate-200 bg-slate-50"
                >
                  {photo.url ? (
                    <img
                      src={`${API_BASE}${photo.url}`}
                      alt={photo.slot}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-[9px] text-slate-400">{i + 1}</span>
                  )}
                </div>
              ))}
            </div>
          )}

          <p className="text-xs text-slate-600">
            Inicia sesión para consultar el expediente completo y registrar ofertas.
          </p>

          <Button onClick={onLogin} className="w-fit">
            Acceder y ofertar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

