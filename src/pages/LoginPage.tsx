import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { Button, Card, FieldError, Input, Label, TextField, toast } from '@heroui/react'
import { Eye, EyeSlash, ShieldCheck, TriangleExclamation } from '@gravity-ui/icons'
import { useAuth } from '../auth/AuthContext'
import { getErrorMessage } from '../lib/api'
import logoLogin from '../assets/logo-vertical.png'

const DEMO_PASSWORD = import.meta.env.VITE_DEMO_PASSWORD || 'Annahl123!'

const DEMO_ACCOUNTS = [
  { username: 'admin', role: 'Admin TU', note: 'Akses penuh seluruh modul' },
  { username: 'guru', role: 'Guru', note: 'Akademik, nilai, tahfidz' },
  { username: 'kepsek', role: 'Kepala Sekolah', note: 'Monitoring & approval rapor' },
  { username: 'yayasan', role: 'Yayasan', note: 'Monitoring lembaga' },
] as const

const PLATFORM_PILLARS = [
  {
    title: 'Akademik & E-Rapor Terintegrasi',
    detail: 'Penjadwalan, presensi harian, penilaian terkunci, hingga cetak rapor PDF.',
  },
  {
    title: 'Pemantauan Tahfidz & Mutaba\'ah',
    detail: 'Rekam setoran hafalan dan amalan harian santri secara terstruktur.',
  },
  {
    title: 'Administrasi, PPDB & Keuangan',
    detail: 'Pengelolaan siswa, kepegawaian, tagihan SPP, dan laporan kas terpusat.',
  },
] as const

export function LoginPage() {
  const { login, user } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<{ username?: string; password?: string }>({})

  if (user) {
    return <Navigate to="/dashboard" replace />
  }

  function applyDemoAccount(demoUsername: string) {
    setUsername(demoUsername)
    setPassword(DEMO_PASSWORD)
    setFieldErrors({})
    setFormError(null)
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const trimmedUser = username.trim()
    const nextErrors: { username?: string; password?: string } = {}
    if (!trimmedUser) nextErrors.username = 'Username wajib diisi'
    if (!password) nextErrors.password = 'Password wajib diisi'

    setFieldErrors(nextErrors)
    setFormError(null)
    if (Object.keys(nextErrors).length > 0) return

    setLoading(true)
    try {
      await login(trimmedUser, password)
      toast.success('Login berhasil')
      navigate('/dashboard', { replace: true })
    } catch (err) {
      const isRateLimited = axios.isAxiosError(err) && err.response?.status === 429
      const message = isRateLimited
        ? 'Terlalu banyak percobaan login. Tunggu beberapa saat sebelum mencoba lagi.'
        : getErrorMessage(err)
      setFormError(message)
      toast.danger(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[var(--color-canvas)] px-4 py-6 sm:px-6 sm:py-10">
      <svg
        aria-hidden="true"
        viewBox="0 0 600 400"
        fill="none"
        className="pointer-events-none absolute -top-24 -right-24 h-[420px] w-[620px] opacity-[0.06]"
      >
        <path
          d="M180 40l52 30v60l-52 30-52-30V70l52-30zm104 60l52 30v60l-52 30-52-30v-60l52-30zm-104 120l52 30v60l-52 30-52-30v-60l52-30zm208-60l52 30v60l-52 30-52-30v-60l52-30z"
          stroke="#3E2B14"
          strokeWidth="1.5"
        />
        <path
          d="M90 290c95-72 205-72 300 0M140 340c90-64 185-64 275 0"
          stroke="#3E2B14"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
      </svg>

      <Card className="relative z-10 w-full max-w-4xl overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-0 shadow-overlay">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <section className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#FBBF24] to-[#F59E0B] px-6 py-6 text-[var(--color-ink-primary)] sm:px-8 lg:col-span-5 lg:py-9">
            <svg
              aria-hidden="true"
              viewBox="0 0 260 220"
              fill="none"
              className="pointer-events-none absolute -right-8 -bottom-6 h-52 w-64 opacity-[0.09]"
            >
              <path
                d="M110 22l38 22v44l-38 22-38-22V44l38-22zm76 44l38 22v44l-38 22-38-22V88l38-22zm-76 88l38 22v44l-38 22-38-22v-44l38-22z"
                stroke="#3E2B14"
                strokeWidth="1.5"
              />
              <path
                d="M20 175c65-54 145-54 210 0"
                stroke="#3E2B14"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>

            <div className="relative z-10 flex items-center gap-4 lg:flex-col lg:items-start lg:gap-5">
              <div className="flex shrink-0 items-center justify-center rounded-xl bg-[var(--color-surface)] p-2.5 shadow-sm ring-1 ring-[#3E2B14]/10">
                <img
                  src={logoLogin}
                  alt="Logo RQ An Nahl"
                  width={96}
                  height={72}
                  fetchPriority="high"
                  className="h-12 w-16 object-contain lg:h-[72px] lg:w-24"
                />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-[var(--color-ink-primary)] sm:text-2xl">
                  SIAK RQ An Nahl
                </h1>
                <p className="mt-1 text-sm leading-relaxed text-[var(--color-ink-primary)]/90">
                  Sistem Informasi Akademik Terpadu Sekolah dan Rumah Qur&apos;an An Nahl.
                </p>
              </div>
            </div>

            <div className="relative z-10 mt-8 hidden space-y-4 border-t border-[#3E2B14]/15 pt-6 lg:block">
              {PLATFORM_PILLARS.map((item) => (
                <div key={item.title} className="flex items-start gap-2.5">
                  <ShieldCheck
                    className="mt-0.5 size-4 shrink-0 text-[var(--color-ink-primary)]"
                    aria-hidden="true"
                  />
                  <div>
                    <div className="text-sm font-bold text-[var(--color-ink-primary)]">
                      {item.title}
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-ink-primary)]/85">
                      {item.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <p className="relative z-10 mt-6 hidden text-xs font-medium text-[var(--color-ink-primary)]/80 lg:block">
              Akses setiap modul disesuaikan otomatis berdasarkan peran akun Anda.
            </p>
          </section>

          <section className="bg-[var(--color-surface)] px-6 py-7 sm:px-8 sm:py-9 lg:col-span-7">
            <div className="mb-6">
              <h2 className="text-xl font-bold tracking-tight text-[var(--color-ink-primary)]">
                Masuk ke Akun
              </h2>
              <p className="mt-1 text-sm text-[var(--color-ink-secondary)]">
                Masukkan kredensial akun untuk mengakses dasbor dan data akademik.
              </p>
            </div>

            <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-[#991B1B]/25 bg-[#FEE2E2] px-3.5 py-3 text-sm text-[#991B1B]"
                >
                  <TriangleExclamation className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              <TextField
                className="w-full"
                isRequired
                isInvalid={!!fieldErrors.username}
                value={username}
                onChange={(val) => {
                  setUsername(val)
                  setFieldErrors((prev) => ({ ...prev, username: undefined }))
                  setFormError(null)
                }}
              >
                <Label className="text-[var(--color-ink-secondary)]">Username</Label>
                <Input
                  className="rounded-xl"
                  placeholder="Masukkan username"
                  autoComplete="username"
                  autoFocus
                />
                {fieldErrors.username && <FieldError>{fieldErrors.username}</FieldError>}
              </TextField>

              <TextField
                className="w-full"
                type={showPassword ? 'text' : 'password'}
                isRequired
                isInvalid={!!fieldErrors.password}
                value={password}
                onChange={(val) => {
                  setPassword(val)
                  setFieldErrors((prev) => ({ ...prev, password: undefined }))
                  setFormError(null)
                }}
              >
                <Label className="text-[var(--color-ink-secondary)]">Password</Label>
                <div className="relative flex w-full items-center">
                  <Input
                    className="w-full rounded-xl pr-11"
                    placeholder="Masukkan password"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-1.5 flex size-9 items-center justify-center rounded-lg text-[var(--color-ink-secondary)] transition-colors hover:bg-[var(--color-primary-tint)] hover:text-[var(--color-ink-primary)]"
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? (
                      <EyeSlash className="size-4" aria-hidden="true" />
                    ) : (
                      <Eye className="size-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {fieldErrors.password && <FieldError>{fieldErrors.password}</FieldError>}
              </TextField>

              <Button
                fullWidth
                type="submit"
                variant="primary"
                isPending={loading}
                isDisabled={loading}
                className="mt-1 min-h-11 rounded-xl"
              >
                {loading ? 'Memverifikasi...' : 'Masuk'}
              </Button>
            </form>

            <div className="mt-7 border-t border-[var(--color-border)] pt-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-ink-secondary)]">
                  Akun Demo Pengujian
                </span>
                <span className="rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] px-2 py-0.5 text-xs text-[var(--color-ink-secondary)]">
                  Password:{' '}
                  <code className="font-semibold text-[var(--color-ink-primary)]">{DEMO_PASSWORD}</code>
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {DEMO_ACCOUNTS.map((acc) => {
                  const selected = username === acc.username
                  return (
                    <button
                      key={acc.username}
                      type="button"
                      onClick={() => applyDemoAccount(acc.username)}
                      className={`flex min-h-11 flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                        selected
                          ? 'border-[var(--color-primary-hover)] bg-[var(--color-primary-soft)] text-[var(--color-ink-primary)]'
                          : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-primary-tint)]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--color-ink-primary)]">
                          {acc.role}
                        </span>
                        <code className="rounded bg-[var(--color-canvas)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--color-ink-secondary)]">
                          {acc.username}
                        </code>
                      </div>
                      <span className="mt-0.5 text-[11px] text-[var(--color-ink-secondary)]">
                        {acc.note}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </section>
        </div>
      </Card>
    </main>
  )
}
