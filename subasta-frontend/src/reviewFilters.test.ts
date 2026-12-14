import { describe, expect, it } from 'vitest'
import { filterReviewApplications } from './reviewFilters'

const applications = [
  { folio: 'VND-0001', name: 'Ana López', email: 'ana@example.com', role: 'VENDEDOR', status: 'EN_REVISION' },
  { folio: 'CMP-0002', name: 'Luis Pérez', email: 'luis@example.com', role: 'COMPRADOR', status: 'ENVIADO' },
]

describe('review application filters', () => {
  it('filters by profile and status together', () => {
    expect(filterReviewApplications(applications, { role: 'VENDEDOR', status: 'EN_REVISION' })).toEqual([applications[0]])
    expect(filterReviewApplications(applications, { role: 'VENDEDOR', status: 'ENVIADO' })).toEqual([])
  })

  it('searches by folio, applicant, or email without case sensitivity', () => {
    expect(filterReviewApplications(applications, { search: 'lÓpEz' })).toEqual([applications[0]])
    expect(filterReviewApplications(applications, { search: 'cmp-0002' })).toEqual([applications[1]])
    expect(filterReviewApplications(applications, { search: 'example.com' })).toHaveLength(2)
  })

  it('shows all applications after filters are cleared', () => {
    expect(filterReviewApplications(applications, {})).toEqual(applications)
  })
})
