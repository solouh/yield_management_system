import { useCallback, useEffect, useState } from 'react'
import { ActivityScreen, ACTIVITY_PAGE_SIZE } from '../screens/ActivityScreen'
import { repository } from '../data/repository'
import { useAsync } from '../hooks/useAsync'
import { useNow } from '../useNow'

export function ActivityPage() {
  const now = useNow(60_000)
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [entityType, setEntityType] = useState('all')
  const [page, setPage] = useState(1)

  useEffect(() => {
    const timer = window.setTimeout(() => setAppliedSearch(search.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [search])

  const load = useCallback(
    () =>
      repository.searchAudit({
        search: appliedSearch || null,
        entityType: entityType === 'all' ? null : entityType,
        limit: ACTIVITY_PAGE_SIZE,
        offset: (page - 1) * ACTIVITY_PAGE_SIZE,
      }),
    [appliedSearch, entityType, page],
  )
  const state = useAsync(load, [load])

  function changeSearch(value: string) {
    setSearch(value)
    setPage(1)
  }

  function changeEntityType(value: string) {
    setEntityType(value)
    setPage(1)
  }

  return (
    <ActivityScreen
      data={state.data}
      entityType={entityType}
      error={state.error}
      loading={state.loading}
      now={now}
      onEntityTypeChange={changeEntityType}
      onPageChange={setPage}
      onRetry={state.reload}
      onSearchChange={changeSearch}
      page={page}
      search={search}
    />
  )
}
