import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { parseUnits } from "viem";
import { currencies, products, formatAmount } from "./catalog.js";
import { paymentUri } from "./payment.js";

let db;
function database() {
  if (db) return db;
  const connection = new DatabaseSync(
    process.env.ORDERS_DB_PATH || "orders.sqlite",
  );
  connection.exec(`PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS orders (
      seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE NOT NULL, coin TEXT NOT NULL,
      amount TEXT, wallet TEXT NOT NULL, mode TEXT NOT NULL, network TEXT NOT NULL, chain_id INTEGER,
      created INTEGER NOT NULL, items TEXT NOT NULL, hash TEXT, UNIQUE (coin, mode, hash)
    );`);
  db = connection;
  return db;
}

export function getOrder(id) {
  return database().prepare("SELECT * FROM orders WHERE id = ?").get(id);
}

export function createOrder(coin, items, config) {
  if (!Array.isArray(items) || !items.length || items.length > products.length)
    return null;
  const seen = new Set();
  let base = 0n;
  for (const item of items) {
    const product = products.find((product) => product.id === item?.id);
    if (
      !product ||
      seen.has(item.id) ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 10
    )
      return null;
    seen.add(item.id);
    base +=
      parseUnits(product.prices[coin], currencies[coin]) *
      BigInt(item.quantity);
  }
  const connection = database();
  const id = randomUUID();
  connection.exec("BEGIN IMMEDIATE");
  try {
    const { lastInsertRowid } = connection
      .prepare(
        `INSERT INTO orders
      (id, coin, wallet, mode, network, chain_id, created, items) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        coin,
        config.wallet,
        config.mode,
        config.network,
        config.chain?.id ?? null,
        Math.floor(Date.now() / 1000),
        JSON.stringify(items.map(({ id, quantity }) => ({ id, quantity }))),
      );
    // Reserve nine decimal places for a unique invoice suffix; never recycle one.
    if (lastInsertRowid > 999999) throw new Error("Invoice capacity exhausted");
    const amount =
      base + BigInt(lastInsertRowid) * 10n ** BigInt(currencies[coin] - 9);
    connection
      .prepare("UPDATE orders SET amount = ? WHERE id = ?")
      .run(amount.toString(), id);
    connection.exec("COMMIT");
  } catch (error) {
    connection.exec("ROLLBACK");
    throw error;
  }
  return getOrder(id);
}

export function markPaid(id, hash) {
  database()
    .prepare(
      "UPDATE OR IGNORE orders SET hash = ? WHERE id = ? AND hash IS NULL",
    )
    .run(hash, id);
  return getOrder(id);
}

export function publicOrder(order) {
  return {
    id: order.id,
    coin: order.coin,
    network: order.network,
    wallet: order.wallet,
    amount: formatAmount(order.amount, currencies[order.coin]),
    uri: paymentUri(order),
    paid: order.hash !== null,
  };
}
