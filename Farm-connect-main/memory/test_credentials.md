# Test Credentials (seeded via POST /api/seed)

| Role   | Email                    | Password  | City    | Company |
|--------|--------------------------|-----------|---------|---------|
| Admin  | admin@agriconnect.com    | admin123  | -       | - |
| Farmer | farmer@agriconnect.com   | farmer123 | nashik  | - |
| Buyer (Trader A) | buyer@agriconnect.com  | buyer123 | kolkata | Suresh Traders Pvt Ltd |
| Buyer (Trader B) | buyer2@agriconnect.com | buyer123 | chennai | Meena Wholesale Co |
| Buyer (Trader C) | buyer3@agriconnect.com | buyer123 | delhi   | Delhi Fresh Mart |

Login: POST /api/auth/login {"email","password"} -> {token, user}. Use `Authorization: Bearer <token>`.
Re-seed anytime: POST /api/seed (idempotent for users, resets prices & collection points).
