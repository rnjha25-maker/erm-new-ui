import { useEffect, useMemo, useState } from 'react'
import Button from './Button'
import FormField from './FormField'
import Modal from './Modal'
import { ApiError, approvalApi, riskApi, userApi, getCurrentUser } from '../api'

/**
 * Send-for-Approval dialog.
 *
 * Opens after an ERM record is created and routed for approval (e.g. an
 * Escalation). The user picks an approver, an optional due date, an editable
 * subject/body, and optional tagged users to notify on the decision.
 *
 * Flow (mirrors the backend contract):
 *   1. For an ESCALATION source, pre-verify the record exists via
 *      GET /erm/escalations/{id} — a missing record blocks submission so no
 *      orphan approval is created.
 *   2. POST /erm/approvals with:
 *      { approverId, submitterId, sourceModule, sourceRecordId, dueAt?,
 *        subject, body, taggedUserIds[] }
 *
 * @param open           whether the dialog is shown
 * @param sourceModule   e.g. 'ESCALATION'
 * @param sourceRecordId the created record's id
 * @param defaultSubject prefilled subject line
 * @param onClose        called on cancel / after success
 * @param onSubmitted    called with the created approval on success
 */
export default function SendForApprovalDialog({
  open,
  sourceModule,
  sourceRecordId,
  defaultSubject = '',
  onClose,
  onSubmitted,
}) {
  const [users, setUsers] = useState([])
  const [approverId, setApproverId] = useState('')
  const [dueAt, setDueAt] = useState('')
  const [subject, setSubject] = useState(defaultSubject)
  const [body, setBody] = useState('')
  const [taggedUserIds, setTaggedUserIds] = useState([])

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Reset the form each time the dialog opens for a new record.
  useEffect(() => {
    if (!open) return
    setApproverId('')
    setDueAt('')
    setSubject(defaultSubject)
    setBody('')
    setTaggedUserIds([])
    setError('')
  }, [open, defaultSubject, sourceRecordId])

  // Approver list — the ERM user list.
  useEffect(() => {
    if (!open) return
    let cancelled = false
    userApi
      .getAllUsersErm()
      .then((d) => {
        if (cancelled) return
        const list = Array.isArray(d) ? d : (d?.content ?? d?.users ?? d?.userList ?? [])
        setUsers(list)
      })
      .catch(() => {
        if (!cancelled) setUsers([])
      })
    return () => {
      cancelled = true
    }
  }, [open])

  const userOptions = useMemo(
    () =>
      users.map((u) => {
        const id = u.userId ?? u.id ?? u.value
        const name =
          u.name ||
          [u.firstName, u.lastName].filter(Boolean).join(' ') ||
          u.userName ||
          u.email ||
          String(id)
        return { value: String(id), label: name }
      }),
    [users],
  )

  const tagOptions = useMemo(
    () => userOptions.filter((o) => o.value !== String(approverId)),
    [userOptions, approverId],
  )

  async function handleSubmit() {
    setError('')
    if (!approverId) {
      setError('Select an approver.')
      return
    }
    if (sourceRecordId == null || sourceRecordId === '') {
      setError('No source record to route for approval.')
      return
    }

    setBusy(true)
    try {
      // Pre-check: an ESCALATION must actually exist before we create an
      // approval against it (avoids orphan approvals).
      if (String(sourceModule).toUpperCase() === 'ESCALATION') {
        try {
          await riskApi.getEscalationById(sourceRecordId)
        } catch {
          setError(
            `Escalation #${sourceRecordId} could not be verified. Please reopen the record and try again.`,
          )
          setBusy(false)
          return
        }
      }

      const currentUser = getCurrentUser()
      const submitterId = currentUser?.userId ?? currentUser?.id ?? 0

      const payload = {
        approverId: Number(approverId),
        submitterId: Number(submitterId) || 0,
        sourceModule,
        sourceRecordId: String(sourceRecordId),
        subject,
        body,
        taggedUserIds: taggedUserIds.map((v) => Number(v)).filter(Boolean),
      }
      if (dueAt) payload.dueAt = new Date(`${dueAt}T00:00:00`).toISOString()

      const created = await approvalApi.createApproval(payload)
      onSubmitted?.(created)
      onClose?.()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send for approval.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      title="Send for approval"
      description={
        sourceRecordId != null
          ? `${titleCase(sourceModule)} #${sourceRecordId} — route to an approver`
          : undefined
      }
      onClose={() => {
        if (!busy) onClose?.()
      }}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Skip
          </Button>
          <Button variant="primary" onClick={handleSubmit} disabled={busy || !approverId}>
            {busy ? 'Sending…' : 'Send for approval'}
          </Button>
        </>
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-warn/35 bg-warn-soft px-3.5 py-2.5 text-sm text-warn"
        >
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="sfa-approver"
          label="Approver"
          type="select"
          value={approverId}
          onChange={setApproverId}
          options={[{ value: '', label: '— select approver —' }, ...userOptions]}
          required
        />
        <FormField
          id="sfa-due"
          label="Due date"
          type="date"
          value={dueAt}
          onChange={setDueAt}
          hint="Optional. Overdue approvals auto-escalate."
        />
        <FormField
          id="sfa-subject"
          label="Subject"
          type="text"
          value={subject}
          onChange={setSubject}
          full
        />
        <FormField
          id="sfa-body"
          label="Note to approver"
          type="textarea"
          value={body}
          onChange={setBody}
          hint="Optional context for the approver."
          full
        />
        <FormField
          id="sfa-tagged"
          label="Also notify (on decision)"
          type="multiselect"
          value={taggedUserIds}
          onChange={setTaggedUserIds}
          options={tagOptions}
          hint="These users are notified when the approval is decided."
          full
        />
      </div>
    </Modal>
  )
}

function titleCase(s) {
  const str = String(s ?? '').toLowerCase()
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : ''
}
