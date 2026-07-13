# Customer Accounts: Supabase Auth Setup

This is the one-time configuration to make customer sign-in fully work on the
storefront. The code is already built. These are dashboard settings only.

- Supabase project: `hsgkhojaoakmcofjcqff` (URL `https://hsgkhojaoakmcofjcqff.supabase.co`)
- Storefront dev URL: `http://localhost:5174`
- Replace the dev URL with your real domain when you deploy.

There are three parts. Email/password works after Part 1 and 2. Google works after Part 3.

---

## Part 1: Email + password sign-ups

Goal: let a customer create an account and be logged in right away.

1. Open the Supabase dashboard and pick the Trusted-pep project.
2. Go to **Authentication → Providers → Email**.
3. For instant login during setup/testing: turn **"Confirm email" OFF**, then Save.
   New sign-ups will be logged in immediately.
4. Before going live (recommended): turn "Confirm email" back ON and connect a real
   email sender. The built-in Supabase email is rate-limited to a few messages per
   hour, so confirmation emails will not reliably reach real customers. Set up SMTP
   under **Project Settings → Authentication → SMTP Settings** (any provider: Resend,
   SendGrid, Postmark, Amazon SES, etc.).

Test: go to `http://localhost:5174/account`, click "Create account", enter an email
and password. With confirmation off, you land logged in.

---

## Part 2: Site URL and redirect URLs

Goal: tell Supabase which URLs logins are allowed to return to.

1. Go to **Authentication → URL Configuration**.
2. **Site URL**: set to `http://localhost:5174` for dev (your real domain in production).
3. **Redirect URLs**: add `http://localhost:5174/**` (and your production domain like
   `https://yourdomain.com/**` later). The app returns users to `/account` after a
   Google login, so this allowlist must cover it.
4. Save.

---

## Part 3: Google sign-in

Two steps: create a Google OAuth client, then paste it into Supabase.

### 3a. Create the OAuth client in Google Cloud

1. Go to `https://console.cloud.google.com` and create or select a project.
2. **APIs & Services → OAuth consent screen**: choose **External**, set the app name
   ("Trusted-pep"), your support email, and save. If the app is in "Testing" mode, add
   your own Google account under "Test users" so you can log in.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**.
4. **Application type**: Web application. Name it "Trusted-pep Web".
5. **Authorized JavaScript origins**, add:
   - `http://localhost:5174`
   - (your production domain later)
6. **Authorized redirect URIs**, add exactly:
   - `https://hsgkhojaoakmcofjcqff.supabase.co/auth/v1/callback`
   This is the Supabase callback. It does not change between dev and production.
7. Click Create. Copy the **Client ID** and **Client secret**.

### 3b. Paste into Supabase

1. Go to **Authentication → Providers → Google** and enable it.
2. Paste the **Client ID** and **Client secret** from step 3a.
3. Save.

Test: go to `http://localhost:5174/account`, click "Continue with Google", sign in with
Google, and you are redirected back to `/account` logged in.

---

## Notes

- **Going to production**: add your live domain to Part 2 (Site URL + Redirect URLs)
  and Part 3a (JavaScript origins). The Supabase callback URI in 3a stays the same.
- The **admin app** uses the same Supabase Auth; none of this affects the admin login
  (`admin@trusted-pep.com`).
- If a customer cannot sign in, check the browser console and the Supabase
  **Authentication → Logs** for the exact error.
