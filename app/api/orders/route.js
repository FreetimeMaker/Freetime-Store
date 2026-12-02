import { currencies } from "../../../lib/catalog.js";
import {
  createOrder,
  getOrder,
  markPaid,
  publicOrder,
} from "../../../lib/orders.js";
import {
  normalizeHash,
  paymentConfig,
  verifyPayment,
} from "../../../lib/payment.js";

export const runtime = "nodejs";
const json = (body, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const fail = (error, status) => json({ error }, status);
function configured(coin) {
  try {
    return paymentConfig(coin);
  } catch {
    return null;
  }
}

export function GET(request) {
  const id = new URL(request.url).searchParams.get("id");
  if (id === null)
    return json({ coins: Object.keys(currencies).filter(configured) });
  const order = getOrder(id);
  return order
    ? json(publicOrder(order))
    : fail("Bestellung nicht gefunden.", 404);
}

export async function POST(request) {
  const body = await request.json().catch(() => null);
  if (typeof body?.coin !== "string") return fail("Ungültige Währung.", 400);
  const config = configured(body.coin);
  if (!config) return fail("Diese Währung ist nicht eingerichtet.", 400);
  try {
    const order = createOrder(body.coin, body.items, config);
    return order
      ? json(publicOrder(order), 201)
      : fail("Ungültiger Warenkorb.", 400);
  } catch (error) {
    console.error("Order creation failed", error);
    return fail("Bestellung konnte nicht erstellt werden.", 503);
  }
}

export async function PATCH(request) {
  const body = await request.json().catch(() => null);
  if (
    typeof body?.id !== "string" ||
    typeof body.hash !== "string" ||
    body.hash.length > 100
  )
    return fail("Ungültige Anfrage.", 400);
  const order = getOrder(body.id);
  if (!order) return fail("Bestellung nicht gefunden.", 404);
  if (order.hash) return json(publicOrder(order));
  let hash;
  try {
    hash = normalizeHash(order.coin, body.hash.trim());
  } catch {
    return fail("Ungültige Transaktions-ID.", 400);
  }
  const config = configured(order.coin);
  if (!config)
    return fail("Zahlungsprüfung vorübergehend nicht verfügbar.", 503);
  try {
    if (!(await verifyPayment(order, config, hash)))
      return fail(
        "Zahlung nicht finalisiert oder Daten stimmen nicht überein. Prüfe Netzwerk, Adresse und Betrag und versuche es erneut.",
        409,
      );
    const updated = markPaid(order.id, hash);
    return updated.hash
      ? json(publicOrder(updated))
      : fail("Transaktion wurde bereits verwendet.", 409);
  } catch (error) {
    console.error("Payment verification failed", error.name);
    return fail("Zahlungsprüfung vorübergehend nicht verfügbar.", 503);
  }
}
