import { useRef, useState } from 'react'
import { FileText, UploadCloud, X } from 'lucide-react'
import { cn } from '../../lib/utils'

interface DocumentDropzoneProps {
  files: File[]
  onChange: (files: File[]) => void
  requiredError: boolean
}

export function DocumentDropzone({ files, onChange, requiredError }: DocumentDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')

  const addFiles = (selected: FileList | File[]) => {
    const valid: File[] = []
    const messages: string[] = []
    for (const file of Array.from(selected)) {
      const extension = file.name.split('.').pop()?.toLowerCase()
      if (!['pdf', 'jpg', 'jpeg', 'png'].includes(extension ?? '')) {
        messages.push(`${file.name}: formato no permitido`)
      } else if (file.size > 10 * 1024 * 1024) {
        messages.push(`${file.name}: supera 10 MB`)
      } else {
        valid.push(file)
      }
    }
    onChange([
      ...files,
      ...valid.filter(file => !files.some(existing => existing.name === file.name && existing.size === file.size)),
    ])
    setError(messages.join('. '))
  }

  const formatSize = (size: number) => `${(size / (1024 * 1024)).toFixed(2)} MB`

  return (
    <div className="grid min-w-0 gap-1.5">
      <span className="text-xs font-semibold text-slate-700">
        Documentos (PDF, JPG o PNG · máximo 10 MB cada uno)
      </span>

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={e => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={e => {
          e.preventDefault()
          setDragging(false)
          addFiles(e.dataTransfer.files)
        }}
        className={cn(
          'grid min-h-[96px] w-full place-items-center gap-1.5 rounded-md border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-600 transition-colors hover:border-blue-900 hover:bg-blue-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-900',
          dragging && 'border-blue-900 bg-blue-50/60',
        )}
      >
        <UploadCloud className="h-5 w-5 text-blue-900" />
        <span>Haz clic para seleccionar documentos o arrástralos aquí (PDF, JPG o PNG, máx. 10 MB c/u)</span>
      </button>

      <input
        ref={inputRef}
        className="sr-only"
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
        multiple
        onChange={e => {
          if (e.target.files) addFiles(e.target.files)
          e.target.value = ''
        }}
      />

      {error && <small className="text-[11px] font-medium text-red-600">{error}</small>}
      {requiredError && !error && (
        <small className="text-[11px] font-medium text-red-600">
          Selecciona al menos un documento para continuar.
        </small>
      )}

      {files.length > 0 && (
        <ul className="mt-1 grid min-w-0 gap-1.5">
          {files.map((file, index) => (
            <li
              key={`${file.name}-${file.size}-${index}`}
              className="flex min-w-0 items-center gap-2.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
            >
              <FileText className="h-4 w-4 shrink-0 text-blue-900" />
              <span className="min-w-0 flex-1">
                <b className="block truncate font-medium text-slate-800">{file.name}</b>
                <small className="text-[11px] font-mono text-slate-500">{formatSize(file.size)}</small>
              </span>
              <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                Listo
              </span>
              <button
                type="button"
                aria-label={`Eliminar ${file.name}`}
                onClick={() => onChange(files.filter((_, fileIndex) => fileIndex !== index))}
                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

