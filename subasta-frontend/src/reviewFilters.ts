export type ReviewFilterItem = { folio: string; name: string; email?: string | null; role: string; status: string }
export type ReviewFilters = { search?: string; role?: string; status?: string }

export function filterReviewApplications<T extends ReviewFilterItem>(applications: T[], filters: ReviewFilters): T[] {
  const search = filters.search?.trim().toLocaleLowerCase('es-MX') ?? ''
  return applications.filter(application => {
    const matchesSearch = !search || [application.folio, application.name, application.email ?? '']
      .some(value => value.toLocaleLowerCase('es-MX').includes(search))
    return matchesSearch && (!filters.role || application.role === filters.role)
      && (!filters.status || application.status === filters.status)
  })
}
