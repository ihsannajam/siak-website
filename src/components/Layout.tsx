import { Suspense, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Avatar, Button, Chip, Disclosure, Drawer, Spinner, Tooltip } from '@heroui/react'
import { ArrowRightFromSquare, Bars, ChevronsLeft, ChevronsRight } from '@gravity-ui/icons'
import { api } from '../lib/api'
import { useAuth } from '../auth/AuthContext'
import { MenuIcon } from '../lib/icons'
import type { ApiResponse, MenuItem } from '../lib/types'
import logoHorizontal from '../assets/logo-horizontal.png'
import logoVertical from '../assets/logo-vertical.png'

const SIDEBAR_STORAGE_KEY = 'siak:sidebar-collapsed:v1'

const ROLE_LABEL: Record<string, string> = {
  ADMIN_TU: 'Admin TU',
  GURU: 'Guru',
  KEPALA_SEKOLAH: 'Kepala Sekolah',
  YAYASAN: 'Yayasan',
}

function readInitialCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function isRouteActive(pathname: string, key: string): boolean {
  const target = `/${key}`
  return pathname === target || pathname.startsWith(`${target}/`)
}

function navItemClass(isActive: boolean, compact: boolean, mobile: boolean): string {
  const base =
    'relative flex items-center rounded-xl text-[13px] transition-colors duration-150 motion-reduce:transition-none'
  const sizing = compact
    ? 'mx-auto size-10 justify-center'
    : `gap-2.5 px-3 ${mobile ? 'min-h-11 py-2.5' : 'min-h-10 py-2'}`
  if (isActive) {
    const marker = compact
      ? 'ring-1 ring-[var(--color-primary)]/60'
      : 'before:absolute before:inset-y-1.5 before:left-0 before:w-1 before:rounded-r-full before:bg-[var(--color-primary-hover)]'
    return `${base} ${sizing} ${marker} bg-[var(--color-primary-soft)] font-semibold text-[var(--color-ink-primary)]`
  }
  return `${base} ${sizing} font-medium text-[var(--color-ink-secondary)] hover:bg-[var(--color-primary-tint)] hover:text-[var(--color-ink-primary)]`
}

interface SidebarNavProps {
  menu: MenuItem[]
  isLoading: boolean
  isError: boolean
  onRetry: () => void
  onNavigate: () => void
  collapsed?: boolean
  mobile?: boolean
}

function SidebarNav({
  menu,
  isLoading,
  isError,
  onRetry,
  onNavigate,
  collapsed = false,
  mobile = false,
}: SidebarNavProps) {
  const { pathname } = useLocation()
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  const groupedEntries = useMemo(() => {
    const groups: Record<string, MenuItem[]> = {}
    for (const item of menu) {
      if (item.key !== 'dashboard') {
        ;(groups[item.group] ??= []).push(item)
      }
    }
    return Object.entries(groups)
  }, [menu])

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2 px-3 py-3" role="status" aria-label="Memuat menu navigasi">
        {Array.from({ length: 6 }, (_, idx) => (
          <div
            key={idx}
            className={`animate-pulse rounded-lg bg-surface-secondary motion-reduce:animate-none ${
              collapsed ? 'mx-auto size-10' : 'h-9 w-full'
            }`}
          />
        ))}
      </div>
    )
  }

  if (isError) {
    return (
      <div className="px-3 py-4 text-center">
        {!collapsed && <p className="mb-2 text-xs text-muted">Menu navigasi gagal dimuat.</p>}
        <Button
          size="sm"
          variant="secondary"
          onPress={onRetry}
          className={`${collapsed ? 'w-full px-0 ' : ''}rounded-xl`}
        >
          {collapsed ? 'Ulang' : 'Muat ulang'}
        </Button>
      </div>
    )
  }

  if (collapsed) {
    return (
      <nav id="siak-sidebar-nav" aria-label="Navigasi utama" className="flex flex-col gap-1 px-2 py-3">
        <NavLink
          to="/dashboard"
          aria-label="Dashboard"
          title="Dashboard"
          className={({ isActive }) => navItemClass(isActive, true, false)}
          onClick={onNavigate}
        >
          {({ isActive }) => (
            <MenuIcon
              name="layout-dashboard"
              className={`size-4.5 shrink-0 ${isActive ? 'text-[var(--color-primary-hover)]' : ''}`}
            />
          )}
        </NavLink>
        {groupedEntries.map(([group, items]) => (
          <div key={group} className="mt-1.5 flex flex-col gap-1 border-t border-[var(--color-border)] pt-2">
            {items.map((item) => {
              const active = isRouteActive(pathname, item.key)
              return (
                <NavLink
                  key={item.key}
                  to={`/${item.key}`}
                  aria-label={item.label}
                  title={item.label}
                  className={navItemClass(active, true, false)}
                  onClick={onNavigate}
                >
                  <MenuIcon
                    name={item.icon}
                    className={`size-4.5 shrink-0 ${active ? 'text-[var(--color-primary-hover)]' : ''}`}
                  />
                </NavLink>
              )
            })}
          </div>
        ))}
      </nav>
    )
  }

  return (
    <nav id="siak-sidebar-nav" aria-label="Navigasi utama" className="flex flex-col gap-1 px-3 py-3">
      <NavLink
        to="/dashboard"
        className={({ isActive }) => navItemClass(isActive, false, mobile)}
        onClick={onNavigate}
      >
        {({ isActive }) => (
          <>
            <MenuIcon
              name="layout-dashboard"
              className={`size-4 shrink-0 ${isActive ? 'text-[var(--color-primary-hover)]' : ''}`}
            />
            <span className="truncate">Dashboard</span>
          </>
        )}
      </NavLink>

      {groupedEntries.map(([group, items]) => {
        const hasActive = items.some((i) => isRouteActive(pathname, i.key))
        return (
          <Disclosure
            key={group}
            isExpanded={expanded[group] ?? hasActive}
            onExpandedChange={(next) => setExpanded((prev) => ({ ...prev, [group]: next }))}
          >
            <Disclosure.Heading className="mt-2">
              <Disclosure.Trigger className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-primary-tint)] hover:text-[var(--color-ink-primary)]">
                <span className="truncate">{group}</span>
                <Disclosure.Indicator />
              </Disclosure.Trigger>
            </Disclosure.Heading>
            <Disclosure.Content>
              <Disclosure.Body className="flex flex-col gap-0.5 p-0 pt-0.5 pb-1">
                {items.map((item) => {
                  const active = isRouteActive(pathname, item.key)
                  return (
                    <NavLink
                      key={item.key}
                      to={`/${item.key}`}
                      className={navItemClass(active, false, mobile)}
                      onClick={onNavigate}
                    >
                      <MenuIcon
                        name={item.icon}
                        className={`size-4 shrink-0 ${active ? 'text-[var(--color-primary-hover)]' : ''}`}
                      />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  )
                })}
              </Disclosure.Body>
            </Disclosure.Content>
          </Disclosure>
        )
      })}
    </nav>
  )
}

export function Layout() {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(readInitialCollapsed)

  const menuQuery = useQuery({
    queryKey: ['menu'],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<MenuItem[]>>('/menu')
      return data.data
    },
  })

  const menu = useMemo(() => menuQuery.data ?? [], [menuQuery.data])

  const activeItem = useMemo(() => {
    if (isRouteActive(pathname, 'dashboard')) {
      return { group: 'Beranda', label: 'Dashboard' }
    }
    const found = menu.find((item) => isRouteActive(pathname, item.key))
    return found ? { group: found.group, label: found.label } : null
  }, [menu, pathname])

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0')
      } catch {
        /* Abaikan kegagalan penyimpanan preferensi UI lokal. */
      }
      return next
    })
  }

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  const roleLabels = user?.roles.map((r) => ROLE_LABEL[r] ?? r).join(', ')
  const initial = user?.fullName?.trim().charAt(0).toUpperCase() || 'U'

  return (
    <div className="min-h-dvh bg-[var(--color-canvas)] text-[var(--color-ink-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[var(--color-surface)] focus:px-3.5 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--color-ink-primary)] focus:shadow-overlay"
      >
        Langsung ke konten utama
      </a>

      <aside
        className={`fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] transition-[width] duration-200 ease-out motion-reduce:transition-none lg:flex ${
          collapsed ? 'w-[var(--sidebar-collapsed-width)]' : 'w-[var(--sidebar-width)]'
        }`}
      >
        <div
          className={`flex h-16 shrink-0 items-center border-b border-[var(--color-border)] ${
            collapsed ? 'justify-center px-2' : 'px-5'
          }`}
        >
          {collapsed ? (
            <img
              src={logoVertical}
              alt="SIAK RQ An Nahl"
              width={36}
              height={27}
              className="h-7 w-9 object-contain"
            />
          ) : (
            <img
              src={logoHorizontal}
              alt="Logo An Nahl ANDA"
              width={117}
              height={60}
              className="h-11 w-auto object-contain"
            />
          )}
        </div>

        <div className="siak-scroll flex-1 overflow-y-auto">
          <SidebarNav
            menu={menu}
            isLoading={menuQuery.isLoading}
            isError={menuQuery.isError}
            onRetry={() => void menuQuery.refetch()}
            onNavigate={() => undefined}
            collapsed={collapsed}
          />
        </div>

        <div className="shrink-0 border-t border-[var(--color-border)] p-2.5">
          {collapsed ? (
            <div className="flex justify-center">
              <Tooltip delay={150}>
                <Button
                  isIconOnly
                  size="sm"
                  variant="ghost"
                  aria-label="Perluas menu sidebar"
                  aria-expanded={false}
                  aria-controls="siak-sidebar-nav"
                  onPress={toggleCollapsed}
                >
                  <ChevronsRight aria-hidden="true" />
                </Button>
                <Tooltip.Content>Perluas menu</Tooltip.Content>
              </Tooltip>
            </div>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              aria-expanded={true}
              aria-controls="siak-sidebar-nav"
              className="w-full justify-start gap-2 text-[var(--color-ink-secondary)] hover:bg-[var(--color-primary-tint)] hover:text-[var(--color-ink-primary)]"
              onPress={toggleCollapsed}
            >
              <ChevronsLeft aria-hidden="true" />
              <span>Ciutkan menu</span>
            </Button>
          )}
        </div>
      </aside>

      <Drawer.Backdrop isOpen={mobileOpen} onOpenChange={setMobileOpen}>
        <Drawer.Content placement="left">
          <Drawer.Dialog aria-label="Menu navigasi" className="w-72 max-w-[85vw] bg-[var(--color-surface)] p-0">
            <Drawer.CloseTrigger aria-label="Tutup menu" />
            <Drawer.Header className="border-b border-[var(--color-border)] px-5 py-2.5">
              <img
                src={logoHorizontal}
                alt="Logo An Nahl ANDA"
                width={117}
                height={60}
                className="h-11 w-auto object-contain"
              />
            </Drawer.Header>
            <Drawer.Body className="siak-scroll p-0">
              <SidebarNav
                menu={menu}
                isLoading={menuQuery.isLoading}
                isError={menuQuery.isError}
                onRetry={() => void menuQuery.refetch()}
                onNavigate={() => setMobileOpen(false)}
                mobile
              />
            </Drawer.Body>
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>

      <div
        className={`flex min-h-dvh min-w-0 flex-col transition-[padding-left] duration-200 ease-out motion-reduce:transition-none ${
          collapsed ? 'lg:pl-[var(--sidebar-collapsed-width)]' : 'lg:pl-[var(--sidebar-width)]'
        }`}
      >
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[var(--color-border)] bg-white/80 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button
              isIconOnly
              aria-label="Buka menu navigasi"
              aria-expanded={mobileOpen}
              className="min-h-11 min-w-11 lg:hidden"
              variant="ghost"
              onPress={() => setMobileOpen(true)}
            >
              <Bars aria-hidden="true" />
            </Button>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-[var(--color-ink-primary)] sm:text-[15px]">
                {activeItem ? activeItem.label : 'Sistem Informasi Akademik'}
              </div>
              {activeItem && (
                <div className="hidden truncate text-xs text-[var(--color-ink-secondary)] sm:block">
                  SIAK RQ An Nahl / {activeItem.group}
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            <div className="hidden text-right sm:block">
              <div className="max-w-44 truncate text-[13px] font-semibold leading-tight text-[var(--color-ink-primary)]">
                {user?.fullName}
              </div>
              {roleLabels && (
                <Chip color="accent" size="sm" variant="soft" className="mt-0.5 whitespace-nowrap font-semibold">
                  <Chip.Label>{roleLabels}</Chip.Label>
                </Chip>
              )}
            </div>
            <Avatar color="accent" size="sm" variant="soft">
              <Avatar.Fallback className="font-bold text-[var(--color-ink-primary)]">{initial}</Avatar.Fallback>
            </Avatar>
            <div className="hidden h-6 w-px bg-[var(--color-border)] sm:block" aria-hidden="true" />
            <Button
              size="sm"
              variant="outline"
              aria-label="Keluar dari akun"
              className="min-h-9 rounded-xl"
              onPress={handleLogout}
            >
              <ArrowRightFromSquare aria-hidden="true" />
              <span className="hidden sm:inline">Keluar</span>
            </Button>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 outline-none sm:px-6 sm:py-6">
          <Suspense
            fallback={
              <div className="flex flex-col items-center justify-center gap-3 py-16 text-sm text-muted" role="status" aria-label="Memuat halaman">
                <Spinner />
                <span>Memuat halaman...</span>
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  )
}
