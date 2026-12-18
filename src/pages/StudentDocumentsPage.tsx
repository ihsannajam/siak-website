import { useRef, useState } from 'react'
import { DOCUMENT_LABEL, REQUIRED_DOCUMENTS } from '../config/studentFields'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@heroui/react'
import { api, getErrorMessage, openStudentDocument } from '../lib/api'
import type { ApiResponse } from '../lib/types'
import { Modal } from '../components/Modal'
import { useAuth } from '../auth/AuthContext'
import { Button, Link } from '@heroui/react'
import { ArrowUpFromLine } from '@gravity-ui/icons'
import {
  DataTable, FormStack, Loader, PageHeader, RowActions, SectionTitle, SelectInput,
  StatusChip,
} from '../components/ui'

type Row = Record<string, any>

const DOC_TYPES = REQUIRED_DOCUMENTS.filter((d) => d.value)

export function StudentDocumentsPage() {
  const { hasPermission } = useAuth()
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [search, setSearch] = useState('')
  const [activeStudent, setActiveStudent] = useState<Row | null>(null)

  // Document management is backed by the students endpoints.
  const canUpload = hasPermission('students.update') || hasPermission('student-documents.create')

  const listQuery = useQuery({
    queryKey: ['students-docpicker', page, limit, search],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<Row[]>>('/students', { params: { page, limit, search } })
      return data
    },
  })

  const items = listQuery.data?.data ?? []
  const meta = listQuery.data?.meta

  return (
    <div>
      <PageHeader
        title="Dokumen Siswa"
        description="Kelola dan unggah berkas persyaratan administrasi siswa."
      />

      <DataTable<Row>
        label="Daftar siswa"
        entityLabel="siswa"
        columns={[
          { label: 'NIS' },
          { label: 'Nama' },
          { label: 'Kelas' },
          { label: 'Aksi', align: 'end' },
        ]}
        rows={items}
        isLoading={listQuery.isLoading}
        isFetching={listQuery.isFetching}
        isError={listQuery.isError}
        errorTitle="Gagal memuat daftar siswa"
        errorMessage={listQuery.error ? getErrorMessage(listQuery.error) : undefined}
        onRetry={() => void listQuery.refetch()}
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(1) }}
        searchPlaceholder="Cari siswa (nama atau NIS)..."
        hasActiveFilters={Boolean(search)}
        onResetFilters={() => { setSearch(''); setPage(1) }}
        onRefresh={() => void listQuery.refetch()}
        meta={meta}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(nextLimit) => {
          setLimit(nextLimit)
          setPage(1)
        }}
        emptyTitle="Belum ada data siswa"
        emptyDescription="Tambahkan data siswa terlebih dahulu untuk mengelola berkas persyaratannya."
        renderRow={(s) => [
          <span className="tabular-nums">{s.nis ?? '-'}</span>,
          <span className="font-semibold text-[#3E2B14]">{s.fullName}</span>,
          s.classAssignments?.[0]?.class?.name ?? '-',
          <RowActions>
            <Button size="sm" variant="secondary" className="rounded-xl" onPress={() => setActiveStudent(s)}>
              Kelola Dokumen
            </Button>
          </RowActions>,
        ]}
      />

      {activeStudent && (
        <DocumentManager student={activeStudent} canUpload={canUpload} onClose={() => setActiveStudent(null)} />
      )}
    </div>
  )
}

function DocumentManager({
  student,
  canUpload,
  onClose,
}: {
  student: Row
  canUpload: boolean
  onClose: () => void
}) {
  const qc = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const [docType, setDocType] = useState(DOC_TYPES[0].value)

  const docsQuery = useQuery({
    queryKey: ['student-docs', student.id],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<Row[]>>(`/students/${student.id}/documents`)
      return data.data
    },
  })

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('docType', docType)
      return api.post(`/students/${student.id}/documents`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    },
    onSuccess: () => {
      toast.success('Dokumen diunggah')
      qc.invalidateQueries({ queryKey: ['student-docs', student.id] })
    },
    onError: (e) => toast.danger(getErrorMessage(e)),
  })

  const docs = docsQuery.data ?? []

  return (
    <Modal
      open
      title={`Dokumen: ${student.fullName}`}
      onClose={onClose}
      footer={<Button variant="outline" className="rounded-xl" onPress={onClose}>Tutup</Button>}
    >
      <FormStack>
        {canUpload && (
          <div className="flex items-end gap-2">
            <SelectInput label="Jenis Dokumen" noEmpty options={DOC_TYPES} value={docType} onChange={setDocType} />
            <Button variant="primary" className="rounded-xl" onPress={() => fileRef.current?.click()} isPending={uploadMutation.isPending}>
              <ArrowUpFromLine />{uploadMutation.isPending ? 'Mengunggah...' : 'Upload'}
            </Button>
            <input
              ref={fileRef}
              type="file"
              hidden
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) uploadMutation.mutate(f)
                e.target.value = ''
              }}
            />
          </div>
        )}

        <SectionTitle>Dokumen Tersimpan</SectionTitle>
        {docsQuery.isLoading && <Loader />}
        {!docsQuery.isLoading && docs.length === 0 && <p className="text-muted">Belum ada dokumen.</p>}
        <ul className="flex flex-col gap-2">
          {docs.map((d) => (
            <li
              key={d.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] px-3.5 py-2.5"
            >
              <StatusChip>{DOCUMENT_LABEL[d.docType] ?? d.docType}</StatusChip>
              <Link className="cursor-pointer" onPress={() => openStudentDocument(student.id, d.id)}>{d.fileName}</Link>
            </li>
          ))}
        </ul>
      </FormStack>
    </Modal>
  )
}
