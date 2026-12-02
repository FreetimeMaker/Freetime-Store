import test from "node:test";
import assert from "node:assert/strict";
import { createOrder, markPaid, publicOrder } from "./orders.js";
import { normalizeHash, verifyPayment } from "./payment.js";

process.env.ORDERS_DB_PATH = ":memory:";
const config = {
  wallet: "11111111111111111111111111111111",
  network: "Solana Devnet",
  mode: "testnet",
  rpc: "https://rpc.invalid",
};
const items = [{ id: "tee", quantity: 2, price: "0" }];

test("prices are server-side, invoice amounts are unique, transaction IDs cannot be reused", () => {
  assert.equal(createOrder("SOL", [...items, ...items], config), null);
  assert.equal(createOrder("SOL", [{ id: "tee", quantity: 11 }], config), null);
  const first = createOrder("SOL", items, config);
  const second = createOrder("SOL", items, config);
  assert.equal(publicOrder(first).amount, "0.500000001");
  assert.notEqual(first.amount, second.amount);
  assert.equal(publicOrder(first).uri, null);
  assert.equal(publicOrder(markPaid(first.id, "test-hash")).paid, true);
  assert.equal(publicOrder(markPaid(second.id, "test-hash")).paid, false);
});

test("Solana Kit requires a finalized transfer on the intended network for the exact invoice amount", async (t) => {
  const order = createOrder("SOL", items, config);
  let lamports = Number(order.amount);
  let genesis = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";
  t.mock.method(globalThis, "fetch", async (_url, options) => {
    const request = JSON.parse(options.body);
    let result = genesis;
    if (request.method === "getTransaction") {
      // Kit omits the explicit value when it matches the RPC default.
      assert.equal(request.params[1].commitment ?? "finalized", "finalized");
      result = {
        slot: 1,
        blockTime: order.created,
        meta: { err: null },
        transaction: {
          message: {
            instructions: [
              {
                programId: "11111111111111111111111111111111",
                parsed: {
                  type: "transfer",
                  info: {
                    lamports,
                    source: "sender",
                    destination: order.wallet,
                  },
                },
              },
            ],
          },
        },
      };
    } else assert.equal(request.method, "getGenesisHash");
    return Response.json({ jsonrpc: "2.0", id: request.id, result });
  });
  const hash = normalizeHash("SOL", "1".repeat(64));
  assert.equal(await verifyPayment(order, config, hash), true);
  lamports -= 1;
  assert.equal(await verifyPayment(order, config, hash), false);
  genesis = "wrong-network";
  await assert.rejects(
    verifyPayment(order, config, hash),
    /Unexpected RPC chain/,
  );
});
