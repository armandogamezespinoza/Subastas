import { useEffect, useState, type ChangeEvent } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Check } from 'lucide-react'
import { HttpError, request, type ApiError } from '../../api/client'
import {
  clabeError,
  fieldFromOnboardingError,
  isValidClabe,
  isValidCurp,
  isValidRfc,
  type OnboardingField,
} from '../../auth'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Field,
  Input,
  Select,
} from '../../components/ui'
import { MEXICAN_LOCATIONS, TAX_REGIMES } from '../../lib/format'
import { cn } from '../../lib/utils'
import { DocumentDropzone } from '../onboarding/DocumentDropzone'
import { OtpStep } from './OtpStep'
import { PasswordChecklist } from './PasswordChecklist'

interface AuthFlowModalProps {
  mode: 'recover' | 'onboarding'
  onClose: () => void
  notify: (message: string) => void
}

export function AuthFlowModal({ mode, onClose, notify }: AuthFlowModalProps) {
  const [step, setStep] = useState(false)
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const [error, setError] = useState('')
  const [apiError, setApiError] = useState<ApiError | null>(null)
  const [serverField, setServerField] = useState<OnboardingField | null>(null)
  const [token, setToken] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [role, setRole] = useState<'COMPRADOR' | 'VENDEDOR'>('COMPRADOR')
  const [selectedState, setSelectedState] = useState('')

  const schema = z
    .object({
      email: z.email('Ingresa un correo válido'),
      password: z.string(),
      nombreCompleto: z.string(),
      rfc: z.string(),
      curp: z.string(),
      clabe: z.string(),
      regimenFiscal: z.string(),
      telefono: z.string(),
      estado: z.string(),
      ciudad: z.string(),
      codigoPostal: z.string(),
      colonia: z.string(),
      calle: z.string(),
    })
    .superRefine((v, ctx) => {
      if (mode === 'recover' && !token) return
      if (v.password.length < 12) {
        ctx.addIssue({ code: 'custom', path: ['password'], message: 'La contraseña debe tener al menos 12 caracteres' })
      }
      if (!/[A-Z]/.test(v.password)) {
        ctx.addIssue({ code: 'custom', path: ['password'], message: 'Agrega una mayúscula' })
      }
      if (!/[a-z]/.test(v.password)) {
        ctx.addIssue({ code: 'custom', path: ['password'], message: 'Agrega una minúscula' })
      }
      if (!/\d/.test(v.password)) {
        ctx.addIssue({ code: 'custom', path: ['password'], message: 'Agrega un número' })
      }
      if (!/[^A-Za-z0-9]/.test(v.password)) {
        ctx.addIssue({ code: 'custom', path: ['password'], message: 'Agrega un símbolo' })
      }
      if (mode !== 'onboarding') return
      if (v.nombreCompleto.trim().length < 3) {
        ctx.addIssue({ code: 'custom', path: ['nombreCompleto'], message: 'Escribe al menos 3 caracteres' })
      }
      if (v.nombreCompleto.length > 150) {
        ctx.addIssue({ code: 'custom', path: ['nombreCompleto'], message: 'Máximo 150 caracteres' })
      }
      for (const [field, label] of [
        ['telefono', 'Ingresa tu teléfono'],
        ['estado', 'Selecciona un estado'],
        ['ciudad', 'Selecciona una ciudad o municipio'],
        ['codigoPostal', 'Ingresa tu código postal'],
        ['colonia', 'Ingresa tu colonia'],
        ['calle', 'Ingresa tu calle'],
      ] as const) {
        if (!v[field].trim()) {
          ctx.addIssue({ code: 'custom', path: [field], message: label })
        }
      }
      if (!isValidRfc(v.rfc)) {
        ctx.addIssue({ code: 'custom', path: ['rfc'], message: 'Ingresa un RFC válido de 12 o 13 caracteres' })
      }
      if (!isValidCurp(v.curp)) {
        ctx.addIssue({ code: 'custom', path: ['curp'], message: 'Ingresa una CURP válida de 18 caracteres' })
      }
      if (role === 'VENDEDOR' && !v.clabe) {
        ctx.addIssue({ code: 'custom', path: ['clabe'], message: 'La CLABE es obligatoria para vendedores' })
      }
      if (v.clabe && !isValidClabe(v.clabe)) {
        ctx.addIssue({ code: 'custom', path: ['clabe'], message: clabeError(v.clabe) ?? 'CLABE inválida' })
      }
      if (role === 'VENDEDOR' && !['601', '603', '605', '606', '612', '626'].includes(v.regimenFiscal)) {
        ctx.addIssue({ code: 'custom', path: ['regimenFiscal'], message: 'Selecciona tu régimen fiscal' })
      }
    })

  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    mode: 'onChange',
    reValidateMode: 'onChange',
    defaultValues: {
      email: '',
      password: '',
      nombreCompleto: '',
      rfc: '',
      curp: '',
      clabe: '',
      regimenFiscal: '',
      telefono: '',
      estado: '',
      ciudad: '',
      codigoPostal: '',
      colonia: '',
      calle: '',
    },
  })

  const password = form.watch('password')
  const emailValue = form.watch('email')
  const filesReady = mode !== 'onboarding' || files.length > 0
  const readyToSendCode = form.formState.isValid && filesReady

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown(cooldown - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  const send = async () => {
    if (mode === 'onboarding' && !(await form.trigger())) return
    if (mode === 'onboarding' && !files.length) return
    try {
      setError('')
      setApiError(null)
      setServerField(null)
      await request('/auth/otp/send', {
        method: 'POST',
        authenticated: false,
        body: { email, proposito: mode === 'recover' ? 'RECUPERACION' : 'REGISTRO' },
      })
      setStep(true)
      setCooldown(60)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo enviar el código')
    }
  }

  const verify = async () => {
    try {
      const result = await request<{ verifiedEmailToken: string }>('/auth/otp/verify', {
        method: 'POST',
        authenticated: false,
        body: { email, code },
      })
      setToken(result.verifiedEmailToken)
      setStep(false)
      notify('Correo verificado correctamente.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Código incorrecto')
    }
  }

  const submit = form.handleSubmit(async values => {
    try {
      if (mode === 'recover') {
        await request('/auth/password-resets', {
          method: 'POST',
          authenticated: false,
          body: { verifiedEmailToken: token, newPassword: values.password },
        })
        notify('Contraseña actualizada.')
        onClose()
        return
      }
      if (!token) {
        setError('Verifica tu correo antes de enviar el registro.')
        return
      }
      const data = new FormData()
      data.append(
        'datos',
        new Blob(
          [
            JSON.stringify({
              email: values.email,
              password: values.password,
              nombreCompleto: values.nombreCompleto,
              rfc: values.rfc,
              curp: values.curp,
              clabe: values.clabe,
              regimenFiscal: values.regimenFiscal,
              verifiedEmailToken: token,
            }),
          ],
          { type: 'application/json' },
        ),
      )
      files.forEach(file => data.append('files', file))
      await request(role === 'COMPRADOR' ? '/onboarding/buyers' : '/onboarding/sellers', {
        method: 'POST',
        authenticated: false,
        body: data,
      })
      notify(role === 'COMPRADOR' ? 'Solicitud de comprador enviada.' : 'Solicitud de vendedor enviada.')
      onClose()
    } catch (e) {
      if (e instanceof HttpError) {
        setApiError(e.payload)
        setServerField(fieldFromOnboardingError(e.payload))
        setError(e.payload.message || 'No se pudo crear la solicitud.')
      } else {
        setError(e instanceof Error ? e.message : 'No se pudo completar la solicitud')
      }
    }
  })

  const registerText = (
    name: 'nombreCompleto' | 'rfc' | 'curp' | 'clabe' | 'telefono' | 'codigoPostal' | 'colonia' | 'calle',
  ) => ({
    ...form.register(name),
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      let value = event.target.value
      if (name === 'rfc' || name === 'curp') value = value.toUpperCase()
      if (name === 'clabe') value = value.replace(/\D/g, '')
      if (serverField === name) {
        setServerField(null)
        setApiError(null)
        setError('')
      }
      form.setValue(name, value, { shouldDirty: true, shouldValidate: true })
    },
  })

  const invalidClass = (field: OnboardingField) =>
    serverField === field ? 'border-red-600 bg-red-50/40 focus-visible:ring-red-600' : ''

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose() }}>
      <DialogContent
        onClose={onClose}
        ariaLabelledBy="flow-modal-title"
        className={cn(mode === 'onboarding' ? 'max-w-2xl' : 'max-w-md')}
      >
        <DialogHeader>
          <DialogTitle id="flow-modal-title">
            {step ? 'Verifica tu correo' : mode === 'recover' ? 'Recuperar contraseña' : 'Registro de cuenta'}
          </DialogTitle>
          <DialogDescription>
            {step
              ? `Ingresa el código de 6 dígitos enviado a ${email}`
              : mode === 'recover'
                ? 'Solicita un código de verificación para definir una nueva contraseña.'
                : 'Completa tus datos fiscales y adjunta tu documentación.'}
          </DialogDescription>
        </DialogHeader>

        {step ? (
          <OtpStep
            code={code}
            cooldown={cooldown}
            error={error}
            onChangeCode={setCode}
            onVerify={() => void verify()}
            onResend={() => void send()}
          />
        ) : (
          <form id="onboardingForm" onSubmit={submit} noValidate className="grid gap-3">
            <Field label="Correo electrónico" htmlFor="email" error={form.formState.errors.email?.message}>
              <Input
                id="email"
                type="email"
                required={mode === 'onboarding'}
                autoComplete="email"
                value={emailValue}
                placeholder="nombre@correo.com"
                aria-invalid={serverField === 'email'}
                className={invalidClass('email')}
                {...form.register('email')}
                onChange={e => {
                  if (serverField === 'email') {
                    setServerField(null)
                    setApiError(null)
                    setError('')
                  }
                  if (e.target.value !== emailValue) setToken('')
                  form.setValue('email', e.target.value, { shouldDirty: true, shouldValidate: true })
                  setEmail(e.target.value)
                }}
              />
            </Field>

            {mode === 'onboarding' && (
              <>
                <Field label="Tipo de cuenta" htmlFor="tipoCuenta">
                  <Select
                    id="tipoCuenta"
                    name="tipoCuenta"
                    value={role}
                    onChange={e => {
                      setRole(e.target.value as 'COMPRADOR' | 'VENDEDOR')
                      void form.trigger(['clabe', 'regimenFiscal'])
                    }}
                  >
                    <option value="COMPRADOR">Comprador · depósito de garantía $5,000</option>
                    <option value="VENDEDOR">Vendedor</option>
                  </Select>
                </Field>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field
                    label="Nombre o razón social"
                    htmlFor="nombreCompleto"
                    error={form.formState.errors.nombreCompleto?.message}
                  >
                    <Input
                      id="nombreCompleto"
                      required
                      {...registerText('nombreCompleto')}
                      maxLength={150}
                      placeholder="Nombre legal"
                    />
                  </Field>

                  <Field label="RFC" htmlFor="rfc" error={form.formState.errors.rfc?.message}>
                    <Input
                      id="rfc"
                      required
                      {...registerText('rfc')}
                      aria-invalid={serverField === 'rfc'}
                      className={cn('font-mono uppercase', invalidClass('rfc'))}
                      maxLength={13}
                      placeholder="RFC"
                    />
                    <span className="text-right font-mono text-[10px] tabular-nums text-slate-500">
                      {form.watch('rfc').length}/13
                    </span>
                  </Field>

                  <Field label="CURP" htmlFor="curp" error={form.formState.errors.curp?.message}>
                    <Input
                      id="curp"
                      required
                      {...registerText('curp')}
                      aria-invalid={serverField === 'curp'}
                      className={cn('font-mono uppercase', invalidClass('curp'))}
                      maxLength={18}
                      placeholder="18 caracteres"
                    />
                    <span className="text-right font-mono text-[10px] tabular-nums text-slate-500">
                      {form.watch('curp').length}/18
                    </span>
                  </Field>

                  <Field
                    label="CLABE"
                    htmlFor="clabe"
                    error={
                      form.formState.errors.clabe?.message ??
                      (role === 'VENDEDOR' && !form.watch('clabe')
                        ? 'La CLABE es obligatoria para vendedores'
                        : clabeError(form.watch('clabe')))
                    }
                  >
                    <Input
                      id="clabe"
                      required={role === 'VENDEDOR'}
                      aria-invalid={serverField === 'clabe'}
                      className={cn('font-mono tabular-nums', invalidClass('clabe'))}
                      {...registerText('clabe')}
                      maxLength={18}
                      inputMode="numeric"
                      placeholder="18 dígitos"
                    />
                    <span className="text-right font-mono text-[10px] tabular-nums text-slate-500">
                      {form.watch('clabe').length}/18
                    </span>
                  </Field>

                  {role === 'VENDEDOR' && (
                    <div className="sm:col-span-2">
                      <Field
                        label="Régimen fiscal"
                        htmlFor="regimenFiscal"
                        error={form.formState.errors.regimenFiscal?.message}
                      >
                        <Select id="regimenFiscal" {...form.register('regimenFiscal')}>
                          <option value="">Selecciona tu régimen fiscal</option>
                          {TAX_REGIMES.map(([value, label]) => (
                            <option key={value} value={value}>
                              {value} · {label}
                            </option>
                          ))}
                        </Select>
                      </Field>
                    </div>
                  )}
                </div>

                <DocumentDropzone files={files} onChange={setFiles} requiredError={files.length === 0} />

                <Field label="Teléfono" htmlFor="telefono" error={form.formState.errors.telefono?.message}>
                  <Input
                    id="telefono"
                    type="tel"
                    autoComplete="tel"
                    required
                    {...registerText('telefono')}
                    maxLength={20}
                    placeholder="10 dígitos"
                  />
                </Field>
              </>
            )}

            <Field label="Contraseña" htmlFor="password" error={form.formState.errors.password?.message}>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                required={mode === 'onboarding'}
                minLength={12}
                maxLength={128}
                {...form.register('password')}
              />
              <span className="text-right font-mono text-[10px] tabular-nums text-slate-500">
                {password.length} caracteres · mínimo 12
              </span>
              {mode === 'onboarding' && <PasswordChecklist value={password} />}
            </Field>

            {mode === 'onboarding' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Estado" htmlFor="estado" error={form.formState.errors.estado?.message}>
                  <Select
                    id="estado"
                    name="estado"
                    required
                    value={selectedState}
                    onChange={event => {
                      const value = event.target.value
                      setSelectedState(value)
                      form.setValue('estado', value, { shouldValidate: true })
                      form.setValue('ciudad', '', { shouldValidate: true })
                    }}
                  >
                    <option value="">Selecciona un estado</option>
                    {Object.keys(MEXICAN_LOCATIONS).map(state => (
                      <option key={state} value={state}>
                        {state}
                      </option>
                    ))}
                  </Select>
                </Field>

                <Field label="Ciudad" htmlFor="ciudad" error={form.formState.errors.ciudad?.message}>
                  <Select id="ciudad" required disabled={!selectedState} {...form.register('ciudad')}>
                    <option value="">Selecciona una ciudad o municipio</option>
                    {(MEXICAN_LOCATIONS[selectedState] ?? []).map(city => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </Select>
                </Field>

                <Field
                  label="Código postal"
                  htmlFor="codigoPostal"
                  error={form.formState.errors.codigoPostal?.message}
                >
                  <Input
                    id="codigoPostal"
                    required
                    list="cpList"
                    inputMode="numeric"
                    maxLength={5}
                    className="font-mono tabular-nums"
                    {...registerText('codigoPostal')}
                    placeholder="5 dígitos"
                  />
                  <datalist id="cpList">
                    <option value="01000" />
                    <option value="06000" />
                    <option value="44100" />
                    <option value="64000" />
                    <option value="80000" />
                  </datalist>
                </Field>

                <Field label="Colonia" htmlFor="colonia" error={form.formState.errors.colonia?.message}>
                  <Input id="colonia" required list="coloniaList" {...registerText('colonia')} />
                  <datalist id="coloniaList">
                    <option value="Centro" />
                    <option value="Del Valle" />
                    <option value="Industrial" />
                    <option value="Roma Norte" />
                  </datalist>
                </Field>

                <div className="sm:col-span-2">
                  <Field label="Calle" htmlFor="calle" error={form.formState.errors.calle?.message}>
                    <Input id="calle" required list="calleList" {...registerText('calle')} />
                    <datalist id="calleList">
                      <option value="Insurgentes" />
                      <option value="Reforma" />
                      <option value="Hidalgo" />
                    </datalist>
                  </Field>
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                <b className="block font-semibold">{error}</b>
                {apiError?.details?.length ? (
                  <ul className="mt-1 list-disc pl-4 text-[11px]">
                    {apiError.details.map((detail, index) => (
                      <li key={`${detail.field ?? 'detalle'}-${index}`}>
                        {[detail.field, detail.constraint].filter(Boolean).join(' · ')}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            )}

            {!token ? (
              <Button type="button" className="w-full" disabled={!readyToSendCode} onClick={() => void send()}>
                Enviar código de verificación
              </Button>
            ) : (
              <div className="grid gap-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <Check className="h-4 w-4" />
                  <span>Correo verificado</span>
                </div>
                <Button type="submit" className="w-full">
                  {mode === 'recover' ? 'Actualizar contraseña' : 'Enviar solicitud'}
                </Button>
              </div>
            )}
          </form>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-4 block w-full text-center text-xs font-semibold text-blue-900 hover:underline"
        >
          Volver a inicio de sesión
        </button>
      </DialogContent>
    </Dialog>
  )
}

