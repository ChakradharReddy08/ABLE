# AgriConnect — Product Requirements

## Original Problem Statement
Website where farmers link with buyers from other states (Kolkata, Chennai, Delhi) with the platform acting as mediator.
- Display vegetable prices at different locations
- Farmer registration → select vegetable and selling location
- Earnings calculator: (total kg × rate) − ₹5/kg transport − ₹1/kg commission
- Buyers request specific vegetables
- Admin assigns delivery addresses (near railway stations) to farmers
- Location tracking of goods for farmers, buyers, admin; notify farmers & buyers of nearby railway stations
- Farmer dashboard background: harvesting vegetables; buyer dashboard background: trains with goods
- **Two-sided trader bidding/auction system** (June 2026 request): produce requests with min price/grade/deadline/photos, trader marketplace with filters, bids with NET farmer return (bid − transport − ₹2 service fee), best-net highlight (not highest bid), accept/reject/counter-offers with confirmations, countdown + auto-close, My Bids, supply/demand indicators, price recommendation, simulated payment workflow, transport → delivery → completion, blockchain-ready audit log, dashboards. Home page shows prices, calculator and stations before login.

## User Decisions
- Language: English. "Trader" == existing Buyer role (label stays "Buyer"). Unified flow: Sell Request extended with bidding fields. Photos: up to 3 via Emergent object storage.

## Architecture
- Backend: FastAPI + Motor (MongoDB). `server.py` (auth, prices, collection points, sell/buy requests, tracking, notifications, admin, seed), `bidding.py` (marketplace, bids, counter-offers, payments, transport, audit, market indicators, dashboards, uploads), `deps.py` (db, JWT, notify, audit, settings), `storage.py` (Emergent object storage).
- Frontend: React + Tailwind + shadcn. Pages: Landing, Auth, Prices, Calculator, FarmerDashboard (+ farmer/RequestBids), BuyerDashboard (+ buyer/Marketplace, buyer/MyBids), AdminDashboard (+ admin/BiddingAdmin). Shared: components/bidding/Shared.js, Extras.js, NearbyStation.js, HomeSections.js.
- Collections: users, prices, collection_points, sell_requests (produce requests), buy_requests, bids, counter_offers, payments, transport_details, transactions (audit), notifications, settings, files.
- Background scheduler (30s): closes expired bidding, sends "closing soon" notifications.

## Key Endpoints
Auth `/api/auth/*`; `/api/prices`; `/api/collection-points`; `/api/sell-requests` (create w/ bidding fields; `/{id}/complete`); `/api/buy-requests`; `/api/marketplace/requests` (filters); `/api/bids` (POST/PUT, `/my`, `/request/{id}`, `/{id}/accept|reject|counter`); `/api/counter-offers/{id}/respond`; `/api/payments` (+`/{id}/advance` simulated); `/api/transport` (+`/{request_id}/status`); `/api/audit/request/{id}`; `/api/market/indicators`; `/api/settings/pricing` + `/api/admin/settings/pricing`; `/api/dashboard/farmer|buyer`; `/api/uploads/image`, `/api/files/{id}`; admin assign-point/status/tracking; `/api/seed`.

## Implemented (with dates)
- 2026-06 (session 1): Core MVP scaffold, seeding, dashboards, auth, tracking.
- 2026-06 (session 2): E2E tested base app (iteration_1: backend 22/23, frontend 100%). Added admin station assignment (pickup/delivery) with notifications, farmer origin stations, NearbyStation cards, dashboard backgrounds, demo accounts.
- 2026-06 (session 2): Full bidding/auction system (iteration_2: 39/39 backend, frontend 100%). Home page prices/calculator/stations sections. Fixed DOM-nesting warning, deterministic best-bid tie-break, 12 collection points.

## Backlog
- P1: Replace native date inputs with shadcn Calendar (design consistency).
- P1: Real payment gateway (Razorpay/Stripe) replacing simulated `/payments/{id}/advance`.
- P2: Split bidding.py into routers; unify `status` vs `request_status`; pagination.
- P2: Seed endpoint should be admin-only in production.
- P2: Actual blockchain anchoring of audit log (currently DB-only; not claimed as blockchain).
