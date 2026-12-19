import { Check } from 'lucide-react'
import { cn } from '../../lib/utils'

export function PasswordChecklist({ value }: { value: string }) {
  const rules = [
    ['12+ caracteres', value.length >= 12],
    ['Una mayúscula', /[A-Z]/.test(value)],
    ['Una minúscula', /[a-z]/.test(value)],
    ['Un número', /\d/.test(value)],
    ['Un símbolo', /[^A-Za-z0-9]/.test(value)],
  ] as const

  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-1 pt-1 text-[11px] text-slate-500">
      {rules.map(([label, valid]) => (
        <li key={label} className={cn('flex items-center gap-1.5', valid && 'text-emerald-700 font-medium')}>
          <Check className={cn('h-3 w-3', valid ? 'text-emerald-600' : 'text-slate-400')} />
          {label}
        </li>
      ))}
    </ul>
  )
}

