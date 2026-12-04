## CampuSwap architecture

- Deployed directly on Cloudflare Pages (`campuswap.pages.dev`) with Supabase (Auth, Postgres RLS, and private `listing-images` Storage bucket).
- Data access is browser-side via `@/integrations/supabase/client`; Row Level Security plus `is_campus_member()` (verified email domain check) enforce every rule — keep new tables behind the same function so non-campus accounts see nothing.
- Listing/ISO guard triggers own seller display fields, freebie ₹0 price, and sold/fulfilled timestamps; don't duplicate that logic in the client.
- The first member to create a profile is auto-granted admin (trigger `handle_new_profile`); later admins are granted from the Admin dashboard.
- Listing photos live in the private `listing-images` bucket under `<uid>/`; display them through `useSignedImages`.
- Pure business rules live in `src/lib/campus.ts` with tests in `src/lib/campus.test.ts`.
