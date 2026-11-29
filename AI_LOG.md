# AI Interaction Log

This log documents the key prompts, decisions, and AI mistakes caught and fixed while building **Boxback**.

---

### 1. Frontend-First Page Scaffold
- **Prompt**: *"Build the customer and owner pages first with EJS templates and mock data so we can review the full layout before wiring the backend."*
- **Outcome**: Created all 13 EJS views (`index`, `login`, `register`, `dashboard`, `redeem`, `rewards`, `history`, and `admin/*`), `public/style.css`, and `data/mock.js`.

### 2. Pre-Run Dependency & Syntax Check
- **Prompt**: *"run this project check before running it if everthings is okay then run it if not then solve the error"*
- **Outcome**: Caught that `node_modules` was missing before starting `server.js`, installed `express` and `ejs` via `npm install`, verified JS syntax and all 13 EJS templates, and started the server on port 3000.

### 3. Full Backend Implementation
- **Prompt**: *"now start with backend. do all backend. all data and button shoud be worked"*
- **Outcome**: Replaced mock-only routes with persistent `data/store.js` (`data/db.json`), signed cookie auth (`lib/auth.js`), code generation/normalization, redemption & rate-limiting logic, reward claiming, batch CSV export, reward CRUD, and fraud flag block/dismiss actions.

---

### 4. AI Mistake #1 — Sign-Out Links Did Not Clear Sessions
- **What the AI got wrong**: In `views/partials/header.ejs`, the "Sign out" link originally pointed directly to `/login` and `/admin/login`. When backend cookie auth was added, clicking "Sign out" would redirect to the login page without clearing `customer_session` or `admin_session`, so visiting `/dashboard` or `/admin` again would still keep the user signed in.
- **How it was noticed**: While auditing every navigation link and button against the new `requireCustomer` and `requireAdmin` middleware.
- **How it was fixed**: Added `GET /logout` and `GET /admin/logout` routes in `server.js` that call `clearSessionCookie`, and updated `views/partials/header.ejs` to point "Sign out" to those logout endpoints.

---

### 5. AI Mistake #2 — Negative "Points Needed" & Division-by-Zero Edge Cases in Views
- **What the AI got wrong**:
  1. `views/dashboard.ejs` rendered `<%= d.customer.nextAt - d.customer.points %> more points for <%= d.customer.nextName %>` unconditionally. Once a customer's points exceeded the highest active reward (`nextAt`), it displayed a negative number (e.g., `-100 more points`).
  2. `views/admin/dashboard.ejs` computed `Math.round(d.stats.redeemed / d.stats.issued * 100)` without checking for `issued === 0`, which would render `NaN%` if all batches were empty or removed.
- **How it was noticed**: During edge-case review of the EJS templates when replacing static mock data with live database calculations.
- **How it was fixed**: Added a conditional message in `views/dashboard.ejs` (`You have enough points for ...!` when `points >= nextAt`) and guarded the percentage calculation in `views/admin/dashboard.ejs` with `d.stats.issued ? ... : 0`.

---

### 6. Repository & Submission Deliverables
- **Prompt**: *"Assignment 2.pdf i need all this reposisitory requirements file so add them"*
- **Outcome**: Added `README.md`, `ASSUMPTIONS.md`, `AI_LOG.md`, `ARCHITECTURE.md`, `.env.example`, and automated tests in `tests/app.test.js` (`npm test`).
