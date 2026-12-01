import { Sheet } from '../components'

export function ConfirmDialog({
  open,
  title,
  text,
  confirmText,
  danger,
  onCancel,
  onConfirm,
}: {
  open: boolean
  title: string
  text: string
  confirmText: string
  danger?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <Sheet
      open={open}
      title={title}
      onClose={onCancel}
      footer={
        <>
          <button className="button" onClick={onCancel}>
            Отмена
          </button>
          <button className={danger ? 'button button--danger' : 'button button--primary'} onClick={onConfirm}>
            {confirmText}
          </button>
        </>
      }
    >
      <p className="sheet__text">{text}</p>
    </Sheet>
  )
}
