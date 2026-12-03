# Patahub

Patahub is a mobile-friendly services, learning and digital-opportunities platform.

## Frontend pages

- `index.html` — public homepage and service directory
- `signup.html`, `login.html` — member authentication
- `dashboard.html`, `profile.html`, `settings.html`, `referrals.html` — member workspace
- `wallet.html`, `deposit.html`, `withdrawal.html` — wallet and payment requests
- `chat-service.html`, `hotel-services.html`, `swahili-lessons.html`, `advertising-tasks.html` — service request pages
- `admin-login.html`, `admin.html`, `admin.js` — protected administrator workspace

## Backend

The frontend uses Supabase Auth and the Supabase Data API. The database contains member profiles, wallets, deposit and withdrawal requests, transactions, service orders, referral records and administrator membership.

Currency codes supported: KES, ZMW, UGX, TZS, USD, XAF, GHS and MWK.

## Important operational notes

- New accounts receive a profile and an initial wallet in their selected currency.
- Deposit requests are credited only after an administrator confirms receipt.
- Withdrawal approval reserves funds; marking a withdrawal paid is a separate administrator action after the payout is actually sent.
- Payment-provider automation is not configured. Requests are currently reviewed manually.
- Administrator access is granted through the protected `public.admin_users` table. Do not add administrator privileges through client-side code.
- Never place Supabase service-role or secret keys in this repository. The browser uses only the publishable key.
- Enable leaked-password protection in Supabase Auth before production launch.
- Configure the correct GitHub Pages site URL and Supabase Auth redirect URLs for the deployed domain.
