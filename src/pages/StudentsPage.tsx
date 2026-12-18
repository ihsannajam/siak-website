import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Avatar, Button, toast } from '@heroui/react'
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Eye,
  PencilToSquare,
  Plus,
  TrashBin,
} from '@gravity-ui/icons'
import { api, getErrorMessage } from '../lib/api'
import type { ApiResponse } from '../lib/types'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { DataTable, type TableColumnDef } from '../components/DataTable'
import { useAuth } from '../auth/AuthContext'
import {
  IconAction,
  PageHeader,
  RowActions,
  SelectInput,
  StatusChip,
  type ChipColor,
  type Option,
} from '../components/ui'
import {
  DOCUMENT_LABEL,
  GENDER_OPTIONS,
  STUDENT_STATUS_LABEL,
  STUDENT_STATUS_OPTIONS,
} from '../config/studentFields'

interface StudentClassAssignment {
  class?: { name?: string | null } | null
}

interface StudentDocumentProgress {
  uploaded: number
  required: number
  missing: string[]
}

interface StudentItem {
  id: string
  fullName: string
  nickname?: string | null
  photoUrl?: string | null
  nis?: string | null
  nisn?: string | null
  gender?: string | null
  educationProgram?: string | null
  status: string
  classAssignments?: StudentClassAssignment[]
  entryAcademicYear?: { name?: string | null } | null
  documentProgress?: StudentDocumentProgress
}

const STATUS_COLOR: Record<string, ChipColor> = {
  AKTIF: 'success',
  LULUS: 'info',
  PINDAH: 'warning',
  NONAKTIF: 'default',
  MENGUNDURKAN_DIRI: 'danger',
  DROP_OUT: 'danger',
}

const FILTER_OPTIONS: Option[] = [
  ...STUDENT_STATUS_OPTIONS.map((o) => (o.value === 'LULUS' ? { ...o, label: 'Lulus (Alumni)' } : o)),
  { value: 'DROP_OUT', label: 'Drop Out' },
]

const EMPTY_FILTERS = {
  status: '',
  classId: '',
  educationProgram: '',
  entryAcademicYearId: '',
  gender: '',
}

type StudentFilters = typeof EMPTY_FILTERS

function activeFilters(filters: StudentFilters) {
  return Object.fromEntries(Object.entries(filters).filter(([, value]) => value))
}

function StudentCell({ student }: { student: StudentItem }) {
  const initial = student.fullName.trim().charAt(0).toUpperCase() || 'S'
  return (
    <div className="flex items-center gap-2.5 md:min-w-44">
      <Avatar size="sm" className="shrink-0 bg-[#FEF3C7] text-[#3E2B14] max-sm:hidden">
        {student.photoUrl && <Avatar.Image src={student.photoUrl} alt={`Foto ${student.fullName}`} />}
        <Avatar.Fallback className="bg-[#FEF3C7] font-semibold text-[#3E2B14]">
          {initial}
        </Avatar.Fallback>
      </Avatar>
      <div className="min-w-0">
        <div className="font-semibold text-[#3E2B14]">{student.fullName}</div>
        {student.nickname && <div className="text-xs text-[#6E5D49]">{student.nickname}</div>}
      </div>
    </div>
  )
}

function DocumentProgress({ progress }: { progress?: StudentDocumentProgress }) {
  if (!progress) return <span className="text-muted">-</span>
  const complete = progress.uploaded >= progress.required
  const color: ChipColor = complete ? 'success' : progress.uploaded > 0 ? 'warning' : 'danger'
  const title = complete
    ? 'Dokumen lengkap'
    : `Belum ada: ${progress.missing.map((type) => DOCUMENT_LABEL[type] ?? type).join(', ')}`
  return (
    <span title={title} aria-label={`${progress.uploaded} dari ${progress.required} dokumen. ${title}`}>
      <StatusChip color={color}>
        <span className="tabular-nums">
          {progress.uploaded}/{progress.required}
        </span>
      </StatusChip>
    </span>
  )
}

export function StudentsPage() {
  const qc = useQueryClient()
  const { hasPermission } = useAuth()
  const navigate = useNavigate()
  const fileRef = useRef<HTMLInputElement>(null)

  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [filters, setFilters] = useState<StudentFilters>(EMPTY_FILTERS)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    if (searchInput === '') return
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const canCreate = hasPermission('students.create')
  const canUpdate = hasPermission('students.update')
  const canDelete = hasPermission('students.delete')

  const listQuery = useQuery({
    queryKey: ['students', page, limit, debouncedSearch, filters],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<StudentItem[]>>('/students', {
        params: { page, limit, search: debouncedSearch, ...activeFilters(filters) },
      })
      return data
    },
    placeholderData: (prev) => prev,
  })

  const filterOptions = useQuery({
    queryKey: ['students', 'filter-options'],
    queryFn: async () => {
      const { data } = await api.get<
        ApiResponse<{ classes: Option[]; academicYears: Option[]; programs: Option[] }>
      >('/students/filter-options')
      return data.data
    },
  })

  function handleSearchChange(value: string) {
    setSearchInput(value)
    if (value === '') {
      setDebouncedSearch('')
      setPage(1)
    }
  }

  function setFilter(name: keyof StudentFilters, value: string) {
    setFilters((prev) => ({ ...prev, [name]: value }))
    setPage(1)
  }

  function resetAllFilters() {
    setSearchInput('')
    setDebouncedSearch('')
    setFilters(EMPTY_FILTERS)
    setPage(1)
  }

  const activeFilterCount =
    (debouncedSearch ? 1 : 0) + Object.values(filters).filter(Boolean).length
  const hasFilters = activeFilterCount > 0

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/students/${id}`),
    onSuccess: () => {
      toast.success('Data siswa dihapus')
      setDeleteId(null)
      qc.invalidateQueries({ queryKey: ['students'] })
    },
    onError: (e) => toast.danger(getErrorMessage(e)),
  })

  const importMutation = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData()
      fd.append('file', file)
      const { data } = await api.post<ApiResponse<{ created: number; failed: number }>>(
        '/students/import',
        fd,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      )
      return data.data
    },
    onSuccess: (res) => {
      toast.success(`Import selesai: ${res.created} berhasil, ${res.failed} gagal`)
      qc.invalidateQueries({ queryKey: ['students'] })
    },
    onError: (e) => toast.danger(getErrorMessage(e)),
  })

  async function handleExport() {
    setExporting(true)
    try {
      const res = await api.get<Blob>('/students/export', {
        params: { search: debouncedSearch || undefined, ...activeFilters(filters) },
        responseType: 'blob',
      })
      const url = URL.createObjectURL(res.data)
      const a = document.createElement('a')
      a.href = url
      a.download = `data-siswa-${Date.now()}.xlsx`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      const body = (e as { response?: { data?: unknown } }).response?.data
      let message = 'Gagal export data siswa'
      if (body instanceof Blob) {
        try {
          message = JSON.parse(await body.text()).message || message
        } catch {
          /* Respons error bukan JSON valid. */
        }
      } else {
        message = getErrorMessage(e)
      }
      toast.danger(message)
    } finally {
      setExporting(false)
    }
  }

  const items = listQuery.data?.data ?? []
  const meta = listQuery.data?.meta

  const tableColumns: TableColumnDef[] = [
    { label: 'Siswa' },
    { label: 'NIS', hideOnMobile: true, numeric: true },
    { label: 'NISN', hideOnMobile: true, numeric: true },
    { label: 'Kelas' },
    { label: 'L/P', hideOnMobile: true },
    { label: 'Program', hideOnMobile: true },
    { label: 'Tahun Masuk', hideOnMobile: true, numeric: true },
    ...(canUpdate ? [{ label: 'Dokumen', hideOnMobile: true }] : []),
    { label: 'Status' },
    { label: 'Aksi', align: 'end' },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Data Siswa"
        description="Kelola data induk siswa, status akademik, dokumen persyaratan, serta import dan export Excel."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              isPending={exporting}
              isDisabled={exporting}
              className="min-h-10 rounded-xl"
              onPress={handleExport}
            >
              <ArrowDownToLine aria-hidden="true" />
              <span>{exporting ? 'Mengunduh...' : 'Export Excel'}</span>
            </Button>
            {canCreate && (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  isPending={importMutation.isPending}
                  isDisabled={importMutation.isPending}
                  className="min-h-10 rounded-xl"
                  onPress={() => fileRef.current?.click()}
                >
                  <ArrowUpFromLine aria-hidden="true" />
                  <span>{importMutation.isPending ? 'Mengimport...' : 'Import Excel/CSV'}</span>
                </Button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".xlsx,.csv"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) importMutation.mutate(f)
                    e.target.value = ''
                  }}
                />
                <Button
                  variant="primary"
                  className="min-h-10 rounded-xl"
                  onPress={() => navigate('/students/new')}
                >
                  <Plus aria-hidden="true" />
                  Tambah Siswa
                </Button>
              </>
            )}
          </div>
        }
      />

      <DataTable<StudentItem>
        label="Daftar Data Siswa"
        entityLabel="siswa"
        columns={tableColumns}
        rows={items}
        isLoading={listQuery.isLoading}
        isFetching={listQuery.isFetching}
        isError={listQuery.isError}
        errorTitle="Gagal memuat data siswa"
        errorMessage={listQuery.error ? getErrorMessage(listQuery.error) : undefined}
        onRetry={() => void listQuery.refetch()}
        searchValue={searchInput}
        onSearchChange={handleSearchChange}
        searchPlaceholder="Cari nama, panggilan, NIS, atau NISN..."
        hasActiveFilters={hasFilters}
        onResetFilters={resetAllFilters}
        resetLabel={`Reset filter (${activeFilterCount})`}
        onRefresh={() => void listQuery.refetch()}
        filterBar={
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <SelectInput
              ariaLabel="Filter status siswa"
              emptyLabel="Semua Status"
              options={FILTER_OPTIONS}
              value={filters.status}
              onChange={(v) => setFilter('status', v)}
            />
            <SelectInput
              ariaLabel="Filter kelas"
              emptyLabel="Semua Kelas"
              options={filterOptions.data?.classes ?? []}
              value={filters.classId}
              onChange={(v) => setFilter('classId', v)}
            />
            <SelectInput
              ariaLabel="Filter program pendidikan"
              emptyLabel="Semua Program"
              options={filterOptions.data?.programs ?? []}
              value={filters.educationProgram}
              onChange={(v) => setFilter('educationProgram', v)}
            />
            <SelectInput
              ariaLabel="Filter tahun masuk"
              emptyLabel="Semua Tahun Masuk"
              options={filterOptions.data?.academicYears ?? []}
              value={filters.entryAcademicYearId}
              onChange={(v) => setFilter('entryAcademicYearId', v)}
            />
            <SelectInput
              ariaLabel="Filter jenis kelamin"
              emptyLabel="Semua L/P"
              options={GENDER_OPTIONS}
              value={filters.gender}
              onChange={(v) => setFilter('gender', v)}
            />
          </div>
        }
        meta={meta}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(nextLimit) => {
          setLimit(nextLimit)
          setPage(1)
        }}
        emptyTitle="Belum ada data siswa"
        emptyDescription={
          canCreate
            ? 'Tambahkan siswa baru secara manual atau import dari berkas Excel/CSV.'
            : 'Data siswa akan tampil di sini setelah ditambahkan.'
        }
        emptyAction={
          canCreate
            ? { label: 'Tambah Siswa', onPress: () => navigate('/students/new') }
            : undefined
        }
        renderRow={(s) => {
          const classNames =
            s.classAssignments
              ?.map((a) => a.class?.name)
              .filter(Boolean)
              .join(', ') || '-'
          return [
            <StudentCell student={s} />,
            <span className="whitespace-nowrap">{s.nis ?? '-'}</span>,
            <span className="whitespace-nowrap">{s.nisn ?? '-'}</span>,
            <span className="font-medium text-[#3E2B14]">{classNames}</span>,
            <span className="whitespace-nowrap">{s.gender === 'PEREMPUAN' ? 'P' : 'L'}</span>,
            <span>{s.educationProgram ?? '-'}</span>,
            <span className="whitespace-nowrap">{s.entryAcademicYear?.name ?? '-'}</span>,
            ...(canUpdate ? [<DocumentProgress progress={s.documentProgress} />] : []),
            <StatusChip color={STATUS_COLOR[s.status]}>
              {STUDENT_STATUS_LABEL[s.status] ?? s.status}
            </StatusChip>,
            <RowActions>
              <IconAction
                label={canUpdate ? 'Edit' : 'Lihat detail'}
                icon={canUpdate ? <PencilToSquare /> : <Eye />}
                onPress={() => navigate(`/students/${s.id}`)}
              />
              {canDelete && (
                <IconAction
                  danger
                  label="Hapus"
                  icon={<TrashBin />}
                  onPress={() => setDeleteId(s.id)}
                />
              )}
            </RowActions>,
          ]
        }}
      />

      <ConfirmDialog
        open={!!deleteId}
        title="Hapus Data Siswa"
        message="Data siswa ini akan dinonaktifkan dari daftar aktif. Lanjutkan penghapusan?"
        onCancel={() => setDeleteId(null)}
        onConfirm={() => deleteId && deleteMutation.mutate(deleteId)}
        loading={deleteMutation.isPending}
      />
    </div>
  )
}
