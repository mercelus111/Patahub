# Connect Supabase to Patahub

Patahub remains hosted and version-controlled with GitHub. Supabase provides authentication and database services. The browser client uses only the Supabase anon/public key; privileged operations must use server-side Edge Functions.

## 1. Create the Supabase project

1. Sign in at https://supabase.com and create a new project named **Patahub**.
2. Choose a strong database password and save it in your password manager.
3. Select a region appropriate for your users and latency; do not commit database passwords or API secrets to GitHub.
4. Wait for the database to finish provisioning.

## 2. Create the database tables

1. Open the Patahub project in Supabase.
2. Go to **SQL Editor** and create a new query.
3. Copy the complete contents of `supabase/schema.sql` from this repository.
4. Run it once. Review any errors before continuing.
5. In **Authentication > Providers**, configure the sign-in methods you want to support. Email/password can be enabled first; phone OTP requires an SMS provider and verified configuration.

The schema creates profiles, roles, wallet accounts for KES/UGX/USD, a transaction ledger, service catalogue, service orders and referrals. Row-level security is enabled. Browser clients cannot directly alter wallet balances or transaction statuses.

## 3. Connect the website

1. In Supabase, open **Project Settings > API** (or the API keys page).
2. Copy the **Project URL** and the **anon/public key**.
3. Edit `js/supabase-client.js` on the GitHub development branch.
4. Replace `YOUR-PROJECT-REF` and `YOUR_SUPABASE_ANON_PUBLIC_KEY` with those public values.
5. Commit the change to `redesign/mobile-first`.

The anon/public key is intended for browser use when Row Level Security is correctly configured. Never use the secret key or legacy `service_role` key in frontend code, HTML, or GitHub Pages.

## 4. Create the first administrator

1. Register your own account through Supabase Auth once the registration page is connected.
2. Find your user UUID under **Authentication > Users**.
3. In SQL Editor, run this statement after replacing the placeholder with your own UUID:

```sql
insert into public.user_roles (user_id, role)
values ('YOUR-AUTH-USER-UUID', 'admin')
on conflict do nothing;
```

Do not add a public admin-signup option. Admin permissions must be checked by database policies and server-side functions, not just by hiding a page link.

## 5. Still required before real payments

The current wallet is a preview. Do not accept real deposits or withdrawals until server-side payment functions are built and tested.

- Create Supabase Edge Functions for initiating STK Push, validating provider callbacks, posting ledger entries, withdrawal requests and admin review.
- Store Daraja credentials and Supabase secret keys only in Edge Function secrets.
- Confirm the M-Pesa business shortcode/Paybill/Till, callback URL and Daraja app credentials with the account owner.
- Credit deposits only after verifying the callback signature/receipt and matching amount, account and transaction reference.
- Keep withdrawals pending until an authorized process approves and completes them.
- Add idempotency, audit logging, reconciliation and failure handling.
- For Uganda mobile money and USD payouts, select and integrate supported providers separately; the database currency fields alone do not provide payment rails or FX conversion.

## 6. Deployment

GitHub Pages can continue serving the static frontend. Ensure the site is published from the intended branch/folder in GitHub Pages settings. Supabase is a separate backend and does not require moving the website away from GitHub.

## Current implementation status

- Supabase SQL schema and RLS baseline: prepared in this repository.
- Browser client configuration scaffold: prepared; requires the project URL and anon/public key.
- Supabase project provisioning: owner action required.
- Registration/login UI integration: not yet connected.
- Email/phone verification: provider configuration and frontend flow still required.
- Payment processing and withdrawals: not implemented; requires secure Edge Functions and M-Pesa credentials.
- Admin UI and server-enforced admin actions: not yet implemented.
