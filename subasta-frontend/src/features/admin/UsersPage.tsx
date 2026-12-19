import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { request } from '../../api/client'
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageTitle,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui'
import { statusLabel, type Page } from '../../lib/format'

export function UsersPage({ notify }: { notify: (message: string) => void }) {
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: ['users'],
    queryFn: () =>
      request<Page<{ id: string; email: string; role: string; status: string; active: boolean }>>(
        '/users?pageNumber=1&pageSize=50',
      ),
  })
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('MODERADOR')
  const [password, setPassword] = useState('')

  const create = useMutation({
    mutationFn: () => request('/users/staff', { method: 'POST', body: { email, password, role } }),
    onSuccess: () => {
      notify('Usuario interno creado.')
      setEmail('')
      setPassword('')
      void qc.invalidateQueries({ queryKey: ['users'] })
    },
    onError: e => notify(e.message),
  })

  const users = q.data?.entities ?? []

  return (
    <div className="grid gap-4">
      <PageTitle title="Gestión de staff" subtitle="Administración de perfiles y niveles de acceso." />
      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">Crear usuario interno</h2>
          <p className="text-xs text-slate-500">Contraseña mínima de 12 caracteres.</p>
        </div>

        <div className="grid grid-cols-1 items-end gap-3 border-b border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-[1.2fr_1.2fr_1fr_auto]">
          <Field label="Correo" htmlFor="staff-email">
            <Input
              id="staff-email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
            />
          </Field>
          <Field label="Contraseña temporal" htmlFor="staff-pass">
            <Input
              id="staff-pass"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
          </Field>
          <Field label="Rol" htmlFor="staff-role">
            <Select id="staff-role" value={role} onChange={e => setRole(e.target.value)}>
              {['CONTROLER', 'MODERADOR', 'OPERADOR_SUBASTA', 'CONTADOR', 'RESGUARDO'].map(r => (
                <option key={r} value={r}>
                  {statusLabel(r)}
                </option>
              ))}
            </Select>
          </Field>
          <Button
            disabled={!z.email().safeParse(email).success || password.length < 12}
            onClick={() => create.mutate()}
          >
            Crear acceso
          </Button>
        </div>

        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Usuario</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map(u => (
              <TableRow key={u.id}>
                <TableCell className="font-medium text-slate-900">{u.email}</TableCell>
                <TableCell>{statusLabel(u.role)}</TableCell>
                <TableCell>
                  <Badge tone={u.active ? 'green' : 'red'}>{statusLabel(u.status)}</Badge>
                </TableCell>
              </TableRow>
            ))}
            {!users.length && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={3} className="py-8 text-center text-xs text-slate-500">
                  Sin usuarios registrados.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  )
}

