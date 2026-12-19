import { useQuery } from '@tanstack/react-query'
import { request } from '../../api/client'
import {
  Badge,
  Button,
  Card,
  PageTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui'
import { money, statusLabel, type Lot, type Page } from '../../lib/format'
import { LotCard } from './LotCard'

export function ExploreLotsPage({ lots, onLot }: { lots: Lot[]; onLot: (lot: Lot) => void }) {
  return (
    <div className="grid gap-5">
      <PageTitle title="Explorar lotes" subtitle="Unidades disponibles para oferta." />
      {lots.length ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {lots.map(lot => (
            <LotCard key={lot.id} lot={lot} onClick={() => onLot(lot)} />
          ))}
        </div>
      ) : (
        <Card className="p-8 text-center text-xs text-slate-500">Sin lotes disponibles.</Card>
      )}
    </div>
  )
}

export function AwardsPage({ notify }: { notify: (message: string) => void }) {
  const q = useQuery({
    queryKey: ['awards'],
    queryFn: () => request<Page<Record<string, unknown>>>('/awards?pageNumber=1&pageSize=50'),
  })

  const pay = async (id: string) => {
    try {
      const result = await request<{ id: string }>(`/awards/${id}/payments`, {
        method: 'POST',
        idempotent: true,
      })
      notify(`Pago iniciado: ${result.id}`)
      await q.refetch()
    } catch (e) {
      notify(e instanceof Error ? e.message : 'No se pudo iniciar el pago')
    }
  }

  const rows = q.data?.entities ?? []

  return (
    <div className="grid gap-5">
      <PageTitle title="Mis adjudicaciones" subtitle="Adjudicaciones y pagos pendientes." />
      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Lote</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Precio martillo</TableHead>
              <TableHead className="text-right">Total comprador</TableHead>
              <TableHead className="text-right">Acción</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((raw, i) => {
              const a = raw as {
                id?: string
                lotId?: string
                status?: string
                hammerPrice?: number
                buyerTotal?: number
              }
              return (
                <TableRow key={a.id ?? i}>
                  <TableCell className="font-mono text-slate-900">{a.lotId}</TableCell>
                  <TableCell>
                    <Badge>{statusLabel(a.status)}</Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {money(a.hammerPrice)}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {money(a.buyerTotal)}
                  </TableCell>
                  <TableCell className="text-right">
                    {a.status === 'PENDIENTE_PAGO' && (
                      <Button size="sm" onClick={() => void pay(a.id ?? '')}>
                        Pagar ahora
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              )
            })}
            {!rows.length && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={5} className="py-8 text-center text-xs text-slate-500">
                  Sin adjudicaciones registradas.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  )
}

