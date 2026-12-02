import { address, createSolanaRpc, signature } from "@solana/kit";
import { createPublicClient, getAddress, http } from "viem";
import { mainnet, sepolia, polygon, polygonAmoy } from "viem/chains";
import { currencies, formatAmount } from "./catalog.js";

export function paymentConfig(coin) {
  const mode = process.env.PAYMENT_MODE ?? "testnet";
  if (
    !Object.hasOwn(currencies, coin) ||
    !["testnet", "mainnet"].includes(mode)
  )
    return null;
  const live = mode === "mainnet";
  const rpc = process.env[`${coin}_RPC_URL`];
  const wallet = process.env[`${coin}_WALLET`];
  if (!rpc || !wallet) return null;
  if (coin === "SOL")
    return {
      rpc,
      mode,
      wallet: address(wallet),
      network: live ? "Solana Mainnet" : "Solana Devnet",
    };
  const chain =
    coin === "ETH" ? (live ? mainnet : sepolia) : live ? polygon : polygonAmoy;
  return { rpc, mode, wallet: getAddress(wallet), network: chain.name, chain };
}

export function paymentUri(order) {
  if (order.coin === "SOL") {
    // Solana Pay payment links do not carry a cluster identifier.
    return order.mode === "mainnet"
      ? `solana:${order.wallet}?amount=${formatAmount(order.amount, 9)}`
      : null;
  }
  return `ethereum:${order.wallet}@${order.chain_id}?value=${order.amount}`;
}

export function normalizeHash(coin, hash) {
  if (coin === "SOL") return signature(hash);
  if (!/^0x[0-9a-f]{64}$/i.test(hash))
    throw new Error("Invalid transaction hash");
  return hash.toLowerCase();
}

export async function verifyPayment(order, config, hash) {
  if (
    order.wallet !== config.wallet ||
    order.mode !== config.mode ||
    order.chain_id !== (config.chain?.id ?? null)
  ) {
    throw new Error("Payment configuration changed");
  }
  if (order.coin === "SOL") {
    const rpc = createSolanaRpc(config.rpc);
    const abortSignal = AbortSignal.timeout(12000);
    // Solana CAIP-2 network identifiers are prefixes of the genesis hash.
    const expected =
      config.mode === "mainnet"
        ? "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp"
        : "EtWTRABZaYq6iMfeYKouRu166VU2xqa1";
    const genesis = await rpc.getGenesisHash().send({ abortSignal });
    if (!genesis.startsWith(expected)) throw new Error("Unexpected RPC chain");
    const tx = await rpc
      .getTransaction(hash, {
        commitment: "finalized",
        encoding: "jsonParsed",
        maxSupportedTransactionVersion: 0,
      })
      .send({ abortSignal });
    if (
      !tx?.meta ||
      tx.meta.err !== null ||
      tx.blockTime == null ||
      tx.blockTime < BigInt(order.created)
    )
      return false;
    return tx.transaction.message.instructions.some((ix) => {
      if (
        !("parsed" in ix) ||
        ix.programId !== "11111111111111111111111111111111" ||
        ix.parsed.type !== "transfer"
      )
        return false;
      const { destination, source, lamports } = ix.parsed.info;
      return (
        destination === order.wallet &&
        source !== destination &&
        (typeof lamports === "bigint" || Number.isSafeInteger(lamports)) &&
        BigInt(lamports) === BigInt(order.amount)
      );
    });
  }
  const client = createPublicClient({
    chain: config.chain,
    transport: http(config.rpc, { timeout: 10000, retryCount: 0 }),
  });
  if ((await client.getChainId()) !== config.chain.id)
    throw new Error("Unexpected RPC chain");
  const found = await Promise.all([
    client.getTransaction({ hash }),
    client.getTransactionReceipt({ hash }),
    client.getBlock({ blockTag: "finalized" }),
  ]).catch((error) => {
    if (
      ["TransactionNotFoundError", "TransactionReceiptNotFoundError"].includes(
        error.name,
      )
    )
      return null;
    throw error;
  });
  if (!found) return false;
  const [tx, receipt, finalized] = found;
  if (
    receipt.status !== "success" ||
    tx.blockHash !== receipt.blockHash ||
    finalized.number < receipt.blockNumber ||
    tx.to?.toLowerCase() !== order.wallet.toLowerCase() ||
    tx.from.toLowerCase() === tx.to.toLowerCase() ||
    tx.input !== "0x" ||
    tx.value !== BigInt(order.amount)
  )
    return false;
  const block = await client.getBlock({ blockNumber: receipt.blockNumber });
  return (
    block.hash === receipt.blockHash && block.timestamp >= BigInt(order.created)
  );
}
