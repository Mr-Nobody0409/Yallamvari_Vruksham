# Yallamvari Vruksham — private family tree manager

Single-owner, private family tree site. No registration, no public pages.
Next.js frontend + FastAPI backend + PostgreSQL.

UI: green and black heritage theme, small tree marks in a few key places,
collapsible sidebar, owner menu at the top right (settings, backup and restore,
log out), top-bar command search (Ctrl/⌘ K), and a photo gallery for every family.

People fields: gender (blue / pink), alive or deceased, birth date in dd/mm/yyyy,
death year, married-from and married-to places for women, elder/younger birth
order, adopted flag, and a "relation not confirmed" flag that can be cleared later.

Tree: one full tree for every family, plus one sub tree per family. Two parents
share a middle branch to their child. Right-click a line to hide it. The family
head carries a star mark.

## Live site

**https://family-tree-web-zr0i.onrender.com**

Hosted on Render: one Docker web service for Next.js, one for FastAPI,
and one PostgreSQL database. The site is private; sign in with the owner
account. Free web services sleep after idle, so the first visit can take about 40 s.

### Keep the database permanent

A Render free PostgreSQL database is deleted about 30 days after you create it.
To keep years of family data, pick one of these two paths:

1. **Upgrade the Render database (easiest).** Render dashboard → the PostgreSQL
   service → Settings → change the plan from Free to a paid plan (Starter or
   higher). The database then has no expiry date. Also move both web services
   off the Free plan if you do not want the 40 s cold start.
2. **Move to a database that does not expire.** Create a free Neon or Supabase
   PostgreSQL project, copy its connection string, and set it as `DATABASE_URL`
   on the `family-tree-api` service. Redeploy the API. Free Neon projects do
   not expire from age alone.

Before any change, download a JSON backup from `/backup`. After the change,
check `GET /api/health` and sign in once.

## Architecture

```
Browser
  │  same-origin fetch to /api/*, httpOnly cookie ft_token
  ▼
Next.js (App Router)                    FastAPI
  ├─ middleware.ts  checks JWT          ├─ verifies the same JWT on every route
  ├─ app/api/[...path] proxy ─────────► ├─ SQLAlchemy 2 models
  └─ 12 pages, EN/TE i18n               └─ BFS graph traversal
                                              │
                                        PostgreSQL
```

- Passwords: bcrypt hash from env (`OWNER_PASSWORD_HASH`). No plaintext password is stored.
- Session: HS256 JWT in an httpOnly, SameSite=Lax cookie. `middleware.ts` verifies it for UI routes; FastAPI verifies it for every API route (only `/api/auth/login` and `/api/health` are open).
- The Next.js proxy keeps the cookie same-origin, so the browser never holds a cross-site cookie and the backend URL stays hidden from the client.

## PostgreSQL schema

```
users(id, username UNIQUE, password_hash, created_at)

families(id, name, surname, village, root_member_id → members.id,
         is_favorite bool, created_at)

members(id, name, surname, village, gender, is_alive, dob, dod,
        married_from, married_to, birth_order, relation_unknown,
        is_adopted, created_at)  -- one row per person

family_members(family_id → families.id, member_id → members.id,
               PRIMARY KEY(family_id, member_id))         -- many-to-many, dedup identity

relationships(id, rel_type 'parent_child' | 'spouse',
              member_a_id → members.id, member_b_id → members.id,
              is_intercaste bool, is_adopted bool, spouse_order int,
              co_parent_id → members.id, created_at,
              UNIQUE(rel_type, member_a_id, member_b_id))

family_photos(id, family_id → families.id, caption, mime, data TEXT,
              created_at)                             -- base64 image in our own DB
```

- `parent_child`: `member_a` is the parent, `member_b` is the child (directed).
- `spouse`: undirected edge. `is_intercaste` colors the edge amber/purple and adds a badge. `spouse_order` marks the first, second or later wife or husband.
- `co_parent_id` on a parent-child edge records which wife or husband is the other parent, so a child can be shown as the child of the first or second wife.
- Deleting a member or family cascades to links and relationships. Deleting a member clears `root_member_id`.
- Photos live in the database as base64 (JPG/PNG/WebP/GIF, 6 MB max). No external storage service is needed, and photos are included in the JSON backup.

Tables are created at startup by `backend/app/init_db.py` (`create_all`, idempotent). It also adds any missing columns with `ALTER TABLE ... ADD COLUMN` (safe to run again on the live database) and syncs the owner account from env.

## Verified path logic (BFS)

`backend/app/graph.py`:

1. Load all relationship rows into an undirected adjacency list: `a→b`, `b→a`.
2. BFS from the start member to the target member. First time the queue reaches the target, walk back through `prev` to get the edge sequence.
3. Return the ordered people plus one step per edge, with `is_intercaste` copied from the database row. No inference, no guessed links.
4. Turn the direction list into an Andhra-style Telugu relation name (`backend/app/kinship.py`), for example Naanna, Amma, Baava, Maradalu or Menalludu, and show both the Telugu script and the phonetic spelling. The name uses the gender of the people on the path, the side of the family (father's side or mother's side) and the saved birth order. The children of a father's brother and of a mother's sister are brothers and sisters. The children of a father's sister and of a mother's brother are Bava and Maradalu (cross-cousins).
5. Family connection: BFS from all members of family A at once to any member of family B. Shared members return a zero-step link.
6. Surname analysis: group families and members by the surnames you type, then run the same BFS between each pair of groups.

Complexity: O(V + E) per query.

## Tree layout

`GET /api/tree/full` returns every person. `GET /api/tree/family/{id}` returns one
family tree and keeps the parents of a married-in woman out unless they belong to
the same surname (a cousin marriage). Generations come from parent links (roots =
0, child = deepest parent + 1, cycle-safe); spouses sit on the partner's row.
Birth order places elder and younger siblings. The frontend draws circles coloured
by gender, marks the family head, alive or deceased, married places and the
adopted flag, labels the 1st or 2nd wife on the marriage link, and supports
drag-pan, wheel/button zoom, click-to-profile, and right-click to hide a line.

## Repo tree

```
backend/
  app/{main,config,db,models,schemas,security,deps,graph,init_db}.py
  app/routers/{auth,families,members,photos,relationships,search,tree,backup}.py
  scripts/{hash_password.py,seed_demo.py}
  requirements.txt  Dockerfile  .env.example
frontend/
  app/(app)/{page,families,families/[id],members,members/[id],tree,
             relationships,search,settings,backup}/page.tsx
  app/login/page.tsx  app/api/[...path]/route.ts  app/layout.tsx
  components/{Shell,GlobalSearch,Modal,StarButton,FamilyForm,MemberForm,
              FamilyPhotos,PathView,TreeCanvas,icons}.tsx
  lib/{api,i18n,prefs}.ts(x)  middleware.ts
  package.json  Dockerfile  .env.example
render.yaml  docker-compose.yml  .env.example  README.md
```

## API map

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/auth/login` | owner sign-in, sets httpOnly cookie |
| POST | `/api/auth/logout` | clears cookie |
| GET | `/api/auth/me` | current owner |
| GET/POST | `/api/families` | list (q, favorite) / create |
| GET/PATCH/DELETE | `/api/families/{id}` | detail with members / update / delete |
| POST | `/api/families/{id}/favorite` | toggle `is_favorite` |
| POST/DELETE | `/api/families/{id}/members[/{member_id}]` | add member (`member_id` query or JSON body) / remove |
| GET/POST | `/api/members` | list (q, family_id) / create |
| GET/PATCH/DELETE | `/api/members/{id}` | detail with parents, children, spouses, families |
| GET/POST/DELETE | `/api/relationships[/{id}]` | list (member_id) / create / delete |
| GET | `/api/relationships/path?from=&to=` | shortest verified path with Telugu relation name |
| GET | `/api/relationships/connections?family_a=&family_b=` | shortest cross-family path |
| GET | `/api/relationships/surname-analysis?names=` | split families by surname and bridge the groups |
| POST | `/api/members/{id}/confirm` | clear the "relation not confirmed" flag |
| GET | `/api/search?q=&favorite=` | global search |
| GET | `/api/stats` | dashboard counts, favorites, recent |
| GET | `/api/tree/family/{id}` | one family tree: generations + edges |
| GET | `/api/tree/full` | full tree with every member and family head |
| GET/POST | `/api/families/{id}/photos` | list / upload a family photo (multipart) |
| GET | `/api/photos/{id}/image` | serve the stored image (auth required) |
| PATCH/DELETE | `/api/photos/{id}` | rename caption / delete |
| GET | `/api/backup/export?format=json\|csv` | full export |
| POST | `/api/backup/import?mode=merge\|replace` | JSON restore. The whole file is checked before any row is deleted or added. Replace mode runs in one transaction, so a bad file keeps the old data. Duplicate links are skipped. |
| GET | `/api/health` | open health check |

## Environment variables

| Variable | Where | Value |
| --- | --- | --- |
| `DATABASE_URL` | backend | `postgresql://user:pass@host:5432/db` (Neon/Supabase/Railway string works; `postgres://` is normalized) |
| `JWT_SECRET` | backend + frontend | same random string, 32+ chars |
| `OWNER_USERNAME` | backend | login name |
| `OWNER_PASSWORD_HASH` | backend | bcrypt hash, never plaintext |
| `COOKIE_SECURE` | backend | `true` on HTTPS, `false` on localhost |
| `CORS_ORIGINS` | backend | frontend URL, comma separated |
| `BACKEND_URL` | frontend | `http://backend:8000` (docker) or the Render URL |
| `JWT_EXPIRE_MINUTES` | backend | optional, default 10080 (7 days) |

## Local run (no Docker)

```bash
# backend
cd backend
python -m venv .venv && .venv/bin/pip install -r requirements.txt
cp .env.example .env            # fill in DATABASE_URL, JWT_SECRET, OWNER_PASSWORD_HASH
.venv/bin/python scripts/hash_password.py 'your strong password'   # paste hash into .env
.venv/bin/uvicorn app.main:app --reload --port 8000

# frontend (second terminal)
cd frontend
npm install
cp .env.example .env.local       # JWT_SECRET must match, BACKEND_URL=http://localhost:8000
npm run dev                      # http://localhost:3000
```

Optional demo data: `cd backend && .venv/bin/python -m scripts.seed_demo`.

## Docker / self-host

```bash
cp .env.example .env     # set JWT_SECRET, OWNER_PASSWORD_HASH, POSTGRES_PASSWORD
docker compose up -d --build
# frontend http://localhost:3000, API http://localhost:8000/api/health
```

## Deploy (Git push)

### 1. GitHub

```bash
git remote add origin https://github.com/Mr-Nobody0409/Yallamvari_Vruksham.git
git add .
git commit -m "Family tree manager: FastAPI + Next.js"
git push -u origin main
```

Never commit `.env` files; only `.env.example` is tracked.

### 2. Database (Neon free tier)

1. Create a project at neon.tech, copy the pooled connection string (`postgresql://...?sslmode=require`).
2. Keep it secret; paste it only into the backend service env.

### 3. Backend (Render free tier)

1. Render → New → Blueprint → pick the repo (uses `render.yaml`), or New → Web Service → Docker, root `backend`.
2. Set `DATABASE_URL` (Neon string), `OWNER_USERNAME`, `OWNER_PASSWORD_HASH`, `CORS_ORIGINS` = your Vercel URL.
3. `JWT_SECRET` is generated by the blueprint; copy its value for the frontend.
4. Deploy. Check `https://<service>.onrender.com/api/health`.

### 4. Frontend (Vercel free tier)

1. New Project → import repo → Root Directory `frontend`.
2. Env: `BACKEND_URL=https://<service>.onrender.com`, `JWT_SECRET=<same as backend>`.
3. Deploy, then set backend `CORS_ORIGINS` to the Vercel URL and redeploy the backend.
4. Cookie stays on the Vercel domain via the `/api/*` proxy, so no cross-site cookie setup is needed.

Free-tier note: Render free services sleep after idle. The first request can take ~40 s.

### 5. Alternative: Cloudflare Pages

Not supported for this design: the proxy and middleware need a Node server. Use Vercel, or self-host the frontend Docker image anywhere.

## Post-deploy checklist

- [ ] `GET /api/health` returns `{"status":"ok"}`.
- [ ] `/` redirects to `/login` when signed out.
- [ ] `/api/stats` returns 401 without a cookie.
- [ ] Login with the owner password works; wrong password returns 401.
- [ ] Logout clears the cookie and `/` redirects again.
- [ ] Add a family, star it, reload: it stays starred and appears first.
- [ ] Add two members, link parent-child and a flagged spouse; the member page shows the inter-caste badge.
- [ ] `/tree` switches between the full tree and each family tree; zoom/pan work; spouse connector uses the chosen color; right-click hides a line.
- [ ] `/relationships` finds the same path you entered.
- [ ] `/search` finds a name, surname and village; favorites filter works.
- [ ] `/settings` switches to Telugu and changes the highlight color.
- [ ] `/families/{id}` uploads a photo, shows it in the gallery, opens it, and deletes it.
- [ ] A photo URL returns 401 without the cookie.
- [ ] The top search button (or Ctrl/⌘ K) finds a family and a member.
- [ ] The sidebar collapses to icons, and the choice survives a reload.
- [ ] `/backup` downloads JSON and CSV; import with `replace` restores the same counts (photos too).
- [ ] Restart the backend: the owner account still logs in and data is intact.
