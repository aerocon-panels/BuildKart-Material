const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,Authorization",
};

const camel = (v) =>
  Array.isArray(v)
    ? v.map(camel)
    : v && typeof v === "object"
    ? Object.fromEntries(
        Object.entries(v).map(([k, x]) => [k.charAt(0).toLowerCase() + k.slice(1), camel(x)])
      )
    : v;

const json = (data, status = 200) =>
  new Response(JSON.stringify(camel(data)), {
    status,
    headers: { "Content-Type": "application/json", ...cors },
  });

class HttpError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const round2 = (n) => Math.round(n * 100) / 100;
const makeNumber = (prefix) => {
  const d = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const r = Math.floor(Math.random() * 1e6).toString().padStart(6, "0");
  return `${prefix}-${d}-${r}`;
};

function base64UrlEncode(value) {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function base64UrlDecode(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function signToken(env, subject, role) {
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
    throw new HttpError("JWT_SECRET must be configured with at least 32 characters", 503);
  }
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = base64UrlEncode(JSON.stringify({
    sub: String(subject),
    role,
    iss: "BuildKart",
    aud: "BuildKartStore",
    iat: now,
    exp: now + 8 * 60 * 60,
  }));
  const content = `${header}.${payload}`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(env.JWT_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(content));
  return `${content}.${base64UrlEncode(new Uint8Array(signature))}`;
}

async function requireRole(request, env, role) {
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
    throw new HttpError("Authentication is not configured", 503);
  }
  const authorization = request.headers.get("Authorization") || "";
  const parts = authorization.startsWith("Bearer ") ? authorization.slice(7).split(".") : [];
  if (parts.length !== 3) throw new HttpError("Unauthorized", 401);

  let header;
  let claims;
  let signature;
  try {
    header = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[0])));
    claims = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[1])));
    signature = base64UrlDecode(parts[2]);
  } catch {
    throw new HttpError("Invalid bearer token", 401);
  }
  if (!header || typeof header !== "object" || !claims || typeof claims !== "object" ||
      header.alg !== "HS256" || claims.iss !== "BuildKart" || claims.aud !== "BuildKartStore" ||
      !Number.isInteger(claims.exp) || claims.exp <= Math.floor(Date.now() / 1000)) {
    throw new HttpError("Invalid or expired bearer token", 401);
  }

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(env.JWT_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const valid = await crypto.subtle.verify(
    "HMAC",
    key,
    signature,
    new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
  );
  if (!valid) throw new HttpError("Invalid bearer token", 401);
  if (claims.role !== role) throw new HttpError("Forbidden", 403);
  return claims;
}

async function readBody(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    throw new HttpError("Invalid JSON body");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError("JSON body must be an object");
  }
  return body;
}

// Accepts different field names the website might send.
function normalizeCustomer(raw) {
  const c = raw || {};
  return {
    name: c.name ?? c.fullName ?? c.customerName ?? null,
    email: c.email ?? null,
    phone: c.phone ?? c.customerPhone ?? c.phoneNumber ?? c.mobile ?? null,
    address: c.address ?? c.siteAddress ?? null,
    postalCode: c.postalCode ?? c.pin ?? c.pincode ?? c.zip ?? null,
  };
}

function normalizeItems(body) {
  const list = body.items ?? body.cartItems ?? body.lines ?? [];
  if (!Array.isArray(list)) return [];
  return list.map((i) => ({
    productId: i.productId ?? i.id ?? i.product?.id,
    sku: i.sku ?? i.product?.sku,
    quantity: i.quantity ?? i.qty,
  }));
}

// Find the customer by phone, or create a new one. Returns the customer Id.
async function upsertCustomer(env, raw) {
  const c = normalizeCustomer(raw);
  const name = typeof c.name === "string" ? c.name.trim() : "";
  const phone = String(c.phone || "").replace(/\D/g, "");
  const address = typeof c.address === "string" ? c.address.trim() : "";
  if (name.length < 2 || name.length > 150 || address.length > 300 || !/^\d{10}$/.test(phone)) {
    throw new HttpError("Enter a customer name and valid 10-digit mobile number");
  }
  const existing = await env.DB.prepare("SELECT Id FROM Customers WHERE Phone = ?")
    .bind(phone).first();
  if (existing) {
    await env.DB.prepare(
      "UPDATE Customers SET Name = ?, Address = COALESCE(?, Address) WHERE Id = ?"
    ).bind(name, address || null, existing.Id).run();
    return existing.Id;
  }
  const res = await env.DB.prepare(
    "INSERT INTO Customers (Name, Email, Phone, Address, PostalCode) VALUES (?, ?, ?, ?, ?)"
  ).bind(name, c.email, phone, address || null, c.postalCode).run();
  return res.meta.last_row_id;
}

// Prices always come from the Products table, never from the browser.
// Items are matched by numeric Id or by Sku.
async function priceItems(env, items) {
  if (!Array.isArray(items) || items.length === 0) throw new HttpError("At least one item is required");
  const { results } = await env.DB.prepare(
    "SELECT Id, Sku, UnitPrice FROM Products WHERE IsActive = 1"
  ).all();
  const byId = new Map(results.map((p) => [String(p.Id), p]));
  const bySku = new Map(results.map((p) => [String(p.Sku).toLowerCase(), p]));

  let subtotal = 0;
  const lines = items.map((i) => {
    const product =
      byId.get(String(i.productId)) ||
      bySku.get(String(i.sku ?? i.productId ?? "").toLowerCase());
    if (!product) throw new HttpError(`Product not found: ${i.sku ?? i.productId}`);
    const quantity = Number(i.quantity);
    if (!(quantity > 0 && quantity <= 100000)) throw new HttpError("Invalid quantity");
    subtotal += quantity * product.UnitPrice;
    return { productId: product.Id, quantity, unitPrice: product.UnitPrice };
  });
  return { lines, subtotal: round2(subtotal) };
}

function totals(subtotal, taxRateInput) {
  const taxRate = taxRateInput === undefined || taxRateInput === null ? 0.18 : Number(taxRateInput);
  if (!(taxRate >= 0 && taxRate <= 1)) throw new HttpError("taxRate must be between 0 and 1");
  const taxAmount = round2(subtotal * taxRate);
  return { taxRate, taxAmount, total: round2(subtotal + taxAmount) };
}

// Creates the order and its items. Returns the order summary.
async function createOrder(env, customerRaw, items, taxRateInput, notes) {
  const customerId = await upsertCustomer(env, customerRaw);
  const { lines, subtotal } = await priceItems(env, items);
  const t = totals(subtotal, taxRateInput);
  const orderNumber = makeNumber("ORD");

  const stmts = [
    env.DB.prepare(
      `INSERT INTO Orders (OrderNumber, CustomerId, Subtotal, TaxRate, TaxAmount, Total, Notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(orderNumber, customerId, subtotal, t.taxRate, t.taxAmount, t.total, notes ?? null),
    ...lines.map((l) =>
      env.DB.prepare(
        `INSERT INTO OrderItems (OrderId, ProductId, Quantity, UnitPriceAtOrder)
         VALUES ((SELECT Id FROM Orders WHERE OrderNumber = ?), ?, ?, ?)`
      ).bind(orderNumber, l.productId, l.quantity, l.unitPrice)
    ),
  ];
  await env.DB.batch(stmts);
  return { ok: true, orderNumber, customerId, subtotal, ...t };
}

function orderRequestJson(row) {
  return {
    id: row.Id,
    orderNumber: row.OrderNumber,
    customerId: row.CustomerId,
    customerName: row.CustomerName,
    customerMobile: row.CustomerMobile,
    customerLocation: row.CustomerLocation,
    productName: row.ProductName || "Cement Board",
    thickness: row.Thickness,
    size: row.Size,
    quantity: row.Quantity,
    status: row.Status,
    paymentStatus: row.PaymentStatus,
    createdAtUtc: row.CreatedAtUtc,
    items: [{
      productId: row.ProductId,
      productName: row.ProductName || "Cement Board",
      quantity: row.Quantity,
      unitPrice: row.UnitPriceAtOrder,
      lineTotal: row.LineTotal,
    }],
  };
}

const orderRequestSelect = `
  SELECT o.Id, o.OrderNumber, o.CustomerId, o.Status, o.PaymentStatus,
         o.Thickness, o.Size, o.CreatedAtUtc,
         c.Name AS CustomerName, c.Phone AS CustomerMobile, c.Address AS CustomerLocation,
         oi.ProductId, COALESCE(NULLIF(o.Notes, ''), p.Name) AS ProductName,
         oi.Quantity, oi.UnitPriceAtOrder, oi.LineTotal
  FROM Orders o
  JOIN Customers c ON c.Id = o.CustomerId
  JOIN OrderItems oi ON oi.OrderId = o.Id
  JOIN Products p ON p.Id = oi.ProductId
  WHERE o.Thickness IS NOT NULL`;

async function loadOrderRequest(env, id) {
  const row = await env.DB.prepare(`${orderRequestSelect} AND o.Id = ?`).bind(id).first();
  return row ? orderRequestJson(row) : null;
}

async function loadOrderRequests(env, customerId) {
  const sql = customerId === undefined
    ? `${orderRequestSelect} ORDER BY o.CreatedAtUtc DESC`
    : `${orderRequestSelect} AND o.CustomerId = ? ORDER BY o.CreatedAtUtc DESC`;
  const result = customerId === undefined
    ? await env.DB.prepare(sql).all()
    : await env.DB.prepare(sql).bind(customerId).all();
  return result.results.map(orderRequestJson);
}

async function notifyAdminOfOrder(env, order) {
  const token = env.WHATSAPP_TOKEN;
  const phoneNumberId = env.WHATSAPP_PHONE_NUMBER_ID;
  const adminNumber = env.ADMIN_WHATSAPP_NUMBER;
  if (!token || !phoneNumberId || !adminNumber) {
    console.warn(`WhatsApp notification skipped for ${order.orderNumber}: WhatsApp environment settings are incomplete.`);
    return;
  }

  const apiVersion = (env.WHATSAPP_API_VERSION || "v22.0").replace(/^v?/i, "v");
  const message = [
    "🛒 New Order Request – BuildKart",
    "Hello Admin,",
    "You have received a new order request!",
    `Order ID: ${order.orderNumber}`,
    "Customer Details",
    `• Name: ${order.customerName}`,
    `• Mobile: ${order.customerMobile}`,
    `• Location: ${order.customerLocation}`,
    "Product Details",
    `• Product: ${order.productName}`,
    `• Thickness: ${order.thickness}`,
    `• Size: ${order.size.replace(" x ", " × ")}`,
    `• Requested Quantity: ${order.quantity} Pieces`,
    `Payment Status: ${order.paymentStatus}`,
    `Order Status: ${order.status}`,
    "Please check the order in your BuildKart Admin Dashboard.",
    "Thank you!",
    "– BuildKart Store",
  ].join("\n");

  try {
    const response = await fetch(
      `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: adminNumber.replace(/\D/g, ""),
          type: "text",
          text: { body: message },
        }),
      }
    );
    if (!response.ok) {
      console.error(`WhatsApp notification failed for ${order.orderNumber}: HTTP ${response.status}.`);
    }
  } catch (error) {
    console.error(`WhatsApp notification failed for ${order.orderNumber}.`, error);
  }
}

async function createOrderRequest(env, customerId, body) {
  const quantity = Number(body.quantity);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100000) {
    throw new HttpError("Quantity must be a whole number between 1 and 100000");
  }
  const thickness = String(body.thickness || "").trim();
  if (!/^\d+(?:\.\d+)?mm$/i.test(thickness)) {
    throw new HttpError("Select a valid product thickness");
  }
  const size = String(body.size || "").trim();
  if (size.length < 2 || size.length > 120) throw new HttpError("Select a valid product size or finish");

  const location = String(body.siteAddress || "").trim();
  if (location.length < 2 || location.length > 300) {
    throw new HttpError("Enter a valid delivery/site location");
  }
  const customer = await env.DB.prepare(
    "SELECT Id, Name, Phone FROM Customers WHERE Id = ?"
  ).bind(customerId).first();
  if (!customer) throw new HttpError("Customer account not found", 404);

  const requestedProductId = Number(body.productId);
  const productSku = String(body.productSku || "").trim();
  const allowedCategories = ["Bison Boards", "Aerocon Panels", "Roofing Sheets", "Elevation Planks"];
  const productCategory = String(body.productCategory || "Bison Boards").trim();
  if (!allowedCategories.includes(productCategory)) throw new HttpError("Select a supported order-request product");
  const productName = String(body.productName || "").trim();
  if (productName.length > 200) throw new HttpError("Product name is too long");
  let product = Number.isInteger(requestedProductId) && requestedProductId > 0
    ? await env.DB.prepare(
      `SELECT p.Id, p.Name, p.UnitPrice FROM Products p
       JOIN Categories c ON c.Id = p.CategoryId
       WHERE p.Id = ? AND p.IsActive = 1 AND c.Name = ?`
    ).bind(requestedProductId, productCategory).first()
    : null;
  if (!product && productSku) {
    product = await env.DB.prepare(
        `SELECT p.Id, p.Name, p.UnitPrice FROM Products p
         JOIN Categories c ON c.Id = p.CategoryId
         WHERE p.Sku = ? AND p.IsActive = 1 AND c.Name = ?`
    ).bind(productSku, productCategory).first();
  }
  if (!product) {
    product = await env.DB.prepare(
      `SELECT p.Id, p.Name, p.UnitPrice FROM Products p
       JOIN Categories c ON c.Id = p.CategoryId
       WHERE p.IsActive = 1 AND c.Name = ? ORDER BY p.Id LIMIT 1`
    ).bind(productCategory).first();
  }
  if (!product) throw new HttpError("The selected order-request product is unavailable", 404);

  const temporaryNumber = makeNumber("TMP");
  const results = await env.DB.batch([
    env.DB.prepare(
      `UPDATE Customers SET Address = ? WHERE Id = ?`
    ).bind(location, customerId),
    env.DB.prepare(
      `INSERT INTO Orders
         (OrderNumber, CustomerId, Status, PaymentStatus, Thickness, Size, Subtotal, TaxRate, TaxAmount, Total, Notes)
       VALUES (?, ?, 'New Request', 'Not Paid', ?, ?, 0, 0, 0, 0, ?)`
    ).bind(temporaryNumber, customerId, thickness, size, productName || product.Name),
    env.DB.prepare(
      `INSERT INTO OrderItems (OrderId, ProductId, Quantity, UnitPriceAtOrder)
       VALUES ((SELECT Id FROM Orders WHERE OrderNumber = ?), ?, ?, ?)`
    ).bind(temporaryNumber, product.Id, quantity, product.UnitPrice),
    env.DB.prepare(
      `UPDATE Orders SET OrderNumber = 'BK-' || (Id + 1000) WHERE OrderNumber = ?`
    ).bind(temporaryNumber),
  ]);
  const orderId = results[1].meta.last_row_id;
  const order = await loadOrderRequest(env, orderId);
  if (!order) throw new Error("Saved order request could not be loaded");
  await notifyAdminOfOrder(env, order);
  return order;
}

// Order total, amount paid so far (only Paid payments count) and amount still due.
async function loadOrderSummary(env, orderNumber) {
  const o = await env.DB.prepare(
    "SELECT Id, OrderNumber, Total FROM Orders WHERE OrderNumber = ?"
  ).bind(String(orderNumber)).first();
  if (!o) throw new HttpError("Order not found", 404);
  const p = await env.DB.prepare(
    "SELECT COALESCE(SUM(Amount), 0) AS paid FROM Payments WHERE OrderId = ? AND Status = 'Paid'"
  ).bind(o.Id).first();
  const paidAmount = round2(p.paid);
  return {
    id: o.Id,
    orderNumber: o.OrderNumber,
    total: o.Total,
    paidAmount,
    amountDue: round2(o.Total - paidAmount),
  };
}

function paymentJson(row, orderNumber) {
  return {
    id: row.Id,
    orderNumber,
    amount: row.Amount,
    paymentType: row.PaymentType,
    status: row.Status,
    transactionReference: row.TransactionReference,
  };
}

async function loadPayment(env, id) {
  const row = await env.DB.prepare(
    `SELECT p.Id, p.Amount, p.PaymentType, p.Status, p.TransactionReference, o.OrderNumber
     FROM Payments p JOIN Orders o ON o.Id = p.OrderId WHERE p.Id = ?`
  ).bind(id).first();
  if (!row) throw new HttpError("Payment not found", 404);
  return paymentJson(row, row.OrderNumber);
}

async function route(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "");
  const lp = path.toLowerCase();
  const method = request.method;

  if (lp === "/api/health") {
    const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM ProductImages").first();
    return json({ ok: true, productImages: r.n });
  }

  // ---- Catalog ----
  if (lp === "/api/categories" && method === "GET") {
    const { results } = await env.DB.prepare(
      "SELECT Id, Name, Description, IsActive FROM Categories ORDER BY Id"
    ).all();
    return json(results.map((r) => ({
      id: r.Id, name: r.Name, description: r.Description, isActive: r.IsActive === 1,
    })));
  }

  if (lp === "/api/products" && method === "GET") {
    const { results } = await env.DB.prepare(
      `SELECT p.Id, p.Sku, p.Name, p.Description, p.Specification, p.UnitPrice,
              p.UnitOfMeasure, p.CategoryId, p.IsActive, c.Name AS CategoryName
       FROM Products p JOIN Categories c ON c.Id = p.CategoryId
       ORDER BY p.Id`
    ).all();
    return json(results.map((r) => ({
      id: r.Id, sku: r.Sku, name: r.Name, description: r.Description,
      specification: r.Specification, spec: r.Specification,
      unitPrice: r.UnitPrice, rate: r.UnitPrice,
      unitOfMeasure: r.UnitOfMeasure, categoryId: r.CategoryId,
      categoryName: r.CategoryName, isActive: r.IsActive === 1,
    })));
  }

  if (lp === "/api/product-images" && method === "GET") {
    const { results } = await env.DB.prepare(
      "SELECT Id, Image, Thickness, SizeLabel, ImageUrl, SortOrder, IsActive FROM ProductImages WHERE IsActive = 1 ORDER BY SortOrder"
    ).all();
    return json(results.map((r) => ({
      id: r.Id, image: r.Image, thickness: r.Thickness, sizeLabel: r.SizeLabel,
      imageUrl: r.ImageUrl, sortOrder: r.SortOrder, isActive: r.IsActive === 1,
    })));
  }

  // ---- Customer sign-up (website calls customer-signup) ----
  if ((lp === "/api/customer-signup" || lp === "/api/customers/signup") && method === "POST") {
    const body = await readBody(request);
    const customerId = await upsertCustomer(env, body);
    const c = normalizeCustomer(body);
    const phone = String(c.phone || "").replace(/\D/g, "");
    const accessToken = await signToken(env, customerId, "Customer");
    return json({
      ok: true, id: customerId, customerId,
      name: c.name.trim(), email: c.email, phone, address: c.address,
      accessToken, role: "Customer",
    }, 201);
  }

  // ---- Customer registration ----
  if (lp === "/api/customers" && method === "POST") {
    const body = await readBody(request);
    const id = await upsertCustomer(env, body);
    return json({ ok: true, customerId: id }, 201);
  }

  // ---- Checkout: creates the order (website calls payments/checkout) ----
  if (lp === "/api/payments/checkout" && method === "POST") {
    const body = await readBody(request);
    const result = await createOrder(
      env,
      body.customer ?? body,
      normalizeItems(body),
      body.taxRate,
      body.notes
    );
    return json({
      ...result,
      paidAmount: 0,
      amountDue: result.total,
      paymentStatus: "Pending",
    }, 201);
  }

  // ---- Payment dialog: load an order with paid / due amounts ----
  const payOrderMatch = path.match(/^\/api\/payments\/orders\/([\w-]+)$/i);
  if (payOrderMatch && method === "GET") {
    return json(await loadOrderSummary(env, payOrderMatch[1].toUpperCase()));
  }

  // ---- Payment dialog: create a payment request ----
  if (lp === "/api/payments/intents" && method === "POST") {
    const body = await readBody(request);
    const summary = await loadOrderSummary(env, String(body.orderNumber || "").toUpperCase());
    if (summary.amountDue <= 0) throw new HttpError("No balance is due for this order");
    const paymentType = body.paymentType || "FullPayment";
    const reference = makeNumber("PAY");
    const res = await env.DB.prepare(
      `INSERT INTO Payments (OrderId, Amount, Method, PaymentType, Status, TransactionReference)
       VALUES (?, ?, ?, ?, 'Pending', ?)`
    ).bind(summary.id, summary.amountDue, body.method || "Online", paymentType, reference).run();
    return json(await loadPayment(env, res.meta.last_row_id), 201);
  }

  // ---- Payment dialog: mark as Processing / check status ----
  const payIdMatch = lp.match(/^\/api\/payments\/(\d+)\/(processing|status)$/);
  if (payIdMatch) {
    const id = Number(payIdMatch[1]);
    if (payIdMatch[2] === "processing" && (method === "POST" || method === "PUT")) {
      await env.DB.prepare(
        "UPDATE Payments SET Status = 'Processing', UpdatedAtUtc = CURRENT_TIMESTAMP WHERE Id = ? AND Status = 'Pending'"
      ).bind(id).run();
      return json(await loadPayment(env, id));
    }
    if (payIdMatch[2] === "status" && method === "GET") {
      return json(await loadPayment(env, id));
    }
  }

  if (lp === "/api/orders" && method === "GET") {
    await requireRole(request, env, "Admin");
    return json(await loadOrderRequests(env));
  }

  if (lp === "/api/orders/mine" && method === "GET") {
    const claims = await requireRole(request, env, "Customer");
    const customerId = Number(claims.sub);
    if (!Number.isInteger(customerId) || customerId < 1) {
      throw new HttpError("Invalid customer token", 401);
    }
    return json(await loadOrderRequests(env, customerId));
  }

  if (lp === "/api/orders" && method === "POST") {
    const body = await readBody(request);
    const claims = await requireRole(request, env, "Customer");
    const customerId = Number(claims.sub);
    if (!Number.isInteger(customerId) || customerId < 1) {
      throw new HttpError("Invalid customer token", 401);
    }
    return json(await createOrderRequest(env, customerId, body), 201);
  }

  const statusMatch = lp.match(/^\/api\/orders\/(\d+)\/status$/);
  if (statusMatch && method === "PUT") {
    await requireRole(request, env, "Admin");
    const body = await readBody(request);
    const allowedOrderStatuses = ["New Request", "Contacted", "Confirmed", "Completed", "Cancelled"];
    const allowedPaymentStatuses = ["Not Paid", "Paid"];
    if (body.status !== undefined && !allowedOrderStatuses.includes(body.status)) {
      throw new HttpError("Invalid order status");
    }
    if (body.paymentStatus !== undefined && !allowedPaymentStatuses.includes(body.paymentStatus)) {
      throw new HttpError("Invalid payment status");
    }
    if (body.status === undefined && body.paymentStatus === undefined) {
      throw new HttpError("Provide an order status or payment status");
    }
    const updates = [];
    const values = [];
    if (body.status !== undefined) {
      updates.push("Status = ?");
      values.push(body.status);
    }
    if (body.paymentStatus !== undefined) {
      updates.push("PaymentStatus = ?");
      values.push(body.paymentStatus);
    }
    values.push(Number(statusMatch[1]));
    await env.DB.prepare(
      `UPDATE Orders SET ${updates.join(", ")} WHERE Id = ? AND Thickness IS NOT NULL`
    ).bind(...values).run();
    const order = await loadOrderRequest(env, Number(statusMatch[1]));
    if (!order) throw new HttpError("Order not found", 404);
    return json(order);
  }

  // ---- Look up an order by its number ----
  const orderMatch = path.match(/^\/api\/orders\/([\w-]+)$/i);
  if (orderMatch && method === "GET") {
    await requireRole(request, env, "Admin");
    const order = await env.DB.prepare(
      `SELECT o.*, c.Name AS CustomerName, c.Phone AS CustomerPhone
       FROM Orders o JOIN Customers c ON c.Id = o.CustomerId WHERE o.OrderNumber = ?`
    ).bind(orderMatch[1].toUpperCase()).first();
    if (!order) throw new HttpError("Order not found", 404);
    const { results } = await env.DB.prepare(
      `SELECT oi.ProductId, p.Name, oi.Quantity, oi.UnitPriceAtOrder, oi.LineTotal
       FROM OrderItems oi JOIN Products p ON p.Id = oi.ProductId WHERE oi.OrderId = ?`
    ).bind(order.Id).all();
    return json({ ...order, items: results });
  }

  // ---- Create a quotation (totals only, no line items table yet) ----
  if (lp === "/api/quotations" && method === "POST") {
    const body = await readBody(request);
    const customerId = await upsertCustomer(env, body.customer ?? body);
    const { subtotal } = await priceItems(env, normalizeItems(body));
    const t = totals(subtotal, body.taxRate);
    const quoteNumber = makeNumber("QUO");
    const validUntil = new Date(Date.now() + 15 * 86400000).toISOString();
    await env.DB.prepare(
      `INSERT INTO Quotations (QuoteNumber, CustomerId, Status, Subtotal, TaxRate, TaxAmount, Total, ValidUntilUtc)
       VALUES (?, ?, 'Draft', ?, ?, ?, ?, ?)`
    ).bind(quoteNumber, customerId, subtotal, t.taxRate, t.taxAmount, t.total, validUntil).run();
    return json({ ok: true, quoteNumber, customerId, subtotal, ...t, validUntilUtc: validUntil }, 201);
  }

  // ---- Admin login (username and password are Cloudflare secrets) ----
  if (lp === "/api/admin/login" && method === "POST") {
    const body = await readBody(request);
    const okUser = !!env.ADMIN_USERNAME && body.username === env.ADMIN_USERNAME;
    const okPass = !!env.ADMIN_PASSWORD && body.password === env.ADMIN_PASSWORD;
    if (!okUser || !okPass) throw new HttpError("Wrong username or password", 401);
    const accessToken = await signToken(env, body.username, "Admin");
    return json({ ok: true, role: "Admin", username: body.username, accessToken });
  }

  // ---- Sync (used only by your laptop, needs the secret password) ----
  if (lp.startsWith("/api/sync/")) {
    const auth = request.headers.get("Authorization") || "";
    if (!env.SYNC_TOKEN || auth !== `Bearer ${env.SYNC_TOKEN}`) {
      throw new HttpError("Unauthorized", 401);
    }

    if (lp === "/api/sync/pending" && method === "GET") {
      const customers = await env.DB.prepare(
        "SELECT Id, Name, Email, Phone, Address, PostalCode, CreatedAtUtc FROM Customers WHERE SyncedAtUtc IS NULL"
      ).all();
      const orders = await env.DB.prepare(
        `SELECT o.Id, o.OrderNumber, o.Status, o.Subtotal, o.TaxRate, o.TaxAmount, o.Total,
                o.Notes, o.CreatedAtUtc, c.Phone AS CustomerPhone
         FROM Orders o JOIN Customers c ON c.Id = o.CustomerId WHERE o.SyncedAtUtc IS NULL`
      ).all();
      const items = await env.DB.prepare(
        `SELECT o.OrderNumber, p.Sku, oi.ProductId, oi.Quantity, oi.UnitPriceAtOrder, oi.LineTotal
         FROM OrderItems oi
         JOIN Orders o ON o.Id = oi.OrderId
         JOIN Products p ON p.Id = oi.ProductId
         WHERE o.SyncedAtUtc IS NULL`
      ).all();
      const quotations = await env.DB.prepare(
        `SELECT q.Id, q.QuoteNumber, q.Status, q.Subtotal, q.TaxRate, q.TaxAmount, q.Total,
                q.ValidUntilUtc, q.CreatedAtUtc, c.Phone AS CustomerPhone
         FROM Quotations q JOIN Customers c ON c.Id = q.CustomerId WHERE q.SyncedAtUtc IS NULL`
      ).all();
      // Catalog, images, admin users and payments are small, so they are sent in full every time.
      // The laptop script adds what is missing and updates what changed.
      const categories = await env.DB.prepare(
        "SELECT Name, Description, IsActive FROM Categories"
      ).all();
      const products = await env.DB.prepare(
        `SELECT p.Sku, p.Name, p.Description, p.Specification, p.UnitPrice, p.UnitOfMeasure,
                p.IsActive, c.Name AS CategoryName
         FROM Products p JOIN Categories c ON c.Id = p.CategoryId`
      ).all();
      const productImages = await env.DB.prepare("SELECT * FROM ProductImages").all();
      const adminUsers = await env.DB.prepare("SELECT * FROM AdminUsers").all();
      const payments = await env.DB.prepare(
        `SELECT p.*, o.OrderNumber, c.Name AS CustomerName
         FROM Payments p
         JOIN Orders o ON o.Id = p.OrderId
         JOIN Customers c ON c.Id = o.CustomerId`
      ).all();
      return json({
        customers: customers.results,
        orders: orders.results,
        items: items.results,
        quotations: quotations.results,
        categories: categories.results,
        products: products.results,
        productImages: productImages.results,
        adminUsers: adminUsers.results,
        payments: payments.results,
      });
    }

    if (lp === "/api/sync/done" && method === "POST") {
      const b = await readBody(request);
      const ids = (a) => (Array.isArray(a) ? a : []).map(Number).filter(Number.isInteger);
      const mark = (table, list) =>
        ids(list).map((id) =>
          env.DB.prepare(`UPDATE ${table} SET SyncedAtUtc = CURRENT_TIMESTAMP WHERE Id = ?`).bind(id)
        );
      const stmts = [
        ...mark("Customers", b.customerIds),
        ...mark("Orders", b.orderIds),
        ...mark("Quotations", b.quotationIds),
      ];
      if (stmts.length) await env.DB.batch(stmts);
      return json({ ok: true, marked: stmts.length });
    }
  }

  throw new HttpError("Not found", 404);
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    try {
      return await route(request, env);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: "Server error" }, 500);
    }
  },
};