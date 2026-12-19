import { useQuery } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { request } from '../../api/client'
import { Badge, Button, Card, PageTitle } from '../../components/ui'
import { formatDate, money, statusLabel, type Auction, type Lot, type Page } from '../../lib/format'

interface DashboardPageProps {
  role: string
  lots: Lot[]
  auctions: Auction[]
  onLot: (lot: Lot) => void
  onNavigate?: (page: string) => void
}

export function DashboardPage({ role, lots, auctions, onLot, onNavigate }: DashboardPageProps) {
  const buyer = role === 'COMPRADOR'
  const vendor = role === 'VENDEDOR'
  const staff = ['CONTROLER', 'MODERADOR', 'ADMINISTRADOR'].includes(role)

  const reviewStats = useQuery({
    queryKey: ['review-kpis'],
    queryFn: () => request<{ pending: number; active: number; rejected: number }>('/reviews/kpis'),
    enabled: staff,
  })
  const reviewUnits = useQuery({
    queryKey: ['review-units'],
    queryFn: () => request<Page<Record<string, unknown>>>('/reviews/units?pageNumber=1&pageSize=25'),
    enabled: staff,
  })
  const users = useQuery({
    queryKey: ['users'],
    queryFn: () =>
      request<Page<{ id: string; email: string; role: string; status: string; active: boolean }>>(
        '/users?pageNumber=1&pageSize=25',
      ),
    enabled: role === 'ADMINISTRADOR',
  })
  const ownVehicles = useQuery({
    queryKey: ['vehicles'],
    queryFn: () => request<Page<Record<string, unknown>>>('/vehicles?pageNumber=1&pageSize=50'),
    enabled: vendor,
  })
  const awards = useQuery({
    queryKey: ['awards'],
    queryFn: () => request<Page<Record<string, unknown>>>('/awards?pageNumber=1&pageSize=50'),
    enabled: buyer,
  })

  const kpis: Array<{ label: string; value: string | number }> = buyer
    ? [
        {
          label: 'Adjudicaciones pendientes de pago',
          value: awards.data?.entities.filter(a => a.status === 'PENDIENTE_PAGO').length ?? '—',
        },
        { label: 'Lotes disponibles', value: lots.length },
        {
          label: 'Subastas en curso',
          value: auctions.filter(a => a.status === 'EN_CURSO').length,
        },
      ]
    : vendor
      ? [
          { label: 'Unidades registradas', value: ownVehicles.data?.total ?? '—' },
          {
            label: 'Unidades en revisión',
            value: ownVehicles.data?.entities.filter(v => v.status === 'EN_REVISION').length ?? '—',
          },
          {
            label: 'Subastas en curso',
            value: auctions.filter(a => a.status === 'EN_CURSO').length,
          },
        ]
      : [
          { label: 'Solicitudes pendientes', value: reviewStats.data?.pending ?? '—' },
          ...(role === 'ADMINISTRADOR'
            ? [{ label: 'Usuarios registrados', value: users.data?.total ?? '—' }]
            : []),
          {
            label: 'Subastas en curso',
            value: auctions.filter(a => a.status === 'EN_CURSO').length,
          },
          { label: 'Unidades en revisión', value: reviewUnits.data?.total ?? '—' },
        ]

  return (
    <div className="grid gap-5">
      <PageTitle title="Resumen" subtitle={statusLabel(role)} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map(item => (
          <Card key={item.label} className="p-4">
            <span className="text-xs font-medium text-slate-500">{item.label}</span>
            <b className="mt-1.5 block font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {item.value}
            </b>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {buyer && (
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Lotes disponibles</h2>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('Explorar lotes')}
                  className="text-xs font-medium text-[#0071e3] hover:underline"
                >
                  Ver catálogo
                </button>
              )}
            </div>
            {lots.length ? (
              <div className="divide-y divide-slate-100">
                {lots.slice(0, 4).map(l => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => onLot(l)}
                    className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <b className="block truncate text-xs font-semibold text-slate-900">
                        Unidad <span className="font-mono">{l.unitId.slice(0, 8)}</span>
                      </b>
                      <small className="text-[11px] text-slate-500">{statusLabel(l.status)}</small>
                    </div>
                    <div className="flex items-center gap-2">
                      <strong className="font-mono text-xs tabular-nums text-slate-900">
                        {money(l.currentBid ?? l.startingPrice)}
                      </strong>
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <p className="py-4 text-xs text-slate-500">Sin lotes disponibles.</p>
            )}
          </Card>
        )}

        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">Próximos cierres</h2>
          {auctions.length ? (
            <div className="divide-y divide-slate-100">
              {auctions.slice(0, 4).map(a => (
                <div key={a.id} className="flex items-center gap-3 py-2.5">
                  <div className="grid h-9 w-9 shrink-0 place-content-center rounded bg-slate-100 text-center">
                    <b className="font-mono text-xs leading-none text-slate-900">
                      {new Date(a.closesAt).getDate()}
                    </b>
                    <small className="text-[9px] uppercase text-slate-500">
                      {new Date(a.closesAt).toLocaleString('es-MX', { month: 'short' })}
                    </small>
                  </div>
                  <div className="min-w-0 flex-1">
                    <b className="block truncate text-xs font-semibold text-slate-900">{a.name}</b>
                    <small className="block font-mono text-[11px] text-slate-500">
                      {formatDate(a.closesAt)}
                    </small>
                  </div>
                  <Badge tone={a.status === 'EN_CURSO' ? 'green' : 'amber'}>
                    {statusLabel(a.status)}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-4 text-xs text-slate-500">Sin cierres programados.</p>
          )}
        </Card>
      </div>

      {buyer && onNavigate && (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <b className="block text-xs font-semibold text-[#1d1d1f]">Validación de expediente</b>
            <p className="mt-0.5 text-xs text-[#6e6e73]">
              Consulta el estatus de tu solicitud y completa los requisitos pendientes.
            </p>
          </div>
          <Button size="sm" onClick={() => onNavigate('Mi solicitud')}>
            Ir a Mi solicitud
          </Button>
        </Card>
      )}
    </div>
  )
}

