import type { ComponentType, ReactNode, SVGProps } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button, Card } from '@heroui/react'
import {
  ArrowRotateLeft,
  BookOpen,
  Briefcase,
  ChartColumn,
  CircleCheck,
  ClockArrowRotateLeft,
  Fingerprint,
  GraduationCap,
  PersonPlus,
  SealCheck,
  TriangleExclamation,
  Wallet,
} from '@gravity-ui/icons'
import { api, getErrorMessage } from '../lib/api'
import { useAuth } from '../auth/AuthContext'
import type { ApiResponse } from '../lib/types'
import { DataTable } from '../components/DataTable'
import { PageHeader, StatusChip, type ChipColor } from '../components/ui'

interface DashboardData {
  students: { active: number; presentToday: number }
  ppdb: { total: number; accepted: number }
  employees: { total: number; presentToday: number }
  grades: { reportCardsPending: number; reportCardsApproved: number }
  finance: {
    cashIn: number
    cashOut: number
    balance: number
    paidInvoices: number
    outstanding: number
    pendingPayments: number
  }
  assets: { total: number; broken: number }
  tahfidz: { quality: string; count: number }[]
  recentActivities: { id: string; action: string; module?: string; detail?: string; createdAt: string }[]
}

type IconType = ComponentType<SVGProps<SVGSVGElement>>

const IDR_FORMATTER = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

const DATETIME_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

const TAHFIDZ_META: Record<string, { label: string; color: ChipColor }> = {
  MUMTAZ: { label: 'Mumtaz', color: 'success' },
  JAYYID_JIDDAN: { label: 'Jayyid Jiddan', color: 'info' },
  JAYYID: { label: 'Jayyid', color: 'warning' },
  MAQBUL: { label: 'Maqbul', color: 'accent' },
}

const ACTION_COLOR: Record<string, ChipColor> = {
  CREATE: 'success',
  APPROVE: 'success',
  VERIFY: 'success',
  UPDATE: 'info',
  LOCK: 'warning',
  DELETE: 'danger',
  LOGIN: 'accent',
}

function KpiCard({
  icon: Icon,
  label,
  value,
  sublabel,
  highlight = false,
}: {
  icon: IconType
  label: string
  value: string | number
  sublabel: string
  highlight?: boolean
}) {
  return (
    <Card
      className={`flex-row items-start gap-3.5 rounded-xl border p-4 shadow-surface ${
        highlight
          ? 'border-[var(--color-primary)]/60 bg-[var(--color-primary-tint)]'
          : 'border-[var(--color-border)] bg-[var(--color-surface)]'
      }`}
    >
      <div
        className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${
          highlight
            ? 'bg-[var(--color-primary)] text-[var(--color-ink-primary)]'
            : 'bg-[var(--color-primary-soft)] text-[var(--color-primary-hover)]'
        }`}
      >
        <Icon className="size-5" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-medium text-[var(--color-ink-secondary)]">{label}</div>
        <div className="mt-0.5 truncate text-2xl font-bold tracking-tight tabular-nums text-[var(--color-ink-primary)]">
          {value}
        </div>
        <div className="mt-1 truncate text-xs tabular-nums text-[var(--color-ink-secondary)]">
          {sublabel}
        </div>
      </div>
    </Card>
  )
}

function InfoRow({
  label,
  children,
  tone = 'text-[var(--color-ink-primary)]',
}: {
  label: string
  children: ReactNode
  tone?: string
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-[var(--color-border)] py-2.5 last:border-0">
      <span className="text-sm text-[var(--color-ink-secondary)]">{label}</span>
      <strong className={`text-sm font-semibold tabular-nums ${tone}`}>{children}</strong>
    </div>
  )
}

function SectionCard({
  icon: Icon,
  title,
  subtitle,
  children,
  className = '',
}: {
  icon: IconType
  title: string
  subtitle?: string
  children: ReactNode
  className?: string
}) {
  return (
    <Card
      className={`rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-0 shadow-surface ${className}`}
    >
      <Card.Header className="flex-row items-center justify-between gap-2 border-b border-[var(--color-border)] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary-hover)]">
            <Icon className="size-4" aria-hidden="true" />
          </div>
          <div>
            <Card.Title className="text-sm font-bold text-[var(--color-ink-primary)]">
              {title}
            </Card.Title>
            {subtitle && (
              <p className="text-xs text-[var(--color-ink-secondary)]">{subtitle}</p>
            )}
          </div>
        </div>
      </Card.Header>
      <Card.Content className="gap-0 px-5 py-3">{children}</Card.Content>
    </Card>
  )
}

function ProgressMetric({
  label,
  percent,
  helper,
}: {
  label: string
  percent: number
  helper: string
}) {
  const clamped = Math.max(0, Math.min(100, percent))
  return (
    <div className="mt-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas)] p-3">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[var(--color-ink-primary)]">{label}</span>
        <span className="font-bold tabular-nums text-[var(--color-ink-primary)]">{clamped}%</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--color-border)]"
      >
        <div
          className="h-full rounded-full bg-[var(--color-primary)] transition-[width] duration-300 motion-reduce:transition-none"
          style={{ width: `${clamped}%` }}
        />
      </div>
      <p className="mt-1.5 text-[11px] tabular-nums text-[var(--color-ink-secondary)]">{helper}</p>
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Memuat ringkasan dashboard">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, idx) => (
          <Card
            key={idx}
            className="flex-row items-center gap-3.5 border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
          >
            <div className="size-11 shrink-0 animate-pulse rounded-xl bg-surface-secondary motion-reduce:animate-none" />
            <div className="flex-1 space-y-2">
              <div className="h-3 w-20 animate-pulse rounded bg-surface-secondary motion-reduce:animate-none" />
              <div className="h-6 w-24 animate-pulse rounded bg-surface-secondary motion-reduce:animate-none" />
              <div className="h-3 w-28 animate-pulse rounded bg-surface-secondary motion-reduce:animate-none" />
            </div>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="h-64 animate-pulse rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] motion-reduce:animate-none lg:col-span-7" />
        <div className="h-64 animate-pulse rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] motion-reduce:animate-none lg:col-span-5" />
      </div>
      <div className="h-56 animate-pulse rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] motion-reduce:animate-none" />
      <span className="sr-only">Memuat dashboard...</span>
    </div>
  )
}

export function DashboardPage() {
  const { user, hasPermission, hasRole } = useAuth()
  const canRead = hasPermission('dashboard.read')

  const endpoint = hasRole('KEPALA_SEKOLAH')
    ? '/dashboard/headmaster'
    : hasRole('YAYASAN')
      ? '/dashboard/foundation'
      : '/dashboard/summary'

  const roleScopeLabel = hasRole('KEPALA_SEKOLAH')
    ? 'Ringkasan monitoring Kepala Sekolah'
    : hasRole('YAYASAN')
      ? 'Ringkasan monitoring Yayasan'
      : 'Ringkasan operasional akademik dan administrasi'

  const dashboardQuery = useQuery({
    queryKey: ['dashboard', endpoint],
    enabled: canRead,
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<DashboardData>>(endpoint)
      return data.data
    },
  })

  if (!canRead) {
    return (
      <div className="space-y-4">
        <PageHeader
          title={`Selamat datang, ${user?.fullName ?? ''}`}
          description="Pilih modul pada menu navigasi untuk mulai bekerja."
        />
        <Card className="border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-surface">
          <p className="text-sm text-[var(--color-ink-secondary)]">
            Akun Anda tidak memiliki akses ke ringkasan dashboard. Gunakan menu di sebelah kiri untuk membuka modul yang tersedia.
          </p>
        </Card>
      </div>
    )
  }

  const d = dashboardQuery.data
  const totalBilling = d ? d.finance.paidInvoices + d.finance.outstanding : 0
  const collectionPercent = totalBilling > 0 ? Math.round((d!.finance.paidInvoices / totalBilling) * 100) : 0
  const totalRapor = d ? d.grades.reportCardsApproved + d.grades.reportCardsPending : 0
  const raporPercent =
    totalRapor > 0 ? Math.round((d!.grades.reportCardsApproved / totalRapor) * 100) : 0
  const totalTahfidz = d ? d.tahfidz.reduce((sum, item) => sum + item.count, 0) : 0

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-2xl border border-[#F59E0B]/40 bg-gradient-to-r from-[#FBBF24] to-[#F59E0B] px-5 py-5 text-[var(--color-ink-primary)] shadow-surface sm:px-7 sm:py-6">
        <svg
          aria-hidden="true"
          viewBox="0 0 360 160"
          fill="none"
          className="pointer-events-none absolute top-0 right-0 h-full w-72 opacity-[0.09] sm:w-88"
        >
          <path
            d="M170 18l30 17v35l-30 17-30-17V35l30-17zm60 34l30 17v35l-30 17-30-17V69l30-17zm-60 69l30 17v35l-30 17-30-17v-35l30-17zm120-35l30 17v35l-30 17-30-17v-35l30-17z"
            stroke="#3E2B14"
            strokeWidth="1.5"
          />
          <path
            d="M72 138c70-58 148-58 228 0M110 154c62-44 134-44 206 0"
            stroke="#3E2B14"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>

        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <span className="inline-block rounded-full bg-white/65 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--color-ink-primary)]">
              Dashboard SIAK RQ An Nahl
            </span>
            <h1 className="mt-2 text-xl font-bold tracking-tight text-[var(--color-ink-primary)] sm:text-2xl">
              Selamat datang kembali, {user?.fullName ?? 'Pengguna'}
            </h1>
            <p className="mt-1 text-sm font-medium text-[var(--color-ink-primary)]/85">
              {roleScopeLabel}
            </p>
          </div>

          <Button
            size="sm"
            variant="outline"
            isDisabled={dashboardQuery.isFetching}
            className="shrink-0 self-start rounded-xl border-[#3E2B14]/15 bg-white/90 font-semibold text-[var(--color-ink-primary)] hover:bg-white sm:self-center"
            onPress={() => void dashboardQuery.refetch()}
          >
            <ArrowRotateLeft
              aria-hidden="true"
              className={dashboardQuery.isFetching ? 'animate-spin motion-reduce:animate-none' : ''}
            />
            Muat ulang
          </Button>
        </div>
      </section>

      {dashboardQuery.isLoading ? (
        <DashboardSkeleton />
      ) : dashboardQuery.isError || !d ? (
        <Card className="border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center shadow-surface">
          <div className="mx-auto flex max-w-md flex-col items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-xl bg-[#FEE2E2] text-[#991B1B]">
              <TriangleExclamation className="size-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="font-bold text-[var(--color-ink-primary)]">
                Gagal memuat ringkasan dashboard
              </p>
              <p className="text-xs text-[var(--color-ink-secondary)]">
                {dashboardQuery.error ? getErrorMessage(dashboardQuery.error) : 'Data tidak tersedia.'}
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              className="rounded-xl"
              onPress={() => void dashboardQuery.refetch()}
            >
              <ArrowRotateLeft aria-hidden="true" />
              Coba lagi
            </Button>
          </div>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              icon={GraduationCap}
              label="Siswa Aktif"
              value={d.students.active}
              sublabel={`Hadir hari ini: ${d.students.presentToday}`}
            />
            <KpiCard
              icon={PersonPlus}
              label="Pendaftar PPDB"
              value={d.ppdb.total}
              sublabel={`Status diterima: ${d.ppdb.accepted}`}
            />
            <KpiCard
              icon={Briefcase}
              label="Total Pegawai"
              value={d.employees.total}
              sublabel={`Hadir hari ini: ${d.employees.presentToday}`}
            />
            <KpiCard
              icon={Wallet}
              label="Saldo Kas"
              value={IDR_FORMATTER.format(d.finance.balance)}
              sublabel={`Menunggu verifikasi: ${d.finance.pendingPayments}`}
              highlight
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            <SectionCard
              icon={Wallet}
              title="Ringkasan Keuangan"
              subtitle="Arus kas, tagihan lunas, dan tunggakan berjalan"
              className="lg:col-span-7"
            >
              <InfoRow label="Kas Masuk" tone="text-[#166534]">
                {IDR_FORMATTER.format(d.finance.cashIn)}
              </InfoRow>
              <InfoRow label="Kas Keluar" tone="text-[#991B1B]">
                {IDR_FORMATTER.format(d.finance.cashOut)}
              </InfoRow>
              <InfoRow label="Saldo Kas" tone="font-bold text-[var(--color-ink-primary)]">
                {IDR_FORMATTER.format(d.finance.balance)}
              </InfoRow>
              <InfoRow label="Tagihan Lunas" tone="text-[#166534]">
                {IDR_FORMATTER.format(d.finance.paidInvoices)}
              </InfoRow>
              <InfoRow label="Total Tunggakan" tone="text-[#92400E]">
                {IDR_FORMATTER.format(d.finance.outstanding)}
              </InfoRow>
              <InfoRow label="Pembayaran Menunggu Verifikasi">
                <StatusChip color={d.finance.pendingPayments > 0 ? 'warning' : 'default'}>
                  {d.finance.pendingPayments} transaksi
                </StatusChip>
              </InfoRow>
              {totalBilling > 0 && (
                <ProgressMetric
                  label="Rasio Pelunasan Tagihan"
                  percent={collectionPercent}
                  helper={`Lunas ${IDR_FORMATTER.format(d.finance.paidInvoices)} dari total ${IDR_FORMATTER.format(totalBilling)}`}
                />
              )}
            </SectionCard>

            <div className="flex flex-col gap-4 lg:col-span-5">
              <SectionCard
                icon={SealCheck}
                title="E-Rapor, Presensi & Aset"
                subtitle="Status persetujuan rapor dan inventaris"
              >
                <InfoRow label="Rapor Belum Selesai">{d.grades.reportCardsPending}</InfoRow>
                <InfoRow label="Rapor Disetujui" tone="text-[#166534]">
                  {d.grades.reportCardsApproved}
                </InfoRow>
                <InfoRow label="Presensi Hari Ini (Siswa / Pegawai)">
                  <span className="inline-flex items-center gap-2">
                    <ChartColumn className="size-3.5 text-[var(--color-ink-secondary)]" aria-hidden="true" />
                    {d.students.presentToday}
                    <span className="text-[var(--color-ink-muted)]">/</span>
                    <Fingerprint className="size-3.5 text-[var(--color-ink-secondary)]" aria-hidden="true" />
                    {d.employees.presentToday}
                  </span>
                </InfoRow>
                <InfoRow label="Total Aset Sekolah">
                  <span>
                    {d.assets.total} unit{' '}
                    <span className="text-xs font-medium text-[var(--color-ink-secondary)]">
                      (rusak: {d.assets.broken})
                    </span>
                  </span>
                </InfoRow>
                {totalRapor > 0 && (
                  <ProgressMetric
                    label="Progres Persetujuan E-Rapor"
                    percent={raporPercent}
                    helper={`${d.grades.reportCardsApproved} disetujui dari ${totalRapor} rapor`}
                  />
                )}
              </SectionCard>

              <SectionCard
                icon={BookOpen}
                title="Capaian Tahfidz"
                subtitle="Distribusi kualitas setoran hafalan"
              >
                {d.tahfidz.length === 0 ? (
                  <p className="py-2 text-xs text-[var(--color-ink-secondary)]">
                    Belum ada catatan setoran tahfidz.
                  </p>
                ) : (
                  <div className="space-y-3 py-1">
                    {d.tahfidz.map((t) => {
                      const meta = TAHFIDZ_META[t.quality] ?? {
                        label: t.quality.replaceAll('_', ' '),
                        color: 'default' as ChipColor,
                      }
                      const share = totalTahfidz > 0 ? Math.round((t.count / totalTahfidz) * 100) : 0
                      return (
                        <div key={t.quality} className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <StatusChip color={meta.color}>
                              <span className="inline-flex items-center gap-1">
                                <CircleCheck className="size-3" aria-hidden="true" />
                                {meta.label}
                              </span>
                            </StatusChip>
                            <span className="text-xs font-semibold tabular-nums text-[var(--color-ink-primary)]">
                              {t.count} setoran ({share}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-border)]">
                            <div
                              className="h-full rounded-full bg-[var(--color-primary)]"
                              style={{ width: `${share}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </SectionCard>
            </div>
          </div>

          <DataTable
            label="Daftar aktivitas terbaru sistem"
            entityLabel="aktivitas"
            headerContent={
              <div className="flex items-center gap-2.5">
                <div className="flex size-8 items-center justify-center rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary-hover)]">
                  <ClockArrowRotateLeft className="size-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[var(--color-ink-primary)]">
                    Aktivitas Terbaru
                  </h2>
                  <p className="text-xs text-[var(--color-ink-secondary)]">
                    Catatan perubahan data terbaru pada sistem
                  </p>
                </div>
              </div>
            }
            columns={[
              { label: 'Waktu' },
              { label: 'Aksi' },
              { label: 'Modul' },
              { label: 'Detail' },
            ]}
            rows={d.recentActivities}
            clientSearch={(activity, q) =>
              [activity.action, activity.module, activity.detail].some((val) =>
                String(val ?? '')
                  .toLowerCase()
                  .includes(q),
              )
            }
            searchPlaceholder="Cari aktivitas, modul, atau detail..."
            clientPaginate
            emptyTitle="Belum ada catatan aktivitas"
            emptyDescription="Perubahan data terbaru pada sistem akan tercatat otomatis di sini."
            renderRow={(activity) => [
              <span className="whitespace-nowrap text-xs tabular-nums">
                {DATETIME_FORMATTER.format(new Date(activity.createdAt))}
              </span>,
              <StatusChip color={ACTION_COLOR[activity.action] ?? 'info'}>
                {activity.action}
              </StatusChip>,
              <span className="whitespace-nowrap font-semibold text-[#3E2B14]">
                {activity.module ?? '-'}
              </span>,
              <span>{activity.detail ?? '-'}</span>,
            ]}
          />
        </>
      )}
    </div>
  )
}
