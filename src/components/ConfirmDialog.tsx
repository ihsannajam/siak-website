import { AlertDialog, Button } from '@heroui/react'

interface ConfirmDialogProps {
  open: boolean
  title?: string
  message: string
  confirmLabel?: string
  onConfirm: () => void
  onCancel: () => void
  loading?: boolean
}

export function ConfirmDialog({
  open,
  title = 'Konfirmasi',
  message,
  confirmLabel = 'Hapus',
  onConfirm,
  onCancel,
  loading,
}: ConfirmDialogProps) {
  return (
    <AlertDialog.Backdrop
      variant="blur"
      isOpen={open}
      onOpenChange={(next) => !next && !loading && onCancel()}
    >
      <AlertDialog.Container placement="center" size="sm">
        <AlertDialog.Dialog className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-0 shadow-overlay">
          <AlertDialog.Header className="flex-row items-center gap-3.5 px-6 pt-5 pb-3">
            <AlertDialog.Icon status="danger" className="rounded-xl" />
            <AlertDialog.Heading className="text-base font-bold tracking-tight text-[var(--color-ink-primary)]">
              {title}
            </AlertDialog.Heading>
          </AlertDialog.Header>
          <AlertDialog.Body className="px-6 pt-0 pb-5 text-sm leading-relaxed text-[var(--color-ink-secondary)]">
            <p className="m-0">{message}</p>
          </AlertDialog.Body>
          <AlertDialog.Footer className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[var(--color-border)] bg-[var(--color-canvas)] px-6 py-3.5">
            <Button variant="outline" className="rounded-xl" onPress={onCancel} isDisabled={loading}>
              Batal
            </Button>
            <Button
              variant="danger"
              className="rounded-xl font-semibold"
              onPress={onConfirm}
              isPending={loading}
              isDisabled={loading}
            >
              {loading ? 'Memproses...' : confirmLabel}
            </Button>
          </AlertDialog.Footer>
        </AlertDialog.Dialog>
      </AlertDialog.Container>
    </AlertDialog.Backdrop>
  )
}
