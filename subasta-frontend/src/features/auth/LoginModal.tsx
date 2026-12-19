import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Gavel, X } from 'lucide-react'
import { HttpError, request, type Session } from '../../api/client'
import { Button, Field, Input } from '../../components/ui'

const loginSchema = z.object({
  identifier: z.email('Ingresa un correo válido'),
  password: z.string().min(1, 'Ingresa tu contraseña'),
})

type LoginValues = z.infer<typeof loginSchema>

interface LoginModalProps {
  onClose: () => void
  onSuccess: (session: Session) => void
  onRecover: () => void
  onOnboarding: () => void
}

export function LoginModal({ onClose, onSuccess, onRecover, onOnboarding }: LoginModalProps) {
  const form = useForm<LoginValues>({ resolver: zodResolver(loginSchema) })
  const [error, setError] = useState('')

  const mutation = useMutation({
    mutationFn: (values: LoginValues) =>
      request<Session>('/auth/tokens', {
        method: 'POST',
        authenticated: false,
        body: { grantType: 'password', ...values },
      }),
    onSuccess,
    onError: err => setError(err instanceof HttpError ? err.message : err.message),
  })

  return (
    <div
      className="fixed inset-0 z-50 flex bg-black/35"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-title"
        className="relative flex min-h-screen w-full max-w-md flex-col justify-between border-r border-[#e5e5ea] bg-white px-8 py-7 text-[#1d1d1f] shadow-xl"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="grid h-7 w-7 place-items-center rounded-md bg-[#1d1d1f] text-white">
              <Gavel className="h-3.5 w-3.5" />
            </div>
            <span className="text-xs font-semibold tracking-[0.16em] text-[#1d1d1f]">SUBASTA</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-md p-1.5 text-[#6e6e73] transition-colors duration-150 hover:bg-[#f5f5f7] hover:text-[#1d1d1f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="my-auto py-8">
          <h2 id="login-title" className="text-xl font-semibold tracking-tight text-[#1d1d1f]">
            Iniciar sesión
          </h2>
          <p className="mt-1 text-xs text-[#6e6e73]">Ingresa tu correo electrónico y contraseña.</p>

          <form onSubmit={form.handleSubmit(values => mutation.mutate(values))} className="mt-6 grid gap-3.5">
            <Field
              label="Correo electrónico"
              htmlFor="login-email"
              error={form.formState.errors.identifier?.message}
            >
              <Input
                id="login-email"
                type="email"
                autoComplete="username"
                placeholder="nombre@empresa.com"
                {...form.register('identifier')}
              />
            </Field>

            <Field
              label="Contraseña"
              htmlFor="login-password"
              error={form.formState.errors.password?.message}
            >
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="Tu contraseña"
                {...form.register('password')}
              />
            </Field>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={onRecover}
                className="text-xs font-medium text-[#0071e3] hover:underline"
              >
                ¿Olvidaste tu contraseña?
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {error}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={mutation.isPending}>
              {mutation.isPending ? 'Verificando…' : 'Iniciar sesión'}
            </Button>
          </form>

          <div className="my-5 flex items-center gap-3 text-[11px] text-slate-400">
            <span className="h-px flex-1 bg-slate-200" />
            <span>o</span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <p className="text-center text-xs text-[#6e6e73]">
            ¿Aún no tienes cuenta?{' '}
            <button
              type="button"
              onClick={onOnboarding}
              className="font-medium text-[#0071e3] hover:underline"
            >
              Solicitar acceso
            </button>
          </p>
        </div>

        <p className="text-center text-[11px] text-slate-400">
          © 2026 SUBASTA · Aviso de privacidad · Términos y condiciones
        </p>
      </div>
    </div>
  )
}

