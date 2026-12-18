import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@heroui/react'
import { api, getErrorMessage } from '../lib/api'
import type { ApiResponse } from '../lib/types'
import { Modal } from '../components/Modal'
import { useAuth } from '../auth/AuthContext'
import { Button } from '@heroui/react'
import { Check, Plus, Xmark } from '@gravity-ui/icons'
import {
  DataTable, FormGrid, FormStack, PageHeader, RowActions, SelectInput, StatusChip,
  TextAreaInput, TextInput, type ChipColor,
} from '../components/ui'

type Row = Record<string, any>

const TYPE_LABEL: Record<string, string> = { IZIN: 'Izin', CUTI: 'Cuti', SAKIT: 'Sakit' }
const STATUS_COLOR: Record<string, ChipColor> = {
  DIAJUKAN: 'warning',
  DISETUJUI: 'success',
  DITOLAK: 'danger',
}
const fmtDate = (v?: string) => (v ? v.slice(0, 10) : '-')

export function LeaveRequestsPage() {
  const qc = useQueryClient()
  const { hasPermission } = useAuth()
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [statusFilter, setStatusFilter] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState<Row>({ type: 'IZIN' })

  const canCreate = hasPermission('leave-requests.create')
  const canUpdate = hasPermission('leave-requests.update')

  const employeesQuery = useQuery({
    queryKey: ['options', '/employees'],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<Row[]>>('/employees', { params: { all: true } })
      return data.data
    },
  })

  const listQuery = useQuery({
    queryKey: ['leave-requests', page, limit, statusFilter],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<Row[]>>('/leave-requests', {
        params: { page, limit, status: statusFilter || undefined },
      })
      return data
    },
  })

  const createMutation = useMutation({
    mutationFn: async (payload: Row) => api.post('/leave-requests', payload),
    onSuccess: () => {
      toast.success('Pengajuan dibuat')
      setCreateOpen(false)
      setForm({ type: 'IZIN' })
      qc.invalidateQueries({ queryKey: ['leave-requests'] })
    },
    onError: (e) => toast.danger(getErrorMessage(e)),
  })

  const decisionMutation = useMutation({
    mutationFn: async (p: { id: string; status: string }) =>
      api.post(`/leave-requests/${p.id}/decision`, { status: p.status }),
    onSuccess: () => {
      toast.success('Keputusan disimpan')
      qc.invalidateQueries({ queryKey: ['leave-requests'] })
    },
    onError: (e) => toast.danger(getErrorMessage(e)),
  })

  const items = listQuery.data?.data ?? []
  const meta = listQuery.data?.meta

  function submit() {
    if (!form.employeeId) return toast.danger('Pegawai wajib dipilih')
    if (!form.startDate || !form.endDate) return toast.danger('Tanggal wajib diisi')
    createMutation.mutate(form)
  }

  return (
    <div>
      <PageHeader
        title="Cuti / Izin"
        description="Kelola pengajuan izin, cuti, dan sakit pegawai beserta persetujuannya."
        actions={
          canCreate && (
            <Button variant="primary" className="min-h-10 rounded-xl" onPress={() => setCreateOpen(true)}>
              <Plus />
              Ajukan Izin/Cuti
            </Button>
          )
        }
      />

      <DataTable<Row>
        label="Daftar pengajuan"
        entityLabel="pengajuan"
        columns={[
          { label: 'Pegawai' },
          { label: 'Jenis' },
          { label: 'Mulai' },
          { label: 'Selesai' },
          { label: 'Alasan' },
          { label: 'Status' },
          { label: 'Aksi', align: 'end' },
        ]}
        rows={items}
        isLoading={listQuery.isLoading}
        isFetching={listQuery.isFetching}
        isError={listQuery.isError}
        errorTitle="Gagal memuat pengajuan izin atau cuti"
        errorMessage={listQuery.error ? getErrorMessage(listQuery.error) : undefined}
        onRetry={() => void listQuery.refetch()}
        clientSearch={(r, q) =>
          [r.employee?.fullName, TYPE_LABEL[r.type] ?? r.type, r.reason, r.status].some((v) =>
            String(v ?? '').toLowerCase().includes(q),
          )
        }
        searchPlaceholder="Cari pegawai, jenis, atau alasan..."
        filters={
          <SelectInput
            ariaLabel="Filter status"
            className="w-full sm:w-56"
            emptyLabel="Semua Status"
            options={[
              { value: 'DIAJUKAN', label: 'Diajukan' },
              { value: 'DISETUJUI', label: 'Disetujui' },
              { value: 'DITOLAK', label: 'Ditolak' },
            ]}
            value={statusFilter}
            onChange={(v) => { setStatusFilter(v); setPage(1) }}
          />
        }
        hasActiveFilters={Boolean(statusFilter)}
        onResetFilters={() => { setStatusFilter(''); setPage(1) }}
        onRefresh={() => void listQuery.refetch()}
        meta={meta}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(nextLimit) => {
          setLimit(nextLimit)
          setPage(1)
        }}
        emptyTitle="Belum ada pengajuan izin atau cuti"
        emptyDescription={
          canCreate
            ? 'Ajukan permohonan izin, cuti, atau sakit pegawai baru.'
            : 'Daftar pengajuan akan tampil di sini setelah tersedia.'
        }
        emptyAction={
          canCreate
            ? { label: 'Ajukan Izin/Cuti', onPress: () => setCreateOpen(true) }
            : undefined
        }
        renderRow={(r) => [
          <span className="font-semibold text-[#3E2B14]">{r.employee?.fullName ?? '-'}</span>,
          TYPE_LABEL[r.type] ?? r.type,
          <span className="whitespace-nowrap tabular-nums">{fmtDate(r.startDate)}</span>,
          <span className="whitespace-nowrap tabular-nums">{fmtDate(r.endDate)}</span>,
          r.reason ?? '-',
          <StatusChip color={STATUS_COLOR[r.status]}>{r.status}</StatusChip>,
          canUpdate && r.status === 'DIAJUKAN' ? (
            <RowActions>
              <Button size="sm" variant="primary" className="rounded-xl" onPress={() => decisionMutation.mutate({ id: r.id, status: 'DISETUJUI' })}><Check />Setujui</Button>
              <Button size="sm" variant="danger-soft" className="rounded-xl" onPress={() => decisionMutation.mutate({ id: r.id, status: 'DITOLAK' })}><Xmark />Tolak</Button>
            </RowActions>
          ) : (
            <span className="text-xs text-muted">-</span>
          ),
        ]}
      />

      <Modal
        open={createOpen}
        title="Ajukan Izin / Cuti"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <Button variant="outline" className="rounded-xl" onPress={() => setCreateOpen(false)}>Batal</Button>
            <Button variant="primary" className="rounded-xl" onPress={submit} isPending={createMutation.isPending}>
              {createMutation.isPending ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </>
        }
      >
        <FormStack>
          <SelectInput label="Pegawai" required value={form.employeeId} onChange={(v) => setForm({ ...form, employeeId: v })}
            options={(employeesQuery.data ?? []).map((e) => ({ value: e.id, label: e.fullName }))} />
          <SelectInput label="Jenis" noEmpty value={form.type} onChange={(v) => setForm({ ...form, type: v })}
            options={[{ value: 'IZIN', label: 'Izin' }, { value: 'CUTI', label: 'Cuti' }, { value: 'SAKIT', label: 'Sakit' }]} />
          <FormGrid>
            <TextInput label="Tanggal Mulai" type="date" required value={form.startDate} onChange={(v) => setForm({ ...form, startDate: v })} />
            <TextInput label="Tanggal Selesai" type="date" required value={form.endDate} onChange={(v) => setForm({ ...form, endDate: v })} />
          </FormGrid>
          <TextAreaInput label="Alasan" value={form.reason} onChange={(v) => setForm({ ...form, reason: v })} />
        </FormStack>
      </Modal>
    </div>
  )
}
