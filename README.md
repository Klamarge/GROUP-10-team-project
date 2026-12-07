# Yilian Logistics Management System

A role-based logistics web app built from the *Yilian Logistics Management System* project report
(7 functional requirements, 3 actors, 3 UML sequence diagrams). Server-rendered **Express + EJS** pages
and a **RESTful JSON API** share the same controllers and services, backed by a single-file **SQLite** database. The user interface is English only.

| | |
|---|---|
| Course | COMP 3810SEF – Server-side Technologies and Cloud Computing |
| Group | `<GROUP NUMBER>` |
| Members | ` Yang Yaoming 13734371, Wong King Ki 13880651, Lai Tsz Ki 13880165，Wu Zhijian 13733429，Wang Junjie 13742611，Li Jiajun 13282595, Huang Hao 13592708`, … |
| Stack | Node.js ≥ 22.5, Express 4, EJS, cookie-session, SQLite (`node:sqlite`, built into Node) |

## 1. Setup

```bash
npm install
npm start                 # http://localhost:8099
npm test                  # 61 end-to-end checks (temporary DB, random port)
bash tests/curl-demo.sh   # full curl walk-through against the running server
```

Environment variables (all optional; **never commit real secrets**):

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `8099` | HTTP port (cloud platforms inject this) |
| `SESSION_SECRET` | `change-me-in-production` | cookie-session signing key – set a long random value when deploying |
| `DB_FILE` | `data/yilian.db` | SQLite file path (created and seeded on first start) |

Docker: `docker build -t yilian . && docker run -p 8099:8099 -e SESSION_SECRET=xxx yilian`

## 2. Demo accounts (password `demo123`)

| Role | Username | What they can do |
|---|---|---|
| Customer (Regular User) | `linxiao` | create order, live fee estimate, pay, track, notifications |
| Courier | `chenmo` (also `wangfei`, `zhaoyun`) | view/accept tasks, confirm pickup, update status (1 click each) |
| Administrator | `admin` | dashboard, smart/manual dispatch, accounts, delete orders, service log |

Customers can also self-register at `/register`; courier accounts are created by the administrator only.

## 3. Requirement coverage

| # | Requirement from the project report | Where |
|---|---|---|
| FR1 | Login + role-based access (user / courier / admin) | `middleware/auth.js`, `controllers/authController.js`; wrong role → 403 |
| FR2 | Create order, auto fee, online payment | `services/orderService.js`, `services/priceService.js`, `services/paymentService.js` |
| FR3 | Notifications + parcel tracking | `services/notificationService.js`, `/notifications`, `/track/:no` |
| FR4 | Automated dispatching and task receipt | `services/matchingEngine.js`, `services/dispatchScheduler.js` |
| FR5 | Courier status updates | `/courier/tasks` (accept → pickup → out for delivery → delivered) |
| FR6 | Admin manual intervention | `services/adminService.js` (assign, delete orders, manage accounts) |
| FR7 | Dashboard and analytics | `/admin` (`getPerformanceData()`) |
| NFR1 | Page response ≤ 2 s | local SQLite, no external calls; pages respond in a few ms |
| NFR2 | Mobile-responsive; courier update in ≤ 3 clicks | CSS media queries (≤ 720 px); one button per step |
| UML | Method names kept in the code and written to the *service log* | `/admin/logs` |

## 4. Web pages

| Page | URL | Role |
|---|---|---|
| Login / Register | `/login`, `/register` | public |
| My orders / New order (live fee) / Order detail + pay + cancel | `/orders`, `/orders/new`, `/orders/:id` | customer |
| Track parcel / Notifications | `/track`, `/track/:trackingNo`, `/notifications` | any logged-in user |
| My tasks | `/courier/tasks` | courier |
| Dashboard / Orders / Accounts / Service log | `/admin`, `/admin/orders`, `/admin/users`, `/admin/logs` | admin |

## 5. RESTful API

Every route also exists under `/api` and returns JSON. Login stores a session cookie; `curl` keeps it with `-c`/`-b`.
Errors look like `{"error":"..."}` with status 400/401/402/403/404/409.

| Method | Path | Role | Purpose |
|---|---|---|---|
| POST | `/api/login`, `/api/register`, `/api/logout` | – | auth |
| GET | `/api/me` | any | current user |
| POST | `/api/orders/estimate` | customer | fee estimate (`calculateFee`) |
| POST | `/api/orders` | customer | create order (Create) |
| GET | `/api/orders`, `/api/orders/:id` | customer | list / read (Read) |
| POST | `/api/orders/:id/pay` | customer | confirm and pay (`402` = payment failed, repay) |
| POST | `/api/orders/:id/cancel` | customer | cancel unpaid / unassigned order (Update) |
| GET | `/api/track/:trackingNo` | any | tracking + timeline |
| GET | `/api/notifications` | any | notifications |
| GET | `/api/courier/tasks` | courier | `getPendingTasks()` |
| POST | `/api/courier/tasks/:id/{accept,pickup,out-for-delivery,deliver}` | courier | status update |
| GET | `/api/admin` | admin | dashboard data |
| GET | `/api/admin/orders` | admin | all orders + failed dispatches |
| POST | `/api/admin/orders/:id/assign` | admin | manual assign `{courier_id}` |
| DELETE | `/api/admin/orders/:id` | admin | delete order (Delete) |
| POST | `/api/admin/dispatch` | admin | run smart dispatch |
| GET / POST | `/api/admin/users` | admin | list / create account |
| DELETE | `/api/admin/users/:id` | admin | delete (409 if active tasks remain) |
| GET | `/api/admin/logs` | admin | service-call log |

### curl examples (server running on :8099)

```bash
H='Content-Type: application/json'; B=http://localhost:8099/api

# customer: login, estimate, create (Create), pay
curl -c u.txt -H "$H" -d '{"username":"linxiao","password":"demo123"}' $B/login
curl -b u.txt -H "$H" -d '{"weight":2,"origin_zone":"Kowloon","dest_zone":"Lantau","service":"express"}' $B/orders/estimate
curl -b u.txt -H "$H" -d '{"sender_name":"Lin Xiao","sender_phone":"90001234","origin_zone":"Kowloon","origin_addr":"1 Nathan Rd","receiver_name":"Bob","receiver_phone":"91110000","dest_zone":"Lantau","dest_addr":"2 Tung Chung Rd","item_desc":"Book","weight":2,"service":"express"}' $B/orders
curl -b u.txt $B/orders                                   # Read (list)
curl -b u.txt $B/orders/ID                                # Read (one)
curl -b u.txt -H "$H" -d '{"password":"demo123"}' $B/orders/ID/pay      # wrong password -> 402
curl -b u.txt -X POST $B/orders/ID/cancel                 # Update (only before assignment)

# courier
curl -c c.txt -H "$H" -d '{"username":"chenmo","password":"demo123"}' $B/login
curl -b c.txt $B/courier/tasks
curl -b c.txt -X POST $B/courier/tasks/ID/accept          # then pickup, out-for-delivery, deliver

# admin
curl -c a.txt -H "$H" -d '{"username":"admin","password":"demo123"}' $B/login
curl -b a.txt $B/admin                                    # dashboard data
curl -b a.txt -H "$H" -d '{"courier_id":3}' $B/admin/orders/ID/assign
curl -b a.txt -H "$H" -d '{"username":"c9","password":"secret1","role":"courier","zone":"Lantau"}' $B/admin/users
curl -b a.txt -X DELETE $B/admin/orders/ID                # Delete
```

`tests/curl-demo.sh` runs the whole sequence automatically.

## 6. Project structure (one idea per folder – easy to explain)

```
server.js            entry: middleware, sessions, language, error handler
config/              port, secrets (env), zones, price multipliers
db/                  SQLite connection + schema (index.js), demo data (seed.js)
models/              user, order (+ status events), notification, serviceLog  → SQL only
services/            business rules named after the UML objects
  priceService · paymentService · notificationService
  matchingEngine · dispatchScheduler · orderService · adminService · orderStatus (state machine)
controllers/         auth, customer, courier, admin → HTTP in/out, call services
routes/index.js      one route table, mounted at "/" (HTML) and "/api" (JSON)
middleware/auth.js   loadUser, requireLogin, requireRole
views/               EJS pages + partials/ (head, foot, flash, status, timeline, orderTable)
i18n/                English UI dictionary (en.js)
public/              css/style.css (grey-white minimal UI), js/app.js (live fee + confirm boxes)
tests/               api.test.js (61 checks), curl-demo.sh
docs/                use-case.png from the report
```

Order lifecycle: `awaiting_payment → awaiting_pickup → assigned → accepted → in_transit → out_for_delivery → delivered` (plus `cancelled`).
Data model: `users`, `orders`, `status_events`, `notifications`, `service_logs`.

## 7. Presentation walkthrough (≈ 8 minutes)

1. **Architecture (1 min)** – show the folder tree: routes → controllers → services → models → SQLite; views are EJS.
2. **Customer** (`linxiao`) – *New order*: change weight/zone and watch the fee update (PriceService). Create → order page shows *awaiting payment*.
   Enter a wrong password (payment fails, notification, repay) → then `demo123` (paid, auto-dispatched, status *Assigned*).
3. **Courier** (`chenmo`, other browser window) – *My tasks*: the new task appears with a notification; click **Accept → Confirm pickup → Out for delivery → Mark delivered** (one click each, NFR2).
4. **Customer again** – *Track parcel*: full timeline; notifications list shows each status change (FR3).
5. **Admin** (`admin`) – *Dashboard* (FR7); *Orders*: smart dispatch, manual reassign; *Accounts*: delete a courier with active tasks → rejected, create a new courier (FR6);
   *Service log*: UML method names such as `OrderController.createOrder`, `PaymentService.askForRepay`, `DispatchScheduler.changeToInTransit`.
6. **API** – run 3–4 curl commands from section 5 (`401` without login, `403` wrong role, create/read/update/delete).
7. Shrink the browser to show the mobile layout.

A step-by-step operation manual is in [`docs/OPERATION_MANUAL.md`](docs/OPERATION_MANUAL.md).

## 8. Notes

* Original report used Python `http.server` + a single-page front end packaged as an EXE; this version re-implements the same requirements on the course stack (Node/Express/EJS) with SQLite kept as the single-file store. The UI is English only.
* Payment is a simulation: the payment password is the account password. No real payment data is handled.
* Security basics: scrypt-hashed passwords, signed cookie sessions, role checks on every route, parameterised SQL, EJS escaping. CSRF tokens are not implemented (demo scope).
* Deployment (not done here): set `PORT`, `SESSION_SECRET`, and keep `data/` on a persistent volume (or `DB_FILE`) so orders survive restarts.
