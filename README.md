# Mia — a considered shopping edit

Mia is a React + Vite storefront with product collections and an owner-only publishing studio. Public content is read from Supabase; owner edits and uploaded images are stored there and are available across devices. The app includes a clearly labelled, read-only preview when Supabase is not configured.

## Run locally

1. Create a Supabase project.
2. In **Authentication → Users**, create the one account that will own this shop. Disable public sign-ups in **Authentication → Settings** after creating it.
3. Open `supabase/migrations/202612120001_mia_storefront.sql`. Replace `owner@example.com` in the initial `site_owner` insert with the exact email address of the Auth user you created. Run the entire migration in the Supabase SQL Editor. It creates the tables, starter collections, storage bucket, and row-level security policies.
4. To allow products without a price, run `supabase/migrations/202612130001_allow_nullable_product_price.sql` in the Supabase SQL Editor after the initial migration. Existing projects should run this migration before deploying the optional-price form. It only drops the `NOT NULL` requirement; the non-negative price constraint and the nullable `original_price` column are unchanged.
5. Create a `.env` file in the project root (it is ignored by Git) and set:
   - `VITE_SUPABASE_URL`: the project URL from **Project Settings → API**.
   - `VITE_SUPABASE_ANON_KEY`: the project's publishable/anon key from **Project Settings → API**.
6. Install and start the app:

   ```sh
   npm install
   npm run dev
   ```

Use `/admin/login` to sign in with the owner account created in Supabase Auth. The database owner allowlist is `public.site_owner`; the `is_site_owner()` function and RLS policies enforce it for every write, independently of the React route guard. The SQL migration never uses a service-role key. Never put a Supabase secret/service-role key in a `VITE_` variable or browser code.

The studio's **Preview shop** link opens `/?preview=1`: when opened in the signed-in owner browser, it includes saved drafts for review. RLS still limits everyone else to published rows, even if they open that URL.

## Supabase data and access

- `profiles`, `categories`, `products`, and `theme_settings` contain the editable storefront.
- Visitors can select published profile, collection, and product rows, and the public theme. They cannot insert, update, or delete content.
- The public storefront also listens for Supabase Realtime changes to published content, so an already-open shop can refresh its data after an owner publishes edits.
- Only the Auth user whose UUID is inserted into `public.site_owner` can manage content.
- `mia-assets` is a public-read image bucket; uploads, replacements, and deletes require the owner and are restricted to a folder named with that owner's UUID.
- Product URLs are opened as external shopping destinations. Prices are displayed as entered; no checkout or payment processing is included.

The migration seeds Mia's profile and the eight starter collections. Add product picks and real shopping URLs from the studio. Uploaded images and all saved changes live in Supabase, not browser storage. The `.env` file is ignored by Git.

## Checks

```sh
npm run lint
npm run build
```
