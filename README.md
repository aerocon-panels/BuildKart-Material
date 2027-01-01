# BuildKart Material

A responsive React and Vite storefront for building materials, backed by an optional .NET API and SQL Server database.

## Requirements

- Node.js 18 or newer and npm (frontend)
- .NET 10 SDK (backend)
- SQL Server is only needed when you choose to configure and use the API. It is not required to build or start the backend.

## Production readiness checklist

- [ ] **Logging:** Record application activities and errors.
- [ ] **Rate limiting:** Protect APIs from excessive requests.
- [ ] **Monitoring:** Track application health.
- [ ] **Environment variables:** Keep sensitive configuration outside source control.

Backup strategy is deferred. Firebase will be reviewed separately before deciding how customer and order data should be backed up.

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
The storefront uses the same-origin `/api` endpoint unless `VITE_API_BASE_URL` is set. For local .NET development, set it to `http://localhost:5000/api` in a root `.env` file; the root `.env.local` can override it for local Worker development (see [.env.example](./.env.example)). It shows a loading state while requesting the API and reports API errors; if the API is unavailable, the storefront uses products saved in this browser without replacing them. When API data is available, catalogue management is read-only in the storefront; product/category changes require an authenticated admin workflow.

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

After a product order request is saved, customers can optionally share its details with the shop on WhatsApp. Set the shop's public international number (digits with country code, no `+`) as `VITE_WHATSAPP_NUMBER` in the root `.env.local` file; the button stays hidden when this setting is empty. This customer-initiated share link is separate from automatic server-side WhatsApp notifications.

For production builds, the root `.env.production` fixes `VITE_API_BASE_URL` to `/api`, and `vite.config.js` rejects a different API URL or a missing WhatsApp shop number. The local `.env.local` configuration is still used by `npm run dev`. GitHub Actions receives the public production number from the repository variable `VITE_WHATSAPP_NUMBER`.

Admin dashboard access requires an active `AdminUsers` database record with role `Admin` and a password hash created by ASP.NET Core's `PasswordHasher<AdminUser>` when using the .NET API. With the Cloudflare Worker, configure the existing `ADMIN_USERNAME` and `ADMIN_PASSWORD` secrets plus a `JWT_SECRET` of at least 32 characters. Admin login returns a signed JWT; order listing and status changes require that token and the Admin role. Never place admin passwords, signing keys, or WhatsApp credentials in `VITE_` variables.

Run `database\schema.sql` for a new SQL Server database. For a database created from the previous schema, run `database\order-requests-upgrade.sql` once before starting the updated .NET API. For the Cloudflare Worker, apply `worker\order-requests-upgrade.sql` once to its D1 database (for example with `npx wrangler d1 execute YOUR_D1_DATABASE_NAME --remote --file worker\order-requests-upgrade.sql`). The first request against an empty orders table receives `BK-1001`; the numeric suffix follows the database's order identity. Order statuses are New Request, Contacted, Confirmed, Completed, and Cancelled. Payment status starts as Not Paid and can be changed to Paid by an admin.

### WhatsApp Cloud API order notifications

The backend sends order notifications only after the order is committed. A notification/API failure is logged and does not change the saved order or its payment status. Admin notifications can go to multiple numbers; a customer confirmation is sent only when the customer explicitly checks the WhatsApp consent box during order request or checkout.

Configure these values on the server that actually receives order requests. The Phone Number ID and access token are required; the WhatsApp Business Account ID is not used by the messages endpoint.

| Setting | Purpose |
| --- | --- |
| `WHATSAPP_TOKEN` | Meta WhatsApp Business Cloud API access token (secret). |
| `WHATSAPP_PHONE_NUMBER_ID` | Meta phone number ID associated with the sending WhatsApp Business number. |
| `WHATSAPP_ADMIN_NUMBERS` | One or more admin recipient numbers in international format, separated by commas or semicolons. |
| `WHATSAPP_ADMIN_TEMPLATE_NAME` | Name of the Meta-approved admin order template. |
| `WHATSAPP_CUSTOMER_TEMPLATE_NAME` | Name of the Meta-approved customer confirmation template. |
| `WHATSAPP_TEMPLATE_LANGUAGE` | Approved template language code; defaults to `en_US`. |
| `WHATSAPP_DEFAULT_COUNTRY_CODE` | Country calling code used only to normalize an opted-in customer number stored as a 10-digit local number. |
| `WHATSAPP_API_VERSION` | Optional Graph API version; defaults to `v22.0`. |

Both templates must be created and approved in WhatsApp Manager before sending. Use positional body placeholders in this order:

- Admin template: order number, customer name, customer phone, product summary (includes quantities and order-request thickness/size where applicable), total amount, delivery address, order date/time.
- Customer template: customer name, order number, product summary, total amount, delivery address, order date/time.

Example approved-template bodies:

```text
Admin: New BuildKart order {{1}}. Customer: {{2}} ({{3}}). Products: {{4}}. Total: {{5}}. Delivery: {{6}}. Order date: {{7}}.
Customer: Hello {{1}}, we received BuildKart order {{2}}. Products: {{3}}. Total: {{4}}. Delivery: {{5}}. Order date: {{6}}.
```

Use the template language configured above. For customer messages, the customer must have opted in; do not send a customer template without that consent. Configure the admin's test recipient as a verified recipient in Meta's test environment. Delivery to customers or other unverified numbers may be unavailable until the app and WhatsApp Business account are approved for production.

For ASP.NET Core, set secrets in .NET User Secrets locally or in the deployed API's secret manager/environment. Example local commands (replace placeholders locally; never commit actual values):

```bash
dotnet user-secrets set "WHATSAPP_TOKEN" "<Meta access token>" --project backend\BuildKart.API
dotnet user-secrets set "WHATSAPP_PHONE_NUMBER_ID" "<Meta phone number ID>" --project backend\BuildKart.API
dotnet user-secrets set "WHATSAPP_ADMIN_NUMBERS" "<first admin number>" --project backend\BuildKart.API
dotnet user-secrets set "WHATSAPP_ADMIN_TEMPLATE_NAME" "<approved admin template name>" --project backend\BuildKart.API
dotnet user-secrets set "WHATSAPP_CUSTOMER_TEMPLATE_NAME" "<approved customer template name>" --project backend\BuildKart.API
dotnet user-secrets set "WHATSAPP_TEMPLATE_LANGUAGE" "en_US" --project backend\BuildKart.API
dotnet user-secrets set "WHATSAPP_DEFAULT_COUNTRY_CODE" "91" --project backend\BuildKart.API
```

For a Worker deployment, store the token using `npx wrangler secret put WHATSAPP_TOKEN` and likewise store `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ADMIN_NUMBERS`, and both template names as Worker secrets. Set the non-secret language, country code, and API version as Worker vars. For local `wrangler dev`, use the ignored `worker\.dev.vars` file. Add a second admin number by adding it to `WHATSAPP_ADMIN_NUMBERS`, separated with a comma or semicolon; no code change is needed.

Apply the SQL Server migration `database\whatsapp-notifications-upgrade.sql` to an existing database after `database\order-requests-upgrade.sql`. Apply `worker\whatsapp-notifications-upgrade.sql` once to an existing D1 database after `worker\order-requests-upgrade.sql`. For a fresh Worker local database, run the base schema, seed, order-request upgrade, and WhatsApp upgrade in that order. The notification log uses a unique order/recipient/type key to suppress duplicates; failures are recorded and are not automatically retried.

To test, configure Meta's test token, Phone Number ID, approved templates and verified admin recipient, then submit a real test order through the API. Check the API/Worker logs and `WhatsAppNotificationLogs` for the provider acceptance result (`Accepted` means Meta accepted the API request; a delivery webhook is not configured, so it does not prove delivery). Automated tests use a mocked HTTP handler; they do not send a live WhatsApp message. Keep all credentials server-side—never put them in a `VITE_` variable, frontend source, or logs.

Production Vite builds use the same-origin `/api` route served by the Worker; the build fails if that route or `VITE_WHATSAPP_NUMBER` is missing or misconfigured. The root `.env.production` sets `/api`, while `.env.local` remains available for local development (for example, `http://localhost:8787/api`). The production number is supplied to GitHub Actions through the repository variable `VITE_WHATSAPP_NUMBER`; it is public storefront configuration, not a secret.

### Run the Worker locally

From the repository root, initialize the local D1 database once:

```bash
cd worker
npx wrangler d1 execute buildkartdb --local --file=base-schema.sql
npx wrangler d1 execute buildkartdb --local --file=seed-d1.sql
npx wrangler d1 execute buildkartdb --local --file=order-requests-upgrade.sql
npx wrangler d1 execute buildkartdb --local --file=whatsapp-notifications-upgrade.sql
npx wrangler dev
```

`worker/.dev.vars` supplies local-only credentials and WhatsApp settings; keep it out of source control. WhatsApp settings may be left empty locally. In the repository root, set `VITE_API_BASE_URL=http://localhost:8787/api` in `.env.local`, then run `npm run dev` in a second terminal. The local schema and seed steps are for a fresh D1 database; do not rerun either `ALTER TABLE` upgrade after it has already been applied.

### Deploying the Worker and storefront to Cloudflare

The Cloudflare deployment uses `worker\wrangler.toml`: it publishes the JavaScript Worker as `buildkart-material`, binds the existing `buildkartdb` D1 database, and uploads the root Vite `dist` output as static assets. `/api/*` runs through the Worker first; other routes are served by the static asset handler with SPA fallback. Do not configure this project as a static-assets-only Worker or Pages-only build.

The GitHub Actions workflow `.github\workflows\deploy-cloudflare.yml` builds the storefront, installs Wrangler in `worker`, and deploys the combined Worker and assets on pushes to `main`. It can also be started manually from the Actions tab, but only for `main`. Before pushing or starting that workflow:

1. In GitHub repository **Settings → Secrets and variables → Actions → Variables**, add `VITE_WHATSAPP_NUMBER` with the shop's international number. The workflow injects it into the production frontend bundle. Do not add a `VITE_API_BASE_URL` variable; production must use same-origin `/api`.
2. In GitHub repository **Settings → Secrets and variables → Actions → Secrets**, add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The token needs permission to edit Workers scripts and deploy Worker assets.
3. Back up the existing production D1 database before applying migrations. Run these commands from `worker` and store the export outside the repository because it contains customer data:

   ```powershell
   New-Item -ItemType Directory -Force C:\BuildKartBackups
   npx wrangler d1 export buildkartdb --remote --output C:\BuildKartBackups\buildkartdb-before-publish.sql
   ```

4. The current D1 schema is missing the order-request columns and WhatsApp notification log table. From `worker`, apply these scripts once, in order, after the backup:

   ```powershell
   npx wrangler d1 execute buildkartdb --remote --file=order-requests-upgrade.sql
   npx wrangler d1 execute buildkartdb --remote --file=whatsapp-notifications-upgrade.sql
   ```

   Do not repeat an upgrade that has already succeeded. The order-request migration adds `PaymentStatus`, `Thickness`, and `Size`; the WhatsApp migration adds `WhatsAppOptIn` and `WhatsAppNotificationLogs`.
5. Configure secrets on the Cloudflare Worker named `buildkart-material` (run these from `worker`; Wrangler prompts for each value):

   ```powershell
   npx wrangler secret put JWT_SECRET
   npx wrangler secret put ADMIN_USERNAME
   npx wrangler secret put ADMIN_PASSWORD
   npx wrangler secret put SYNC_TOKEN
   ```

   Use a unique `JWT_SECRET` of at least 32 characters. For automatic WhatsApp notifications, also configure `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ADMIN_NUMBERS`, and the approved admin/customer template names. Set `WHATSAPP_TEMPLATE_LANGUAGE`, `WHATSAPP_DEFAULT_COUNTRY_CODE`, and `WHATSAPP_API_VERSION` as Worker variables. Never place server secrets in GitHub workflow YAML or frontend `VITE_` variables.
6. `worker\src\sync.ps1` now reads pending rows from `buildkart-material` and still writes them to local SQL Server `BuildKartDB`. From `worker`, set the same new `SYNC_TOKEN` locally as `BUILDKART_SYNC_TOKEN` before running the script:

   ```powershell
   $env:BUILDKART_SYNC_TOKEN = "<same secret configured as Worker SYNC_TOKEN>"
   .\src\sync.ps1
   ```

   The old `buildkart-api` Worker is not deleted.
7. Disable or disconnect any competing static-only Cloudflare Git deployment for this repository. Leave this GitHub Actions workflow as the single production deploy path.

Then push the reviewed changes to `main` or manually run **Deploy BuildKart Worker and storefront** from GitHub Actions. This deploys the Worker and storefront; it does not delete the old Worker or replace D1 data.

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
