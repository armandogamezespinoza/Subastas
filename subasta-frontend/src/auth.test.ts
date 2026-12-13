import { describe, expect, it } from 'vitest'
import { clabeError, distributeOtpPaste, fieldFromOnboardingError, hasValidClabeChecksum, isValidClabe, isValidCurp, isValidPassword, isValidRfc } from './auth'

describe('auth form helpers', () => {
  it('distributes a pasted verification code across six digits', () => {
    expect(distributeOtpPaste('12 34-56')).toEqual(['1', '2', '3', '4', '5', '6'])
    expect(distributeOtpPaste('a12345678')).toEqual(['1', '2', '3', '4', '5', '6'])
  })

  it('validates RFC length and SAT format', () => {
    expect(isValidRfc('GODE561231GR8')).toBe(true)
    expect(isValidRfc('XAXX010101000')).toBe(true)
    expect(isValidRfc('ABC123')).toBe(false)
    expect(isValidRfc('GODE561332GR8')).toBe(false)
  })

  it('validates CURP length and RENAPO format', () => {
    expect(isValidCurp('GODE561231HDFRRN09')).toBe(true)
    expect(isValidCurp('GODE561332HDFRRN09')).toBe(false)
    expect(isValidCurp('GODE561231HDFRRN0')).toBe(false)
  })

  it('validates CLABE digits and the weighted check digit', () => {
    expect(hasValidClabeChecksum('032180000118359719')).toBe(true)
    expect(isValidClabe('032180000118359719')).toBe(true)
    expect(isValidClabe('032180000118359710')).toBe(false)
    expect(clabeError('12345678901234567')).toBe('CLABE de 18 dígitos')
    expect(clabeError('123456789012345678')).toBe('Revisa el dígito verificador de la CLABE')
    expect(clabeError('032180000118359719')).toBeUndefined()
  })

  it('requires all five password rules', () => {
    expect(isValidPassword('StrongPass123!')).toBe(true)
    expect(isValidPassword('short')).toBe(false)
    expect(isValidPassword('alllowercase123!')).toBe(false)
    expect(isValidPassword('NoNumberHere!!')).toBe(false)
    expect(isValidPassword('NoSymbol12345')).toBe(false)
    expect(isValidPassword('nouppercase123!')).toBe(false)
  })

  it('maps server validation errors to onboarding fields using details or message', () => {
    expect(fieldFromOnboardingError({ message: 'El RFC ya se encuentra registrado' })).toBe('rfc')
    expect(fieldFromOnboardingError({ message: 'Datos inválidos', details: [{ field: 'datos.curp' }] })).toBe('curp')
    expect(fieldFromOnboardingError({ message: 'CLABE inválida' })).toBe('clabe')
    expect(fieldFromOnboardingError({ message: 'El correo electrónico ya existe' })).toBe('email')
    expect(fieldFromOnboardingError({ message: 'Archivo inválido' })).toBeNull()
  })
})
