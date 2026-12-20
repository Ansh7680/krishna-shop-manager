# Architectural & Design Decisions (`DECISIONS.md`)

1. **Dual-Mode Architecture (Live Supabase + Local Demo Mode):**
   When `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are left blank, the app runs out-of-the-box in a full interactive Local Demo Mode persisted in `localStorage` with realistic Krishna Traders & Krishna Interior sample data. All SQL migrations, RLS policies, storage buckets, RLS isolation tests, and Edge Functions are included and ready for production deployment as soon as credentials are added.

2. **PDF Generation Engine (`html2canvas` + `jsPDF`):**
   Chosen over `@react-pdf/renderer` because browser-native layout + Google **Noto Sans / Noto Sans Devanagari / Noto Sans Gujarati** fonts shape complex Hindi and Gujarati conjunct characters perfectly in invoices, payslips, statements, and reports. Supports both **A4** and **80mm thermal** receipt widths.

3. **Money Arithmetic in Integer Paise:**
   All currency math uses integer paise (`₹1.00 = 100 paise`) in TypeScript and `bigint` in PostgreSQL to eliminate floating-point rounding bugs. Formatting uses `Intl.NumberFormat('en-IN')` for Indian digit grouping (`₹1,25,000`).

4. **Date & Time Zone Standard:**
   All internal dates store `YYYY-MM-DD`; display dates use `DD/MM/YYYY` strictly formatted in `Asia/Kolkata` (IST). Financial Year bill numbers roll over on 1 April (e.g., `KT/2026-27/0001`).

5. **Empty Bordered Signature & Stamp Box:**
   Every printed/PDF invoice, payslip, and statement renders a clean empty bordered box labelled **"Signature & Stamp"** (translated in EN/HI/GU) for manual wet signing and stamping.

6. **UPI QR Code Policy:**
   QR codes use `upi://pay?pa=<UPI_ID>&pn=<SHOP_NAME>&am=<AMOUNT>&cu=INR&tn=<BILL_NO>` and are only printed when a UPI ID is configured in Shop Profile.

7. **Default Roles & Staff Isolation:**
   Staff defaults to `inventory: add` and `none` on every other module. Both UI guards and Postgres RLS (`is_owner()`, `has_permission()`, `user_item_access`) enforce module-level and item-level isolation. Owner name/mobile in the Dashboard footer are visible only to the Owner or users explicitly granted `can_view_owner_contact`.

8. **Lifetime Data Safety:**
   Hard `DELETE` is blocked in Postgres RLS for all roles. Normal deletion performs a soft delete (`deleted_at`, `deleted_by`) into the Recycle Bin. Permanent deletion requires Owner password re-entry (via the `permanent-delete` Edge Function in production; demo password default is `krishna123` or whatever the Owner sets via First-Time Owner Setup).

9. **WhatsApp & Reminder Fallback (Mode 2 Default):**
   Without Twilio credentials, reminders and daily reports default to **Mode 2 (in-app alert + one-tap `wa.me` link)** with a clear setup banner showing how to enable Mode 1 automatic Twilio WhatsApp/SMS.

10. **Portable Node.js LTS:**
    Since Node.js was not pre-installed on this Mac, Node `v22.24.0` (arm64) was installed locally into `~/.local/node` without modifying system directories or requiring `sudo`. Add `/Users/ansh/.local/node/bin` to your shell `PATH` in `~/.zshrc` to use `node`/`npm` globally.
