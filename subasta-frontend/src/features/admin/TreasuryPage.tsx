import { useQuery, useQueryClient } from '@tanstack/react-query'
import { request } from '../../api/client'
import {
  Badge,
  Button,
  Card,
  Input,
  PageTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui'
import { money, statusLabel, type Page } from '../../lib/format'

export function TreasuryPage({ notify }: { notify: (message: string) => void }) {
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: ['disbursements'],
    queryFn: () => request<Page<Record<string, unknown>>>('/treasury/disbursements?pageNumber=1&pageSize=50'),
  })
  const rows = q.data?.entities ?? []

  const upload = async (id: string, file: File) => {
    const d = new FormData()
    d.append('file', file)
    await request(`/treasury/disbursements/${id}/cfdi`, { method: 'POST', body: d })
    notify('CFDI recibido.')
    void qc.invalidateQueries({ queryKey: ['disbursements'] })
  }

  const release = async (id: string) => {
    await request(`/treasury/disbursements/${id}/release`, { method: 'POST', idempotent: true })
    notify('Dispersión liberada.')
    void qc.invalidateQueries({ queryKey: ['disbursements'] })
  }

  return (
    <div className="grid gap-5">
      <PageTitle
        title="Tesorería y dispersiones"
        subtitle="Control de CFDI, liberaciones y conciliación de pagos."
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          ['Pendientes CFDI', rows.filter(r => r.status === 'PENDIENTE_CFDI_VENDEDOR').length],
          ['Listas para dispersión', rows.filter(r => r.status === 'LISTA_PARA_DISPERSION').length],
          ['Liberadas', rows.filter(r => r.status === 'LIBERADA').length],
        ].map(([label, value]) => (
          <Card key={String(label)} className="p-4">
            <span className="text-xs font-medium text-slate-500">{label}</span>
            <b className="mt-1.5 block font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {value}
            </b>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">Dispersión de vendedores</h2>
        </div>

        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Adjudicación</TableHead>
              <TableHead className="text-right">Monto neto</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>CFDI</TableHead>
              <TableHead className="text-right">Operación</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((raw, i) => {
              const r = raw as { id?: string; awardId?: string; amount?: number; status?: string }
              return (
                <TableRow key={r.id ?? i}>
                  <TableCell className="font-mono text-slate-900">{r.awardId ?? r.id}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-slate-900">
                    {money(r.amount)}
                  </TableCell>
                  <TableCell>
                    <Badge tone={r.status === 'LIBERADA' ? 'green' : 'amber'}>
                      {statusLabel(r.status)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {r.status === 'PENDIENTE_CFDI_VENDEDOR' ? (
                      <Input
                        type="file"
                        accept="application/pdf,.xml"
                        className="h-8 max-w-[200px] text-xs"
                        onChange={e =>
                          e.target.files?.[0] &&
                          void upload(r.id ?? '', e.target.files[0]).catch(x => notify(x.message))
                        }
                      />
                    ) : (
                      <span className="text-xs text-slate-500">Recibido</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {r.status === 'LISTA_PARA_DISPERSION' && (
                      <Button
                        size="sm"
                        onClick={() => void release(r.id ?? '').catch(e => notify(e.message))}
                      >
                        Liberar
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              )
            })}
            {!rows.length && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={5} className="py-8 text-center text-xs text-slate-500">
                  Sin dispersiones en bandeja.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  )
}

