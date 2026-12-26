/**
 * Shared, declarative form validation.
 *
 * One place for every rule the app enforces, so a field validates identically
 * wherever it appears. Rules are plain data attached to a field config, e.g.
 *
 *   { key: 'gstNo', label: 'GST number', required: true,
 *     minLength: 15, maxLength: 15, pattern: PATTERNS.gst }
 *
 * `validateField` turns one field's rules + value into an error string (or
 * null). `validateForm` runs a whole field list and returns a per-field error
 * map plus the first message, which the form engine shows as a banner and
 * per-field notes.
 *
 * Patterns mirror the backend reactive-form validators (extracted from the
 * Angular source): GST, PAN, pincode, phone, email, role name.
 */

export const PATTERNS = {
  // GST: 2 state digits + 5 letters + 4 digits + 1 letter + 1 alnum (not 0) + Z + 1 alnum.
  gst: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/,
  // PAN: 5 letters + 4 digits + 1 letter.
  pan: /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/,
  // Pincode: exactly 6 digits (Company / Branch in company-management).
  pincode6: /^\d{6}$/,
  // Pincode: 5 or 6 digits (Organization).
  pincode56: /^[0-9]{5,6}$/,
  // Phone: exactly 10 digits (Organization).
  phone10: /^[0-9]{10}$/,
  // Phone: E.164 (User, user-admin-management).
  phoneE164: /^\+?[1-9]\d{1,14}$/,
  // Role name: letters, digits, spaces, hyphen, underscore.
  roleName: /^[a-zA-Z0-9\s\-_]+$/,
  // Email — permissive, mirrors the app's existing inline check.
  email: /^\S+@\S+\.\S+$/,
}

/** Is a value "empty" for the purpose of `required`? Mirrors isValueFilled(). */
export function isEmpty(value) {
  if (value == null) return true
  if (Array.isArray(value)) return value.length === 0
  if (typeof value === 'string') return value.trim() === ''
  return false
}

/**
 * Validate one field's value against its declarative rules.
 *
 * Supported rule keys (all optional except via `required`):
 *   required   bool        — non-empty (string trimmed, array non-empty)
 *   minLength  number      — trimmed string length ≥ n
 *   maxLength  number      — trimmed string length ≤ n
 *   pattern    RegExp      — trimmed string matches
 *   email      bool        — matches PATTERNS.email
 *   min        number      — numeric value ≥ n
 *   max        number      — numeric value ≤ n
 *   patternMessage string  — custom message when `pattern` fails
 *
 * Returns an error string, or null when the field is valid. Optional fields
 * that are empty always pass (format rules only apply to a provided value).
 */
export function validateField(rules, value, label = 'This field') {
  if (!rules) return null
  const empty = isEmpty(value)

  if (rules.required && empty) return `${label} is required.`
  // Optional + empty → nothing more to check.
  if (empty) return null

  const str = typeof value === 'string' ? value.trim() : String(value)

  if (rules.minLength != null && str.length < rules.minLength)
    return `${label} must be at least ${rules.minLength} characters.`
  if (rules.maxLength != null && str.length > rules.maxLength)
    return `${label} must be at most ${rules.maxLength} characters.`
  if (rules.email && !PATTERNS.email.test(str))
    return `${label} must be a valid email address.`
  if (rules.pattern && !rules.pattern.test(str))
    return rules.patternMessage ?? `${label} is not in the expected format.`

  if (rules.min != null || rules.max != null) {
    const n = Number(value)
    if (Number.isNaN(n)) return `${label} must be a number.`
    if (rules.min != null && n < rules.min) return `${label} must be at least ${rules.min}.`
    if (rules.max != null && n > rules.max) return `${label} must be at most ${rules.max}.`
  }

  return null
}

/**
 * Validate a whole form from a field-config list.
 *
 * `fields` is the engine's `config.fields` array; each entry may carry the
 * rule keys above. `form` is the current values keyed by `field.key`.
 *
 * Returns { errors, firstError } where `errors` maps field.key → message for
 * every failing field, and `firstError` is the first message (for a banner).
 */
export function validateForm(fields, form) {
  const errors = {}
  let firstError = null
  for (const field of fields ?? []) {
    const msg = validateField(field, form?.[field.key], field.label ?? field.key)
    if (msg) {
      errors[field.key] = msg
      if (!firstError) firstError = msg
    }
  }
  return { errors, firstError }
}

/**
 * Validate a plain object of rules against a values object. Handy for the
 * custom forms (Organization, Role) and the wizard rows, where fields are not
 * declared as an engine config list.
 *
 *   validateValues(
 *     { name: { required: true, minLength: 2 }, email: { required: true, email: true } },
 *     form,
 *     { name: 'Organization name', email: 'Email' },
 *   )
 */
export function validateValues(ruleMap, values, labels = {}) {
  const errors = {}
  let firstError = null
  for (const key of Object.keys(ruleMap)) {
    const msg = validateField(ruleMap[key], values?.[key], labels[key] ?? key)
    if (msg) {
      errors[key] = msg
      if (!firstError) firstError = msg
    }
  }
  return { errors, firstError }
}
