# Yilian Logistics — Operation Manual

English-language edition of the Yilian Logistics Management System. This guide covers installation, the demo accounts, what each role can do, the main order flow, REST API examples, and common troubleshooting.

## 1. Prerequisites

- **Node.js 22.5 or later** (the app uses the built-in `node:sqlite` module). Check with `node -v`.
- npm (bundled with Node.js).
- A terminal. No MongoDB, Redis, or Facebook App is required.

## 2. Install and run

```bash
cd yilian-logistics-en
npm install
npm start
```

The server listens on **port 8099** by default and prints:

```text
Yilian Logistics running at http://localhost:8099
```

Open that URL in a browser. To use another port:

```bash
PORT=3000 npm start
```

Demo data (accounts and sample orders) is created automatically the first time the app starts, in `data/yilian.db`. Optional environment variables: `SESSION_SECRET` (cookie signing key) and `DB_FILE` (SQLite path).

You can also run the automated checks and a curl walk-through:

```bash
npm test                    # 61 end-to-end tests (temporary database, random port)
bash tests/curl-demo.sh     # full curl flow against a server already running at :8099
```

## 3. Demo accounts

Every demo account uses the password **`demo123`**.

| Role | Username | Password | Opens at |
|---|---|---|---|
| Customer | `linxiao` | `demo123` | My orders |
| Courier | `chenmo` | `demo123` | My tasks |
| Courier (extra) | `wangfei`, `zhaoyun` | `demo123` | My tasks |
| Administrator | `admin` | `demo123` | Dashboard |

Customers may also self-register at `/register`. Courier accounts are created by an administrator only.

Payment in the demo is simulated: the **payment password is the same as the account password** (`demo123` for `linxiao`).

![Sign-in page](images/1-login.png)

## 4. What each role can do

### Customer (`linxiao`)

- Create a new order and see a live fee estimate as weight, zones, and service change.
- Confirm and pay (or retry after a failed payment).
- Cancel an order that is still unpaid or not yet assigned.
- Track a parcel by tracking number and read the status timeline.
- Receive in-app notifications when payment or delivery status changes.

### Courier (`chenmo`)

- View assigned tasks.
- Advance a task one step at a time, with one button per step: **Accept task** → **Confirm pickup** → **Out for delivery** → **Mark delivered**.
- Track a parcel that is assigned to them.

### Administrator (`admin`)

- View the operational dashboard (totals, delivery rate, revenue, orders by status and by day, courier performance).
- Run smart dispatch, or manually assign / reassign a courier.
- Delete an order.
- Create customer or courier accounts, and delete an account (rejected if that person still has unprocessed orders).
- Read the service log, whose method names match the UML sequence diagrams.

## 5. Main request flow (demo walk-through)

Use two browser windows (or a window and a private window) so you can switch between the customer and the courier without signing out.

### Step 1 — Customer creates an order

Sign in as `linxiao`. Open **New order**. The sender fields are pre-filled. Enter a receiver name, phone, zone, and address, plus the item and weight. The estimated fee updates as you change weight, zone, or service (Standard, Express, Economy). Click **Create order**.

![New order form with a live fee estimate](images/2-customer-new-order.png)

The order is saved with status **Awaiting payment**.

### Step 2 — Pay (and optional failed payment)

On the order detail page, enter the payment password. A wrong password shows a payment-failed message and asks you to repay; the order stays **Awaiting payment**. Enter `demo123` and click **Pay now**.

On success the status becomes **Awaiting pickup**, then the system runs auto-dispatch. If a courier is available, the order is **Assigned** and that courier receives a task notification.

### Step 3 — Auto-dispatch and the courier

Sign in as `chenmo` (or whichever courier was assigned). Open **My tasks**. The new order appears with an **Accept task** button.

![Courier task list](images/4-courier-tasks.png)

Click the buttons in order, one click each:

1. **Accept task** → Accepted
2. **Confirm pickup** → In transit
3. **Out for delivery** → Out for delivery
4. **Mark delivered** → Delivered

You cannot skip a step (the API returns HTTP 409).

### Step 4 — Customer tracking and notifications

Back as `linxiao`, open **Track parcel** and enter the tracking number (or open the order from **My orders**). The timeline lists every status, from creation through delivery. **Notifications** lists payment and status alerts.

### Step 5 — Administrator dashboard, reassign, and delete

Sign in as `admin`. The **Dashboard** summarises volume, delivery rate, revenue, and courier performance.

![Administrator dashboard](images/5-admin-dashboard.png)

On **Orders** you can run **smart dispatch**, manually assign or reassign a courier, or delete an order. On **Accounts** you can create a courier and try deleting one who still has active tasks — the system rejects that delete until the tasks are cleared. **Service log** shows entries such as `OrderController.createOrder` and `DispatchScheduler.changeToInTransit`.

Order lifecycle:

`awaiting_payment` → `awaiting_pickup` → `assigned` → `accepted` → `in_transit` → `out_for_delivery` → `delivered` (or `cancelled` before assignment).

## 6. REST API (curl examples)

Every HTML route is also available under `/api` and returns JSON. The session cookie from `POST /api/login` must be sent with later requests (`-c` / `-b` in curl). Errors look like `{"error":"..."}` with status 400, 401, 402, 403, 404, or 409.

```bash
H='Content-Type: application/json'
B=http://localhost:8099/api

# Sign in
curl -c u.txt -H "$H" -d '{"username":"linxiao","password":"demo123"}' $B/login

# Estimate fee, then create an order
curl -b u.txt -H "$H" -d '{"weight":2,"origin_zone":"Kowloon","dest_zone":"Lantau","service":"express"}' $B/orders/estimate
curl -b u.txt -H "$H" -d '{
  "sender_name":"Lin Xiao","sender_phone":"90001234",
  "origin_zone":"Kowloon","origin_addr":"88 Nathan Road, Tsim Sha Tsui",
  "receiver_name":"Amy Chan","receiver_phone":"91234567",
  "dest_zone":"Lantau","dest_addr":"2 Tung Chung Road",
  "item_desc":"Books","weight":2,"service":"express"
}' $B/orders

# List / read / pay (wrong password returns 402) / cancel
curl -b u.txt $B/orders
curl -b u.txt $B/orders/ID
curl -b u.txt -H "$H" -d '{"password":"demo123"}' $B/orders/ID/pay
curl -b u.txt -X POST $B/orders/ID/cancel

# Track and notifications
curl -b u.txt $B/track/TRACKING_NO
curl -b u.txt $B/notifications

# Courier flow
curl -c c.txt -H "$H" -d '{"username":"chenmo","password":"demo123"}' $B/login
curl -b c.txt $B/courier/tasks
curl -b c.txt -X POST $B/courier/tasks/ID/accept
curl -b c.txt -X POST $B/courier/tasks/ID/pickup
curl -b c.txt -X POST $B/courier/tasks/ID/out-for-delivery
curl -b c.txt -X POST $B/courier/tasks/ID/deliver

# Admin: dashboard, assign, create courier, delete order
curl -c a.txt -H "$H" -d '{"username":"admin","password":"demo123"}' $B/login
curl -b a.txt $B/admin
curl -b a.txt -H "$H" -d '{"courier_id":3}' $B/admin/orders/ID/assign
curl -b a.txt -H "$H" -d '{"username":"c9","password":"secret1","role":"courier","zone":"Lantau"}' $B/admin/users
curl -b a.txt -X DELETE $B/admin/orders/ID
```

`tests/curl-demo.sh` runs this sequence automatically against `http://localhost:8099`.

## 7. Troubleshooting

**`node -v` is below 22.5, or you see `Cannot find package 'node:sqlite'`.**  
Install Node.js 22.5 or later. The SQLite binding is built into Node and is not listed in `package.json`.

**Port 8099 is already in use.**  
Another process (often a previous `npm start`) is bound to the port. On Linux or macOS: `lsof -i :8099` then `kill <pid>`, or start with a free port: `PORT=8100 npm start` and open `http://localhost:8100`.

**The browser shows "Please log in first" or jumps back to Sign in.**  
The session cookie expired or was cleared. Sign in again. For curl, reuse the same cookie jar (`-c` / `-b`) on every request.

**Payment returns 402.**  
The payment password is wrong. For demo accounts it must be `demo123`.

**Courier action returns 409.**  
The order is not in the expected status. Follow Accept → Confirm pickup → Out for delivery → Mark delivered in that order. You cannot skip a step.

**Deleting a courier or customer returns 409.**  
That account still has unprocessed orders (`checkActiveTasks`). Finish or reassign (or delete) those orders first.

**Demo data looks empty or outdated.**  
Stop the server, delete `data/yilian.db` (and any `-wal` / `-shm` files), then run `npm start` again to reseed.

**Pages look unstyled.**  
Open the app at `http://localhost:8099` (not a file path). Static files are served from `/css/style.css` and `/js/app.js`.
