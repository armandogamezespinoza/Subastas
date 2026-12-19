import { useEffect, useState, type KeyboardEvent } from 'react'
import { FileCheck2 } from 'lucide-react'
import { Badge, Button } from '../../components/ui'
import type { DocumentMeta } from '../../lib/format'
import { cn } from '../../lib/utils'

const DOCUMENT_LABELS: Record<string, string> = {
  IDENTIFICACION: 'Identificación oficial',
  COMPROBANTE_DOMICILIO: 'Comprobante de domicilio',
  CONSTANCIA_FISCAL: 'Constancia fiscal',
  ESTADO_CUENTA: 'Estado de cuenta',
  COMPROBANTE_DEPOSITO: 'Comprobante de depósito',
  DOCUMENTO_KYC: 'Documento de identidad',
}

export function humanDocumentType(value: string): string {
  return (
    DOCUMENT_LABELS[value] ??
    value.replaceAll('_', ' ').toLowerCase().replace(/^./, letter => letter.toUpperCase())
  )
}

export function cleanDocumentName(value: string): string {
  return value.replace(/^.*[\\/]/, '').replace(/[_]+/g, ' ').trim()
}

interface ReviewDocumentCardProps {
  doc: DocumentMeta
  active: boolean
  saving: boolean
  onSelect: () => void
  onSave: (expiration: string | null) => void
}

export function ReviewDocumentCard({
  doc,
  active,
  saving,
  onSelect,
  onSave,
}: ReviewDocumentCardProps) {
  const [expiration, setExpiration] = useState(doc.fechaExpiracion ?? '')

  useEffect(() => {
    setExpiration(doc.fechaExpiracion ?? '')
  }, [doc.fechaExpiracion])

  const selectOnKeyboard = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onSelect()
    }
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={active}
      onClick={onSelect}
      onKeyDown={selectOnKeyboard}
      className={cn(
        'cursor-pointer rounded-md border border-slate-200 bg-white p-3 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-900',
        active && 'border-blue-700 ring-2 ring-blue-100',
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <FileCheck2 className="h-4 w-4 shrink-0 text-blue-800" />
        <div className="min-w-0 flex-1">
          <b className="block truncate text-xs font-semibold text-slate-900">
            {cleanDocumentName(doc.nombreArchivo)}
          </b>
          <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
            {humanDocumentType(doc.tipoDocumento)}
          </span>
        </div>
        <Badge tone={doc.fechaExpiracion ? 'amber' : 'green'}>
          {doc.fechaExpiracion ?? 'Sin expiración'}
        </Badge>
      </div>

      <div
        className="mt-2.5 flex items-center gap-2"
        onClick={event => event.stopPropagation()}
      >
        <label htmlFor={`expiration-${doc.id}`} className="text-[11px] font-medium text-slate-500">
          Vigencia
        </label>
        <input
          id={`expiration-${doc.id}`}
          type="date"
          value={expiration}
          onChange={event => setExpiration(event.target.value)}
          className="h-7 min-w-0 flex-1 rounded border border-slate-300 px-2 font-mono text-[11px] text-slate-700"
        />
        <Button
          size="sm"
          variant="secondary"
          className="h-7 px-2 text-[11px]"
          disabled={saving || expiration === (doc.fechaExpiracion ?? '')}
          onClick={() => onSave(expiration || null)}
        >
          {saving ? 'Guardando…' : 'Guardar'}
        </Button>
      </div>

      <details
        className="mt-2 text-[11px] text-slate-500"
        onClick={event => event.stopPropagation()}
      >
        <summary className="cursor-pointer select-none hover:text-slate-700">
          Ver huella SHA-256
        </summary>
        <code className="mt-1 block break-all font-mono text-[10px] text-slate-600">
          {doc.sha256Hash}
        </code>
      </details>
    </div>
  )
}

