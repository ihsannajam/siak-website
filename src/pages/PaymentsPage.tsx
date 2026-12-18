import { useRef, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@heroui/react'
import { api, getErrorMessage, openPrivateFile } from '../lib/api'
import type { ApiResponse } from '../lib/types'
import { Modal } from '../components/Modal'
import { useAuth } from '../auth/AuthContext'
import { Button, Label, Link } from '@heroui/react'
import { ArrowUpFromLine, Check, Plus, Xmark } from '@gravity-ui/icons'
import {
  DataTable, FormGrid, FormStack, PageHeader, RowActions, SelectInput, StatusChip,
  TextInput, type ChipColor,
} from '../components/ui'

type Row = Record<string, any>

const STATUS_COLOR: Record<string, ChipColor> = {
  MENUNGGU_VERIFIKASI: 'warning',
  LUNAS: 'success',
  DITOLAK: 'danger',
}
const rupiah = (n?: number) => 'Rp ' + (n ?? 0).toLocaleString('id-ID')
const label = (s?: string) => (s ?? '').replaceAll('_', ' ')

export function PaymentsPage() {
  const qc = useQueryClient()
  const { hasPermission } = useAuth()
  const fileRef = useRef<HTMLInputElement>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [statusFilter, setStatusFilter] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState<Row>({})
  const [file, setFile] = useState<File | null>(null)

  const canCreate = hasPermission('payments.create')
  const canUpdate = hasPermission('payments.update')

  const invoicesQuery = useQuery({
    queryKey: ['options', '/invoices'],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<Row[]>>('/invoices', { params: { all: true } })
      return data.data
    },
  })

  const listQuery = useQuery({
    queryKey: ['payments', page, limit, statusFilter],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<Row[]>>('/payments', {
        params: { page, limit, status: statusFilter || undefined },
      })
      return data
    },
  })

  const createMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData()
      fd.append('invoiceId', form.invoiceId)
      fd.append('amount', String(form.amount))
      if (form.method) fd.append('method', form.method)
      if (file) fd.append('file', file)
      return api.post('/payments', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
    },
    onSuccess: () => {
      toast.success('Pembayaran dicatat, menunggu verifikasi')
      setCreateOpen(false)
      setForm({})
      setFile(null)
      qc.invalidateQueries({ queryKey: ['payments'] })
    },
    onError: (e) => toast.danger(getErrorMessage(e)),
  })

  const verifyMutation = useMutation({
    mutationFn: async (p: { id: string; approved: boolean }) =>
      api.post(`/payments/${p.id}/verify`, { approved: p.approved }),
    onSuccess: () => {
      toast.success('Verifikasi disimpan')
      qc.invalidateQueries({ queryKey: ['payments'] })
    },
    onError: (e) => toast.danger(getErrorMessage(e)),
  })

  const items = listQuery.data?.data ?? []
  const meta = listQuery.data?.meta

  function submit() {
    if (!form.invoiceId) return toast.danger('Tagihan wajib dipilih')
    if (!form.amount) return toast.danger('Jumlah wajib diisi')
    createMutation.mutate()
  }

  return (
    <div>
      <PageHeader
        title="Pembayaran"
        description="Catat pembayaran tagihan siswa, unggah bukti transfer, dan lakukan verifikasi kas."
        actions={
          canCreate && (
            <Button variant="primary" className="min-h-10 rounded-xl" onPress={() => setCreateOpen(true)}>
              <Plus />
              Catat Pembayaran
            </Button>
          )
        }
      />

      <DataTable<Row>
        label="Daftar pembayaran"
        entityLabel="pembayaran"
        columns={[
          { label: 'No. Tagihan' },
          { label: 'Siswa' },
          { label: 'Jumlah', align: 'end', numeric: true },
          { label: 'Metode' },
          { label: 'Bukti' },
          { label: 'Status' },
          { label: 'Aksi', align: 'end' },
        ]}
        rows={items}
        isLoading={listQuery.isLoading}
        isFetching={listQuery.isFetching}
        isError={listQuery.isError}
        errorTitle="Gagal memuat data pembayaran"
        errorMessage={listQuery.error ? getErrorMessage(listQuery.error) : undefined}
        onRetry={() => void listQuery.refetch()}
        clientSearch={(r, q) =>
          [r.invoice?.invoiceNumber, r.invoice?.student?.fullName, r.method, r.status].some((v) =>
            String(v ?? '').toLowerCase().includes(q),
          )
        }
        searchPlaceholder="Cari no. tagihan, siswa, atau metode..."
        filters={
          <SelectInput
            ariaLabel="Filter status"
            className="w-full sm:w-60"
            emptyLabel="Semua Status"
            options={[
              { value: 'MENUNGGU_VERIFIKASI', label: 'Menunggu Verifikasi' },
              { value: 'LUNAS', label: 'Lunas' },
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
        emptyTitle="Belum ada data pembayaran"
        emptyDescription={
          canCreate
            ? 'Catat pembayaran tagihan siswa untuk memproses verifikasi kas.'
            : 'Riwayat pembayaran akan muncul di sini setelah tercatat.'
        }
        emptyAction={
          canCreate
            ? { label: 'Catat Pembayaran', onPress: () => setCreateOpen(true) }
            : undefined
        }
        renderRow={(r) => [
          <span className="font-medium tabular-nums text-[#3E2B14]">{r.invoice?.invoiceNumber ?? '-'}</span>,
          <span className="font-semibold text-[#3E2B14]">{r.invoice?.student?.fullName ?? '-'}</span>,
          <span className="font-medium text-[#3E2B14]">{rupiah(r.amount)}</span>,
          r.method ?? '-',
          r.hasProof ? <Link className="cursor-pointer" onPress={() => openPrivateFile(`/payments/${r.id}/proof-url`)}>Lihat</Link> : '-',
          <StatusChip color={STATUS_COLOR[r.status]}>{label(r.status)}</StatusChip>,
          canUpdate && r.status === 'MENUNGGU_VERIFIKASI' ? (
            <RowActions>
              <Button size="sm" variant="primary" className="rounded-xl" onPress={() => verifyMutation.mutate({ id: r.id, approved: true })}><Check />Setujui</Button>
              <Button size="sm" variant="danger-soft" className="rounded-xl" onPress={() => verifyMutation.mutate({ id: r.id, approved: false })}><Xmark />Tolak</Button>
            </RowActions>
          ) : (
            <span className="text-xs text-muted">-</span>
          ),
        ]}
      />

      <Modal
        open={createOpen}
        title="Catat Pembayaran"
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
          <SelectInput
            label="Tagihan"
            required
            value={form.invoiceId}
            options={(invoicesQuery.data ?? []).map((i) => ({
              value: i.id,
              label: `${i.invoiceNumber} - ${i.student?.fullName ?? ''} (${rupiah(i.amount)})`,
            }))}
            onChange={(v) => {
              const inv = (invoicesQuery.data ?? []).find((i) => i.id === v)
              setForm({ ...form, invoiceId: v, amount: form.amount ?? inv?.amount })
            }}
          />
          <FormGrid>
            <TextInput label="Jumlah Bayar (Rp)" type="number" required value={form.amount} onChange={(v) => setForm({ ...form, amount: v })} />
            <TextInput label="Metode" placeholder="Transfer / Tunai" value={form.method} onChange={(v) => setForm({ ...form, method: v })} />
          </FormGrid>
          <div className="flex flex-col gap-1.5">
            <Label>Bukti Bayar (opsional)</Label>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" className="rounded-xl" onPress={() => fileRef.current?.click()}><ArrowUpFromLine />Pilih Berkas</Button>
              <span className="text-[13px] text-muted">{file ? file.name : 'Belum ada berkas'}</span>
            </div>
            <input
              ref={fileRef}
              type="file"
              hidden
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </div>
        </FormStack>
      </Modal>
    </div>
  )
}
