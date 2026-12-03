# BuildKart Material

A responsive React and Vite storefront for building materials, backed by an optional .NET API and SQL Server database.

## Requirements

- Node.js 18 or newer and npm (frontend)
- .NET 10 SDK (backend)
- SQL Server is only needed when you choose to configure and use the API. It is not required to build or start the backend.

## Run the frontend

From the project root:

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). Create a production frontend build with `npm run build`.

## Run the backend

In a separate terminal, from the project root:

```bash
dotnet run --project backend\BuildKart.API
```

The development launch profile listens at `http://localhost:5000`, loads .NET User Secrets, and allows the Vite origin `http://localhost:5173` by default.
The storefront reads products and categories from `http://localhost:5000/api` by default. To use another API URL, set `VITE_API_BASE_URL` in a root `.env` file before starting Vite (see [.env.example](./.env.example)). It shows a loading state while requesting the API and reports API errors; if the API is unavailable, the storefront uses products saved in this browser without replacing them. When API data is available, catalogue management is read-only in the storefront; product/category changes require an authenticated admin workflow.

The backend needs a SQL Server connection. Configure the connection string in .NET user-secrets or an environment variable; do not put credentials in the React project:

```bash
dotnet user-secrets init --project backend\BuildKart.API
dotnet user-secrets set "ConnectionStrings:BuildKart" "<your SQL Server connection string>" --project backend\BuildKart.API
dotnet user-secrets set "Authentication:Jwt:SigningKey" "<a unique random secret of at least 32 characters>" --project backend\BuildKart.API
dotnet user-secrets set "Payments:WebhookSecret" "<a unique random webhook HMAC secret>" --project backend\BuildKart.API
```

For deployments, use a managed secret store or environment variables such as `ConnectionStrings__BuildKart` and `Authentication__Jwt__SigningKey`. Configure `Authentication:Jwt:Issuer` and `Authentication:Jwt:Audience` to match the trusted token issuer. Without a configured signing key the API uses a temporary process-local key, so tokens will not survive a restart.

### Customer orders and admin access

The product order-request flow supports Aerocon panels, Cement Boards, Roofing Sheets, and Elevation Planks at `/order/<product-slug>`; `/cement-board/order` remains an alias for the 12mm board. Requests create no payment intent or charge. Customers continue from the Account popup using their name and 10-digit mobile number; the API issues a customer-role JWT for order creation and tracking. This existing name/mobile flow does not verify phone ownership with OTP, so add phone verification before using it as proof of identity in production.

Admin dashboard access requires an active `AdminUsers` database record with role `Admin` and a password hash created by ASP.NET Core's `PasswordHasher<AdminUser>` when using the .NET API. With the Cloudflare Worker, configure the existing `ADMIN_USERNAME` and `ADMIN_PASSWORD` secrets plus a `JWT_SECRET` of at least 32 characters. Admin login returns a signed JWT; order listing and status changes require that token and the Admin role. Never place admin passwords, signing keys, or WhatsApp credentials in `VITE_` variables.

Run `database\schema.sql` for a new SQL Server database. For a database created from the previous schema, run `database\order-requests-upgrade.sql` once before starting the updated .NET API. For the Cloudflare Worker, apply `worker\order-requests-upgrade.sql` once to its D1 database (for example with `npx wrangler d1 execute YOUR_D1_DATABASE_NAME --remote --file worker\order-requests-upgrade.sql`). The first request against an empty orders table receives `BK-1001`; the numeric suffix follows the database's order identity. Order statuses are New Request, Contacted, Confirmed, Completed, and Cancelled. Payment status starts as Not Paid and can be changed to Paid by an admin.

To send WhatsApp Business Cloud API notifications, configure `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, and `ADMIN_WHATSAPP_NUMBER` in the API process environment or secret store (for a Worker deployment, use `wrangler secret put` for secret values). `WHATSAPP_API_VERSION` optionally selects the Graph API version and defaults to `v22.0`. Incomplete WhatsApp configuration or a failed notification is logged; it does not roll back an order that was saved.

For Worker deployments, set `JWT_SECRET`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD` with Wrangler secrets, and set the WhatsApp token and admin recipient the same way. Point `VITE_API_BASE_URL` at the Worker API URL ending in `/api`; local .NET development uses `http://localhost:5000/api`.

### Run the Worker locally

From the repository root, initialize the local D1 database once:

```bash
cd worker
npx wrangler d1 execute buildkartdb --local --file=base-schema.sql
npx wrangler d1 execute buildkartdb --local --file=seed-d1.sql
npx wrangler d1 execute buildkartdb --local --file=order-requests-upgrade.sql
npx wrangler dev
```

`worker/.dev.vars` supplies local-only `JWT_SECRET`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD` values; keep it out of source control. WhatsApp settings may be left empty locally. In the repository root, set `VITE_API_BASE_URL=http://localhost:8787/api` in `.env.local`, then run `npm run dev` in a second terminal. The local schema and seed steps are for a fresh D1 database; do not rerun the `ALTER TABLE` upgrade after it has already been applied.

To allow a different frontend origin, set `Cors:AllowedOrigins` (for example, `Cors__AllowedOrigins__0` in the environment). Keep this list limited to trusted origins.

## Database setup (optional)

The SQL scripts are templates for an existing SQL Server database; they do not create a database or connect to a server. Select or create a database using your SQL Server tooling, then run `database\schema.sql` followed by `database\seed-data.sql`. The seed script inserts the storefront's sample product categories and products. These prices are examples and should be confirmed before use.

The backend uses EF Core SQL Server and does not apply migrations or seed data automatically. The schema script is the initial schema; if you change the EF models, update the SQL schema accordingly. For an existing database, run `database\payment-upgrade.sql` once to add the payment tracking fields before using the payment endpoints.
The current database has not been seeded, so the storefront will show an empty catalogue until you choose to run the optional seed script.

## Included features

- Product catalogue for Aerocon Panels, Bison Boards, Roofing Sheets, and Elevation Planks
- Search, category filters, and price sorting
- Add, edit, and remove products, persisted in browser local storage
- Area estimator with a selectable wastage margin
- Cart quantity controls, wholesale discounts, and estimated GST
- UPI advance estimates at 10% or 50% for the existing cart quotation flow
- Customer, project, site, contact, and PIN details
- WhatsApp quotation sharing and PDF quotation download
- No-payment order requests for Aerocon panels, Cement Boards, Roofing Sheets, and Elevation Planks with customer order tracking
- JWT-protected admin order dashboard with status management
- Optional WhatsApp Business Cloud API order notifications
- Payment portal with full/20% advance cart previews when offline and API-backed orders/payment-status tracking when connected
- Editable store contact and UPI settings
- Responsive desktop and mobile layouts

## Important

The storefront reads its product catalogue from the API when available; the cart, customer quote details, and store settings remain in browser storage. Catalogue editing in the storefront is available only in local fallback mode; API-backed catalog changes require an authenticated admin workflow. Catalog rates and contact/payment details are sample defaults and should be confirmed before publishing. Product order requests are separate from the cart/payment portal and collect no payment; product cards and product estimates submit requests instead of adding those products to a payable cart. The payment portal continues to support its existing payment previews and API-backed payment workflow; UPI handoffs do not confirm payment. Real payment transactions remain Pending or Processing until a trusted server webhook verifies them. Configure `Payments:WebhookSecret` in backend secrets to accept signed payment confirmations; card/net-banking processing remains unavailable until a merchant gateway is integrated and its credentials are configured. Quotation totals are estimates, and delivery charges are not included. The API uses an example 18% tax rate that can be changed through `Sales:TaxRate`.
