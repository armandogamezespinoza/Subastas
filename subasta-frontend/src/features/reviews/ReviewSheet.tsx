import { Check } from 'lucide-react'
import {
  Badge,
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Textarea,
} from '../../components/ui'
import { money, statusLabel, type DocumentMeta, type ReviewApp } from '../../lib/format'
import { cn } from '../../lib/utils'
import { ReviewDocumentCard } from './ReviewDocumentCard'
import { ReviewDocumentViewer } from './ReviewDocumentViewer'

export type ReviewDecision = 'DEVOLVER' | 'RECHAZAR' | 'VERIFICAR' | 'APROBAR'

interface ReviewSheetProps {
  selected: ReviewApp | null
  details: ReviewApp | undefined
  isLoading: boolean
  error: unknown
  documents: DocumentMeta[]
  activeDocumentId: string | null
  feedback: string
  reasonAction: 'DEVOLVER' | 'RECHAZAR' | null
  reason: string
  decidePending: boolean
  reconcilePending: boolean
  savingDocId: string | null
  onClose: () => void
  onSelectDocument: (id: string) => void
  onSaveExpiration: (id: string, expiration: string | null) => void
  onReconcile: (id: string) => void
  onReasonAction: (action: 'DEVOLVER' | 'RECHAZAR' | null) => void
  onChangeReason: (reason: string) => void
  onConfirmReasonDecision: () => void
  onApprove: () => void
}

function statusTone(status: string): 'red' | 'green' | 'amber' {
  if (status === 'RECHAZADO') return 'red'
  if (status === 'ACTIVO') return 'green'
  return 'amber'
}

export function ReviewSheet({
  selected,
  details,
  isLoading,
  error,
  documents,
  activeDocumentId,
  feedback,
  reasonAction,
  reason,
  decidePending,
  reconcilePending,
  savingDocId,
  onClose,
  onSelectDocument,
  onSaveExpiration,
  onReconcile,
  onReasonAction,
  onChangeReason,
  onConfirmReasonDecision,
  onApprove,
}: ReviewSheetProps) {
  if (!selected) return null

  const activeDocument = documents.find(doc => doc.id === activeDocumentId) ?? null
  const canReview = !!details && ['ENVIADO', 'EN_REVISION', 'DEVUELTO_DATOS_FALTANTES'].includes(details.status)
  const hasDepositProof =
    details?.depositProofSubmitted ?? documents.some(doc => doc.tipoDocumento === 'COMPROBANTE_DEPOSITO')

  const depositState = !details
    ? 'Cargando…'
    : details.active
      ? 'Conciliado · perfil activo'
      : ['APROBADO', 'VERIFICADO'].includes(details.status)
        ? hasDepositProof
          ? 'Comprobante recibido · pendiente de conciliación'
          : 'Pendiente de comprobante'
        : details.depositReference
          ? 'Instrucciones de depósito emitidas'
          : 'Pendiente de dictamen'

  return (
    <Sheet open={!!selected} onOpenChange={open => { if (!open) onClose() }}>
      <SheetContent onClose={onClose} ariaLabelledBy="review-title">
        <SheetHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-900">
                EXPEDIENTE · {details?.folio ?? selected.folio}
              </span>
              <SheetTitle id="review-title" className="mt-1">
                {details?.name ?? selected.name}
              </SheetTitle>
              <SheetDescription>
                {details?.email ?? '—'} · {details?.role === 'VENDEDOR' ? 'Perfil vendedor' : 'Perfil comprador'} ·
                Versión <span className="font-mono">{details?.version ?? selected.version}</span>
              </SheetDescription>
            </div>
            <Badge tone={statusTone(details?.status ?? selected.status)}>
              {statusLabel(details?.status ?? selected.status)}
            </Badge>
          </div>
        </SheetHeader>

        {isLoading ? (
          <div className="py-8 text-xs text-slate-500">Cargando ficha y documentos…</div>
        ) : error ? (
          <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            {error instanceof Error ? error.message : 'No se pudo cargar el expediente.'}
          </div>
        ) : (
          details && (
            <>
              <section
                aria-label="Datos para cotejo"
                className="my-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4"
              >
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <small className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    CURP
                  </small>
                  <b className="mt-1 block break-all font-mono text-xs text-slate-900">{details.curp}</b>
                </div>
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <small className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    RFC
                  </small>
                  <b className="mt-1 block break-all font-mono text-xs text-slate-900">{details.rfc}</b>
                </div>
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <small className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    CLABE
                  </small>
                  <b className="mt-1 block break-all font-mono text-xs text-slate-900">
                    {details.clabe || 'No registrada'}
                  </b>
                </div>
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <small className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Depósito de garantía
                  </small>
                  <b className="mt-1 block font-mono text-xs text-slate-900 tabular-nums">
                    {details.depositAmount ? money(Number(details.depositAmount)) : 'Sin instrucciones'}
                  </b>
                  <span className="mt-0.5 block font-mono text-[11px] text-slate-500">
                    {details.depositReference ? `Ref. ${details.depositReference}` : 'Sin referencia'}
                  </span>
                  <span className="mt-0.5 block text-[11px] font-semibold text-blue-900">
                    {depositState}
                  </span>
                  {!details.active &&
                    hasDepositProof &&
                    ['APROBADO', 'VERIFICADO'].includes(details.status) && (
                      <Button
                        size="sm"
                        className="mt-2 w-full"
                        disabled={reconcilePending}
                        onClick={() => onReconcile(details.id)}
                      >
                        {reconcilePending ? 'Conciliando…' : 'Conciliar depósito'}
                      </Button>
                    )}
                </div>
              </section>

              <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-[0.85fr_1.15fr]">
                <section className="max-h-[460px] space-y-2 overflow-y-auto rounded-md border border-slate-200 bg-white p-3">
                  <div className="flex items-center justify-between pb-1">
                    <h3 className="text-xs font-semibold text-slate-900">Documentos</h3>
                    <span className="font-mono text-[11px] text-slate-500">
                      {documents.length} {documents.length === 1 ? 'archivo' : 'archivos'}
                    </span>
                  </div>
                  {documents.map(doc => (
                    <ReviewDocumentCard
                      key={doc.id}
                      doc={doc}
                      active={activeDocumentId === doc.id}
                      saving={savingDocId === doc.id}
                      onSelect={() => onSelectDocument(doc.id)}
                      onSave={expiration => onSaveExpiration(doc.id, expiration)}
                    />
                  ))}
                  {!documents.length && (
                    <div className="py-6 text-center text-xs text-slate-500">
                      Sin archivos adjuntos.
                    </div>
                  )}
                </section>

                <ReviewDocumentViewer
                  key={selected.id}
                  doc={activeDocument}
                  hasDocuments={documents.length > 0}
                />
              </div>
            </>
          )
        )}

        {feedback && (
          <div
            role="status"
            className={cn(
              'mt-3 rounded-md border px-3 py-2 text-xs',
              feedback.startsWith('No se pudo') || feedback.includes('HTTP')
                ? 'border-red-200 bg-red-50 text-red-700'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800',
            )}
          >
            {feedback}
          </div>
        )}

        {details && (
          <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4">
            {reasonAction ? (
              <div className="grid w-full gap-2">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                  <label htmlFor="review-reason">
                    {reasonAction === 'DEVOLVER' ? 'Motivo de subsanación' : 'Motivo de rechazo'}
                  </label>
                  <span className="text-[11px] text-red-700">Obligatorio</span>
                </div>
                <Textarea
                  id="review-reason"
                  maxLength={1000}
                  rows={3}
                  value={reason}
                  onChange={event => onChangeReason(event.target.value)}
                  placeholder={
                    reasonAction === 'DEVOLVER'
                      ? 'Indica qué documento o dato debe corregirse.'
                      : 'Explica por qué se rechaza el expediente.'
                  }
                />
                <div className="flex items-center justify-end gap-2">
                  <small className="mr-auto font-mono text-[11px] tabular-nums text-slate-500">
                    {reason.length}/1000
                  </small>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      onReasonAction(null)
                      onChangeReason('')
                    }}
                  >
                    Cancelar
                  </Button>
                  <Button
                    variant={reasonAction === 'RECHAZAR' ? 'danger' : 'primary'}
                    disabled={!reason.trim() || decidePending}
                    onClick={onConfirmReasonDecision}
                  >
                    {decidePending
                      ? 'Guardando…'
                      : reasonAction === 'DEVOLVER'
                        ? 'Confirmar subsanación'
                        : 'Confirmar rechazo'}
                  </Button>
                </div>
              </div>
            ) : (
              canReview && (
                <>
                  <Button variant="secondary" onClick={() => onReasonAction('DEVOLVER')}>
                    Solicitar subsanación
                  </Button>
                  <Button variant="danger" onClick={() => onReasonAction('RECHAZAR')}>
                    Rechazar
                  </Button>
                  <Button disabled={decidePending} onClick={onApprove}>
                    <Check className="h-3.5 w-3.5" />
                    {details.role === 'COMPRADOR' ? 'Verificar comprador' : 'Aprobar vendedor'}
                  </Button>
                </>
              )
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

