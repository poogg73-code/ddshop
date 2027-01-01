- **Status:** Storefront settings, finance preferences, accounting reports, and a separate tax workspace are implemented for admin users.
- **Done:** Added persisted logo/Hero/content/shipping settings, admin image uploads, paid-at tracking, monthly/quarterly/fiscal-year journal CSV exports, expense entry, and VAT/WHT registers. Existing Supabase database migration `supabase/admin-settings-accounting.sql` was run successfully in SQL Editor.
- **Build:** `npm run build` and `npx opennextjs-cloudflare build` pass. VAT output is marked as an estimate when sale records do not store invoice-level VAT snapshots; exports require accountant review.

## OpenBot product intake MVP

- **Implemented:** Added the `draft` product status, ingestion idempotency key, review notes, and staff-readable ingestion audit events. `supabase/product-drafts.sql` is the migration for the already-running database; run it in Supabase SQL Editor before using the new endpoints.
- **Implemented:** `POST /api/admin/products/drafts` accepts validated product JSON and R2 WebP URLs from Staff/Admin sessions with 2FA or a paired machine token. Repeated `source_ingestion_key` values return the same product. Raw pairing tokens are shown once and stored in Supabase only as SHA-256 hashes; service-role use stays server-side.
- **Implemented:** The admin product queue shows Drafts and review notes; publishing requires an explicit confirmation and records an ingestion event. Storefront realtime ignores Draft inserts and removes products if they transition back to Draft.
- **Integration contract:** OpenBot uploads images through the existing Staff/Admin R2 upload route, then submits `source_ingestion_key`, `sku`, `title`, `description`, `style`, `category`, `size_label`, `measurements`, `condition_badge`, `price`, `images`, and `review_notes` to the Draft endpoint. Keep AI output as suggestions; measurements and price need human/source-file verification.
- **Done:** `supabase/product-drafts.sql` was run successfully in the DD SHOP Supabase project.

## OpenBot backend settings

- **Implemented:** Admin-only `/admin/settings/openbot` configures enabled state, image bounds, price-source requirement, folder names and the requested local run time. The page explains that these values need a watcher on AUTO MACHINE to execute.
- **Implemented:** `supabase/openbot-admin-settings.sql` adds settings, one-way-hashed machine pairings and run history. Pairing tokens are 256-bit random values shown once, expire within 90 days, and can be revoked.
- **Implemented:** Bearer-authenticated `/api/openbot/v1/config` returns the safe watcher configuration. Draft intake accepts the scoped token only while enabled, checks expiry/revocation and logs created/duplicate/rejected/failed runs. The machine permission only creates Drafts; publishing stays behind Admin/Staff review.
- **Implemented:** `/api/openbot/v1/images` accepts paired-token WebP uploads to R2 (8 MB limit), checks image signatures and uses a stable per-item/per-index object key so retries do not create duplicate R2 objects.
- **Done:** `supabase/openbot-admin-settings.sql` was run successfully in the DD SHOP Supabase SQL Editor.
- **Guide:** `docs/OPENBOT-AUTO-MACHINE-GUIDE.md` documents pairing, folders, PowerShell API examples, AI boundaries, retries and deploy setup.
- **Setup pending:** Deploy the latest Worker, open `/admin/settings/openbot`, enable intake, pair the AUTO MACHINE, and store the one-time token as a local secret. The folder watcher itself still must match the OpenBot runtime installed on that machine.
