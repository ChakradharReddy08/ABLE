# ABLE (FarmConnect / AgriConnect)

A direct B2B agricultural marketplace connecting Indian farmers with inter-state wholesale buyers across major hubs (**Kolkata**, **Chennai**, and **Delhi**), integrated with **Indian Railways** parcel/Kisan Rail logistics, **Google Gemini** wholesale Mandi price intelligence, two-sided live bidding, **Razorpay** payments, and a **Solidity** smart-contract escrow & cold-chain provenance prototype.

---

## Key Features

### Role-Based Portals
- **Farmer (`/farmer`)**: Submit produce sell requests (`REQ-XXXXXX`) with crop grade, quantity (kg), reserve price, and up to 3 photos; track net-return-ranked bids; send counter-offers; accept winning bids; and confirm delivery completion.
- **Buyer / Trader (`/buyer`)**: Browse approved produce listings with crop, location, destination, quantity, price, and closing-soon filters; place/update bids; respond to counter-offers; create buy requests; complete payment via Razorpay or simulated workflow; and monitor deliveries.
- **Admin (`/admin`)**: Approve or reject farmer sell requests, assign origin drop-off and destination delivery railway collection points, update consignment tracking, configure fee rates, and view platform metrics.

### Live Bidding & Market Tools
- **Net Farmer Return Ranking**: Bids are ranked by `net_per_kg = bid_price_per_kg - transport_cost_per_kg - service_fee_per_kg` rather than gross bid price alone.
- **Automated Auction Scheduler**: Background scheduler checks every 30 seconds to auto-close expired auctions and send "closing soon" notifications.
- **Supply / Demand Market Indicators**: Computes real-time demand-to-supply ratios (`High Demand`, `Increasing Demand`, `Balanced`, `Low Demand`) via `/api/market/indicators`.
- **Public Pre-Login Tools**:
  - **Live Mandi Prices (`/prices`)**: Benchmark rates across Kolkata, Chennai, and Delhi with one-click Google Gemini APMC sync (`POST /api/prices/ai-sync`).
  - **Earnings Calculator (`/calculator`)**: Transparent net earnings breakdown using `(quantity_kg × rate_per_kg) − ₹5/kg transport − ₹1/kg commission`.
  - **Railway Collection Points (`/stations`)**: 12 seeded railway station parcel hubs across India (`HWH`, `MAS`, `NDLS`, Nashik Road, Nagpur, Guntur, Bhopal, etc.).
  - **Train PNR & Parcel Tracking (`/tracking`)**: Live tracking by 5-digit Train Number (e.g., `12301`, `12626`, `12840`, `12951`, `00101`, `00103`, `16339`), 10-digit PNR, or `REQ-XXXXXX` consignment code with optional RapidAPI IRCTC lookup and simulated NTES cold-chain telemetry.

### Payments & Blockchain Prototype
- **Razorpay Checkout**: Order creation and HMAC-SHA256 signature verification (`/api/payments/razorpay/*`) with automatic sandbox fallback in test mode.
- **Smart Contract Escrow (`blockchain/`)**: Solidity `^0.8.20` contract (`FarmConnectEscrow.sol`) designed for **Polygon Amoy Testnet (Chain ID `80002`)** supporting batch provenance registration (`ProduceBatch` + IPFS CID), buyer escrow deposit, railway oracle cold-chain checkpoints, dispute arbitration, and automated farmer payout—paired with simulated FastAPI endpoints under `/api/blockchain/*` and a standalone CLI simulation (`blockchain/simulate_lifecycle.py`).

---

## Tech Stack

- **Backend**: Python, FastAPI, Uvicorn, Pydantic, Motor / MongoDB (with automatic fallback to `mongomock_motor` persisted in `Farm-connect-main/backend/data/db_store.json`), PyJWT, `bcrypt`, `razorpay`, `httpx`
- **Frontend**: React 19, CRACO, React Router, Tailwind CSS, Radix UI / shadcn/ui, Axios, Lucide Icons, Sonner
- **Blockchain Prototype**: Solidity `^0.8.20`, Polygon Amoy ABI & simulated Web3 Python ledger

---

## Project Structure

```text
.
├── Farm-connect-main/
│   ├── backend/
│   │   ├── server.py               # FastAPI app, auth/OTP, prices, requests, tracking, admin, seed
│   │   ├── bidding.py              # Marketplace filters, bids, counter-offers, scheduler, indicators
│   │   ├── payments.py             # Razorpay order creation & HMAC-SHA256 verification
│   │   ├── blockchain_service.py   # Simulated Web3 / Polygon Amoy escrow & cold-chain endpoints
│   │   ├── gemini_prices.py        # Google Gemini live APMC Mandi price sync & daily scheduler
│   │   ├── train_tracking.py       # Indian Railways Train/PNR & Kisan Rail telemetry engine
│   │   ├── email_service.py        # SMTP OTP verification emails
│   │   ├── storage.py              # Local image upload storage
│   │   ├── deps.py                 # DB setup (MongoDB / mongomock), JWT auth, audit & settings
│   │   └── requirements.txt
│   ├── frontend/
│   │   ├── src/
│   │   │   ├── pages/              # Landing, Auth, Prices, Calculator, Stations, Tracking, Dashboards
│   │   │   ├── components/         # Modals (Gemini sync, Razorpay checkout), bidding & UI components
│   │   │   └── context/            # AuthContext
│   │   ├── dev-all.js              # Starts backend + frontend dev servers
│   │   └── package.json
│   ├── memory/                     # PRD and test credentials
│   └── start-app.bat               # Production/dev Windows launcher
├── blockchain/
│   ├── contracts/
│   │   ├── FarmConnectEscrow.sol   # Solidity smart contract (^0.8.20)
│   │   └── FarmConnectEscrow.json  # Contract ABI
│   ├── simulate_lifecycle.py       # Interactive CLI smart-contract lifecycle demo
│   └── README.md                   # Blockchain architecture & Remix deployment guide
├── Dockerfile                      # Multi-stage production container (React build + FastAPI)
├── vercel.json                     # Vercel frontend build & SPA rewrite config
├── VERCEL_DEPLOYMENT.md            # Cloud deployment guide (Vercel + Render/Railway + Atlas)
├── package.json                    # Root dev/build scripts
├── run-dev.js                      # Cross-platform launcher (FastAPI :8000 + React :3000)
├── start-app.bat                   # Root Windows quick launcher
└── publish.bat                     # Builds optimized React production bundle
```

---

## Getting Started

### Prerequisites
- **Python 3.11+**
- **Node.js 18+ / 20+** and **npm**

### 1. Install Dependencies

```bash
# Backend dependencies
pip install -r Farm-connect-main/backend/requirements.txt

# Frontend dependencies
npm run install:frontend
```

### 2. Configure Environment Variables

Create `.env` files inside `Farm-connect-main/backend/.env` and `Farm-connect-main/frontend/.env` as needed (keep them untracked; they are ignored by `.gitignore`).

**Backend (`Farm-connect-main/backend/.env`)**:
```env
MONGO_URL=                  # Optional: MongoDB URI (leave blank to use local JSON store)
DB_NAME=agriconnect
JWT_SECRET=your-secret-key
CORS_ORIGINS=*
PORT=8000

# Optional integrations
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM_EMAIL=
SMTP_FROM_NAME=ABLE
OTP_EXPIRY_MINUTES=10
GEMINI_API_KEY=
RAPIDAPI_KEY=
```

**Frontend (`Farm-connect-main/frontend/.env`)**:
```env
REACT_APP_BACKEND_URL=http://localhost:8000
REACT_APP_RAZORPAY_KEY_ID=
```

### 3. Run Locally

**Development mode (FastAPI on `:8000` + React on `:3000`):**
```bash
npm start
```
*(Or on Windows, double-click `start-app.bat`.)*

**Single-port production mode (FastAPI serves built React app on `:8000`):**
```bash
npm run build
cd Farm-connect-main/backend
python -m uvicorn server:app --host 0.0.0.0 --port 8000
```

**Blockchain Lifecycle Simulation:**
```bash
python blockchain/simulate_lifecycle.py
```

---

## Default Demo Accounts

When starting with an empty database (or after calling `POST /api/seed`), the platform seeds sample prices, 12 railway collection points, and demo accounts:

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@agriconnect.com` | `admin123` |
| **Farmer** | `farmer@agriconnect.com` | `farmer123` |
| **Buyer** | `buyer@agriconnect.com` | `buyer123` |

*(Registration emails ending in `@t.com`, `@test.com`, or `@example.com` bypass SMTP OTP verification for automated testing.)*

---

## Deployment

- **Vercel + Render/Railway**: See [VERCEL_DEPLOYMENT.md](./VERCEL_DEPLOYMENT.md) and [vercel.json](./vercel.json).
- **Docker**: Build and run the unified container using [Dockerfile](./Dockerfile).
- **Smart Contract Deployment**: See [blockchain/README.md](./blockchain/README.md) for Polygon Amoy Testnet instructions.
