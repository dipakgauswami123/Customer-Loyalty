# Architecture

## 1. Tech Stack & Rationale

| Layer | Choice | Why |
| :--- | :--- | :--- |
| **Runtime** | Node.js | Fast single-language stack with built-in `crypto`, `fs`, and `node:test` modules. |
| **Web Server** | Express 4 | Minimal, well-understood routing and middleware for form-driven server-rendered apps. |
| **View Engine** | EJS + Vanilla CSS | Server-rendered HTML with zero client-side build step, fast initial loads, and accessible forms. |
| **Persistence** | JSON file (`data/db.json`) | Zero-setup local persistence via atomic write-and-rename (`db.json.tmp` → `db.json`), ideal for portability and live demos. |
| **Auth & Security** | HMAC-SHA256 cookies + `scrypt` | Stateless signed HTTP-only cookies (`lib/auth.js`) and salted `crypto.scryptSync` password hashes with zero extra dependencies. |

## 2. System & Code Redemption Flow

```mermaid
flowchart TD
    U[Customer Browser] -->|POST /redeem| S[Express server.js]
    S --> A{Valid customer_session & not blocked?}
    A -- No --> L[Redirect /login]
    A -- Yes --> R{Locked out from 5 failed tries?}
    R -- Yes --> E1[Return temporary lockout error]
    R -- No --> N[Normalize 16-char code]
    N --> C{Code exists & batch Active & unused?}
    C -- No --> F[Log attempt + increment fail counter + flag if >= 5]
    C -- Yes --> OK[Mark code redeemed, +points, +history, check velocity]
    OK --> DB[(data/db.json)]
    F --> DB
```

## 3. Data Model

```mermaid
erDiagram
    CUSTOMERS ||--o{ HISTORY : "has"
    CUSTOMERS ||--o{ CODES : "redeems"
    BATCHES ||--o{ CODES : "contains"

    ADMINS {
        string id
        string name
        string email
        string passwordHash
    }
    CUSTOMERS {
        string id
        string name
        string email
        string phone
        string passwordHash
        number points
        number redemptions
        string joined
        boolean blocked
    }
    BATCHES {
        string id
        string product
        number qty
        number redeemed
        string status
        string created
    }
    CODES {
        string code
        string batchId
        string product
        number points
        string redeemedBy
        string redeemedAt
    }
    REWARDS {
        number id
        string name
        number cost
        number stock
        boolean active
    }
    HISTORY {
        string id
        string customerId
        string date
        string what
        number pts
    }
    FLAGS {
        string id
        string when
        string who
        string reason
        string level
        string status
    }
```

## 4. Directory Structure

```text
├── server.js            # Express routes, middleware, rate-limiting & velocity checks
├── lib/auth.js          # Signed HTTP-only cookie helpers (HMAC-SHA256)
├── data/
│   ├── store.js         # Seed data, atomic JSON persistence, password & code helpers
│   └── db.json          # Persisted application state (auto-created on first run)
├── views/
│   ├── partials/        # Shared header & footer
│   ├── admin/           # Owner portal views (dashboard, batches, rewards, customers, flags)
│   └── *.ejs            # Public & customer views (index, login, register, dashboard, redeem, rewards, history)
├── public/style.css     # Application stylesheet
├── tests/app.test.js    # Automated test suite (node:test)
└── .env.example         # Environment variable template
```
