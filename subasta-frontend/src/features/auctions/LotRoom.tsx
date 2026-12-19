import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { CarFront, Clock3, FileCheck2, Gavel } from 'lucide-react'
import { authorizedFetch, request } from '../../api/client'
import { Badge, Button, Card, Field, Input, PageTitle } from '../../components/ui'
import { formatDate, money, statusLabel, type Bid, type Lot, type Page } from '../../lib/format'
import { cn } from '../../lib/utils'

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'

interface LotRoomProps {
  lot: Lot
  notify: (message: string) => void
  onBack: () => void
}

export function LotRoom({ lot, notify, onBack }: LotRoomProps) {
  const [now, setNow] = useState(Date.now())
  const serverOffset = useRef(0)
  const [bid, setBid] = useState('')
  const [events, setEvents] = useState<string[]>([])
  const [extended, setExtended] = useState(false)
  const [photoIndex, setPhotoIndex] = useState(0)

  const detail = useQuery({
    queryKey: ['lot', lot.id],
    queryFn: () => request<Lot>(`/lots/${lot.id}`),
  })
  const bids = useQuery({
    queryKey: ['bids', lot.id],
    queryFn: () => request<Page<Bid>>(`/lots/${lot.id}/bids?pageNumber=1&pageSize=20`),
  })

  const mutation = useMutation({
    mutationFn: (amount: number) =>
      request(`/lots/${lot.id}/bids`, {
        method: 'POST',
        body: { amount },
        idempotent: true,
      }),
    onSuccess: () => {
      notify('Tu puja quedó registrada.')
      setBid('')
      void bids.refetch()
    },
    onError: err => notify(err instanceof Error ? err.message : 'No se pudo registrar la puja'),
  })

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now() + serverOffset.current), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const consume = async () => {
      try {
        const response = await authorizedFetch(`/auctions/${lot.auctionId}/events/stream`, {
          signal: controller.signal,
        })
        if (!response.ok || !response.body) return
        const serverDate = response.headers.get('Date')
        if (serverDate) {
          serverOffset.current = Date.parse(serverDate) - Date.now()
          setNow(Date.now() + serverOffset.current)
        }
        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''
        while (!controller.signal.aborted) {
          const chunk = await reader.read()
          if (chunk.done) break
          buffer += decoder.decode(chunk.value, { stream: true })
          const frames = buffer.split('\n\n')
          buffer = frames.pop() ?? ''
          for (const frame of frames) {
            const data = frame
              .split('\n')
              .filter(line => line.startsWith('data:'))
              .map(line => line.slice(5).trim())
              .join('\n')
            if (!data) continue
            setEvents(old => [data, ...old].slice(0, 5))
            try {
              const payload = JSON.parse(data) as {
                type?: string
                closesAt?: string
                serverTimestamp?: string
              }
              if (payload.type?.includes('EXTEND')) setExtended(true)
              if (payload.serverTimestamp) {
                serverOffset.current = Date.parse(payload.serverTimestamp) - Date.now()
                setNow(Date.now() + serverOffset.current)
              }
            } catch {
              /* plain text event payload */
            }
          }
        }
      } catch (error) {
        if (!controller.signal.aborted) console.warn('SSE disconnected', error)
      }
    }
    void consume()
    return () => controller.abort()
  }, [lot.auctionId])

  const activeLot = detail.data ?? lot
  const photos = (activeLot.photos ?? []).filter(p => p.url)
  const currentPhoto = photos[photoIndex]?.url
  const left = Math.max(0, new Date(activeLot.closesAt).getTime() - now)
  const current = activeLot.currentBid ?? activeLot.startingPrice
  const minimum = current + (activeLot.minimumIncrement ?? 1000)

  const hh = Math.floor(left / 3600000).toString().padStart(2, '0')
  const mm = Math.floor((left / 60000) % 60).toString().padStart(2, '0')
  const ss = Math.floor((left / 1000) % 60).toString().padStart(2, '0')

  return (
    <div className="grid gap-4">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          ‹ Volver a subastas
        </button>
      </div>

      <PageTitle
        title="Sala de subastas"
        subtitle={`Lote ${activeLot.id.slice(0, 8).toUpperCase()} · ${statusLabel(activeLot.status)}`}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.5fr_0.9fr]">
        <div className="grid gap-4">
          <div className="relative flex h-80 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
            {currentPhoto ? (
              <img
                src={`${API_BASE}${currentPhoto}`}
                alt={`Lote ${activeLot.id.slice(0, 8)}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <CarFront className="h-12 w-12 text-slate-400" />
            )}
            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Foto anterior"
                  onClick={() => setPhotoIndex(i => (i - 1 + photos.length) % photos.length)}
                  className="absolute left-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-slate-900 shadow"
                >
                  ‹
                </button>
                <button
                  type="button"
                  aria-label="Foto siguiente"
                  onClick={() => setPhotoIndex(i => (i + 1) % photos.length)}
                  className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-slate-900 shadow"
                >
                  ›
                </button>
              </>
            )}
          </div>

          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Unidad <span className="font-mono">{activeLot.unitId.slice(0, 8)}</span>
                </h2>
                <p className="mt-0.5 font-mono text-xs text-slate-500">ID Lote: {activeLot.id}</p>
              </div>
              <Badge tone={activeLot.status === 'EN_CURSO' ? 'green' : 'amber'}>
                {statusLabel(activeLot.status)}
              </Badge>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-3">
              <div>
                <small className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Precio inicial
                </small>
                <b className="mt-1 block font-mono text-xs text-slate-900 tabular-nums">
                  {money(activeLot.startingPrice)}
                </b>
              </div>
              <div>
                <small className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Incremento mínimo
                </small>
                <b className="mt-1 block font-mono text-xs text-slate-900 tabular-nums">
                  {money(activeLot.minimumIncrement)}
                </b>
              </div>
              <div>
                <small className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Cierre programado
                </small>
                <b className="mt-1 block font-mono text-xs text-slate-900">
                  {formatDate(activeLot.closesAt)}
                </b>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2.5 border-t border-slate-200 pt-4 text-xs text-slate-700">
              <FileCheck2 className="h-4 w-4 text-blue-900" />
              <span className="font-medium">Expediente documental asociado al lote</span>
            </div>
          </Card>
        </div>

        <div className="grid content-start gap-4">
          <Card className="p-5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
              <span>{statusLabel(activeLot.status)}</span>
              <span className="font-mono">LOTE {activeLot.id.slice(0, 4).toUpperCase()}</span>
            </div>

            <div className="mt-4 text-center">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Tiempo restante
              </span>
              <div className="mt-1 font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {hh}:{mm}:{ss}
              </div>
            </div>

            {extended && (
              <div className="mt-3 flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <Clock3 className="h-3.5 w-3.5 shrink-0" />
                <span>Tiempo extendido por oferta reciente</span>
              </div>
            )}

            <div className="my-4 border-y border-slate-200 py-3">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Puja actual
              </span>
              <b className="mt-0.5 block font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {money(current)}
              </b>
              <small className="text-[11px] text-slate-500">
                Incremento mínimo: <span className="font-mono">{money(activeLot.minimumIncrement)}</span>
              </small>
            </div>

            <div className="grid gap-3">
              <Field label="Tu oferta (MXN)" htmlFor="bid-amount">
                <Input
                  id="bid-amount"
                  type="number"
                  min={minimum}
                  step={activeLot.minimumIncrement}
                  className="font-mono tabular-nums"
                  value={bid}
                  onChange={e => setBid(e.target.value)}
                  placeholder={String(minimum)}
                />
              </Field>

              <div className="flex gap-2">
                {[1, 2, 5].map(n => (
                  <Button
                    key={n}
                    size="sm"
                    variant="secondary"
                    className="flex-1 font-mono text-[11px]"
                    onClick={() => setBid(String(minimum + (n - 1) * activeLot.minimumIncrement))}
                  >
                    +{n} inc.
                  </Button>
                ))}
              </div>

              <Button
                className="w-full"
                disabled={!bid || Number(bid) < minimum || mutation.isPending}
                onClick={() => {
                  if (window.confirm(`¿Confirmas una oferta de ${money(Number(bid))}?`)) {
                    mutation.mutate(Number(bid))
                  }
                }}
              >
                <Gavel className="h-4 w-4" />
                {mutation.isPending ? 'Registrando…' : 'Confirmar oferta'}
              </Button>
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="mb-2 text-xs font-semibold text-slate-900">Historial de ofertas</h3>
            <div className="divide-y divide-slate-100">
              {(bids.data?.entities ?? []).map((b, i) => (
                <div
                  key={b.id}
                  className={cn('flex items-center justify-between py-2 text-xs', i === 0 && 'font-semibold')}
                >
                  <div>
                    <span className="block text-slate-800">
                      {i === 0 ? 'Oferta más alta' : 'Oferta registrada'}
                    </span>
                    <small className="font-mono text-[10px] text-slate-400">{formatDate(b.placedAt)}</small>
                  </div>
                  <strong className="font-mono tabular-nums text-slate-900">{money(b.amount)}</strong>
                </div>
              ))}
              {!bids.data?.entities.length && (
                <p className="py-4 text-center text-xs text-slate-500">Sin ofertas registradas.</p>
              )}
            </div>
            {events.length > 0 && (
              <div className="mt-2 border-t border-slate-100 pt-2">
                {events.map((e, i) => (
                  <div key={`${i}-${e}`} className="truncate font-mono text-[10px] text-slate-500">
                    {e}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}

