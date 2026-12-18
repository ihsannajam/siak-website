import { useEffect, useId, useMemo, useState, type ReactNode } from 'react'
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, toast } from '@heroui/react'
import { Lock, Plus } from '@gravity-ui/icons'
import { api, getErrorMessage } from '../lib/api'
import type { ApiResponse } from '../lib/types'
import type { FieldDef, ModuleConfig } from '../config/modules'
import { DataTable, type TableColumnDef } from '../components/DataTable'
import { Modal } from '../components/Modal'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useAuth } from '../auth/AuthContext'
import {
  CheckInput,
  EditDeleteActions,
  PageHeader,
  SelectInput,
  StatusChip,
  TextAreaInput,
  TextInput,
  type ChipColor,
} from '../components/ui'

type Row = Record<string, unknown>

const MODULE_DESCRIPTIONS: Record<string, string> = {
  'academic-years': 'Kelola periode tahun ajaran beserta status aktif sekolah.',
  semesters: 'Atur semester ganjil dan genap pada setiap tahun ajaran.',
  'teacher-subjects': 'Petakan penugasan guru pengampu ke mata pelajaran.',
  'learning-repositories': 'Kumpulan silabus, RPP, modul ajar, dan materi pembelajaran.',
  'accounting-journals': 'Catat jurnal debit dan kredit transaksi keuangan sekolah.',
  notifications: 'Kelola pengumuman, peringatan, dan pengingat tagihan.',
  subjects: 'Kelola daftar kode, nama, dan kategori mata pelajaran.',
  curriculums: 'Atur struktur kurikulum akademik beserta status berlakunya.',
  classrooms: 'Kelola ruang belajar, kapasitas tempat duduk, dan lokasi.',
  classes: 'Kelola rombongan belajar, tingkat kelas, dan wali kelas.',
  'academic-calendars': 'Jadwalkan hari libur nasional, libur sekolah, dan agenda.',
  assets: 'Inventarisasi sarana, prasarana, kondisi, serta riwayat pemeliharaan.',
  'cash-transactions': 'Pantau transaksi kas masuk dan kas keluar operasional.',
  invoices: 'Kelola tagihan uang pangkal, SPP, kegiatan, dan daftar ulang.',
  'digital-archives': 'Simpan arsip dokumen resmi dan berkas administrasi institusi.',
  grades: 'Rekapitulasi nilai tugas, ujian, praktik, sikap, dan tahfidz.',
  tahfidz: 'Catat capaian setoran surah, rentang ayat, dan kualitas hafalan.',
  mutabaah: 'Pantau catatan amalan dan kegiatan harian siswa.',
  'attendance-students': 'Rekam kehadiran harian siswa berdasarkan kelas dan status.',
  'attendance-employees': 'Rekam kehadiran harian pegawai serta keterangannya.',
  'audit-logs': 'Riwayat aktivitas perubahan data penting untuk keperluan audit.',
}

const STATUS_COLOR_MAP: Record<string, ChipColor> = {
  HADIR: 'success',
  BAIK: 'success',
  MUMTAZ: 'success',
  MASUK: 'success',
  LUNAS: 'success',
  PAID: 'success',
  CREATE: 'success',
  JAYYID_JIDDAN: 'info',
  INFO: 'info',
  AGENDA: 'info',
  GANJIL: 'info',
  GENAP: 'info',
  TUGAS: 'info',
  PRAKTIK: 'info',
  SILABUS: 'info',
  RPP: 'info',
  MODUL: 'info',
  MATERI: 'info',
  UPDATE: 'info',
  IZIN: 'warning',
  SAKIT: 'warning',
  TERLAMBAT: 'warning',
  RUSAK_RINGAN: 'warning',
  JAYYID: 'warning',
  MAQBUL: 'warning',
  WARNING: 'warning',
  DEADLINE: 'warning',
  PENDING: 'warning',
  BELUM_LUNAS: 'warning',
  UNPAID: 'warning',
  PARTIAL: 'warning',
  ALPHA: 'danger',
  RUSAK_BERAT: 'danger',
  HILANG: 'danger',
  KELUAR: 'danger',
  OVERDUE: 'danger',
  DELETE: 'danger',
  TAGIHAN: 'accent',
  LIBUR_NASIONAL: 'accent',
  LIBUR_SEKOLAH: 'accent',
  TAHFIDZ: 'accent',
  SIKAP: 'accent',
  UJIAN: 'accent',
  SPP: 'accent',
  UANG_PANGKAL: 'accent',
  KEGIATAN: 'accent',
  DAFTAR_ULANG: 'accent',
}

const NUMERIC_COLUMNS = new Set(['amount', 'capacity', 'quantity', 'score', 'fromAyah', 'toAyah'])
const CURRENCY_COLUMNS = new Set(['amount'])
const WIDE_FIELD_NAMES = new Set([
  'title',
  'filePath',
  'description',
  'note',
  'teacherNote',
  'message',
  'maintenanceHistory',
])

const DATE_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})
const DATETIME_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})
const IDR_FORMATTER = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

function getNested(obj: Row, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc != null && typeof acc === 'object') {
      return (acc as Record<string, unknown>)[key]
    }
    return undefined
  }, obj)
}

function formatDateValue(raw: string, columnKey: string): string {
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return raw.slice(0, 10)
  return columnKey === 'createdAt' ? DATETIME_FORMATTER.format(date) : DATE_FORMATTER.format(date)
}

function renderCellContent(
  columnKey: string,
  val: unknown,
  labelMap: Map<string, Map<string, string>>,
): ReactNode {
  if (val == null || val === '') {
    return <span className="text-muted">-</span>
  }

  if (typeof val === 'boolean') {
    if (columnKey === 'isActive') {
      return <StatusChip color={val ? 'success' : 'default'}>{val ? 'Aktif' : 'Nonaktif'}</StatusChip>
    }
    if (columnKey === 'isLocked') {
      return (
        <StatusChip color={val ? 'danger' : 'default'}>
          <span className="inline-flex items-center gap-1">
            {val && <Lock className="size-3" aria-hidden="true" />}
            {val ? 'Terkunci' : 'Terbuka'}
          </span>
        </StatusChip>
      )
    }
    if (columnKey === 'isRead') {
      return <StatusChip color={val ? 'info' : 'warning'}>{val ? 'Dibaca' : 'Belum dibaca'}</StatusChip>
    }
    return <StatusChip color={val ? 'success' : 'default'}>{val ? 'Ya' : 'Tidak'}</StatusChip>
  }

  if (
    CURRENCY_COLUMNS.has(columnKey) &&
    (typeof val === 'number' || (typeof val === 'string' && /^-?\d+(?:\.\d+)?$/.test(val)))
  ) {
    return <span className="font-medium text-foreground">{IDR_FORMATTER.format(Number(val))}</span>
  }

  if (typeof val === 'string') {
    if (/^\d{4}-\d{2}-\d{2}T/.test(val)) {
      return <span className="whitespace-nowrap text-muted">{formatDateValue(val, columnKey)}</span>
    }

    const mappedLabel = labelMap.get(columnKey)?.get(val)
    const statusColor = STATUS_COLOR_MAP[val]
    if (statusColor) {
      return <StatusChip color={statusColor}>{mappedLabel ?? val.replaceAll('_', ' ')}</StatusChip>
    }
    if (mappedLabel) return mappedLabel
  }

  return String(val)
}

export function CrudPage({ config }: { config: ModuleConfig }) {
  const qc = useQueryClient()
  const { hasPermission } = useAuth()
  const formId = useId()

  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Row | null>(null)
  const [form, setForm] = useState<Row>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [deleteId, setDeleteId] = useState<string | null>(null)

  useEffect(() => {
    if (searchInput === '') return
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const hasFields = config.fields.length > 0
  const canCreate = hasPermission(`${config.permissionKey}.create`)
  const canUpdate = hasPermission(`${config.permissionKey}.update`)
  const canDelete = hasPermission(`${config.permissionKey}.delete`)
  const showActions = (canUpdate || canDelete) && hasFields

  const description =
    MODULE_DESCRIPTIONS[config.key] ?? `Kelola data ${config.title.toLowerCase()} pada sistem akademik.`

  const fieldLabelMap = useMemo(() => {
    const map = new Map<string, Map<string, string>>()
    for (const field of config.fields) {
      if (field.options?.length) {
        map.set(field.name, new Map(field.options.map((o) => [o.value, o.label])))
      }
    }
    return map
  }, [config.fields])

  const listQuery = useQuery({
    queryKey: [config.key, page, limit, debouncedSearch],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<Row[]>>(config.apiPath, {
        params: { page, limit, search: debouncedSearch },
      })
      return data
    },
    placeholderData: (prev) => prev,
  })

  const optionFields = useMemo(
    () => config.fields.filter((f) => f.optionsFrom),
    [config.fields],
  )
  const optionQueries = useQueries({
    queries: optionFields.map((f) => ({
      queryKey: ['options', f.optionsFrom!.path],
      queryFn: async () => {
        const { data } = await api.get<ApiResponse<Row[]>>(f.optionsFrom!.path, {
          params: { all: true },
        })
        return data.data
      },
    })),
  })

  const optionsMap: Record<string, { value: string; label: string }[]> = {}
  const optionsLoadingMap: Record<string, boolean> = {}
  optionFields.forEach((f, i) => {
    const query = optionQueries[i]
    const rows = (query?.data as Row[] | undefined) ?? []
    optionsLoadingMap[f.name] = Boolean(query?.isLoading)
    optionsMap[f.name] = rows.map((r) => ({
      value: String(r[f.optionsFrom!.valueKey ?? 'id'] ?? ''),
      label: String(r[f.optionsFrom!.labelKey] ?? ''),
    }))
  })

  const saveMutation = useMutation({
    mutationFn: async (payload: Row) => {
      if (editing) return api.put(`${config.apiPath}/${String(editing.id)}`, payload)
      return api.post(config.apiPath, payload)
    },
    onSuccess: () => {
      toast.success(editing ? 'Data berhasil diperbarui' : 'Data berhasil ditambahkan')
      setModalOpen(false)
      qc.invalidateQueries({ queryKey: [config.key] })
    },
    onError: (e) => toast.danger(getErrorMessage(e)),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`${config.apiPath}/${id}`),
    onSuccess: () => {
      toast.success('Data berhasil dihapus')
      setDeleteId(null)
      qc.invalidateQueries({ queryKey: [config.key] })
    },
    onError: (e) => toast.danger(getErrorMessage(e)),
  })

  function openCreate() {
    setEditing(null)
    setForm({})
    setErrors({})
    setModalOpen(true)
  }

  function openEdit(row: Row) {
    setEditing(row)
    const initialForm: Row = {}
    for (const field of config.fields) {
      let value = getNested(row, field.name)
      if (field.type === 'date' && typeof value === 'string') {
        value = value.slice(0, 10)
      }
      initialForm[field.name] = value ?? ''
    }
    setForm(initialForm)
    setErrors({})
    setModalOpen(true)
  }

  function updateField(name: string, value: unknown) {
    setForm((prev) => ({ ...prev, [name]: value }))
    setErrors((prev) => {
      if (!prev[name]) return prev
      const next = { ...prev }
      delete next[name]
      return next
    })
  }

  function validateAndSubmit() {
    const nextErrors: Record<string, string> = {}
    for (const field of config.fields) {
      const raw = form[field.name]
      if (field.required && (raw === '' || raw == null)) {
        nextErrors[field.name] = `${field.label} wajib diisi`
        continue
      }
      if (field.type === 'number' && raw !== '' && raw != null && Number.isNaN(Number(raw))) {
        nextErrors[field.name] = `${field.label} harus berupa angka valid`
      }
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const payload: Row = {}
    for (const field of config.fields) {
      let value = form[field.name]
      if (value === '') value = undefined
      if (field.type === 'number' && value != null) value = Number(value)
      payload[field.name] = value
    }
    saveMutation.mutate(payload)
  }

  function handleSearchChange(value: string) {
    setSearchInput(value)
    if (value === '') {
      setDebouncedSearch('')
      setPage(1)
    }
  }

  function clearSearch() {
    setSearchInput('')
    setDebouncedSearch('')
    setPage(1)
  }

  const items = listQuery.data?.data ?? []
  const meta = listQuery.data?.meta
  const useTwoColGrid = config.fields.length >= 5
  const errorCount = Object.keys(errors).length

  const tableColumns = useMemo<TableColumnDef[]>(() => {
    const cols: TableColumnDef[] = config.columns.map((col) => {
      const isNumeric = NUMERIC_COLUMNS.has(col.key)
      return {
        label: col.label,
        align: isNumeric ? 'end' : 'left',
        numeric: isNumeric,
      }
    })
    if (showActions) {
      cols.push({ label: 'Aksi', align: 'end' })
    }
    return cols
  }, [config.columns, showActions])

  return (
    <div className="space-y-5">
      <PageHeader
        title={config.title}
        description={description}
        actions={
          canCreate &&
          hasFields && (
            <Button variant="primary" onPress={openCreate} className="min-h-10 rounded-xl">
              <Plus aria-hidden="true" />
              Tambah Data
            </Button>
          )
        }
      />

      <DataTable<Row>
        label={`Daftar ${config.title}`}
        columns={tableColumns}
        rows={items}
        getRowId={(row, rowIndex) => String(row.id ?? rowIndex)}
        isLoading={listQuery.isLoading}
        isFetching={listQuery.isFetching}
        isError={listQuery.isError}
        errorTitle={`Gagal memuat data ${config.title}`}
        errorMessage={listQuery.error ? getErrorMessage(listQuery.error) : undefined}
        onRetry={() => void listQuery.refetch()}
        searchValue={searchInput}
        onSearchChange={handleSearchChange}
        searchPlaceholder={`Cari ${config.title.toLowerCase()}...`}
        hasActiveFilters={Boolean(debouncedSearch)}
        onResetFilters={clearSearch}
        resetLabel="Reset pencarian"
        onRefresh={() => void listQuery.refetch()}
        meta={meta}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(nextLimit) => {
          setLimit(nextLimit)
          setPage(1)
        }}
        emptyTitle={`Belum ada data ${config.title.toLowerCase()}`}
        emptyDescription={
          canCreate && hasFields
            ? `Mulai dengan menambahkan entri ${config.title.toLowerCase()} baru.`
            : 'Data akan muncul di sini setelah tersedia.'
        }
        emptyAction={
          canCreate && hasFields
            ? { label: 'Tambah Data', onPress: openCreate }
            : undefined
        }
        renderRow={(row) => {
          const isRowLocked = row.isLocked === true
          const cells = config.columns.map((col, colIndex) => {
            const rawValue = col.accessor ? getNested(row, col.accessor) : row[col.key]
            const content = renderCellContent(col.key, rawValue, fieldLabelMap)
            return colIndex === 0 ? (
              <span className="font-semibold text-[#3E2B14]">{content}</span>
            ) : (
              content
            )
          })
          if (showActions) {
            cells.push(
              isRowLocked ? (
                <div className="flex justify-end">
                  <StatusChip color="danger">
                    <span className="inline-flex items-center gap-1">
                      <Lock className="size-3" aria-hidden="true" />
                      Terkunci
                    </span>
                  </StatusChip>
                </div>
              ) : (
                <EditDeleteActions
                  onEdit={canUpdate ? () => openEdit(row) : undefined}
                  onDelete={canDelete && row.id != null ? () => setDeleteId(String(row.id)) : undefined}
                />
              ),
            )
          }
          return cells
        }}
      />

      <Modal
        open={modalOpen}
        size={useTwoColGrid ? 'lg' : 'md'}
        title={`${editing ? 'Edit' : 'Tambah'} ${config.title}`}
        onClose={() => !saveMutation.isPending && setModalOpen(false)}
        footer={
          <>
            <Button
              variant="outline"
              className="rounded-xl"
              isDisabled={saveMutation.isPending}
              onPress={() => setModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form={formId}
              variant="primary"
              className="rounded-xl"
              isPending={saveMutation.isPending}
              isDisabled={saveMutation.isPending}
            >
              {saveMutation.isPending ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </>
        }
      >
        <form
          id={formId}
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            validateAndSubmit()
          }}
        >
          {errorCount > 0 && (
            <div
              role="alert"
              className="rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger-soft-foreground"
            >
              Periksa kembali {errorCount} kolom yang perlu dilengkapi atau diperbaiki.
            </div>
          )}

          <div className={useTwoColGrid ? 'grid grid-cols-1 gap-4 sm:grid-cols-2' : 'flex flex-col gap-4'}>
            {config.fields.map((field) => {
              const spanFull =
                useTwoColGrid &&
                (field.type === 'textarea' ||
                  field.type === 'checkbox' ||
                  WIDE_FIELD_NAMES.has(field.name))

              return (
                <div key={field.name} className={spanFull ? 'sm:col-span-2' : undefined}>
                  <FieldInput
                    field={field}
                    value={form[field.name]}
                    error={errors[field.name]}
                    options={field.options ?? optionsMap[field.name]}
                    optionsLoading={optionsLoadingMap[field.name]}
                    onChange={(v) => updateField(field.name, v)}
                  />
                </div>
              )
            })}
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteId}
        title={`Hapus ${config.title}`}
        message="Data yang dihapus tidak akan tampil lagi pada daftar aktif. Lanjutkan penghapusan?"
        onCancel={() => setDeleteId(null)}
        onConfirm={() => deleteId && deleteMutation.mutate(deleteId)}
        loading={deleteMutation.isPending}
      />
    </div>
  )
}

function FieldInput({
  field,
  value,
  error,
  options,
  optionsLoading,
  onChange,
}: {
  field: FieldDef
  value: unknown
  error?: string
  options?: { value: string; label: string }[]
  optionsLoading?: boolean
  onChange: (v: unknown) => void
}) {
  const type = field.type ?? 'text'
  const common = { label: field.label, value, required: field.required, error, onChange }

  if (type === 'textarea') {
    return <TextAreaInput {...common} placeholder={field.placeholder} />
  }

  if (type === 'select') {
    return (
      <SelectInput
        {...common}
        disabled={optionsLoading}
        emptyLabel={optionsLoading ? 'Memuat pilihan...' : `Pilih ${field.label.toLowerCase()}`}
        options={options ?? []}
      />
    )
  }

  if (type === 'checkbox') {
    return (
      <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-canvas)] px-3.5 py-2.5">
        <CheckInput label={field.label} checked={Boolean(value)} onChange={onChange} />
        {error && <div className="mt-1 text-xs text-danger">{error}</div>}
      </div>
    )
  }

  return <TextInput {...common} type={type} placeholder={field.placeholder} />
}
