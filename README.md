# Boxback — Customer Loyalty Rewards System

A web application for a boxed-product factory that lets customers redeem unique codes printed inside product boxes for loyalty points and rewards, while giving the factory owner a dashboard to generate code batches, export codes for printing, manage rewards, and monitor fraud flags.

## What the App Does

### Customer Portal
- **Sign up & Sign in** (`/register`, `/login`): Customers create an account or sign in using email and password.
- **Points Dashboard** (`/dashboard`): Displays current point balance, progress bar toward the next reward, and recent activity.
- **Enter a Box Code** (`/redeem`): Customers enter the 16-character code found inside a product box (dashes optional) to earn points (`+20` for Classic Biscuits 400g, `+15` for Masala Crackers 250g).
- **Claim Rewards** (`/rewards`): Customers redeem accumulated points for factory rewards when stock is available.
- **Points History** (`/history`): Full ledger of earned points and claimed rewards.

### Owner / Admin Portal
- **Overview** (`/admin`): Live totals for issued codes, redeemed codes, registered customers, open fraud flags, and recent redemption attempts.
- **Code Batches** (`/admin/batches`): Generate new batches of unique 16-character codes, export batch codes as CSV for printing, and activate (`Not yet shipped` → `Active`) or deactivate batches.
- **Manage Rewards** (`/admin/rewards`): Add new rewards, edit reward name/points/stock, and toggle visibility (`Visible` / `Hidden`).
- **Customers** (`/admin/customers`): View all customers, their points, redemption counts, and blocked status.
- **Fraud Flags** (`/admin/flags`): Review suspicious activity (repeated wrong codes, rapid redemptions) and **Block** or **Dismiss** flagged accounts/identifiers.

## Tech Stack
- **Runtime**: Node.js
- **Web Framework**: Express 4
- **Templating**: EJS (server-rendered HTML) + vanilla CSS
- **Persistence**: Local JSON file store (`data/db.json` managed by `data/store.js`)
- **Authentication**: HMAC-SHA256 signed HTTP-only cookies (`lib/auth.js`) and `crypto.scryptSync` password hashing
- **Testing**: Node.js built-in test runner (`node:test`)

## Setup & Run Instructions

1. **Clone the repository**
   ```bash
   git clone <your-repo-url>
   cd "Customer Loyalty"
   ```

2. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and set a strong `SESSION_SECRET` if deploying.

3. **Install dependencies**
   ```bash
   npm install
   ```

4. **Run automated tests**
   ```bash
   npm test
   ```

5. **Start the application**
   ```bash
   npm start
   ```
   Open **http://localhost:3000** in your browser.

## Demo Credentials & Test Code
- **Customer login**: `asha@example.com` / `password123` (or `ravi@example.com`, `meena@example.com`)
- **Owner login** (`/admin/login`): `owner@boxback.local` / `admin123`
- **Active box code**: `K7MX-4QPD-92TB-H3WZ` (`+20` points)

## Deployed Link
Not deployed (runs locally via `npm start`).
