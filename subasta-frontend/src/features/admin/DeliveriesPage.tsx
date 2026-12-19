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
import { statusLabel, type Page } from '../../lib/format'

export function DeliveriesPage({ notify }: { notify: (message: string) => void }) {
  const q = useQuery({
    queryKey: ['awards'],
    queryFn: () => request<Page<Record<string, unknown>>>('/awards?pageNumber=1&pageSize=50'),
  })

  const act = async (id: string, step: string) => {
    try {
      await request(`/deliveries/${id}/${step}`, { method: 'POST' })
      notify(step === 'check-in' ? 'Check-in registrado.' : 'Entrega confirmada.')
      void q.refetch()
    } catch (e) {
      notify(e instanceof Error ? e.message : 'No se pudo actualizar')
    }
  }

  const rows = q.data?.entities ?? []

  return (
    <div className="grid gap-5">
      <PageTitle
        title="Patio y entregas"
        subtitle="Ingreso, resguardo y entrega de unidades adjudicadas."
      />
      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Adjudicación</TableHead>
              <TableHead>Lote</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Checklist</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((raw, i) => {
              const a = raw as { id?: string; lotId?: string; status?: string }
              return (
                <TableRow key={a.id ?? i}>
                  <TableCell className="font-mono text-slate-900">{a.id}</TableCell>
                  <TableCell className="font-mono text-slate-700">{a.lotId}</TableCell>
                  <TableCell>
                    <Badge>{statusLabel(a.status)}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void act(a.id ?? '', 'check-in')}
                      >
                        Check-in
                      </Button>
                      <Button size="sm" onClick={() => void act(a.id ?? '', 'handover')}>
                        Handover
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
            {!rows.length && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={4} className="py-8 text-center text-xs text-slate-500">
                  Sin entregas registradas.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  )
}

