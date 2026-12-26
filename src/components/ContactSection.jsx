import { useState } from 'react'

/**
 * Contact section — the reference's "Contact Details" + "Send us a message".
 *
 * Two columns: office contact details on the left, a message form on the
 * right. The form is a local demo (no backend); submitting shows an inline
 * acknowledgement rather than sending anything.
 */
export default function ContactSection() {
  const [sent, setSent] = useState(false)
  const [form, setForm] = useState({ department: '', name: '', email: '', phone: '', message: '' })
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  function submit(e) {
    e.preventDefault()
    setSent(true)
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      {/* Contact details */}
      <div>
        <h3 className="font-head text-xl font-bold">Contact details</h3>
        <span className="mt-2 block h-px w-10 bg-line-strong" />

        <div className="mt-5">
          <p className="font-head font-semibold">Head Office</p>
          <p className="mt-1 text-sm text-muted">A-105 Logix Technova</p>
          <p className="text-sm text-muted">Plot A-4, Sector-132, Noida (U.P-201304), India</p>
        </div>

        <div className="mt-5">
          <p className="font-head font-semibold">Branch Office</p>
          <p className="mt-1 text-sm text-muted">
            * Mumbai &nbsp; * Pune &nbsp; * Vadodara &nbsp; * Chennai &nbsp; * Bengaluru &nbsp;
            * Hyderabad &nbsp; * Kolkata
          </p>
        </div>
      </div>

      {/* Message form */}
      <div>
        <h3 className="font-head text-xl font-bold">Send us a message</h3>
        <span className="mt-2 block h-px w-10 bg-line-strong" />

        {sent ? (
          <div className="mt-5 rounded-xl border border-accent/30 bg-accent-soft px-4 py-6 text-center">
            <p className="font-head font-semibold text-accent">Thanks — your message has been noted.</p>
            <p className="mt-1 text-xs text-muted">This is a demo form; nothing was sent.</p>
            <button
              type="button"
              onClick={() => setSent(false)}
              className="font-head mt-3 rounded-lg border border-line-strong px-3 py-1.5 text-2xs font-semibold hover:bg-sheen"
            >
              Send another
            </button>
          </div>
        ) : (
          <form className="mt-5 grid gap-4" onSubmit={submit}>
            <Field label="Department" required value={form.department} onChange={set('department')} />
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Your name" required value={form.name} onChange={set('name')} />
              <Field label="Your email" type="email" required value={form.email} onChange={set('email')} />
              <Field label="Your phone" value={form.phone} onChange={set('phone')} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold">
                Your message <span className="text-warn">*</span>
              </label>
              <textarea
                required
                rows={4}
                value={form.message}
                onChange={set('message')}
                className="w-full rounded-xl border-[1.5px] border-line-strong bg-field px-3 py-2 text-sm text-ink hover:border-accent/40 focus:border-accent focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="font-head w-fit rounded-lg bg-info px-5 py-2.5 text-sm font-semibold text-white transition-[filter] duration-fast hover:brightness-105"
            >
              SEND MESSAGE
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

function Field({ label, required, type = 'text', value, onChange }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">
        {label} {required && <span className="text-warn">*</span>}
      </span>
      <input
        type={type}
        required={required}
        value={value}
        onChange={onChange}
        className="w-full rounded-xl border-[1.5px] border-line-strong bg-field px-3 py-2 text-sm text-ink hover:border-accent/40 focus:border-accent focus:outline-none"
      />
    </label>
  )
}
