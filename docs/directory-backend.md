# Backend for the services directory and residential complexes

The front end (`pros.js`) is ready on branch `claude/services-map-complexes`. It needs these additions on the self-hosted API (`dar.hakrb.cc`, project `dar-independent`). Follow the existing pattern used for `dar_listings` / `dar_listing_requests` / `dar_submit_listing` / `admin_listing_review` and `dar_projects` / `admin_project_save`. Every change on the server needs the owner's approval, with a backup of the `dar` database taken first.

## Tables

### `dar_pros` (published entries)
| column | type | notes |
|---|---|---|
| id | uuid pk | |
| owner | uuid | account that owns it. Never returned to the public. |
| revision | int | starts at 1, +1 on every approved edit |
| details | jsonb | see "details" below |
| status | text | `active` / `suspended` |
| updated_at | timestamptz | |

Public read through `/api/data/dar_pros` with `select id,revision,details,updated_at`. Return only `status = 'active'` rows. The `.order("id").range()` paging must work the same way it does for `dar_listings`.

### `dar_pro_requests` (registrations and edit requests, reviewed by the admin)
`id uuid`, `pro_id uuid null` (null for a new registration), `owner uuid`, `details jsonb`, `status` (`pending` / `approved` / `rejected`), `review_note text`, `published_id uuid null`, `created_at`.
Read through `/api/data/dar_pro_requests`: the admin sees every row, other users see only their own rows. Fields: `id,pro_id,details,status,created_at,published_id,review_note`.

### `dar_complex_units` (houses inside a complex, updated live by the complex owner)
`id uuid`, `complex_id uuid` (references `dar_pros.id`, section `complex`), `details jsonb`, `updated_at`.
Public read through `/api/data/dar_complex_units` with `select id,complex_id,details,updated_at`. Return only units whose complex is `active`.

## details (dar_pros and dar_pro_requests)
```
section: "crafts" | "engineering" | "materials" | "complex"
categories: string[]   (1-9 entries from the lists below; empty for "complex")
name: string (1-80)    phone: string (7-25, [+0-9 ()-])    whatsapp: string (optional, same pattern)
governorate: string (one of the 19 Iraqi governorates)    district: string (0-80)
years: int 0-70        totalUnits: int (complex only, 1-100000)
about: string (0-3000)
lat: number -85..85    lon: number -180..180
mediaPaths: string[]   (1-10, each "<owner uuid>/<name>.jpg", already uploaded by this owner through /api/media/upload)
```
Category keys:
- crafts: builder, plaster, gypsum, ceramic, marble, electric, plumbing, painter, smith
- engineering: contracting-office, engineering-office, contractor, civil, architect, electrical
- materials: steel, cement, bricks, tiles, sanitary, electrical-supplies

Reject unknown keys and anything outside these limits.

## Unit details (dar_complex_units)
```
type: "sale" | "rent"    price: int 1..999999999999    area: int 1..100000
rooms: int 1..50         baths: int 0..50
block: string 0-20       number: string 0-20          note: string 0-120
status: "available" | "sold" | "rented"
```

## Actions on `/api/rpc/dar_platform` (`{action, payload}`)
All of them require a signed-in, approved account (same rule as `dar_submit_listing`).

| action | who | payload | effect / result |
|---|---|---|---|
| `pro_submit` | any approved account | `{pro, expected_revision, proposal}` | Validate `proposal` (details above). If `pro` is set it must be the caller's own entry (or the caller is admin) and `expected_revision` must match. Insert a `pending` row into `dar_pro_requests`. Limit: at most 5 pending requests per account. Returns `{id}`. |
| `pro_mine` | signed in | `{}` | Array of the ids of `dar_pros` rows the caller owns (active or suspended). |
| `admin_pro_review` | admin | `{id, approve, reason}` | Approve: insert a new `dar_pros` row (owner = request owner, revision 1, status active), or for an edit update details and `revision + 1`. Set request `approved` and `published_id`. Reject: `reason` of at least 3 characters into `review_note`, status `rejected`. Notify the owner like listing reviews do. |
| `admin_pro_status` | admin | `{id, status}` | `active` / `suspended` updates the status. `deleted` deletes the entry and its units. |
| `unit_save` | complex owner or admin | `{complex, id, details}` | `complex` must be an active `dar_pros` row in section `complex` owned by the caller (or the caller is admin). `id` null inserts, otherwise update a unit of that same complex. No admin review: it shows immediately. Limit: 2000 units per complex. Returns `{id}`. |
| `unit_delete` | complex owner or admin | `{id}` | Delete that unit. |

Errors go back as `{error: "<Arabic message>"}` with a non-200 status, like the existing actions, so the page can show them.

## Backups and the admin export
Add the three tables to `admin_backup` and to the server backup script, the same way as `dar_listings`.
