# LedgerIQ Authentication & Authorization

This document describes LedgerIQ's Supabase Auth architecture, Next.js 16 session refresh proxy, route protection, and manual Supabase dashboard configuration steps.

---

## 1. Architecture Overview

- **Single Source of Truth:** Supabase Auth manages credentials, OAuth PKCE exchanges, email verification tokens, and password recovery links.
- **Session Refresh (`src/proxy.ts`):** Uses Next.js 16's `proxy` convention with `@supabase/ssr` to refresh expiring auth cookies, redirect unauthenticated workspace requests to `/login?next=...`, and redirect authenticated users away from `/login` and `/register`.
- **Server Authorization Boundary:**
  - `src/app/(workspace)/layout.tsx` and individual workspace pages call `requireAuthenticatedUser()` (`src/lib/auth/require-user.ts`).
  - `getAuthenticatedUser()` (`src/lib/auth/get-user.ts`) verifies the user via `supabase.auth.getUser()` and deduplicates calls per request using React `cache()`.
  - Database Row Level Security (`supabase/migrations/202612110003_row_level_security.sql`) enforces user isolation at the PostgreSQL layer.

---

## 2. Implemented Routes

| Route | Purpose | Access |
| --- | --- | --- |
| `/login` | Email/password & Google sign-in | Guest (redirects to `/dashboard` if signed in) |
| `/register` | Account registration + profile metadata | Guest (redirects to `/dashboard` if signed in) |
| `/forgot-password` | Request password recovery email | Public |
| `/reset-password` | Set new password (requires recovery cookie + session) | Recovery flow only |
| `/verify-email` | Verification instructions & 60s resend cooldown | Public |
| `/auth/callback` | Google OAuth PKCE code exchange | Public callback |
| `/auth/confirm` | Email & recovery OTP `token_hash` verification | Public callback |
| `/dashboard` | Minimal authenticated workspace entry | Protected |
| `/settings` | Profile preferences (`full_name`, `preferred_currency`, `timezone`) & sign out | Protected |

---

## 3. Required Supabase Dashboard Configuration

Because provider secrets and email templates live in your Supabase project, configure the following manually in the **Supabase Dashboard**:

### A. URL Configuration (**Authentication → URL Configuration**)
1. **Site URL:** Set to `http://localhost:3000` for local development (or your Vercel deployment URL in production).
2. **Redirect URLs:** Add:
   - `http://localhost:3000/auth/callback`
   - `http://localhost:3000/auth/confirm`
   - `https://<your-production-domain>/auth/callback`
   - `https://<your-production-domain>/auth/confirm`

### B. Email Provider & Templates (**Authentication → Providers → Email & Email Templates**)
1. Enable **Email** provider and **Confirm email** for verification.
2. Ensure **Confirm signup** and **Reset password** templates point to `/auth/confirm`:
   - Confirm signup link: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup`
   - Reset password link: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`
3. Set minimum password length in Supabase Auth settings to **8** (matching `passwordPolicySchema`).

### C. Google OAuth Provider (**Authentication → Providers → Google**)
1. In **Google Cloud Console**, create an **OAuth 2.0 Client ID** (Web application).
2. Add the Supabase callback URL as an authorized redirect URI:
   `https://<your-supabase-project-ref>.supabase.co/auth/v1/callback`
3. Copy the **Client ID** and **Client Secret** into **Supabase Dashboard → Authentication → Providers → Google** and enable the provider.
4. Never place Google client secrets in `.env.local` or browser code.

---

## 4. Security Measures

- **Open-Redirect Protection:** `getSafeRedirectPath()` rejects protocol-relative URLs (`//evil.com`), external origins, backslashes, and control characters.
- **Account Enumeration Protection:** `registerAction` and `forgotPasswordAction` avoid confirming whether an email address already exists.
- **Recovery Isolation:** `/auth/confirm?type=recovery` sets an `HttpOnly`, `SameSite=Lax` cookie (`ledgeriq_recovery_flow`) required by `/reset-password` so ordinary authenticated sessions cannot be mistaken for recovery flows.
- **State-Changing Logout:** `logoutAction` is a POST Server Action calling `supabase.auth.signOut()` and clearing auth/recovery cookies.
