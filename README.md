# Twenty-Nine Days of December

A bespoke December 1–29 birthday countdown keepsake calendar created by **Shaurya** (*Snowman*) for **Shahee**, culminating in her birthday celebration on **December 29**.

Each unlocked day lets both Shaurya and Shahee independently cross off the date with complementary fountain-pen ink marks (`\` frost-slate for Snowman, `/` antique-rose for Shahee, forming a woven `×` together), break the wax seal, and reveal a daily letter ending with *"Your Snowman Lovess youu!!"*. On December 29, the keepsake uncurtains a Birthday Reel cinema stage featuring an edited birthday film or Ken Burns photo montage.

---

## Default Test PINs (Local & Unconfigured Convex)

When running locally without `VITE_CONVEX_URL` (using the built-in `localStorage` fallback) or on Convex before custom PINs are configured:

| Visitor | Role | Default Test PIN | Capabilities |
| :--- | :--- | :--- | :--- |
| **Shaurya (Snowman)** | `shaurya` | `SHAURYA_PIN` (`0000` in unconfigured local mode) | Cross off days, toggle **Preview Mode**, open **Snowman Desk** (edit letters 1–29, reset test cross-offs, upload Dec 29 movie/photos/music) |
| **Shahee** | `shahee` | `SHAHEE_PIN` (`0000` in unconfigured local mode) | Cross off unlocked days and unseal daily letters; locked future days & Dec 29 Birthday Reel remain sealed until midnight |

> **Security note:** Before sharing the live URL with Shahee, set custom `SHAURYA_PIN` and `SHAHEE_PIN` values in your Convex deployment so the defaults are replaced.

---

## Environment Variables

### Frontend (Vite / Vercel)

| Variable | Required | Description |
| :--- | :--- | :--- |
| `VITE_CONVEX_URL` | Optional for local dev, **Required** for live sync | Your Convex deployment URL (e.g. `https://<deployment>.convex.cloud`). If omitted or left as the `.env.example` placeholder, the app automatically runs in local browser-persisted mode. |

### Backend (Convex Deployment)

Set these inside your Convex environment via `npx convex env set`:

| Variable | Default | Description |
| :--- | :--- | :--- |
| `SHAURYA_PIN` | *(Required on Convex)* | Secret PIN/passphrase for Shaurya (`shaurya` role & Snowman Desk access). |
| `SHAHEE_PIN` | *(Required on Convex)* | Secret PIN/passphrase for Shahee (`shahee` role). |
| `CALENDAR_TIMEZONE` | `Asia/Kolkata` | IANA timezone used by Convex to compute which December 1–29 dates are unlocked at midnight. |

---

## Local Development

### 1. Install Dependencies

```bash
npm install
```

### 2A. Run Locally with Local Storage Fallback (No Convex Account Needed)

Simply start the Vite dev server without setting `VITE_CONVEX_URL`:

```bash
npm run dev
```

Open the local URL printed by Vite and sign in with `0000` (local fallback default) or set `VITE_LOCAL_SHAURYA_PIN` / `VITE_LOCAL_SHAHEE_PIN` in `.env.local`. All letters, cross-offs, and Dec 29 preview uploads persist in `localStorage`.

### 2B. Run Locally with Live Convex Backend

1. Start a Convex dev deployment (this creates `.env.local` with `VITE_CONVEX_URL`):

   ```bash
   npx convex dev
   ```

2. In a second terminal, configure the Convex environment variables:

   ```bash
   npx convex env set SHAURYA_PIN <your-shaurya-pin>
   npx convex env set SHAHEE_PIN <your-shahee-pin>
   npx convex env set CALENDAR_TIMEZONE Asia/Kolkata
   ```

3. (Optional) Pre-seed the 29 days and Dec 29 tribute singleton (also auto-seeded on first PIN login):

   ```bash
   npx convex run seed:ensureSeeded
   ```

4. Start the frontend:

   ```bash
   npm run dev
   ```

### Build & Typecheck

```bash
npx tsc --noEmit
npm run build
```

---

## Production Deployment (Vercel + Convex)

### 1. Deploy Convex Backend

1. Push the Convex schema and functions to production:

   ```bash
   npx convex deploy
   ```

2. Set production environment variables on your Convex production deployment (use strong private PINs):

   ```bash
   npx convex env set --prod SHAURYA_PIN <your-private-shaurya-pin>
   npx convex env set --prod SHAHEE_PIN <your-private-shahee-pin>
   npx convex env set --prod CALENDAR_TIMEZONE Asia/Kolkata
   ```

3. Optionally seed the production database immediately:

   ```bash
   npx convex run --prod seed:ensureSeeded
   ```

4. Copy the production Convex deployment URL (`https://<your-prod-deployment>.convex.cloud`).

### 2. Deploy Frontend on Vercel

1. Import this repository into [Vercel](https://vercel.com/) (framework preset: **Vite**).
2. Add the environment variable in **Vercel Project Settings → Environment Variables**:
   - `VITE_CONVEX_URL` = `https://<your-prod-deployment>.convex.cloud`
3. Build settings (auto-detected from `package.json` & `vercel.json`):
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Deploy! `vercel.json` includes SPA rewrite rules so all routes resolve cleanly to `/index.html`.

---

## Architecture Highlights

- **Tech Stack:** React 19, TypeScript, Vite 6, Tailwind CSS v4, GSAP 3.13 (`DrawSVGPlugin`, `MorphSVGPlugin`, `SplitText`, `@gsap/react`), Web Audio API synthesis, and Convex.
- **Anti-Spoiler Guarantees:** Both Convex (`convex/calendar.ts`) and the local fallback (`src/context/CalendarProvider.tsx`) redact `title`, `message`, `signOff`, `photoUrl`, and the Dec 29 tribute manifest for locked future dates (`day > unlockedUpToDay`) unless Shaurya enables Preview Mode.
- **Snowman Desk:** Accessible only to `shaurya`, allowing live editing of all 29 letters, optional per-day photos, resetting test cross-offs, and uploading the Dec 29 Birthday Movie (MP4/WebM/MOV), background music, and Ken Burns photo montage slides.
