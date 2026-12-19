import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FileCheck2 } from 'lucide-react'
import { download, request } from '../../api/client'
import {
  Badge,
  Button,
  Card,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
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
import { statusLabel, type DocumentMeta, type Page } from '../../lib/format'

const PHOTO_SLOTS = [
  'FRENTE',
  'TRASERA',
  'COSTADO_IZQ',
  'COSTADO_DER',
  'INTERIOR_DEL',
  'INTERIOR_TRAS',
  'TABLERO',
  'MOTOR',
  'BATERIA',
  'LLANTA_1',
  'LLANTA_2',
  'LLANTA_3',
  'LLANTA_4',
  'NUMERO_SERIE',
]

const PHOTO_LABELS = [
  'Frontal',
  'Trasera',
  'Lateral izq.',
  'Lateral der.',
  'Frontal ¾ izq.',
  'Frontal ¾ der.',
  'Trasera ¾ izq.',
  'Trasera ¾ der.',
  'Interior frontal',
  'Interior trasero',
  'Tablero / odómetro',
  'Motor',
  'VIN visible',
  'Daños / detalles',
]

export function UnitsPage({ role, notify }: { role: string; notify: (message: string) => void }) {
  const qc = useQueryClient()
  const [vin, setVin] = useState('')
  const [description, setDescription] = useState('')
  const [unit, setUnit] = useState('')

  const q = useQuery({
    queryKey: ['vehicles'],
    queryFn: () =>
      request<Page<Record<string, unknown>>>(
        `${role === 'VENDEDOR' ? '/vehicles' : '/reviews/units'}?pageNumber=1&pageSize=50`,
      ),
  })
  const reviewDetail = useQuery({
    queryKey: ['review-unit', unit],
    queryFn: () => request<{ documents: DocumentMeta[] }>(`/reviews/units/${unit}`),
    enabled: !!unit && role !== 'VENDEDOR',
  })
  const catalogs = useQuery({
    queryKey: ['catalogs'],
    queryFn: () => request<Page<string>>('/catalogs/vehicles?pageNumber=1&pageSize=50'),
  })

  const create = useMutation({
    mutationFn: () => request('/vehicles', { method: 'POST', body: { vin, description } }),
    onSuccess: () => {
      notify('Unidad creada como borrador.')
      setVin('')
      setDescription('')
      void qc.invalidateQueries({ queryKey: ['vehicles'] })
    },
    onError: e => notify(e.message),
  })

  const act = async (path: string, method: string, body?: unknown) => {
    try {
      await request(path, { method, body })
      notify('Cambios guardados.')
      void qc.invalidateQueries({ queryKey: ['vehicles'] })
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Error')
    }
  }

  const records = q.data?.entities ?? []

  return (
    <div className="grid gap-5">
      <PageTitle
        title={role === 'VENDEDOR' ? 'Gestión de unidades' : 'Revisión de unidades'}
        subtitle="Inventario, documentos y material fotográfico obligatorio."
      />

      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">
            {role === 'VENDEDOR' ? 'Registrar una unidad' : 'Unidades en revisión'}
          </h2>
        </div>

        {role === 'VENDEDOR' && (
          <div className="grid grid-cols-1 items-end gap-3 border-b border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-[1.1fr_1.4fr_1fr_auto]">
            <Field label="VIN (17 caracteres)" htmlFor="unit-vin">
              <Input
                id="unit-vin"
                className="font-mono uppercase"
                maxLength={17}
                value={vin}
                onChange={e => setVin(e.target.value.toUpperCase())}
                placeholder="1HGBH41JXMN109186"
              />
            </Field>
            <Field label="Descripción" htmlFor="unit-desc">
              <Input
                id="unit-desc"
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Marca, modelo, año y condiciones"
              />
            </Field>
            <Field label="Categoría" htmlFor="unit-cat">
              <Select id="unit-cat">
                <option value="">Selecciona</option>
                {catalogs.data?.entities.map(c => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            <Button disabled={vin.length !== 17 || !description} onClick={() => create.mutate()}>
              Crear borrador
            </Button>
          </div>
        )}

        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>VIN</TableHead>
              <TableHead>Descripción</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Fotos</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {records.map((raw, i) => {
              const v = raw as {
                id?: string
                vin?: string
                description?: string
                status?: string
                photos?: unknown[]
              }
              return (
                <TableRow key={v.id ?? i}>
                  <TableCell className="font-mono text-slate-900">{v.vin}</TableCell>
                  <TableCell>{v.description || '—'}</TableCell>
                  <TableCell>
                    <Badge tone={v.status === 'APROBADO' ? 'green' : v.status === 'RECHAZADO' ? 'red' : 'amber'}>
                      {statusLabel(v.status ?? 'BORRADOR')}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {v.photos?.length ?? 0} / 14
                  </TableCell>
                  <TableCell className="text-right">
                    {role === 'VENDEDOR' ? (
                      <button
                        type="button"
                        onClick={() => setUnit(v.id ?? '')}
                        className="font-semibold text-blue-900 hover:underline"
                      >
                        Completar expediente
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setUnit(v.id ?? '')}
                          className="font-semibold text-blue-900 hover:underline"
                        >
                          Ver documentos
                        </button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void act(`/reviews/units/${v.id}/decision`, 'PATCH', { approved: false })}
                        >
                          Devolver
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => void act(`/reviews/units/${v.id}/decision`, 'PATCH', { approved: true })}
                        >
                          Aprobar
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              )
            })}
            {!records.length && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={5} className="py-8 text-center text-xs text-slate-500">
                  Sin unidades registradas.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={!!unit} onOpenChange={open => { if (!open) setUnit('') }}>
        <DialogContent onClose={() => setUnit('')} ariaLabelledBy="unit-modal-title" className="max-w-3xl">
          <DialogHeader>
            <DialogTitle id="unit-modal-title">Documentos y fotografías</DialogTitle>
            <DialogDescription>Factura PDF y catorce fotografías obligatorias.</DialogDescription>
          </DialogHeader>

          {role === 'VENDEDOR' ? (
            <div className="grid gap-4">
              <Field label="Factura (PDF)" htmlFor="unit-invoice">
                <Input
                  id="unit-invoice"
                  type="file"
                  accept="application/pdf"
                  onChange={e => {
                    const f = e.target.files?.[0]
                    if (f) {
                      const d = new FormData()
                      d.append('file', f)
                      void act(`/vehicles/${unit}/invoice`, 'POST', d)
                    }
                  }}
                />
              </Field>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PHOTO_LABELS.map((label, i) => (
                  <label
                    key={label}
                    className="relative grid min-h-[84px] cursor-pointer content-start gap-1 rounded-md border border-dashed border-slate-300 bg-slate-50 p-2.5 text-slate-600 hover:border-blue-800"
                  >
                    <span className="font-mono text-[10px] font-semibold text-blue-900">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <b className="text-[11px] text-slate-800">{label}</b>
                    <small className="text-[10px] text-slate-400">Agregar foto</small>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={e => {
                        const f = e.target.files?.[0]
                        if (f) {
                          const d = new FormData()
                          d.append('file', f)
                          void act(`/vehicles/${unit}/photos/${PHOTO_SLOTS[i]}`, 'PUT', d)
                        }
                      }}
                    />
                  </label>
                ))}
              </div>

              <Button
                className="w-full"
                onClick={() => void act(`/vehicles/${unit}/submissions`, 'POST')}
              >
                Enviar a revisión
              </Button>
            </div>
          ) : (
            <div className="grid gap-2">
              <h3 className="text-xs font-semibold text-slate-900">Documentos de la unidad</h3>
              {reviewDetail.data?.documents.map(doc => (
                <div
                  key={doc.id}
                  className="flex items-center gap-2.5 rounded-md border border-slate-200 p-3 text-xs"
                >
                  <FileCheck2 className="h-4 w-4 shrink-0 text-blue-900" />
                  <div className="min-w-0 flex-1">
                    <b className="block truncate text-slate-900">{doc.nombreArchivo}</b>
                    <small className="block font-mono text-[11px] text-slate-500">
                      {doc.tipoDocumento} · SHA-256 {doc.sha256Hash.slice(0, 16)}…
                    </small>
                  </div>
                  <button
                    type="button"
                    className="font-semibold text-blue-900 hover:underline"
                    onClick={async () => {
                      try {
                        const blob = await download(`/reviews/documents/${doc.id}/content`)
                        const url = URL.createObjectURL(blob)
                        window.open(url, '_blank', 'noopener')
                        window.setTimeout(() => URL.revokeObjectURL(url), 60000)
                      } catch (err) {
                        notify(err instanceof Error ? err.message : 'No se pudo abrir el documento')
                      }
                    }}
                  >
                    Abrir visor
                  </button>
                </div>
              ))}
              {!reviewDetail.data?.documents.length && (
                <p className="py-4 text-xs text-slate-500">Sin documentos adjuntos.</p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

