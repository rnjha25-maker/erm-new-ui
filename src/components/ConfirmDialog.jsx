import Button from './Button'
import Modal from './Modal'
import { AlertIcon } from './icons'

/**
 * Delete confirmation.
 *
 * `impact` lists what else would go (from store.describeCascade), because
 * deleting an organization quietly taking 40 other rows with it is exactly
 * the kind of thing a user should see before they commit.
 *
 * `blocked` turns the dialog into an explanation with no destructive action.
 */
export default function ConfirmDialog({
  open,
  title = 'Delete this record?',
  name,
  impact = [],
  blocked = null,
  onCancel,
  onConfirm,
}) {
  return (
    <Modal
      open={open}
      title={blocked ? 'Cannot delete' : title}
      onClose={onCancel}
      footer={
        blocked ? (
          <Button variant="ghost" onClick={onCancel}>
            Close
          </Button>
        ) : (
          <>
            <Button variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
            <Button variant="danger" onClick={onConfirm}>
              Delete
            </Button>
          </>
        )
      }
    >
      {blocked ? (
        <p className="text-base">{blocked}</p>
      ) : (
        <>
          <p className="text-base">
            <span className="font-semibold">{name}</span> will be removed from the demo database.
          </p>

          {impact.length > 0 && (
            <div className="mt-4 rounded-2xl border border-warn/30 bg-warn-soft px-4 py-3.5">
              <p className="font-head mb-2 flex items-center gap-1.5 text-sm font-semibold text-warn">
                <AlertIcon className="size-3.5" />
                This also deletes
              </p>

              <ul className="m-0 list-none space-y-1 p-0">
                {impact.map((effect) => (
                  <li key={effect.collection} className="text-sm">
                    <span className="font-head font-bold tabular-nums">{effect.count}</span>{' '}
                    <span className="text-muted">{effect.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="mt-4 text-xs text-muted">
            This is demo data held in your browser. Use “Reset demo data” in the sidebar to restore
            everything from the seed file.
          </p>
        </>
      )}
    </Modal>
  )
}
