# ShaadiSpark — Private Wedding Matchmaking PWA

An exclusive, event-gated, mobile-first matchmaking platform tailored for Indian weddings. Built with **Next.js (App Router)**, **TypeScript (strict mode)**, **Tailwind CSS**, **Framer Motion**, **Zustand**, **TanStack Query**, **qrcode.react**, and **Supabase (PostgreSQL + RLS + Realtime + Storage)**.

---

## Core Capabilities

### 1. Guest Experience (Mobile-First PWA)
- **Venue QR & PIN Onboarding (< 60s):** Scan QR (`/join/[slug]`) → 6-digit Event PIN → Phone OTP → Mandatory Selfie Liveness Verification → Wedding Context (*Team Bride / Ladkiwale* vs *Team Groom / Ladkewale*, Relation to Couple) → Icebreaker Prompt & Private Instagram Handle.
- **Tactile Discovery Swipe Deck:** Framer Motion spring swipe cards scoped strictly to verified singles in the same wedding event, with Team & Age filters and quick **Wedding Compliments**.
- **Celebratory Match Modal & Real-Time Chat:** Mutual likes trigger an animated gold/maroon confetti celebration revealing family/side context and unlocking match chat + one-tap Instagram handle reveal.
- **Vidaai Auto-Expiry Banner & Privacy Shield:** Displays countdown until the event room closes; lets guests hide from same-side relatives or block specific contact phone numbers bidirectionally.

### 2. Wedding Planner / Host Dashboard (`/planner`)
- **Create Wedding Workspaces:** Set couple names, venue & geo-coordinates, sub-events (*Mehendi, Haldi, Sangeet, Wedding, Reception*), auto-expiry window, and Host Approval Mode.
- **Printable / Downloadable QR Standee:** Generates a crisp SVG QR code + 6-digit Event PIN via `qrcode.react` with one-click SVG download and print layout.
- **Host Approval Moderation Queue:** Approve or hide pending guests.
- **Anonymized Real-Time Analytics:** View Total Guests Joined, Active Singles, Pending Approvals, and Matches Made with zero access to private swipes or chats.

---

## Quick Start (Works Immediately Out-of-the-Box)

The app includes a **pre-seeded Prototype Store** (`src/lib/seed.ts`) with **"Rohan & Ananya's Udaipur Wedding"** and 10 diverse Indian guest profiles so every workflow runs immediately without external setup.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`:
- **Demo Wedding Code:** `rohan-ananya-udaipur`
- **Demo 6-Digit Event PIN:** `241208`
- **Demo OTP:** `123456`
- **Instant Guest Demo:** Tap **"Enter Demo as Kabir Malhotra (Guest)"** (Pre-seeded match with *Ishita Verma*, plus *Meera Kapoor* & *Tara Nair* ready to trigger an instant match celebration when you swipe right!)
- **Planner Studio:** Tap **"Wedding Planner / Host Dashboard"** or visit `/planner`

---

## Supabase Production Setup

1. Copy `.env.example` to `.env.local` and fill in your Supabase project keys (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) and random 32+ byte secrets (`QR_SIGNING_SECRET`, `PHONE_HASH_PEPPER`).
2. Run [supabase/schema.sql](supabase/schema.sql) in the Supabase SQL Editor (or via Supabase CLI) to provision all 7 tables (`organizations`, `events`, `users`, `event_participants`, `swipes`, `matches`, `messages`), RLS policies, `submit_swipe()` atomic match RPC, and `get_event_analytics()`.
3. Deploy to Vercel with the environment variables configured.

---

## Scripts

- `npm run dev` — Start local Next.js dev server
- `npm run typecheck` — Run strict TypeScript check (`tsc --noEmit`)
- `npm test` — Run Vitest unit & workflow tests
- `npm run build` — Build production Next.js bundle
