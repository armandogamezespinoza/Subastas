import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Search, X } from 'lucide-react'
import { request } from '../../api/client'
import {
  Badge,
  Button,
  Card,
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
import { money, statusLabel, type DocumentMeta, type Page, type ReviewApp } from '../../lib/format'
import { filterReviewApplications } from '../../reviewFilters'
import { ReviewSheet, type ReviewDecision } from './ReviewSheet'

const EMPTY_REVIEW_DOCUMENTS: DocumentMeta[] = []

function statusTone(status: string): 'red' | 'green' | 'amber' {
  if (status === 'RECHAZADO') return 'red'
  if (status === 'ACTIVO') return 'green'
  return 'amber'
}

export function ReviewsPage({ notify }: { notify: (message: string) => void }) {
  const qc = useQueryClient()
  const [selected, setSelected] = useState<ReviewApp | null>(null)
  const [showFilters, setShowFilters] = useState(false)
  const [searchFilter, setSearchFilter] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [reasonAction, setReasonAction] = useState<'DEVOLVER' | 'RECHAZAR' | null>(null)
  const [reason, setReason] = useState('')
  const [feedback, setFeedback] = useState('')
  const [activeDocumentId, setActiveDocumentId] = useState<string | null>(null)

  const apps = useQuery({
    queryKey: ['reviews'],
    queryFn: () => request<Page<ReviewApp>>('/reviews/applications?pageNumber=1&pageSize=100'),
  })
  const details = useQuery({
    queryKey: ['review-application', selected?.id],
    queryFn: () => request<ReviewApp>(`/reviews/applications/${selected?.id}`),
    enabled: !!selected,
  })
  const kpis = useQuery({
    queryKey: ['review-kpis'],
    queryFn: () => request<{ pending: number; active: number; rejected: number }>('/reviews/kpis'),
  })

  const visibleApps = filterReviewApplications(apps.data?.entities ?? [], {
    search: searchFilter,
    role: roleFilter,
    status: statusFilter,
  })
  const documents = details.data?.documents ?? EMPTY_REVIEW_DOCUMENTS

  useEffect(() => {
    if (!documents.length) {
      setActiveDocumentId(null)
      return
    }
    if (!activeDocumentId || !documents.some(doc => doc.id === activeDocumentId)) {
      setActiveDocumentId(documents[0].id)
    }
  }, [documents, activeDocumentId])

  const clearModal = () => {
    setSelected(null)
    setReasonAction(null)
    setReason('')
    setFeedback('')
    setActiveDocumentId(null)
  }

  const decide = useMutation({
    mutationFn: ({
      id,
      version,
      decision,
      reason: decisionReason,
    }: {
      id: string
      version: number
      decision: ReviewDecision
      reason?: string
    }) =>
      request<ReviewApp>(`/reviews/applications/${id}/decision`, {
        method: 'PATCH',
        ifMatch: String(version),
        body: { decision, reason: decisionReason ?? null },
      }),
    onSuccess: (_data, variables) => {
      const message =
        variables.decision === 'DEVOLVER'
          ? 'La solicitud volvió al solicitante con el motivo registrado.'
          : variables.decision === 'RECHAZAR'
            ? 'El expediente fue rechazado y el motivo quedó registrado.'
            : 'El dictamen se guardó correctamente.'
      notify(message)
      clearModal()
      void qc.invalidateQueries({ queryKey: ['reviews'] })
      void qc.invalidateQueries({ queryKey: ['review-kpis'] })
    },
    onError: error =>
      setFeedback(error instanceof Error ? error.message : 'No se pudo guardar el dictamen. Intenta de nuevo.'),
  })

  const reconcile = useMutation({
    mutationFn: (id: string) =>
      request<ReviewApp>(`/reviews/applications/${id}/deposit-reconciliation`, { method: 'PATCH' }),
    onSuccess: () => {
      setFeedback('Depósito conciliado. El perfil quedó activo.')
      notify('Depósito conciliado y perfil activado.')
      void qc.invalidateQueries({ queryKey: ['review-application', selected?.id] })
      void qc.invalidateQueries({ queryKey: ['reviews'] })
      void qc.invalidateQueries({ queryKey: ['review-kpis'] })
    },
    onError: error =>
      setFeedback(error instanceof Error ? error.message : 'No se pudo conciliar el depósito.'),
  })

  const saveExpiration = useMutation({
    mutationFn: ({ id, expiration }: { id: string; expiration: string | null }) =>
      request<void>(`/reviews/documents/${id}/expiration`, { method: 'PATCH', body: { expiration } }),
    onSuccess: () => {
      setFeedback('La vigencia del documento se guardó.')
      void qc.invalidateQueries({ queryKey: ['review-application', selected?.id] })
    },
    onError: error =>
      setFeedback(error instanceof Error ? error.message : 'No se pudo guardar la vigencia.'),
  })

  const openReview = (app: ReviewApp) => {
    setSelected(app)
    setReasonAction(null)
    setReason('')
    setFeedback('')
    setActiveDocumentId(null)
  }

  const confirmReasonDecision = () => {
    if (!selected || !details.data || !reasonAction || !reason.trim()) return
    decide.mutate({
      id: selected.id,
      version: details.data.version,
      decision: reasonAction,
      reason: reason.trim(),
    })
  }

  const hasActiveFilters = Boolean(searchFilter.trim() || roleFilter || statusFilter)

  return (
    <div className="grid gap-5">
      <PageTitle
        title="Solicitudes KYC / KYB"
        subtitle="Revisión de expedientes, cotejo documental y dictamen."
      />

      {kpis.data && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            ['Pendientes', kpis.data.pending],
            ['Activos', kpis.data.active],
            ['Rechazados', kpis.data.rejected],
          ].map(([label, value]) => (
            <Card key={String(label)} className="p-4">
              <span className="text-xs font-medium text-slate-500">{label}</span>
              <b className="mt-1.5 block font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {value}
              </b>
            </Card>
          ))}
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Bandeja de revisión</h2>
            <p className="font-mono text-[11px] text-slate-500 tabular-nums">
              {visibleApps.length} expedientes
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            aria-expanded={showFilters}
            onClick={() => setShowFilters(open => !open)}
          >
            <Search className="h-3.5 w-3.5" />
            {showFilters ? 'Ocultar filtros' : 'Filtrar'}
          </Button>
        </div>

        {showFilters && (
          <div className="grid grid-cols-1 gap-2.5 border-b border-slate-200 bg-slate-50/70 px-4 py-3 sm:grid-cols-[1.4fr_1fr_1fr_auto]">
            <Input
              aria-label="Buscar por folio o solicitante"
              placeholder="Buscar por folio o solicitante"
              value={searchFilter}
              onChange={event => setSearchFilter(event.target.value)}
            />
            <Select
              aria-label="Filtrar por perfil"
              value={roleFilter}
              onChange={event => setRoleFilter(event.target.value)}
            >
              <option value="">Todos los perfiles</option>
              <option value="COMPRADOR">Comprador</option>
              <option value="VENDEDOR">Vendedor</option>
            </Select>
            <Select
              aria-label="Filtrar por estado"
              value={statusFilter}
              onChange={event => setStatusFilter(event.target.value)}
            >
              <option value="">Todos los estados</option>
              <option value="ENVIADO">Enviado</option>
              <option value="EN_REVISION">En revisión</option>
              <option value="DEVUELTO_DATOS_FALTANTES">Correcciones solicitadas</option>
              <option value="APROBADO">Aprobado</option>
              <option value="VERIFICADO">Verificado</option>
              <option value="ACTIVO">Activo</option>
              <option value="RECHAZADO">Rechazado</option>
            </Select>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchFilter('')
                setRoleFilter('')
                setStatusFilter('')
              }}
            >
              Limpiar
            </Button>
          </div>
        )}

        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 bg-white px-4 py-2 text-[11px]">
            {searchFilter.trim() && (
              <button
                type="button"
                onClick={() => setSearchFilter('')}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700 hover:bg-slate-200"
              >
                Búsqueda: {searchFilter.trim()}
                <X className="h-3 w-3" />
              </button>
            )}
            {roleFilter && (
              <button
                type="button"
                onClick={() => setRoleFilter('')}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700 hover:bg-slate-200"
              >
                Perfil: {statusLabel(roleFilter)}
                <X className="h-3 w-3" />
              </button>
            )}
            {statusFilter && (
              <button
                type="button"
                onClick={() => setStatusFilter('')}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700 hover:bg-slate-200"
              >
                Estado: {statusLabel(statusFilter)}
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        )}

        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Folio</TableHead>
              <TableHead>Solicitante</TableHead>
              <TableHead>Perfil</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Depósito</TableHead>
              <TableHead className="text-right">Acción</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleApps.map(app => (
              <TableRow
                key={app.id}
                className="cursor-pointer"
                onClick={() => openReview(app)}
              >
                <TableCell className="font-mono font-medium text-slate-900 tabular-nums">
                  {app.folio}
                </TableCell>
                <TableCell>
                  <span className="block font-medium text-slate-900">{app.name}</span>
                  {app.email && <span className="block text-[11px] text-slate-500">{app.email}</span>}
                </TableCell>
                <TableCell>{statusLabel(app.role)}</TableCell>
                <TableCell>
                  <Badge tone={statusTone(app.status)}>{statusLabel(app.status)}</Badge>
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums text-slate-900">
                  {app.depositAmount ? money(Number(app.depositAmount)) : '—'}
                </TableCell>
                <TableCell className="text-right">
                  <button
                    type="button"
                    onClick={event => {
                      event.stopPropagation()
                      openReview(app)
                    }}
                    className="font-medium text-[#0071e3] hover:underline"
                  >
                    Revisar
                  </button>
                </TableCell>
              </TableRow>
            ))}
            {!visibleApps.length && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={6} className="py-8 text-center text-xs text-slate-500">
                  Sin expedientes para mostrar.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <ReviewSheet
        selected={selected}
        details={details.data}
        isLoading={details.isLoading}
        error={details.error}
        documents={documents}
        activeDocumentId={activeDocumentId}
        feedback={feedback}
        reasonAction={reasonAction}
        reason={reason}
        decidePending={decide.isPending}
        reconcilePending={reconcile.isPending}
        savingDocId={saveExpiration.isPending ? (saveExpiration.variables?.id ?? null) : null}
        onClose={clearModal}
        onSelectDocument={id => {
          setFeedback('')
          setActiveDocumentId(id)
        }}
        onSaveExpiration={(id, expiration) => {
          setFeedback('')
          saveExpiration.mutate({ id, expiration })
        }}
        onReconcile={id => {
          setFeedback('')
          reconcile.mutate(id)
        }}
        onReasonAction={action => {
          setFeedback('')
          setReasonAction(action)
        }}
        onChangeReason={setReason}
        onConfirmReasonDecision={confirmReasonDecision}
        onApprove={() => {
          if (!selected || !details.data) return
          decide.mutate({
            id: selected.id,
            version: details.data.version,
            decision: details.data.role === 'COMPRADOR' ? 'VERIFICAR' : 'APROBAR',
          })
        }}
      />
    </div>
  )
}

