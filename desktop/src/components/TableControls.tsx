import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react'

export const TABLE_PAGE_SIZE = 10

export function TableSearch({
  value,
  onChange,
  label,
  placeholder,
}: {
  value: string
  onChange: (value: string) => void
  label: string
  placeholder: string
}) {
  return (
    <div className="table-search">
      <Search size={14} aria-hidden="true" />
      <input
        aria-label={label}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        type="text"
        value={value}
      />
      {value ? (
        <button
          aria-label="Clear search"
          className="table-search__clear"
          onClick={() => onChange('')}
          type="button"
        >
          <X size={13} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  )
}

export function TablePagination({
  page,
  pageCount,
  total,
  pageSize,
  itemLabel,
  onPageChange,
}: {
  page: number
  pageCount: number
  total: number
  pageSize: number
  itemLabel: string
  onPageChange: (page: number) => void
}) {
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1
  const end = Math.min(page * pageSize, total)

  return (
    <div className="table-pagination">
      <span className="muted">
        Showing {start}–{end} of {total} {itemLabel}
      </span>
      <div className="table-pagination__buttons">
        <button
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          type="button"
        >
          <ChevronLeft size={14} aria-hidden="true" />
        </button>
        <span className="table-pagination__page">
          Page {page} of {pageCount}
        </span>
        <button
          aria-label="Next page"
          disabled={page >= pageCount}
          onClick={() => onPageChange(page + 1)}
          type="button"
        >
          <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
