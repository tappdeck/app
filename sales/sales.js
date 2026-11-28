import { summarizeSales } from "/sales-data.mjs";

const get = id => document.getElementById(id);
const collection = get("collection");
const refresh = get("refresh");
const more = get("more");
const ledger = get("orders");
const money = new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" });
const number = new Intl.NumberFormat();
const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });
const PAGE_SIZE = 20;
let leads = null;
let orders = [];

function orderRow(order) {
  const row = document.createElement("li");
  row.className = "order";
  const identity = document.createElement("div");
  const name = document.createElement("strong");
  name.className = "order-name";
  name.textContent = order.company || order.name;
  identity.append(name);
  if (order.product || Number.isFinite(order.quantity)) {
    const product = document.createElement("span");
    product.className = "order-product";
    const quantity = Number.isFinite(order.quantity) ? `${number.format(order.quantity)} ${order.quantity === 1 ? "card" : "cards"}` : "";
    product.textContent = [order.product, quantity].filter(Boolean).join(" · ");
    identity.append(product);
  }
  const wonDate = document.createElement("span");
  wonDate.className = "order-date";
  const closed = new Date(order.wonDate || "");
  wonDate.textContent = Number.isNaN(closed.getTime()) ? "No won date" : date.format(closed);
  const value = document.createElement("strong");
  value.className = "order-value";
  value.textContent = Number.isFinite(order.dealValue) ? money.format(order.dealValue) : "Not recorded";
  row.append(identity, wonDate, value);
  return row;
}

function showOrders(moveFocus = false) {
  const start = ledger.children.length;
  const rows = orders.slice(start, start + PAGE_SIZE).map(orderRow);
  ledger.append(...rows);
  const shown = ledger.children.length;
  ledger.hidden = orders.length === 0;
  more.hidden = shown >= orders.length;
  get("order-count").textContent = orders.length ? `Showing ${number.format(shown)} of ${number.format(orders.length)}` : "";
  if (moveFocus && rows.length) {
    rows[0].tabIndex = -1;
    rows[0].focus();
  }
}

function metricNote(missing, label, fallback) {
  return missing ? `${number.format(missing)} ${missing === 1 ? "order" : "orders"} without a recorded ${label}.` : fallback;
}

function render() {
  const summary = summarizeSales(leads, collection.value);
  orders = summary.orders;
  get("sales-value").textContent = orders.length && summary.missingValues === orders.length ? "—" : money.format(summary.value);
  get("orders-won").textContent = number.format(orders.length);
  get("cards-ordered").textContent = orders.length && summary.missingQuantities === orders.length ? "—" : number.format(summary.quantity);
  get("value-note").textContent = metricNote(summary.missingValues, "value", "Based on order values recorded in Notion.");
  get("quantity-note").textContent = metricNote(summary.missingQuantities, "quantity", "Based on recorded quantities.");
  const empty = get("empty-orders");
  empty.hidden = orders.length > 0;
  empty.textContent = collection.value === "__all__" ? "No won orders yet." : "No won orders in this collection.";
  ledger.replaceChildren();
  showOrders();
}

async function load() {
  const syncStatus = get("sync-status");
  const error = get("error");
  const warning = get("warning");
  const scoreboard = get("scoreboard");
  refresh.disabled = true;
  error.hidden = true;
  if (!leads) scoreboard.setAttribute("aria-busy", "true");
  syncStatus.textContent = leads ? "Syncing with Notion…" : "Connecting to Notion…";

  try {
    const response = await fetch("/.netlify/functions/notion", { cache: "no-store" });
    if (!response.ok) throw new Error();
    const data = await response.json();
    if (!Array.isArray(data.pages)) throw new Error();
    const brands = Array.isArray(data.brands) ? data.brands : [];
    const selected = collection.value;
    collection.replaceChildren(new Option("All collections", "__all__"), ...brands.map(brand => new Option(brand, brand)));
    collection.value = brands.includes(selected) ? selected : "__all__";
    collection.disabled = brands.length === 0;
    leads = data.pages;
    render();
    warning.textContent = "Notion did not return all records. Sales totals may be incomplete.";
    warning.hidden = data.paginationComplete !== false;
    const time = new Date().toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    syncStatus.textContent = `Synced from Notion at ${time}`;
  } catch {
    error.textContent = "Could not sync sales from Notion. Try Sync CRM again.";
    error.hidden = false;
    syncStatus.textContent = leads ? "Showing data from the last successful sync." : "Notion is unavailable.";
    if (!leads) get("empty-orders").textContent = "Won orders are unavailable.";
  } finally {
    scoreboard.setAttribute("aria-busy", "false");
    refresh.disabled = false;
  }
}

collection.addEventListener("change", render);
refresh.addEventListener("click", load);
more.addEventListener("click", () => showOrders(true));
load();
