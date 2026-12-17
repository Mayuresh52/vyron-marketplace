# VYRON Marketplace: Project Handoff for the Next LLM

*Snapshot of vyron-marketplace, 17 Dec 2026 (after M4). Give this whole file to the LLM at the start of a new chat, with the code if possible. It replaces the old gym-saas CONTEXT.md, which described a different goal (a single-gym management SaaS).*

---

## 0. Read this first

- **What it is now:** **VYRON, a multi-organisation sports and fitness marketplace.** Individuals search for gyms, turfs, academies and clubs near them, view their details and photos, contact them, and buy from their stores. Organisations run their business on the back office inherited from the gym SaaS.
- **Aim shift (17 Dec 2026):** the goal moved from "gym management SaaS for gyms" to "marketplace plus organisation back office". The gym SaaS is now the **first business vertical** inside VYRON, not the product itself.
- **Code location:** `D:\vyron-marketplace`, branch `master`, GitHub repo `Mayuresh52/vyron-marketplace` (was public on 17 Dec 2026; the owner intends it to be private, check). It started as a copy of `C:\Users\mayur\gym-saas` with history kept.
- **Stage:** M0 to M4 done. **Next: M5 (marketplace UI).** Nothing from this project is deployed yet; local development only, zero cost.
- **Tests:** 83 passing after M1 (67 gyms + 16 marketplace). M2 added `marketplace/tests_photos.py`, M3 added `marketplace/tests_public.py`, M4 added `marketplace/tests_nearby.py`. Run `python manage.py test marketplace gyms --noinput` from `backend`; run the full suite (`python manage.py test --noinput`, about 10 min) before big changes. Trust green or red, not the count.

### Never mix the two projects

| | gym-saas (stable, live) | vyron-marketplace (this project) |
|---|---|---|
| Folder | `C:\Users\mayur\gym-saas` | `D:\vyron-marketplace` |
| GitHub | `Mayuresh52/vyron-gym-saas` (push to `master` auto-deploys Cloudflare + Render) | `Mayuresh52/vyron-marketplace` (deploys nothing) |
| Database | `gym_saas` (local) and Neon (production) | `vyron_marketplace` (local, owner `gym_saas_user`) |

1. **Never** add the old repo as a remote here, and never point `.env` at Neon or at `gym_saas`.
2. Both projects use the same local Postgres server and Postgres user. If the password ever changes, update **both** `.env` files.
3. Never ask for passwords, `.env` contents or database credentials. Checking a variable *name* (e.g. `findstr /n "DB_NAME" .env`) is fine.
4. The gym SaaS keeps its own fixes. If a shared bug is fixed in one project, port and test it in the other on purpose; never sync blindly.

---

## 1. Product vision

- A **public marketplace** (no login needed to browse): search gyms, turfs, academies and clubs by sport, city, type and amenity.
- **Nearby search:** the individual's location returns all registered, public organisations as cards sorted by distance. Clicking a card opens details (description, photos, amenities, timings, address, map, contact).
- **Turfs:** card detail shows booking information, contact number, images, location, and a way for the individual to contact the owner. Slot booking is a later milestone (M10).
- **Stores:** gyms and organisations list products. Two price views:
  - **Public price** for any individual.
  - **Member price** (a discount, plus CP redemption) for someone with an active subscription at *that* organisation.
- Landing page shows stores run by organisations. More visions are expected; ask the owner.

### Roles

| Role | Logs in? | How it works |
|---|---|---|
| Owner, Receptionist, Trainer | Yes | Existing staff roles via `GymMembership` (one active gym per user, DB-enforced). Unchanged. |
| **Member** (new, planned M6/M8) | Yes | **Not** via `GymMembership` (a member can belong to several organisations). A new `MemberAccount` links one `User` to one or more existing `Member` records. A member login has no `GymMembership`, so staff endpoints (`HasGymAccess`) reject it automatically. |
| **Individual** (new, planned) | No account at first | Public visitor. Public prices. Guest checkout with name and phone. Optional account later. |

**Member claim flow (zero cost, no SMS OTP):** the owner or receptionist presses "Invite to app" on a member, which creates a one-time claim code sent over WhatsApp (`wa.me` link). The member signs up and enters the code, creating the `MemberAccount`. Never match on phone number alone (anyone could claim another person's number).

**The server decides the price.** A logged-in user gets the member price only if the server finds a linked `Member` with an active subscription at that organisation. The browser never says "I am a member". CP is spent only through `loyalty.services`.

### Decisions made

- A **turf registers as its own organisation** (`org_type = turf`) with the same signup, owner login and staff system as a gym. It is not a sub-item inside a gym.
- **CP stays per organisation** for now (the ledger is per gym). Platform-wide CP is a later idea.
- **Nearby search without paid services:** store latitude and longitude; sort by distance with a plain formula (no PostGIS needed). Browser geolocation, OpenStreetMap and Leaflet for maps, all free.
- **Photos local first,** Cloudflare R2 (free tier) right before deployment as a `STORAGES` change.
- **Online payments** (Razorpay, per-transaction fee only) come after "reserve and pay at pickup".

---

## 2. Milestones

| # | Milestone | Status |
|---|---|---|
| M0 | Safe copy and setup (own repo, own database, own venv) | **Done** |
| M1 | Listing data: `Listing`, `Amenity`, owner listing API | **Done** |
| M2 | Listing photos (local storage, cover photo, limits) | **Done** |
| M3 | Public listing API: unauthenticated read-only list and detail, only public fields, rate limits | **Done** |
| M4 | Nearby search: location or city, distance sort, filters by type and amenity | **Done** |
| **M5** | **Marketplace UI:** landing search, result cards, detail page (gym info; turf photos, map, call/WhatsApp) | **Next** |
| M6 | Consumer and member accounts with claim code | Planned |
| M7 | Store catalog: products with public price and member price | Planned |
| M8 | Member pricing and CP redemption | Planned |
| M9 | Orders and payments ("reserve and pay at pickup" first, then online) | Planned |
| M10 | Turf slot booking with double-booking protection | Planned |

**One milestone at a time,** each on its own commit: investigate, plan, implement, test, then update this file.

---

## 3. What exists (marketplace app)

New Django app `backend/marketplace/`, registered in `INSTALLED_APPS`, routes under `api/marketplace/` (included from `config/urls.py`). The `gyms` app and its 11 migrations are untouched.

```
Gym (unchanged: name, code, address, city, state, timings, logo ...)
 └── 1:1 ── Listing            (TenantOwnedModel)
              ├── org_type      gym / turf / academy / club
              ├── description, latitude, longitude
              ├── public_phone, whatsapp_number
              ├── is_public     OFF by default
              ├── M2M ── Amenity     (shared platform lookup, NOT gym-owned; admin edits)
              └── 1:many ── ListingPhoto  (TenantOwnedModel)
                              ├── image, is_cover
```

- **DB rules:** `one_listing_per_gym`; `public_listing_needs_location` (a public listing must have latitude and longitude); `one_cover_per_listing`.
- **Card data reuses `Gym`:** name, city, address, timings, logo. Owners never type them twice. `Gym.code` can serve as the public URL id (it is not a credential). `Gym.contact_phone` may be private, so the public phone is a separate field.
- **Seeded amenities:** migration `0002_seed_amenities` (Parking, Shower, Locker room, ...).
- **Endpoints (owner only, gym from `request.gym`):**
  - `GET/PATCH /api/marketplace/listing/` (first GET creates an empty private listing; turning on `is_public` without coordinates returns a clean 400).
  - `POST /api/marketplace/listing/photos/` (max 8 photos, 5 MB each, PNG/JPG/WebP verified with Pillow, random file names, first photo becomes the cover).
  - `PATCH` (send `{"is_cover": true}`) and `DELETE /api/marketplace/listing/photos/<id>/` (other gym's id is a 404; deleting also removes the file; deleting the cover promotes another photo).
- **Public endpoints (no login, read only), in `public.py`:**
  - `GET /api/marketplace/public/listings/` (cards: code, name, org_type, city, cover_url, amenities; 20 per page, max 50).
  - `GET /api/marketplace/public/listings/<gym code>/` (detail). Private, inactive and unknown codes are the same 404.
  - One shared limit of 60 requests a minute per visitor (`public_listing` in `settings.py`).
- **Search on the list (M4, in `nearby.py`):** optional `lat` + `lng` (nearest first, cards gain `distance_km`), `city`, `org_type`, `amenity` (name, repeatable, all must match). Bad values give 400.
- **Files:** `nearby.py`, `tests_nearby.py`, `public.py`, `tests_public.py`, `models.py`, `serializers.py`, `views.py`, `photos.py`, `urls.py`, `admin.py`, `tests.py`, `tests_photos.py`, migrations `0001` to `0003` (photo migration generated in M2).
- **Not built yet:** frontend for the marketplace, consumer accounts, store, bookings.

---

## 4. Stack and local environment

- **Backend:** Django 6.1.3, DRF 3.18.3, psycopg 3, Pillow **13.0.0** (changed from 11.2.1, which does not build on Python 3.14), openpyxl, whitenoise, python-dotenv. Python 3.14 locally.
- **Frontend:** React 19, Vite 8, Tailwind 4, react-router-dom 7, lucide-react (inherited from gym-saas; the marketplace UI is not started).
- **Theme:** dark emerald/slate from `frontend/src/index.css`. Keep it for the back office; the public marketplace look is to be decided in M5.
- **Windows commands (Command Prompt):**

```cmd
cd D:\vyron-marketplace\backend
.venv\Scripts\activate.bat
python manage.py migrate
python manage.py runserver
```

Frontend in a second terminal: `cd D:\vyron-marketplace\frontend`, `npm install`, `npm run dev`. The virtual environment was rebuilt for this folder (venvs cannot be copied); check with `python -c "import django; print(django.__file__)"`, which must start with `D:\vyron-marketplace`.

- **Database check (no password shown):**

```cmd
python manage.py shell -c "from django.conf import settings; d=settings.DATABASES['default']; print(d['NAME'], d['HOST'])"
```

Must print `vyron_marketplace localhost`.

- **Settings facts:** `DB_*` variables come from `backend/.env` (no `DATABASE_URL` locally). `EMAIL_HOST_PASSWORD` is intentionally empty here, so no real emails go out. `MEDIA_ROOT = backend/media`, served only when `DEBUG`. Tests that touch files use a temporary folder.

---

## 5. Rules that must never be broken (inherited, still apply)

1. Every organisation-owned model inherits `TenantOwnedModel` (`gym` FK, `PROTECT`). Exceptions are deliberate shared lookups (e.g. `Amenity`).
2. Every owner-side API uses `HasGymAccess`; the gym comes from the logged-in user's active `GymMembership`, never from the request body, params or URL.
3. Foreign keys sent by clients use `GymScopedPrimaryKeyField`.
4. Every new endpoint gets a test proving Gym A cannot touch Gym B.
5. Payments are append-only: void, never edit or delete.
6. The CP ledger is append-only; change CP only through `loyalty.services`.
7. Use `gym_today(gym)`, never `date.today()`.

**New rules for the marketplace:**

8. **Public endpoints expose only an explicit whitelist of fields**, never member data, phone numbers of members, GST, role settings or anything from back-office tables. Only listings with `is_public = True` appear.
9. Public endpoints get rate limits (note: throttle counters use per-process memory until a shared cache is added).
10. Nothing becomes public by default. `is_public` is opt-in per organisation.
11. Prices shown to a member are computed on the server from the linked `Member` and an active subscription.
12. New owner-only endpoints use `read_roles` / `write_roles = (Role.OWNER,)` (as `GymProfileView` does); finer permissions use the owner-editable switches in `gyms/access.py` (`role_has`).

**Tenancy toolkit (`gyms/tenancy.py`):** `HasGymAccess` finds the user's one active membership, checks `read_roles`/`write_roles`, then the optional switches (`read_perm`/`write_perm`/`perm_by_action`), and sets `request.membership` and `request.gym`. `TenantModelViewSet` filters and stamps by `request.gym`.

---

## 6. Inherited gym back office (from gym-saas)

Built, tested and available in this codebase: members, plans (`MembershipPlan`, `MemberSubscription`), payments (void-only) with GST receipts and emailing, attendance with QR/barcode/kiosk and RFID card check-in and expiry grace, staff and trainers, workouts, reports and statistics, Settings, owner-editable roles (9 switches), password reset, CP loyalty with ranks, member CSV/XLSX import with undo, WhatsApp automation (dry run only), VYRON landing page.

Backend apps: `config`, `accounts` (custom email-login `User`), `gyms`, `memberships`, `members`, `payments`, `attendance`, `loyalty`, `member_imports`, `staff`, `trainers`, `workouts`, `reports`, `notifications`, and the new `marketplace`.

For detail on those features (roles table, check-in, biometric plan, WhatsApp, landing page), see the old gym-saas `CONTEXT.md` (`C:\Users\mayur\gym-saas`). If any document disagrees with the code, trust the code and tell the owner.

**Key model facts to remember when building store and member features:**
- `Member`: `phone` unique per gym, `cp_balance` (read-only cache), `qr_token`, `card_number`. Gym members are **records, not users** today.
- `MemberSubscription`: `price` (net after coupon), `start_date`, `end_date` (inclusive), `is_cancelled`, `status_on(today)`.
- Subscription status is computed from dates; plan name and price are copied at purchase.

---

## 7. How to work with the owner

- **Complete beginner who copies and pastes.** Exact Windows Command Prompt commands, small steps, say what they should see. Say which folder to run commands in.
- **When the owner says "done", take it as done.** Do not ask for output or screenshots again (stated 17 Dec 2026). If something was wrong, the next step will show it.
- **Low token use.** One milestone at a time. Do not dump the whole codebase.
- **Explain database relationships (with a small diagram) before creating any model.** Explain what each part does.
- **Ask for the files you need; never guess code you have not seen.** Name exact paths. Several apps share filenames (`views.py`, `serializers.py`, `tests.py`, `urls.py`), so always give the full path in bold and have the owner check the VS Code tab before Ctrl+A.
- **Edits:** one to three single-line changes as "find this line, add this under it". For anything multi-line, give the complete file with its full path.
- **Security first:** multi-tenancy from the start; clean maintainable code; keep the first version simple; test each major feature before moving on; keep cost at zero; think like a SaaS product developer, not a college project.
- New tests go in new files (`tests_<topic>.py`); never replace an existing test file. Helpers `make_gym(name)` and `make_user(email, gym, role)` live in `reports/tests.py` (do not overwrite that file).
- Commit one feature at a time, naming paths explicitly (never `git add .`) so media, `.env`, archives and zips never get added. The root `.gitignore` already covers `*.zip`, `*.tar.gz`, `backups/`.
- Owner specs often come from another AI: be critical, do what is sound, say what is wrong, and ask for the code first.

---

## 8. Next step: M5 marketplace UI

Plan (confirm with the owner before coding):

1. Public pages in `frontend` (no login): search with "use my location", city and type filters, result cards, detail page.
2. Detail page: photos, description, timings, amenities, map (Leaflet + OpenStreetMap), call and WhatsApp buttons.
3. The amenity filter needs a public list of active amenity names, which does not exist yet.
4. Decide the look of the public pages with the owner.

---

## 9. Backlog and open items

- **Before deployment:** move photos and logos to Cloudflare R2 (Render's disk is ephemeral and media is served only in `DEBUG`); production settings review; backups; always-on hosting; rate limits on a shared cache; set DRF `NUM_PROXIES` so visitors cannot dodge rate limits (public and login) with a fake `X-Forwarded-For` header.
- **Geocoding:** owners enter latitude and longitude for now. Later: a "use my location" button or a map pin picker (OpenStreetMap, free); Nominatim is rate-limited, so avoid heavy use.
- **Gym-saas open items still relevant here:** persistent media storage (F17), importer accepts future payment date (F1), "expiring soon" setting (F4), dues list cap of 200 (F3), test coupon cost 10 CP (F12).
- **Later ideas:** platform-wide CP, reviews and ratings, tournaments and events, analytics, coaching, a Razorpay integration, mobile app.
- **Deliberately not done:** unauthenticated scan endpoint, automatic WhatsApp without the paid API, door control.

---

## 10. Prompt to start the next chat

> I am a complete beginner. I attached my handoff (CONTEXT.md) and my vyron-marketplace code (`D:\vyron-marketplace`). VYRON is a multi-organisation marketplace built on my gym management SaaS. Milestones M0 to M4 are done (listings, photos, public listing API and nearby search, all tested). Next is M5, the marketplace UI. Follow sections 5 and 7: tenant isolation, whitelisted public fields, exact Windows commands, small steps, full file paths in bold, explain relationships before models, ask me for any file you have not seen, and when I say "done" do not ask for output.
