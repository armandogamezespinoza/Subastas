export function distributeOtpPaste(value: string): string[] {
  return value.replace(/\D/g, '').slice(0, 6).split('')
}

export type OnboardingField = 'email' | 'rfc' | 'curp' | 'clabe'
export function fieldFromOnboardingError(error: { message?: string; details?: { field?: string; constraint?: string }[] }): OnboardingField | null {
  const source = [error.message, ...(error.details ?? []).flatMap(detail => [detail.field, detail.constraint])].filter(Boolean).join(' ').toLowerCase()
  if (source.includes('rfc')) return 'rfc'
  if (source.includes('curp')) return 'curp'
  if (source.includes('clabe')) return 'clabe'
  if (source.includes('email') || source.includes('correo')) return 'email'
  return null
}

export function clabeError(value: string | undefined): string | undefined {
  if (!value) return undefined
  if (!/^\d{18}$/.test(value)) return 'CLABE de 18 dígitos'
  return hasValidClabeChecksum(value) ? undefined : 'Revisa el dígito verificador de la CLABE'
}

function validDate(yy: string, mm: string, dd: string): boolean {
  const month = Number(mm), day = Number(dd)
  if (month < 1 || month > 12 || day < 1 || day > 31) return false
  const date = new Date(2000, month - 1, day)
  return date.getMonth() === month - 1 && date.getDate() === day && yy.length === 2
}

export function isValidRfc(value: string): boolean {
  const match = /^([A-ZÑ&]{3,4})(\d{2})(\d{2})(\d{2})([A-Z0-9]{3})$/.exec(value)
  return !!match && validDate(match[2], match[3], match[4])
}

export function isValidCurp(value: string): boolean {
  const match = /^([A-Z][AEIOU][A-Z]{2})(\d{2})(\d{2})(\d{2})([HM])(AS|BC|BS|CC|CL|CM|CS|CH|DF|DG|GT|GR|HG|JC|MC|MN|MS|NT|NL|OC|PL|QT|QR|SP|SL|SR|TC|TS|TL|VZ|YN|ZS|NE)([B-DF-HJ-NP-TV-Z]{3})([A-Z0-9])(\d)$/.exec(value)
  return !!match && validDate(match[2], match[3], match[4])
}

export function hasValidClabeChecksum(value: string): boolean {
  if (!/^\d{18}$/.test(value)) return false
  const weights = [3, 7, 1]
  const sum = [...value.slice(0, 17)].reduce((total, digit, index) => {
    const product = Number(digit) * weights[index % 3]
    return total + product % 10
  }, 0)
  return (10 - sum % 10) % 10 === Number(value[17])
}

export function isValidClabe(value: string): boolean {
  return /^\d{18}$/.test(value) && hasValidClabeChecksum(value)
}

export function isValidPassword(value: string): boolean {
  return value.length >= 12 && /[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value) && /[^A-Za-z0-9]/.test(value)
}
