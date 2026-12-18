import { useRef, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@heroui/react'
import { api, getErrorMessage, openPrivateFile } from '../lib/api'
import type { ApiResponse } from '../lib/types'
import { Modal } from '../components/Modal'
import { useAuth } from '../auth/AuthContext'
import { Alert, Button, Link, Separator } from '@heroui/react'
import { ArrowsRotateRight, ArrowUpFromLine, Check, Plus, Xmark } from '@gravity-ui/icons'
import {
  DataTable, FormGrid, FormStack, Loader, PageHeader, RowActions, SectionTitle,
  SelectInput, StatusChip, TextAreaInput, TextInput, type ChipColor,
} from '../components/ui'

type Reg = Record<string, any>

const STATUS_OPTIONS = [
  'BELUM_VERIFIKASI',
  'TERVERIFIKASI',
  'BERKAS_TIDAK_LENGKAP',
  'SUDAH_SELEKSI',
  'SEDANG_DIPROSES',
  'BELUM_HADIR',
  'DITERIMA',
  'CADANGAN',
  'TIDAK_DITERIMA',
]

const STATUS_COLOR: Record<string, ChipColor> = {
  BELUM_VERIFIKASI: 'warning',
  SEDANG_DIPROSES: 'warning',
  SUDAH_SELEKSI: 'warning',
  BELUM_HADIR: 'warning',
  DITERIMA: 'success',
  CADANGAN: 'warning',
  TIDAK_DITERIMA: 'danger',
  TERVERIFIKASI: 'info',
  BERKAS_TIDAK_LENGKAP: 'danger',
}
const GENDER_OPTIONS = [{ value: 'LAKI_LAKI', label: 'Laki-laki' }, { value: 'PEREMPUAN', label: 'Perempuan' }]

const label = (s: string) => s.replaceAll('_', ' ')

export function PpdbPage() {
  const qc = useQueryClient()
  const { hasPermission } = useAuth()
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [form, setForm] = useState<Reg>({ gender: 'LAKI_LAKI' })

  const canCreate = hasPermission('ppdb.create')
  const canUpdate = hasPermission('ppdb.update')

  const listQuery = useQuery({
    queryKey: ['ppdb', page, limit, search, statusFilter],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<Reg[]>>('/ppdb', {
        params: { page, limit, search, status: statusFilter || undefined },
      })
      return data
    },
  })

  const createMutation = useMutation({
    mutationFn: async (payload: Reg) => api.post('/ppdb', payload),
    onSuccess: () => {
      toast.success('Pendaftar ditambahkan')
      setCreateOpen(false)
      setForm({ gender: 'LAKI_LAKI' })
      qc.invalidateQueries({ queryKey: ['ppdb'] })
    },
    onError: (e) => toast.danger(getErrorMessage(e)),
  })

  const items = listQuery.data?.data ?? []
  const meta = listQuery.data?.meta

  const bind = (name: string) => ({
    value: form[name],
    onChange: (v: string) => setForm({ ...form, [name]: v }),
  })

  return (
    <div>
      <PageHeader
        title="PPDB (Penerimaan Peserta Didik Baru)"
        description="Kelola pendaftaran calon siswa, verifikasi berkas, scorecard seleksi, dan sinkronisasi ke data siswa."
        actions={
          canCreate && (
            <Button variant="primary" className="min-h-10 rounded-xl" onPress={() => setCreateOpen(true)}>
              <Plus />
              Tambah Pendaftar
            </Button>
          )
        }
      />

      <DataTable<Reg>
        label="Pendaftar PPDB"
        entityLabel="pendaftar"
        columns={[
          { label: 'No. Pendaftaran' },
          { label: 'Nama' },
          { label: 'JK' },
          { label: 'Status' },
          { label: 'Aksi', align: 'end' },
        ]}
        rows={items}
        isLoading={listQuery.isLoading}
        isFetching={listQuery.isFetching}
        isError={listQuery.isError}
        errorTitle="Gagal memuat pendaftar PPDB"
        errorMessage={listQuery.error ? getErrorMessage(listQuery.error) : undefined}
        onRetry={() => void listQuery.refetch()}
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(1) }}
        searchPlaceholder="Cari nama atau no. pendaftaran..."
        filters={
          <SelectInput
            ariaLabel="Filter status"
            className="w-full sm:w-60"
            emptyLabel="Semua Status"
            options={STATUS_OPTIONS.map((s) => ({ value: s, label: label(s) }))}
            value={statusFilter}
            onChange={(v) => { setStatusFilter(v); setPage(1) }}
          />
        }
        hasActiveFilters={Boolean(search || statusFilter)}
        onResetFilters={() => { setSearch(''); setStatusFilter(''); setPage(1) }}
        onRefresh={() => void listQuery.refetch()}
        meta={meta}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(nextLimit) => {
          setLimit(nextLimit)
          setPage(1)
        }}
        emptyTitle="Belum ada pendaftar PPDB"
        emptyDescription={
          canCreate
            ? 'Tambahkan calon siswa baru untuk memulai proses verifikasi dan seleksi.'
            : 'Data pendaftar akan muncul di sini setelah tersedia.'
        }
        emptyAction={
          canCreate
            ? { label: 'Tambah Pendaftar', onPress: () => setCreateOpen(true) }
            : undefined
        }
        renderRow={(r) => [
          <span className="font-medium tabular-nums text-[#3E2B14]">{r.registrationNumber}</span>,
          <span className="font-semibold text-[#3E2B14]">{r.fullName}</span>,
          r.gender === 'PEREMPUAN' ? 'P' : 'L',
          <StatusChip color={STATUS_COLOR[r.status]}>{label(r.status)}</StatusChip>,
          <RowActions>
            <Button size="sm" variant="secondary" className="rounded-xl" onPress={() => setDetailId(r.id)}>
              Kelola
            </Button>
          </RowActions>,
        ]}
      />

      <Modal
        open={createOpen}
        title="Tambah Pendaftar PPDB"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <Button variant="outline" className="rounded-xl" onPress={() => setCreateOpen(false)}>Batal</Button>
            <Button
              variant="primary"
              className="rounded-xl"
              isPending={createMutation.isPending}
              onPress={() => { if (!form.fullName) return toast.danger('Nama wajib diisi'); createMutation.mutate(form) }}
            >
              {createMutation.isPending ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </>
        }
      >
        <FormStack>
          <TextInput label="Nama Lengkap" required {...bind('fullName')} />
          <FormGrid>
            <TextInput label="Tempat Lahir" {...bind('birthPlace')} />
            <TextInput label="Tanggal Lahir" type="date" {...bind('birthDate')} />
          </FormGrid>
          <SelectInput label="Jenis Kelamin" noEmpty options={GENDER_OPTIONS} {...bind('gender')} />
          <TextAreaInput label="Alamat" rows={2} {...bind('address')} />
          <FormGrid>
            <TextInput label="Nama Ayah" {...bind('fatherName')} />
            <TextInput label="Nama Ibu" {...bind('motherName')} />
            <TextInput label="Nama Wali" {...bind('guardianName')} />
            <TextInput label="No. HP Wali" {...bind('guardianPhone')} />
          </FormGrid>
        </FormStack>
      </Modal>

      {detailId && (
        <PpdbDetail id={detailId} canUpdate={canUpdate} onClose={() => setDetailId(null)} />
      )}
    </div>
  )
}

function PpdbDetail({ id, canUpdate, onClose }: { id: string; canUpdate: boolean; onClose: () => void }) {
  const qc = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const [score, setScore] = useState<Reg>({})

  const detailQuery = useQuery({
    queryKey: ['ppdb', id],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<Reg>>(`/ppdb/${id}`)
      return data.data
    },
  })
  const logsQuery = useQuery({
    queryKey: ['ppdb', id, 'logs'],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<Reg[]>>(`/ppdb/${id}/logs`)
      return data.data
    },
  })

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['ppdb'] })
  }

  const setResult = useMutation({
    mutationFn: async (status: string) => api.post(`/ppdb/${id}/set-selection-result`, { status }),
    onSuccess: () => { toast.success('Status seleksi diperbarui'); refresh() },
    onError: (e) => toast.danger(getErrorMessage(e)),
  })

  const uploadDoc = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('docType', 'PERSYARATAN')
      return api.post(`/ppdb/${id}/documents`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })
    },
    onSuccess: () => { toast.success('Dokumen diunggah'); refresh() },
    onError: (e) => toast.danger(getErrorMessage(e)),
  })

  const verifyDoc = useMutation({
    mutationFn: async (p: { documentId: string; isVerified: boolean }) => api.post(`/ppdb/${id}/verify-document`, p),
    onSuccess: () => { toast.success('Verifikasi diperbarui'); refresh() },
    onError: (e) => toast.danger(getErrorMessage(e)),
  })

  const saveScore = useMutation({
    mutationFn: async () => api.post(`/ppdb/${id}/scorecard`, {
      writtenScore: score.writtenScore ? Number(score.writtenScore) : null,
      interviewScore: score.interviewScore ? Number(score.interviewScore) : null,
      behaviorScore: score.behaviorScore ? Number(score.behaviorScore) : null,
      evaluatorNote: score.evaluatorNote || null,
      recommendation: score.recommendation || null,
    }),
    onSuccess: () => { toast.success('Scorecard disimpan'); refresh() },
    onError: (e) => toast.danger(getErrorMessage(e)),
  })

  const sync = useMutation({
    mutationFn: async () => api.post(`/ppdb/${id}/sync-to-student`),
    onSuccess: (res) => { toast.success(`Disinkronkan ke data siswa (NIS ${res.data.data.nis})`); refresh() },
    onError: (e) => toast.danger(getErrorMessage(e)),
  })

  const reg = detailQuery.data

  const bindScore = (name: string) => ({
    value: score[name],
    disabled: !canUpdate,
    onChange: (v: string) => setScore({ ...score, [name]: v }),
  })

  return (
    <Modal
      open
      title={`Kelola Pendaftar${reg ? `: ${reg.fullName}` : ''}`}
      onClose={onClose}
      footer={<Button variant="outline" className="rounded-xl" onPress={onClose}>Tutup</Button>}
    >
      {!reg ? (
        <Loader />
      ) : (
        <FormStack>
          <div className="flex flex-wrap gap-2">
            <StatusChip>{reg.registrationNumber}</StatusChip>
            <StatusChip color={STATUS_COLOR[reg.status]}>{label(reg.status)}</StatusChip>
          </div>

          <SectionTitle>1. Dokumen Persyaratan</SectionTitle>
          {canUpdate && (
            <div>
              <Button size="sm" variant="secondary" className="rounded-xl" isPending={uploadDoc.isPending} onPress={() => fileRef.current?.click()}>
                <ArrowUpFromLine />Upload Dokumen
              </Button>
              <input ref={fileRef} type="file" hidden accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadDoc.mutate(f); e.target.value = '' }} />
            </div>
          )}
          {(reg.documents ?? []).length === 0 && <p className="text-muted">Belum ada dokumen.</p>}
          {(reg.documents ?? []).map((d: Reg) => (
            <div key={d.id} className="flex flex-wrap items-center gap-2">
              {canUpdate
                ? <Link className="cursor-pointer" onPress={() => openPrivateFile(`/ppdb/${id}/documents/${d.id}/url`)}>{d.fileName}</Link>
                : <span>{d.fileName}</span>}
              <StatusChip color={d.isVerified ? 'success' : 'warning'}>{d.isVerified ? 'Terverifikasi' : 'Belum'}</StatusChip>
              {canUpdate && (
                <Button size="sm" variant="outline" className="rounded-lg" onPress={() => verifyDoc.mutate({ documentId: d.id, isVerified: !d.isVerified })}>
                  {d.isVerified ? 'Batalkan' : 'Verifikasi'}
                </Button>
              )}
            </div>
          ))}

          <Separator />
          <SectionTitle>2. Digital Scorecard</SectionTitle>
          <FormGrid>
            <TextInput label="Nilai Tertulis" type="number" {...bindScore('writtenScore')} />
            <TextInput label="Nilai Wawancara" type="number" {...bindScore('interviewScore')} />
            <TextInput label="Nilai Observasi" type="number" {...bindScore('behaviorScore')} />
            <TextInput label="Rekomendasi" {...bindScore('recommendation')} />
          </FormGrid>
          <TextAreaInput label="Catatan Evaluator" rows={2} {...bindScore('evaluatorNote')} />
          {canUpdate && (
            <div>
              <Button size="sm" variant="primary" className="rounded-xl" onPress={() => saveScore.mutate()} isPending={saveScore.isPending}>
                Simpan Scorecard
              </Button>
            </div>
          )}
          {(reg.scorecards ?? []).length > 0 && (
            <p className="text-xs text-muted">{reg.scorecards.length} scorecard tersimpan.</p>
          )}

          {canUpdate && (
            <>
              <Separator />
              <SectionTitle>3. Hasil Seleksi</SectionTitle>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="primary" className="rounded-xl" onPress={() => setResult.mutate('DITERIMA')}><Check />Diterima</Button>
                <Button size="sm" variant="secondary" className="rounded-xl" onPress={() => setResult.mutate('CADANGAN')}>Cadangan</Button>
                <Button size="sm" variant="danger" className="rounded-xl" onPress={() => setResult.mutate('TIDAK_DITERIMA')}><Xmark />Tidak Diterima</Button>
              </div>

              <Separator />
              <SectionTitle>4. Sinkronisasi ke Data Siswa</SectionTitle>
              <Alert status="accent">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Description>Hanya bisa untuk status <strong>DITERIMA</strong>. NIS akan dibuat otomatis.</Alert.Description>
                </Alert.Content>
              </Alert>
              <div>
                <Button size="sm" variant="primary" className="rounded-xl" isDisabled={reg.status !== 'DITERIMA'} isPending={sync.isPending} onPress={() => sync.mutate()}>
                  <ArrowsRotateRight />{sync.isPending ? 'Memproses...' : 'Sinkronkan ke Siswa'}
                </Button>
              </div>
            </>
          )}

          <Separator />
          <SectionTitle>Log Aktivitas</SectionTitle>
          {(logsQuery.data ?? []).length === 0 && <p className="text-muted">Belum ada aktivitas.</p>}
          {(logsQuery.data ?? []).length > 0 && (
            <ul className="flex list-disc flex-col gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] py-3 pr-4 pl-8 text-[12.5px] text-[var(--color-ink-secondary)]">
              {(logsQuery.data ?? []).map((l) => (
                <li key={l.id}>{new Date(l.createdAt).toLocaleString('id-ID')} - <strong>{l.activity}</strong> {l.detail ? `(${l.detail})` : ''}</li>
              ))}
            </ul>
          )}
        </FormStack>
      )}
    </Modal>
  )
}
