import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { HttpError, request } from '../../api/client'
import { clabeError, isValidClabe, isValidRfc } from '../../auth'
import { Badge, Button, Card, Field, Input, PageTitle, Select } from '../../components/ui'
import { statusLabel, TAX_REGIMES, type Onboarding } from '../../lib/format'

export function SellerUpgradePortal({ notify }: { notify: (message: string) => void }) {
  const qc = useQueryClient()
  const buyer = useQuery({
    queryKey: ['onboarding'],
    queryFn: () => request<Onboarding>('/onboarding/me'),
  })
  const seller = useQuery({
    queryKey: ['seller-profile'],
    queryFn: () => request<Onboarding>('/onboarding/me/seller'),
    retry: false,
  })

  const [rfc, setRfc] = useState('')
  const [clabe, setClabe] = useState('')
  const [regimenFiscal, setRegimenFiscal] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [tracking, setTracking] = useState('')
  const [proof, setProof] = useState<File | null>(null)
  const [error, setError] = useState<{
    message: string
    details?: { field?: string; constraint?: string }[]
  } | null>(null)

  useEffect(() => {
    if (buyer.data) setRfc(buyer.data.rfc)
  }, [buyer.data])

  const submit = async () => {
    setError(null)
    const body = new FormData()
    body.append('datos', new Blob([JSON.stringify({ rfc, clabe, regimenFiscal })], { type: 'application/json' }))
    files.forEach(file => body.append('files', file))
    try {
      await request('/onboarding/me/seller', { method: 'POST', body })
      notify('Solicitud de perfil vendedor enviada a revisión.')
      void qc.invalidateQueries({ queryKey: ['seller-profile'] })
    } catch (reason) {
      if (reason instanceof HttpError) setError(reason.payload)
      else setError({ message: reason instanceof Error ? reason.message : 'No se pudo enviar la solicitud.' })
    }
  }

  const sendDeposit = async () => {
    if (!proof) return
    setError(null)
    const body = new FormData()
    body.append('comprobante', proof)
    try {
      await request(`/onboarding/me/seller/guarantee-deposits?claveRastreo=${encodeURIComponent(tracking)}`, {
        method: 'POST',
        body,
      })
      notify('Comprobante enviado para conciliar el depósito vendedor.')
      void qc.invalidateQueries({ queryKey: ['seller-profile'] })
    } catch (reason) {
      if (reason instanceof HttpError) setError(reason.payload)
      else setError({ message: reason instanceof Error ? reason.message : 'No se pudo enviar el comprobante.' })
    }
  }

  const app = seller.data

  return (
    <div className="grid gap-5">
      <PageTitle
        title="Activar perfil de vendedor"
        subtitle="Tu cuenta de comprador se conserva. Completa los requisitos de vendedor para publicar unidades."
      />

      {error && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          <b className="block font-semibold">{error.message}</b>
          {error.details?.length ? (
            <ul className="mt-1 list-disc pl-4 text-[11px]">
              {error.details.map((detail, index) => (
                <li key={index}>{[detail.field, detail.constraint].filter(Boolean).join(' · ')}</li>
              ))}
            </ul>
          ) : null}
        </div>
      )}

      {!app && !seller.isLoading && (
        <Card className="grid gap-4 p-5">
          <div className="rounded-md border border-blue-200 bg-blue-50/70 p-3.5 text-xs">
            <b className="block text-blue-900">Datos base de la cuenta</b>
            <span className="mt-1 block text-slate-700">
              {buyer.data?.nombreCompleto} · <span className="font-mono">{buyer.data?.curp}</span> ·{' '}
              <span className="font-mono">{buyer.data?.folio}</span>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="RFC" htmlFor="seller-rfc">
              <Input
                id="seller-rfc"
                className="font-mono uppercase"
                value={rfc}
                maxLength={13}
                onChange={event => setRfc(event.target.value.toUpperCase())}
              />
            </Field>

            <Field
              label="CLABE para recibir pagos"
              htmlFor="seller-clabe"
              error={clabe ? clabeError(clabe) : undefined}
            >
              <Input
                id="seller-clabe"
                className="font-mono tabular-nums"
                inputMode="numeric"
                maxLength={18}
                value={clabe}
                onChange={event => setClabe(event.target.value.replace(/\D/g, ''))}
                placeholder="18 dígitos"
              />
              <small className="font-mono text-[10px] text-slate-500">{clabe.length}/18</small>
            </Field>

            <Field label="Régimen fiscal" htmlFor="seller-regime">
              <Select
                id="seller-regime"
                value={regimenFiscal}
                onChange={event => setRegimenFiscal(event.target.value)}
              >
                <option value="">Selecciona tu régimen</option>
                {TAX_REGIMES.map(([code, label]) => (
                  <option value={code} key={code}>
                    {code} · {label}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Documentos de soporte" htmlFor="seller-files">
              <Input
                id="seller-files"
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                multiple
                onChange={event => setFiles(Array.from(event.target.files ?? []))}
              />
              <small className="text-[11px] text-slate-500">
                {files.length
                  ? files.map(file => file.name).join(', ')
                  : 'PDF, JPG o PNG (máximo 10 MB c/u)'}
              </small>
            </Field>
          </div>

          <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <b>Depósito de garantía vendedor: $3,000 MXN</b>
            <p className="mt-0.5 text-[11px]">
              Se solicitará después de aprobar el expediente para activar el perfil.
            </p>
          </div>

          <Button
            disabled={!buyer.data || !isValidRfc(rfc) || !isValidClabe(clabe) || !regimenFiscal || !files.length}
            onClick={() => void submit()}
            className="w-fit"
          >
            Enviar solicitud de vendedor
          </Button>
        </Card>
      )}

      {seller.isLoading && <Card className="p-5 text-xs text-slate-500">Cargando estado del perfil vendedor…</Card>}

      {app && (
        <Card className="grid gap-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="font-mono text-[11px] font-semibold text-blue-900">
                PERFIL VENDEDOR · {app.folio}
              </span>
              <h2 className="mt-1 text-lg font-semibold text-slate-900">{app.nombreCompleto}</h2>
              <p className="mt-0.5 font-mono text-xs text-slate-500">
                RFC {app.rfc} · Régimen {app.regimenFiscal} · CLABE {app.clabe}
              </p>
            </div>
            <Badge tone={app.active ? 'green' : app.status === 'RECHAZADO' ? 'red' : 'amber'}>
              {statusLabel(app.status)}
            </Badge>
          </div>

          {app.active ? (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
              <b>Perfil vendedor activo</b>
              <p className="mt-0.5">Ya puedes registrar unidades.</p>
            </div>
          ) : ['APROBADO', 'VERIFICADO'].includes(app.status) ? (
            <>
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                <b className="block">Depósito de garantía pendiente · $3,000 MXN</b>
                <span className="mt-1 block font-mono text-[11px]">
                  Referencia SPEI: {app.depositReference} · CLABE destino: {app.clabeDestino ?? 'No configurada'}
                </span>
                {app.depositProofSubmitted && (
                  <strong className="mt-1 block">Comprobante recibido; pendiente de conciliación.</strong>
                )}
              </div>

              {!app.depositProofSubmitted && (
                <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
                  <Field label="Clave de rastreo SPEI" htmlFor="seller-tracking">
                    <Input
                      id="seller-tracking"
                      className="font-mono"
                      value={tracking}
                      onChange={event => setTracking(event.target.value)}
                    />
                  </Field>
                  <Field label="Comprobante de depósito" htmlFor="seller-proof">
                    <Input
                      id="seller-proof"
                      type="file"
                      accept="application/pdf,image/*"
                      onChange={event => setProof(event.target.files?.[0] ?? null)}
                    />
                  </Field>
                  <Button disabled={!tracking || !proof} onClick={() => void sendDeposit()}>
                    Enviar comprobante
                  </Button>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <b>Solicitud {statusLabel(app.status)}</b>
            </div>
          )}
        </Card>
      )}
    </div>
  )
}

