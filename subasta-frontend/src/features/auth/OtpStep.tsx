import { useRef } from 'react'
import { distributeOtpPaste } from '../../auth'
import { Button, Input } from '../../components/ui'

interface OtpStepProps {
  code: string
  cooldown: number
  error: string
  onChangeCode: (next: string) => void
  onVerify: () => void
  onResend: () => void
}

export function OtpStep({
  code,
  cooldown,
  error,
  onChangeCode,
  onVerify,
  onResend,
}: OtpStepProps) {
  const otpRefs = useRef<Array<HTMLInputElement | null>>([])

  return (
    <div id="verifyModal" className="grid gap-4 py-4" role="region" aria-labelledby="verify-title">
      <h3 id="verify-title" className="text-sm font-semibold text-slate-900">
        Verifica tu correo electrónico
      </h3>

      <div className="grid grid-cols-6 gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <Input
            key={i}
            aria-label={`Dígito ${i + 1}`}
            inputRef={el => {
              otpRefs.current[i] = el
            }}
            maxLength={1}
            inputMode="numeric"
            className="h-11 text-center font-mono text-lg tabular-nums"
            value={code[i] ?? ''}
            onChange={e => {
              const digit = e.target.value.replace(/\D/g, '').slice(-1)
              const next = code.padEnd(6, ' ').split('')
              next[i] = digit
              onChangeCode(next.join('').trimEnd())
              if (digit && i < 5) otpRefs.current[i + 1]?.focus()
            }}
            onKeyDown={e => {
              if (e.key === 'Backspace' && !code[i] && i > 0) {
                otpRefs.current[i - 1]?.focus()
              }
            }}
            onPaste={e => {
              e.preventDefault()
              const digits = distributeOtpPaste(e.clipboardData.getData('text'))
              onChangeCode(digits.join(''))
              otpRefs.current[Math.min(digits.length, 5)]?.focus()
            }}
          />
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {error}
        </div>
      )}

      <Button className="w-full" disabled={code.length !== 6} onClick={onVerify}>
        Verificar código
      </Button>

      <button
        type="button"
        className="mx-auto text-xs font-semibold text-blue-900 hover:underline disabled:cursor-default disabled:text-slate-400 disabled:no-underline"
        disabled={cooldown > 0}
        onClick={onResend}
      >
        {cooldown ? `Reenviar código en ${cooldown}s` : 'Reenviar código'}
      </button>
    </div>
  )
}

