import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import Button from './Button'
import { CloseIcon } from './icons'

/**
 * Dialog used by every create/edit form and confirmation.
 *
 * Rendered through a portal to <body> for two reasons: the scroll container in
 * <main> would clip it, and the frosted ancestors each create a stacking
 * context that a nested z-index can't escape.
 *
 * The surface is `floating` (opaque) rather than `glass` — a translucent fill
 * would let the page bleed through, and a backdrop-filter can't fix it because
 * the frosted ancestor is already a backdrop root.
 */
export default function Modal({ open, title, description, onClose, children, footer, wide = false }) {
  const panel = useRef(null)
  const restoreTo = useRef(null)
  const titleId = useId()
  const descId = useId()

  // Close on Escape, and keep Tab inside the dialog while it's open.
  useEffect(() => {
    if (!open) return

    restoreTo.current = document.activeElement

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose?.()
        return
      }

      if (e.key !== 'Tab') return

      const focusable = panel.current?.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]',
      )
      if (!focusable?.length) return

      const first = focusable[0]
      const last = focusable[focusable.length - 1]

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)

    // Focus the first real control so keyboard users land inside the form.
    const target = panel.current?.querySelector(
      'input:not([type="hidden"]), select, textarea, button',
    )
    target?.focus()

    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = overflow
      // Return focus to whatever opened the dialog.
      if (restoreTo.current instanceof HTMLElement) restoreTo.current.focus()
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 max-md:p-2.5">
      <button
        type="button"
        aria-label="Close dialog"
        onClick={onClose}
        className="animate-fade absolute inset-0 bg-scrim"
      />

      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className={`floating animate-pop relative flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-4xl ${
          wide ? 'max-w-3xl' : 'max-w-lg'
        }`}
      >
        <div className="flex shrink-0 items-start gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg font-semibold">
              {title}
            </h2>
            {description && (
              <p id={descId} className="mt-0.5 text-xs text-muted">
                {description}
              </p>
            )}
          </div>

          <Button variant="subtle" size="icon" onClick={onClose} aria-label="Close">
            <CloseIcon className="size-4" />
          </Button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4.5">{children}</div>

        {footer && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-line px-5 py-4">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
