# Company Theming & Branding — who can do what

How branding works in KOMOREBI, and which role is allowed to change which part
of it. Mapped to the BRD, and to the permission matrix the app actually
enforces (`src/lib/rram.js`).

There are **two separate things** people call "theme", and the BRD treats them
differently:

|          | Personal theme                               | Company branding                       |
| -------- | -------------------------------------------- | -------------------------------------- |
| What     | The light/dark palette picker in the top bar | The company's logo and brand colours   |
| Scope    | Just the signed-in user, their own screen    | Everyone in that company               |
| BRD      | UI preference (§4.5 user profile)            | Company configuration (§3.2.1, §8.3.1) |
| Persists | Per user, in their own browser               | On the company record, for all users   |

Keep them separate when you explain this. A Risk Analyst switching to dark mode
is **not** rebranding the company — those are different rights.

---

## 1. Personal theme — everyone can

Every signed-in user, regardless of role, can pick their own light/dark theme
from the top-bar picker. It is a personal display preference under BRD §4.5
("Dashboard Layout", "Language", etc. — presentation settings that belong to
the user, not the tenant).

- No permission gates it.
- It changes only that user's view, saved in their own browser.
- It never touches anyone else and never changes company data.

**So: all 13 roles can change their personal theme.**

---

## 2. Company branding — gated by HIER + scope

The company logo and brand colours are **company configuration**. The BRD puts
them there explicitly:

- §3.2.1 Group Company config includes a **Logo Upload** field.
- §8.3.1 says the email dashboard applies **"Company Branding — logo and colours
  from the Company configuration."**

Because branding lives on the org-hierarchy record, the right that governs it is
the **Org Hierarchy Setup** page permission (`HIER_*`), combined with the user's
**scope**. Both must hold:

- the right says _what action_ (view / create / edit),
- the scope says _which companies_ they may touch.

This is the core RRAM rule from BRD §4 — access is role **and** scope, never one
alone.

### Who can edit branding, from the §4.4 matrix

Taken straight from the enforced permission matrix:

| Role            | Scope      | Org-hierarchy rights | Can edit branding?        | For which companies             |
| --------------- | ---------- | -------------------- | ------------------------- | ------------------------------- |
| Super Admin     | All        | V C E D A            | **Yes**                   | Every company on the platform   |
| Group Admin     | Group      | V C E D              | **Yes**                   | All companies under their group |
| Company Admin   | Company    | V C E                | **Yes**                   | Only their own company          |
| Executive / CRO | Group      | V                    | No (view only)            | —                               |
| Risk Manager    | Company    | V                    | No                        | —                               |
| Location Head   | Location   | V                    | No                        | —                               |
| Risk Approver   | Company    | V                    | No                        | —                               |
| Risk Reviewer   | Company    | V                    | No                        | —                               |
| Department Head | Department | V                    | No                        | —                               |
| Risk Analyst    | Department | V                    | No                        | —                               |
| Auditor         | Group      | V                    | No (read-only by design)  | —                               |
| KRI Monitor     | Company    | —                    | No (no hierarchy access)  | —                               |
| Custom Role     | Company    | —                    | Depends on granted rights | Within its scope                |

**The short version:**

- **Super Admin** — brands any company. Only role that can also create/delete
  hierarchy entities (the `D` and `A` letters).
- **Group Admin** — brands any company inside their own group company.
- **Company Admin** — brands **only their own** company. This is the everyday
  case: a tenant admin uploads their logo and sets their colour, and it can't
  bleed into a sibling company.
- **Everyone else** — sees the branding (it's applied to their screens) but
  cannot change it. Auditor is view-only on purpose; KRI Monitor and a bare
  Custom Role have no hierarchy access at all.

### Why scope matters as much as the right

Group Admin and Company Admin both hold the Edit letter. They are **not** equal:

- A **Group Admin** editing ABC Manufacturing's brand is allowed — ABC is under
  their group.
- A **Company Admin at ABC** editing ABC's brand is allowed.
- That same Company Admin trying to edit **ABC Retail's** brand is refused —
  even though they hold `HIER_EDIT`, Retail is outside their scope.

The permission is identical; the boundary is what differs. That is the whole
point of BRD §4.3 (Organizational Scope Assignment).

---

## 3. How a user experiences it

1. A user signs in. The app reads their company's configured logo and colours
   and applies them — this is the branding they see everywhere, including on the
   §8.3 email dashboard.
2. On top of that, the user can still flip their **personal** light/dark theme.
   Personal preference layers over company branding; it doesn't replace it.
3. If that user also happens to be a Company/Group/Super Admin, they'll find the
   logo and colour fields editable on the company's Org Hierarchy Setup record —
   and the change takes effect for every user in that company.

---

## 4. One-line summary for the demo

> "Anyone can choose their own light or dark mode — that's a personal
> preference. But the **company's** logo and colours are configuration: only an
> admin can change them, and only for the companies inside their own scope. A
> Company Admin brands their company and no one else's."

---

## Note on the current build

Both parts are working today.

- The light/dark **personal** theme picker works for every role.
- The **company brand colour** (BRD §3.2.1) is applied across the whole UI when
  a user signs in. Each company stores one `brandColor`; the app derives the
  full accent family from it and overlays it on whichever light/dark theme the
  user has chosen. A company with no colour of its own inherits its group's, so
  a group can brand all its companies at once.

Try it in the demo:

- `priya.nair@abcmfg.co.in` — ABC Manufacturing has no colour of its own, so it
  shows **Conglomerate's blue** (inheritance).
- `lakshmi.venkat@abcretail.co.in` — ABC Retail sets its own **magenta**.
- `jonas.richter@northwind.sg` — Northwind's **sky blue**.

Sign in as each and the sidebar, buttons, badges and logo all retint. Editing
these colours is gated exactly as the table above describes — a Company Admin
can change their own company's colour and no one else's.

Still not built (needs a backend): the **logo image** upload only records a file
name, since there is no object storage in the demo, and the §8.3 email dashboard
cannot actually render or send. The colour side of branding is fully live.
