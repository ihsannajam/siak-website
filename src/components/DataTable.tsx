import { useState, type ReactNode } from 'react'
import { Button, Pagination, Table } from '@heroui/react'
import { ArrowRotateLeft, FolderOpen, Magnifier, Plus, TriangleExclamation } from '@gravity-ui/icons'
import { SearchBox, SelectInput } from './ui'

export interface TableColumnDef {
  label: string
  align?: 'left' | 'right' | 'end'
  hideOnMobile?: boolean
  numeric?: boolean
}

export interface TableMeta {
  page: number
  totalPages: number
  total: number
  limit?: number
}

export interface DataTableProps<T extends object> {
  label: string
  columns: TableColumnDef[]
  rows: T[]
  renderRow: (row: T, index: number) => ReactNode[]
  getRowId?: (row: T, index: number) => string

  isLoading?: boolean
  isFetching?: boolean
  isError?: boolean
  errorTitle?: string
  errorMessage?: string
  onRetry?: () => void

  emptyText?: string
  emptyTitle?: string
  emptyDescription?: string
  emptyAction?: {
    label: string
    onPress: () => void
  }

  searchValue?: string
  onSearchChange?: (value: string) => void
  searchPlaceholder?: string
  clientSearch?: (row: T, query: string) => boolean

  filters?: ReactNode
  filterBar?: ReactNode
  hasActiveFilters?: boolean
  onResetFilters?: () => void
  resetLabel?: string
  onRefresh?: () => void
  headerContent?: ReactNode

  meta?: TableMeta
  page?: number
  limit?: number
  onPageChange?: (page: number) => void
  onLimitChange?: (limit: number) => void
  clientPaginate?: boolean
  entityLabel?: string
  pageSizeOptions?: number[]

  compact?: boolean
  className?: string
}

const DEFAULT_PAGE_SIZES = [10, 20, 50]

function buildPageList(current: number, total: number): (number | 'gap')[] {
  const wanted = [...new Set([1, total, current - 1, current, current + 1])]
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b)
  const out: (number | 'gap')[] = []
  wanted.forEach((p, i) => {
    if (i > 0 && p - wanted[i - 1] > 1) out.push('gap')
    out.push(p)
  })
  return out
}

function defaultGetRowId(row: object, index: number): string {
  if ('id' in row) {
    const idVal = (row as { id?: string | number | null }).id
    if (idVal !== undefined && idVal !== null && idVal !== '') {
      return String(idVal)
    }
  }
  return `row-${index}`
}

export function DataTable<T extends object>({
  label,
  columns,
  rows,
  renderRow,
  getRowId = defaultGetRowId,
  isLoading = false,
  isFetching = false,
  isError = false,
  errorTitle = 'Gagal memuat data',
  errorMessage = 'Terjadi kesalahan saat mengambil data.',
  onRetry,
  emptyText,
  emptyTitle,
  emptyDescription,
  emptyAction,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Cari data...',
  clientSearch,
  filters,
  filterBar,
  hasActiveFilters,
  onResetFilters,
  resetLabel = 'Reset filter',
  onRefresh,
  headerContent,
  meta,
  page,
  limit,
  onPageChange,
  onLimitChange,
  clientPaginate = false,
  entityLabel = 'data',
  pageSizeOptions = DEFAULT_PAGE_SIZES,
  compact = false,
  className = '',
}: DataTableProps<T>) {
  const [clientQuery, setClientQuery] = useState('')
  const [clientPage, setClientPage] = useState(1)
  const [clientLimit, setClientLimit] = useState(pageSizeOptions[0] ?? 10)

  const usesControlledSearch = typeof onSearchChange === 'function'
  const usesClientSearch = !usesControlledSearch && typeof clientSearch === 'function'
  const activeQuery = usesControlledSearch ? (searchValue ?? '') : clientQuery

  const filteredRows =
    usesClientSearch && clientQuery.trim()
      ? rows.filter((row) => clientSearch(row, clientQuery.trim().toLowerCase()))
      : rows

  const effectiveLimit =
    typeof limit === 'number' ? limit : (meta?.limit ?? clientLimit)
  const totalCount =
    meta && !usesClientSearch ? meta.total : filteredRows.length
  const totalPages =
    meta && !usesClientSearch
      ? Math.max(1, meta.totalPages)
      : Math.max(1, Math.ceil(totalCount / effectiveLimit))

  const rawPage =
    typeof page === 'number' && onPageChange
      ? page
      : meta && !usesClientSearch
        ? meta.page
        : clientPage
  const currentPage = Math.min(Math.max(1, rawPage), totalPages)

  const visibleRows =
    clientPaginate && (!meta || usesClientSearch)
      ? filteredRows.slice((currentPage - 1) * effectiveLimit, currentPage * effectiveLimit)
      : filteredRows

  const rangeStart = totalCount === 0 ? 0 : (currentPage - 1) * effectiveLimit + 1
  const rangeEnd = Math.min(currentPage * effectiveLimit, totalCount)

  const isFiltered = Boolean(hasActiveFilters || activeQuery.trim())
  const showSearch = usesControlledSearch || usesClientSearch
  const showLimitSelector = Boolean(onLimitChange || clientPaginate)
  const showToolbarRow1 = showSearch || Boolean(filters) || isFiltered || Boolean(onRefresh)

  function handleSearchChange(val: string) {
    if (usesControlledSearch) {
      onSearchChange(val)
      return
    }
    setClientQuery(val)
    setClientPage(1)
  }

  function handleReset() {
    if (onResetFilters) {
      onResetFilters()
    }
    if (!usesControlledSearch) {
      setClientQuery('')
      setClientPage(1)
    }
  }

  function handlePageChange(nextPage: number) {
    if (onPageChange) {
      onPageChange(nextPage)
      return
    }
    setClientPage(nextPage)
  }

  function handleLimitChange(nextLimit: number) {
    if (onLimitChange) {
      onLimitChange(nextLimit)
      return
    }
    setClientLimit(nextLimit)
    setClientPage(1)
  }

  function alignClass(i: number): string {
    const col = columns[i]
    const isRight = col?.align === 'right' || col?.align === 'end'
    return [
      'max-md:px-2.5',
      isRight ? 'text-right' : 'text-left',
      col?.numeric ? 'tabular-nums' : '',
      col?.hideOnMobile ? 'max-md:hidden' : '',
    ]
      .filter(Boolean)
      .join(' ')
  }

  const resolvedEmptyTitle = emptyTitle ?? emptyText ?? `Belum ada ${entityLabel}`
  const resolvedEmptyDesc = isFiltered
    ? 'Ubah kata kunci pencarian atau reset filter untuk melihat seluruh data.'
    : (emptyDescription ?? 'Data akan tampil di sini setelah tersedia.')

  const tableElement = (
    <Table variant="secondary" className="rounded-none">
      <Table.ScrollContainer className="siak-scroll">
        <Table.Content aria-label={label} aria-busy={isLoading}>
          <Table.Header>
            {columns.map((c, i) => (
              <Table.Column
                key={`col-${i}`}
                id={`col-${i}`}
                isRowHeader={i === 0}
                className={alignClass(i)}
              >
                {c.label}
              </Table.Column>
            ))}
          </Table.Header>
          <Table.Body
            renderEmptyState={() => {
              if (isError) {
                return (
                  <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-10 text-center">
                    <div className="flex size-12 items-center justify-center rounded-2xl bg-[#FEE2E2] text-[#991B1B]">
                      <TriangleExclamation className="size-5" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-[#3E2B14]">{errorTitle}</p>
                      <p className="text-xs text-[#6E5D49]">{errorMessage}</p>
                    </div>
                    {onRetry && (
                      <Button size="sm" variant="secondary" className="rounded-xl" onPress={onRetry}>
                        <ArrowRotateLeft aria-hidden="true" />
                        Coba lagi
                      </Button>
                    )}
                  </div>
                )
              }

              return (
                <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-10 text-center">
                  <div className="flex size-12 items-center justify-center rounded-2xl bg-[#FAF8F3] text-[#85725C]">
                    {isFiltered ? (
                      <Magnifier className="size-5" aria-hidden="true" />
                    ) : (
                      <FolderOpen className="size-5" aria-hidden="true" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-[#3E2B14]">
                      {isFiltered && activeQuery.trim()
                        ? `Tidak ada data yang cocok dengan "${activeQuery.trim()}"`
                        : resolvedEmptyTitle}
                    </p>
                    <p className="text-xs text-[#6E5D49]">{resolvedEmptyDesc}</p>
                  </div>
                  {isFiltered && (onResetFilters || usesClientSearch) ? (
                    <Button size="sm" variant="secondary" className="rounded-xl" onPress={handleReset}>
                      {resetLabel}
                    </Button>
                  ) : (
                    emptyAction && (
                      <Button size="sm" variant="primary" className="rounded-xl" onPress={emptyAction.onPress}>
                        <Plus aria-hidden="true" />
                        {emptyAction.label}
                      </Button>
                    )
                  )}
                </div>
              )
            }}
          >
            {isLoading && visibleRows.length === 0
              ? Array.from({ length: 5 }, (_, rowIdx) => (
                  <Table.Row key={`skeleton-${rowIdx}`} id={`skeleton-${rowIdx}`}>
                    {columns.map((col, cellIdx) => {
                      const isRight = col.align === 'right' || col.align === 'end'
                      const widthClass = isRight
                        ? 'ml-auto w-16'
                        : cellIdx === 0
                          ? 'w-36'
                          : 'w-24'
                      return (
                        <Table.Cell key={cellIdx} className={alignClass(cellIdx)}>
                          <div
                            className={`h-4 animate-pulse rounded bg-[#F5F2EB] motion-reduce:animate-none ${widthClass}`}
                          />
                        </Table.Cell>
                      )
                    })}
                  </Table.Row>
                ))
              : isError
                ? []
                : visibleRows.map((row, rowIndex) => {
                    const rowId = getRowId(row, rowIndex)
                    const cells = renderRow(row, rowIndex)
                    return (
                      <Table.Row key={rowId} id={rowId}>
                        {columns.map((_, cellIdx) => (
                          <Table.Cell key={cellIdx} className={alignClass(cellIdx)}>
                            {cells[cellIdx] ?? '-'}
                          </Table.Cell>
                        ))}
                      </Table.Row>
                    )
                  })}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  )

  if (compact) {
    return (
      <div className={className}>
        {isLoading && <span className="sr-only" role="status">Memuat {label}...</span>}
        {tableElement}
      </div>
    )
  }

  return (
    <section
      className={`rounded-2xl border border-[#ECE6D8] bg-white p-4 shadow-[0_4px_20px_-4px_rgba(62,43,20,0.06)] sm:p-5 ${className}`.trim()}
    >
      {headerContent && (
        <div className="mb-4 border-b border-[#ECE6D8] pb-3.5">{headerContent}</div>
      )}

      {showToolbarRow1 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            {showSearch && (
              <SearchBox
                placeholder={searchPlaceholder}
                value={activeQuery}
                onChange={handleSearchChange}
              />
            )}
            {filters}
            {isFiltered && (onResetFilters || usesClientSearch) && (
              <Button size="sm" variant="secondary" className="rounded-xl" onPress={handleReset}>
                {resetLabel}
              </Button>
            )}
          </div>

          {onRefresh && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                isIconOnly
                size="sm"
                variant="outline"
                aria-label={`Muat ulang ${label}`}
                isDisabled={isFetching}
                className="min-h-9 min-w-9 rounded-xl"
                onPress={onRefresh}
              >
                <ArrowRotateLeft
                  aria-hidden="true"
                  className={isFetching ? 'animate-spin motion-reduce:animate-none' : ''}
                />
              </Button>
            </div>
          )}
        </div>
      )}

      {filterBar && (
        <div className="mt-3 rounded-xl border border-[#ECE6D8] bg-[#FAF8F3]/75 p-3">
          {filterBar}
        </div>
      )}

      <div className={`${showToolbarRow1 || filterBar ? 'mt-3' : ''} mb-3 flex flex-wrap items-center justify-between gap-2`}>
        <div className="flex items-center gap-2 text-xs font-medium tabular-nums text-[#6E5D49]">
          <span>
            Total <strong className="font-semibold text-[#3E2B14]">{totalCount}</strong> {entityLabel}
          </span>
          {isFetching && !isLoading && (
            <span className="text-[11px] font-semibold text-[#92400E]">Memperbarui...</span>
          )}
        </div>

        {showLimitSelector && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#6E5D49]">Tampilkan</span>
            <SelectInput
              ariaLabel="Jumlah baris per halaman"
              className="w-28"
              noEmpty
              value={String(effectiveLimit)}
              options={pageSizeOptions.map((n) => ({ value: String(n), label: `${n} baris` }))}
              onChange={(val) => handleLimitChange(Number(val) || pageSizeOptions[0] || 10)}
            />
          </div>
        )}
      </div>

      {isLoading && <span className="sr-only" role="status">Memuat {label}...</span>}

      {tableElement}

      {!isLoading && !isError && totalCount > 0 && (
        <div className="mt-4 flex flex-col gap-3 border-t border-[#ECE6D8] pt-3.5 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs tabular-nums text-[#6E5D49]">
            Menampilkan <strong className="font-semibold text-[#3E2B14]">{rangeStart}</strong>-
            <strong className="font-semibold text-[#3E2B14]">{rangeEnd}</strong> dari{' '}
            <strong className="font-semibold text-[#3E2B14]">{totalCount}</strong> {entityLabel}
          </span>

          {totalPages > 1 && (
            <Pagination size="sm" className="w-auto">
              <Pagination.Content>
                <Pagination.Item>
                  <Pagination.Previous
                    isDisabled={currentPage <= 1}
                    onPress={() => handlePageChange(currentPage - 1)}
                  >
                    <Pagination.PreviousIcon />
                    <span>Sebelumnya</span>
                  </Pagination.Previous>
                </Pagination.Item>
                {buildPageList(currentPage, totalPages).map((p, idx) => (
                  <Pagination.Item key={p === 'gap' ? `gap-${idx}` : p}>
                    {p === 'gap' ? (
                      <Pagination.Ellipsis />
                    ) : (
                      <Pagination.Link isActive={p === currentPage} onPress={() => handlePageChange(p)}>
                        {p}
                      </Pagination.Link>
                    )}
                  </Pagination.Item>
                ))}
                <Pagination.Item>
                  <Pagination.Next
                    isDisabled={currentPage >= totalPages}
                    onPress={() => handlePageChange(currentPage + 1)}
                  >
                    <span>Berikutnya</span>
                    <Pagination.NextIcon />
                  </Pagination.Next>
                </Pagination.Item>
              </Pagination.Content>
            </Pagination>
          )}
        </div>
      )}
    </section>
  )
}
