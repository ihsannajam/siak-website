import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@heroui/react'
import { api, getErrorMessage } from '../lib/api'
import type { ApiResponse } from '../lib/types'
import { Modal } from '../components/Modal'
import { useAuth } from '../auth/AuthContext'
import { Button } from '@heroui/react'
import { ArrowDownToLine, Check, Lock, PaperPlane, Plus } from '@gravity-ui/icons'
import {
  DataTable, FormGrid, FormStack, PageHeader, RowActions, SelectInput, StatusChip,
  TextAreaInput, type ChipColor,
} from '../components/ui'

type Row = Record<string, any>

const STATUS_COLOR: Record<string, ChipColor> = {
  DRAFT: 'warning',
  SUBMITTED: 'warning',
  LOCKED: 'danger',
  APPROVED: 'success',
}

export function ReportCardsPage() {
  const qc = useQueryClient()
  const { hasPermission } = useAuth()
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [genOpen, setGenOpen] = useState(false)
  const [form, setForm] = useState<Row>({})

  const canCreate = hasPermission('report-cards.create')
  const canUpdate = hasPermission('report-cards.update')

  const studentsQuery = useQuery({
    queryKey: ['options', '/students'],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<Row[]>>('/students', { params: { all: true } })
      return data.data
    },
  })
  const semestersQuery = useQuery({
    queryKey: ['options', '/semesters'],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<Row[]>>('/semesters', { params: { all: true } })
      return data.data
    },
  })
  const classesQuery = useQuery({
    queryKey: ['options', '/classes'],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<Row[]>>('/classes', { params: { all: true } })
      return data.data
    },
  })

  const listQuery = useQuery({
    queryKey: ['report-cards', page, limit],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<Row[]>>('/report-cards', { params: { page, limit } })
      return data
    },
  })

  const generateMutation = useMutation({
    mutationFn: async () =>
      api.post('/report-cards/generate', {
        studentId: form.studentId,
        semesterId: form.semesterId,
        classId: form.classId || null,
        attitudeNote: form.attitudeNote || null,
        teacherNote: form.teacherNote || null,
      }),
    onSuccess: () => {
      toast.success('E-rapor berhasil di-generate')
      setGenOpen(false)
      setForm({})
      qc.invalidateQueries({ queryKey: ['report-cards'] })
    },
    onError: (e) => toast.danger(getErrorMessage(e)),
  })

  const actionMutation = useMutation({
    mutationFn: async (p: { id: string; action: string }) => api.post(`/report-cards/${p.id}/${p.action}`),
    onSuccess: () => {
      toast.success('Status rapor diperbarui')
      qc.invalidateQueries({ queryKey: ['report-cards'] })
    },
    onError: (e) => toast.danger(getErrorMessage(e)),
  })

  async function downloadPdf(row: Row) {
    try {
      const res = await api.get(`/report-cards/${row.id}/pdf`, { responseType: 'blob' })
      const url = URL.createObjectURL(res.data as Blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `rapor-${row.student?.fullName ?? row.id}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      toast.danger(getErrorMessage(e))
    }
  }

  const items = listQuery.data?.data ?? []
  const meta = listQuery.data?.meta

  function submit() {
    if (!form.studentId) return toast.danger('Siswa wajib dipilih')
    if (!form.semesterId) return toast.danger('Semester wajib dipilih')
    generateMutation.mutate()
  }

  return (
    <div>
      <PageHeader
        title="E-Rapor"
        description="Generate e-rapor semester, unduh PDF, serta kelola alur submit, kunci, dan persetujuan."
        actions={
          canCreate && (
            <Button variant="primary" className="min-h-10 rounded-xl" onPress={() => setGenOpen(true)}>
              <Plus />
              Generate E-Rapor
            </Button>
          )
        }
      />

      <DataTable<Row>
        label="Daftar rapor"
        entityLabel="rapor"
        columns={[
          { label: 'Siswa' },
          { label: 'Kelas' },
          { label: 'Rata-rata', align: 'end', numeric: true },
          { label: 'Status' },
          { label: 'Aksi', align: 'end' },
        ]}
        rows={items}
        isLoading={listQuery.isLoading}
        isFetching={listQuery.isFetching}
        isError={listQuery.isError}
        errorTitle="Gagal memuat data e-rapor"
        errorMessage={listQuery.error ? getErrorMessage(listQuery.error) : undefined}
        onRetry={() => void listQuery.refetch()}
        clientSearch={(r, q) =>
          [r.student?.fullName, r.class?.name, r.status].some((v) =>
            String(v ?? '').toLowerCase().includes(q),
          )
        }
        searchPlaceholder="Cari nama siswa, kelas, atau status..."
        onRefresh={() => void listQuery.refetch()}
        meta={meta}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(nextLimit) => {
          setLimit(nextLimit)
          setPage(1)
        }}
        emptyTitle="Belum ada data e-rapor"
        emptyDescription={
          canCreate
            ? 'Generate e-rapor semester untuk mulai mengumpulkan nilai dan catatan siswa.'
            : 'Daftar e-rapor akan muncul di sini setelah di-generate.'
        }
        emptyAction={
          canCreate
            ? { label: 'Generate E-Rapor', onPress: () => setGenOpen(true) }
            : undefined
        }
        renderRow={(r) => [
          <span className="font-semibold text-[#3E2B14]">{r.student?.fullName ?? '-'}</span>,
          r.class?.name ?? '-',
          r.averageScore ?? '-',
          <StatusChip color={STATUS_COLOR[r.status]}>{r.status}</StatusChip>,
          <RowActions>
            <Button size="sm" variant="secondary" className="rounded-xl" onPress={() => downloadPdf(r)}><ArrowDownToLine />PDF</Button>
            {canUpdate && r.status === 'DRAFT' && (
              <Button size="sm" variant="primary" className="rounded-xl" onPress={() => actionMutation.mutate({ id: r.id, action: 'submit' })}><PaperPlane />Submit</Button>
            )}
            {canUpdate && r.status === 'SUBMITTED' && (
              <Button size="sm" variant="primary" className="rounded-xl" onPress={() => actionMutation.mutate({ id: r.id, action: 'lock' })}><Lock />Kunci</Button>
            )}
            {canUpdate && r.status === 'LOCKED' && (
              <Button size="sm" variant="primary" className="rounded-xl" onPress={() => actionMutation.mutate({ id: r.id, action: 'approve' })}><Check />Setujui</Button>
            )}
          </RowActions>,
        ]}
      />

      <Modal
        open={genOpen}
        title="Generate E-Rapor"
        onClose={() => setGenOpen(false)}
        footer={
          <>
            <Button variant="outline" className="rounded-xl" onPress={() => setGenOpen(false)}>Batal</Button>
            <Button variant="primary" className="rounded-xl" onPress={submit} isPending={generateMutation.isPending}>
              {generateMutation.isPending ? 'Memproses...' : 'Generate'}
            </Button>
          </>
        }
      >
        <FormStack>
          <p className="text-[13px] text-muted">
            Nilai siswa pada semester terpilih akan diakumulasikan menjadi rata-rata rapor.
          </p>
          <SelectInput label="Siswa" required value={form.studentId} onChange={(v) => setForm({ ...form, studentId: v })}
            options={(studentsQuery.data ?? []).map((s) => ({ value: s.id, label: s.fullName }))} />
          <FormGrid>
            <SelectInput label="Semester" required value={form.semesterId} onChange={(v) => setForm({ ...form, semesterId: v })}
              options={(semestersQuery.data ?? []).map((s) => ({ value: s.id, label: `${s.type} ${s.academicYear?.name ?? ''}` }))} />
            <SelectInput label="Kelas" value={form.classId} onChange={(v) => setForm({ ...form, classId: v })}
              options={(classesQuery.data ?? []).map((c) => ({ value: c.id, label: c.name }))} />
          </FormGrid>
          <TextAreaInput label="Catatan Sikap" rows={2} value={form.attitudeNote} onChange={(v) => setForm({ ...form, attitudeNote: v })} />
          <TextAreaInput label="Catatan Wali Kelas" rows={2} value={form.teacherNote} onChange={(v) => setForm({ ...form, teacherNote: v })} />
        </FormStack>
      </Modal>
    </div>
  )
}
