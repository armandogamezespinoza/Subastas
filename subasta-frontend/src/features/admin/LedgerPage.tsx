import { useQuery } from '@tanstack/react-query'
import { request } from '../../api/client'
import {
  Badge,
  Card,
  PageTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui'
import { money, type Page } from '../../lib/format'

export function LedgerPage() {
  const q = useQuery({
    queryKey: ['ledger'],
    queryFn: () => request<Page<Record<string, unknown>>>('/treasury/ledger?pageNumber=1&pageSize=50'),
  })
  const rows = q.data?.entities ?? []

  return (
    <div className="grid gap-5">
      <PageTitle title="Libro mayor" subtitle="Movimientos por cuenta y evento financiero." />
      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Fecha</TableHead>
              <TableHead>Cuenta</TableHead>
              <TableHead>Concepto</TableHead>
              <TableHead>Referencia</TableHead>
              <TableHead className="text-right">Monto</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((raw, i) => {
              const r = raw as Record<string, unknown>
              return (
                <TableRow key={String(r.id ?? i)}>
                  <TableCell className="font-mono text-slate-600">{String(r.createdAt ?? '—')}</TableCell>
                  <TableCell>
                    <Badge>{String(r.account ?? 'OPERATIVA')}</Badge>
                  </TableCell>
                  <TableCell>{String(r.eventType ?? r.concept ?? 'Movimiento')}</TableCell>
                  <TableCell className="font-mono text-slate-700">{String(r.awardId ?? '—')}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-slate-900">
                    {money(Number(r.amount ?? 0))}
                  </TableCell>
                </TableRow>
              )
            })}
            {!rows.length && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={5} className="py-8 text-center text-xs text-slate-500">
                  Sin movimientos registrados.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  )
}

