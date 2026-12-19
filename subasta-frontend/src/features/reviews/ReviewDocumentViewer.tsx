import { useEffect, useState } from 'react'
import { Download as DownloadIcon, ExternalLink, FileText, Minus, Plus } from 'lucide-react'
import { download } from '../../api/client'
import type { DocumentMeta } from '../../lib/format'
import { cleanDocumentName, humanDocumentType } from './ReviewDocumentCard'

interface ReviewDocumentViewerProps {
  doc: DocumentMeta | null
  hasDocuments: boolean
}

export function ReviewDocumentViewer({ doc, hasDocuments }: ReviewDocumentViewerProps) {
  const [url, setUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [zoom, setZoom] = useState(1)

  useEffect(() => {
    if (!doc) {
      setUrl(null)
      setError('')
      return
    }
    let cancelled = false
    let objectUrl: string | null = null
    setUrl(null)
    setError('')
    setLoading(true)
    setZoom(1)
    void download(`/reviews/documents/${doc.id}/content`)
      .then(blob => {
        objectUrl = URL.createObjectURL(blob)
        if (cancelled) URL.revokeObjectURL(objectUrl)
        else setUrl(objectUrl)
      })
      .catch(reason => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : 'No se pudo cargar el documento.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [doc?.id])

  const isPdf = doc?.nombreArchivo.toLowerCase().endsWith('.pdf')
  const isImage = !!doc?.nombreArchivo.toLowerCase().match(/\.(png|jpe?g)$/)

  return (
    <section
      aria-label="Vista previa del documento"
      className="flex min-h-[380px] min-w-0 flex-col overflow-hidden rounded-md border border-slate-200 bg-slate-100"
    >
      {doc ? (
        <>
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 py-2">
            <div className="min-w-0">
              <b className="block truncate text-xs font-semibold text-slate-900">
                {cleanDocumentName(doc.nombreArchivo)}
              </b>
              <span className="block text-[11px] text-slate-500">
                {humanDocumentType(doc.tipoDocumento)}
              </span>
            </div>
            {url && (
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  title="Reducir zoom"
                  aria-label="Reducir zoom"
                  onClick={() => setZoom(value => Math.max(0.6, value - 0.2))}
                  className="grid h-7 w-7 place-items-center rounded border border-slate-200 bg-white text-slate-700 hover:border-blue-400 hover:text-blue-900"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-10 text-center font-mono text-[11px] tabular-nums text-slate-600">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  title="Aumentar zoom"
                  aria-label="Aumentar zoom"
                  onClick={() => setZoom(value => Math.min(2.4, value + 0.2))}
                  className="grid h-7 w-7 place-items-center rounded border border-slate-200 bg-white text-slate-700 hover:border-blue-400 hover:text-blue-900"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Abrir en otra pestaña"
                  aria-label="Abrir en otra pestaña"
                  onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}
                  className="grid h-7 w-7 place-items-center rounded border border-slate-200 bg-white text-slate-700 hover:border-blue-400 hover:text-blue-900"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
                <a
                  title="Descargar documento"
                  aria-label="Descargar documento"
                  href={url}
                  download={cleanDocumentName(doc.nombreArchivo)}
                  className="grid h-7 w-7 place-items-center rounded border border-slate-200 bg-white text-slate-700 hover:border-blue-400 hover:text-blue-900"
                >
                  <DownloadIcon className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </div>

          <div className="flex flex-1 justify-center overflow-auto bg-slate-200/70 p-2">
            {loading && <div className="self-center text-xs text-slate-600">Cargando documento…</div>}
            {error && <div className="self-center text-xs font-medium text-red-700">{error}</div>}
            {url && isPdf && (
              <iframe
                title={cleanDocumentName(doc.nombreArchivo)}
                src={url}
                className="min-h-[340px] border-0 bg-white"
                style={{
                  transform: `scale(${zoom})`,
                  transformOrigin: 'top left',
                  width: `${100 / zoom}%`,
                  height: `${100 / zoom}%`,
                }}
              />
            )}
            {url && isImage && (
              <img
                src={url}
                alt={cleanDocumentName(doc.nombreArchivo)}
                className="h-auto max-w-full self-start object-contain"
                style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
              />
            )}
            {url && !isPdf && !isImage && (
              <div className="self-center text-xs text-slate-600">
                Formato no compatible con vista previa. Descarga el archivo para consultarlo.
              </div>
            )}
          </div>
        </>
      ) : hasDocuments ? (
        <div className="grid flex-1 place-items-center p-6 text-xs text-slate-500">
          Selecciona un documento para ver su contenido.
        </div>
      ) : (
        <div className="grid flex-1 place-items-center content-center gap-1.5 p-6 text-center text-xs text-slate-500">
          <FileText className="h-7 w-7 text-slate-400" />
          <b className="text-slate-700">Sin archivos adjuntos</b>
        </div>
      )}
    </section>
  )
}

