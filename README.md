# CampuSwap

**Live app:** https://campuswap.pages.dev

CampuSwap is a verified peer-to-peer marketplace and ISO ("In Search Of") wishboard built for college campuses. Right now it runs live for **Great Lakes Institute of Management, Chennai**, where students and staff buy, sell, rent, or give away hostel and campus essentials directly over WhatsApp.

## 100% Charity, Zero Money

This project is built purely for campus communities as a free community tool.

- **No commissions or listing fees**
- **No ads, tracking, or monetization**
- **No money is made from this, ever**

Anyone from another college is welcome to fork this repository and run it for their own campus.

## Fully Vibecoded

Full transparency: this entire project is **fully vibecoded**. It was originally prototyped with AI in Lovable and then migrated off Lovable to Cloudflare Pages and Supabase using AI tooling.

## Key Features

- **Campus-only Google sign-in:** Restricted to `@greatlakes.edu.in` Google accounts, enforced in both the app and Supabase Row Level Security (`is_campus_member()`).
- **7 campus categories:** Covers hostel essentials, electronics, books/study material, cycles/transport, furniture, clothing, and miscellaneous items.
- **60-second listings:** Post items to sell, rent/lend, or give away as freebies, with client-side compressed photo uploads stored in a private Supabase Storage bucket.
- **Quick filters:** Built-in **Freebies** and **Under ₹500** filters alongside category, deal type, condition, and search.
- **ISO Wishboard:** Post requests for things you need, with **Urgent Today** pinning so time-sensitive requests stay at the top.
- **Direct WhatsApp handoff:** Connects buyers and sellers straight on WhatsApp with no middleman or in-app payment handling.
- **Dark and light themes:** Persistent theme toggle across the app.

## Tech Stack

- **Frontend & SSR:** React 19, TanStack Start, TanStack Router, TanStack Query, Tailwind CSS, Radix UI / shadcn components
- **Backend:** Supabase (Google OAuth, Postgres with RLS & triggers, private Storage bucket with signed URLs)
- **Schema & Migrations:** Drizzle ORM (`drizzle/schema.ts` and `drizzle/migrations/`)
- **Hosting:** Cloudflare Pages (`@nitro` `cloudflare-pages` preset)

## Local Setup

1. Clone the repository and install dependencies:

   ```sh
   git clone https://github.com/bluntking/CampuSwap.git
   cd CampuSwap
   npm install
   ```

2. Create a `.env` file in the project root with your Supabase credentials:

   ```env
   VITE_SUPABASE_URL="https://your-project-ref.supabase.co"
   VITE_SUPABASE_PUBLISHABLE_KEY="your-supabase-publishable-key"
   SUPABASE_URL="https://your-project-ref.supabase.co"
   SUPABASE_PUBLISHABLE_KEY="your-supabase-publishable-key"
   ```

3. Apply the SQL files in `drizzle/migrations/` to your Supabase Postgres database, create a private `listing-images` storage bucket, and enable Google OAuth in Supabase Auth.

4. Start the local dev server:

   ```sh
   npm run dev
   ```

## Adapting for Another Campus

If you want to host this for your own college for free (on Cloudflare Pages + Supabase):

1. Open `src/lib/campus.ts` and change `ALLOWED_EMAIL_DOMAIN` from `"greatlakes.edu.in"` to your college's email domain.
2. Update the `is_campus_member()` function in `drizzle/migrations/0000_migration.sql` (and `BATCHES` in `src/lib/campus.ts` / `profiles` check constraint) to match your campus domain and student batches.
3. Point `.env` to your own free Supabase project and deploy to Cloudflare Pages with `NITRO_PRESET=cloudflare-pages npm run build`.
