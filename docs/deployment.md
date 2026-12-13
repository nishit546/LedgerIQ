# LedgerIQ Production Deployment Guide (Vercel + Supabase)

## 1. Prerequisites

- GitHub repository: `https://github.com/nishit546/LedgerIQ.git` (`main` branch)
- Linked Supabase project with all 12 migrations in `supabase/migrations/` applied (`npx supabase db push --remote`)
- Google AI Studio / Gemini API key
- Vercel account connected to GitHub (or authenticated Vercel CLI)

---

## 2. Vercel Project Configuration

1. Go to **Vercel Dashboard → Add New → Project** and import `nishit546/LedgerIQ`.
2. Verify build settings:
   - **Framework Preset:** Next.js
   - **Root Directory:** `./`
   - **Build Command:** `npm run build`
   - **Install Command:** `npm install`
3. Add **Environment Variables** (Production & Preview):

| Variable | Scope | Notes |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public / Client & Server | Your Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public / Client & Server | Your Supabase Publishable (`anon`) key |
| `GEMINI_API_KEY` | **Server-only** | Google Gemini API key (never expose to browser) |
| `GEMINI_MODEL` | **Server-only** | `gemini-3.8-flash` (tested) or `gemini-2.5-flash` |
| `NEXT_PUBLIC_APP_URL` | Public / Client & Server | Actual Vercel URL, e.g. `https://<your-app>.vercel.app` |
| `OCR_SERVICE_URL` | Optional (Server-only) | Leave empty unless deploying optional Sanjevani OCR |
| `OCR_SERVICE_API_KEY` | Optional (Server-only) | Leave empty unless `OCR_SERVICE_URL` is set |

4. Deploy and copy the actual assigned production domain (e.g. `https://<your-app>.vercel.app`).
5. If `NEXT_PUBLIC_APP_URL` was not set to the final domain before the first build, update it and trigger a **Redeploy**.

---

## 3. Supabase Production Authentication Setup

After obtaining the actual Vercel production URL (`https://<your-app>.vercel.app`), configure **Supabase Dashboard → Authentication**:

1. **URL Configuration → Site URL:**
   - `https://<your-app>.vercel.app`
2. **URL Configuration → Redirect URLs:**
   - `https://<your-app>.vercel.app/auth/callback`
   - `https://<your-app>.vercel.app/auth/confirm`
   - `https://<your-app>.vercel.app/reset-password`
   - Keep `http://localhost:3000/**` if continuing local development.
3. **Providers → Email:**
   - Re-enable **Confirm email** for public production use.
   - *Note on Email Delivery:* Supabase's built-in mailer has strict hourly rate limits (~2 emails/hour on free tiers). For a public hackathon demo with multiple testers, configure **Custom SMTP** in Supabase Project Settings → Authentication → SMTP Settings (e.g., Resend or Postmark).
4. **Google OAuth (Optional):**
   - Remains optional; leave disabled unless configured with production Google OAuth Client ID/Secret.

---

## 4. Vercel Plan & Runtime Considerations

- **Direct-to-Storage Uploads:** Receipt binaries upload directly from the browser to Supabase Storage via signed URLs (`PUT`), bypassing Vercel's 4.5 MB serverless request body limit.
- **Node.js Runtime:** PDF (`jsPDF`), Excel (`ExcelJS`), and CSV export endpoints explicitly declare `export const runtime = "nodejs"`.
- **Execution Duration:** Gemini extraction (`providerTimeoutMs = 45_000`) and batch sizes (`maxConcurrentProcessing = 2`) are tuned to stay within standard serverless limits; on Vercel Hobby (10s default function timeout unless Fluid Compute is enabled), enable **Fluid Compute** or keep PDFs concise for live extraction.
