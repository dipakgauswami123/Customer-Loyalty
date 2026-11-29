# Assumptions

Every gap in the client requirements was filled using the following assumptions and design choices:

1. **Proof of Purchase via Inside-Box Codes**
   - *Gap*: The prompt states products are sold in boxes, without specifying how a customer proves purchase.
   - *Assumption*: Each box has a unique, single-use 16-character code (`XXXX-XXXX-XXXX-XXXX`) printed under the inner flap.
   - *Why*: Codes printed inside sealed packaging cannot be read on store shelves before purchase, require no receipt OCR, and work cleanly on any phone or desktop browser. Ambiguous characters (`0`, `O`, `1`, `I`) are excluded from the alphabet (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`) to reduce customer typing errors, and dashes are optional on input.

2. **Batch Shipping Lifecycle (`Not yet shipped` → `Active` → `Deactivated`)**
   - *Gap*: No workflow was specified for when generated codes become valid.
   - *Assumption*: Newly generated batches start as `Not yet shipped`. The factory owner exports the CSV for printing, and only activates the batch once the boxes leave the factory.
   - *Why*: Prevents leaked or factory-floor printed codes from being redeemed before products reach retail shelves, and lets the owner deactivate compromised batches.

3. **Fixed Points per Product SKU**
   - *Gap*: No point values were given for products.
   - *Assumption*: `Classic Biscuits 400g` awards `20` points and `Masala Crackers 250g` awards `15` points.
   - *Why*: Simple product-level mapping keeps point calculation deterministic and transparent for customers.

4. **Fraud & Code-Reuse Prevention**
   - *Gap*: No specific thresholds or actions were defined for fraud detection.
   - *Assumption*:
     - Each code stores `redeemedBy` and `redeemedAt`; any repeat attempt is rejected and logged.
     - 5 failed redemption attempts within 5 minutes triggers a 2-minute form lockout and creates a `High` severity fraud flag.
     - 6 or more successful redemptions within 10 minutes by one account creates a `High` severity velocity flag.
     - The owner can **Block** (suspends the customer account / identifier) or **Dismiss** flags from `/admin/flags`.
   - *Why*: Stops brute-force guessing and automated hoarding without blocking legitimate occasional buyers.

5. **Data Persistence via Local JSON (`data/db.json`)**
   - *Gap*: No database engine was mandated.
   - *Assumption*: State is stored in `data/db.json` with atomic write-and-rename (`db.json.tmp` → `db.json`), seeded automatically on first run.
   - *Why*: Zero external database installation or credentials are needed to clone and run the project locally, while keeping full persistence across server restarts.

6. **Authentication & Separate Portals**
   - *Gap*: No auth mechanism or user roles were specified beyond "customer" and "factory owner".
   - *Assumption*: Separate HMAC-SHA256 signed HTTP-only cookies (`customer_session` and `admin_session`) with `crypto.scryptSync` password hashing.
   - *Why*: Avoids extra session-store dependencies, keeps customer and owner sessions isolated, and prevents client-side cookie tampering.

7. **Reward Fulfillment**
   - *Gap*: No shipping or voucher delivery workflow was specified for claimed rewards.
   - *Assumption*: Claiming a reward immediately deducts points, decrements stock, and records the claim in the customer's history; physical fulfillment is handled offline by the factory team.
   - *Why*: Keeps the MVP focused on the core loyalty loop while ensuring stock and points stay accurate.

8. **Placeholder Brand Name**
   - *Assumption*: Named the app **Boxback** as a working brand name until the client confirms their final factory/program name.
