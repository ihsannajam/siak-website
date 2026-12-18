import type { ReactNode } from 'react'
import { Modal as HeroModal } from '@heroui/react'

interface ModalProps {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'
}

export function Modal({ open, title, onClose, children, footer, size = 'lg' }: ModalProps) {
  return (
    <HeroModal.Backdrop variant="blur" isOpen={open} onOpenChange={(next) => !next && onClose()}>
      <HeroModal.Container scroll="inside" placement="center" size={size}>
        <HeroModal.Dialog className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-0 shadow-overlay">
          <HeroModal.CloseTrigger
            aria-label="Tutup"
            className="end-4 top-3.5 text-[var(--color-ink-secondary)] hover:bg-[var(--color-primary-tint)] hover:text-[var(--color-ink-primary)]"
          />
          <HeroModal.Header className="border-b border-[var(--color-border)] px-6 py-4 pr-12">
            <HeroModal.Heading className="text-base font-bold tracking-tight text-[var(--color-ink-primary)]">
              {title}
            </HeroModal.Heading>
          </HeroModal.Header>
          <HeroModal.Body className="siak-scroll px-6 py-5 text-[var(--color-ink-primary)]">
            {children}
          </HeroModal.Body>
          {footer && (
            <HeroModal.Footer className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[var(--color-border)] bg-[var(--color-canvas)] px-6 py-3.5">
              {footer}
            </HeroModal.Footer>
          )}
        </HeroModal.Dialog>
      </HeroModal.Container>
    </HeroModal.Backdrop>
  )
}
