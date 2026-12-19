import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { request } from '../../api/client'
import { Badge, Button, Card, Field, Input, PageTitle } from '../../components/ui'
import { money, statusLabel, type Onboarding } from '../../lib/format'

export function OnboardingPortal({ notify }: { notify: (message: string) => void }) {
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: ['onboarding'],
    queryFn: () => request<Onboarding>('/onboarding/me'),
  })
  const [tracking, setTracking] = useState('')
  const [proof, setProof] = useState<File | null>(null)
  const app = q.data

  const sendDeposit = async () => {
    if (!proof) return
    const form = new FormData()
    form.append('comprobante', proof)
    try {
      await request(
        `/onboarding/me/guarantee-deposits?claveRastreo=${encodeURIComponent(tracking)}`,
        { method: 'POST', body: form },
      )
      notify('Comprobante enviado para conciliación.')
      void qc.invalidateQueries({ queryKey: ['onboarding'] })
    } catch (e) {
      notify(e instanceof Error ? e.message : 'No se pudo enviar el comprobante')
    }
  }

  return (
    <div className="grid gap-5">
      <PageTitle
        title="Mi solicitud"
        subtitle="Estatus de expediente y requisitos pendientes."
      />

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Expediente <span className="font-mono">{app?.folio ?? '—'}</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {app?.role === 'VENDEDOR' ? 'Perfil de vendedor' : 'Perfil de comprador'}
            </p>
          </div>
          <Badge tone={app?.active ? 'green' : app?.status === 'RECHAZADO' ? 'red' : 'amber'}>
            {statusLabel(app?.status ?? 'Cargando')}
          </Badge>
        </div>

        {app?.status === 'ENVIADO' && !app.active && (
          <div
            role="status"
            className="mt-4 rounded-md border border-blue-200 border-l-4 border-l-blue-800 bg-blue-50/70 p-4 text-xs text-slate-700"
          >
            <b className="block text-sm text-blue-900">Tu perfil aún no se encuentra activo</b>
            <p className="mt-1">
              El equipo de cumplimiento revisará tu expediente y notificará por correo los siguientes pasos.
            </p>
          </div>
        )}

        <div className="flex items-center gap-3 py-4">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-700">
            <Check className="h-4 w-4" />
          </div>
          <div>
            <b className="block text-xs text-slate-900">
              {app?.active
                ? 'Expediente activo'
                : app?.status === 'APROBADO' || app?.status === 'VERIFICADO'
                  ? 'Aprobación emitida'
                  : app?.status === 'DEVUELTO_DATOS_FALTANTES'
                    ? 'Se requieren correcciones'
                    : 'Solicitud en revisión'}
            </b>
            {app?.active && (
              <p className="text-xs text-slate-500">Tu cuenta puede participar en SUBASTA.</p>
            )}
          </div>
        </div>

        {app?.referenciaUnica && !app.active && (
          <div className="mb-4 grid grid-cols-1 gap-3 rounded-md border border-blue-200 bg-blue-50/60 p-4 sm:grid-cols-3">
            <div>
              <small className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Depósito de garantía
              </small>
              <b className="mt-1 block font-mono text-sm text-blue-900 tabular-nums">
                {money(app.montoMxn ?? 0)}
              </b>
            </div>
            <div>
              <small className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Referencia única
              </small>
              <b className="mt-1 block font-mono text-sm text-blue-900">{app.referenciaUnica}</b>
            </div>
            <div>
              <small className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                CLABE SPEI
              </small>
              <b className="mt-1 block font-mono text-sm text-blue-900">
                {app.clabeDestino ?? 'No configurada'}
              </b>
            </div>

            <Field label="Clave de rastreo SPEI" htmlFor="buyer-tracking">
              <Input
                id="buyer-tracking"
                className="font-mono"
                value={tracking}
                onChange={e => setTracking(e.target.value)}
              />
            </Field>

            <Field label="Comprobante" htmlFor="buyer-proof">
              <Input
                id="buyer-proof"
                type="file"
                accept="application/pdf,image/*"
                onChange={e => setProof(e.target.files?.[0] ?? null)}
              />
            </Field>

            <div className="flex items-end">
              <Button disabled={!tracking || !proof} onClick={() => void sendDeposit()} className="w-full">
                Enviar a conciliación
              </Button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 items-end gap-3 border-t border-slate-200 pt-4 sm:grid-cols-[1fr_1.5fr]">
          <div>
            <b className="block text-xs text-slate-800">Documentación complementaria</b>
            <small className="text-[11px] text-slate-500">PDF, JPG o PNG · máximo 10 MB</small>
          </div>
          <Input
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            onChange={e => {
              const f = e.target.files?.[0]
              if (!f) return
              if (f.size > 10 * 1024 * 1024) {
                notify('El archivo excede 10 MB.')
                return
              }
              const data = new FormData()
              data.append('file', f)
              void request('/onboarding/me/documents', { method: 'POST', body: data })
                .then(() => {
                  notify('Documento cargado.')
                  void qc.invalidateQueries({ queryKey: ['onboarding'] })
                })
                .catch(err => notify(err.message))
            }}
          />
        </div>
      </Card>
    </div>
  )
}

