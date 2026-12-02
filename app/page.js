"use client";

import { useEffect, useState } from "react";
import { products } from "../lib/catalog.js";

async function api(method, body, query = "") {
  const response = await fetch(`/api/orders${query}`, {
    method,
    cache: "no-store",
    ...(body && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Anfrage fehlgeschlagen.");
  return result;
}

export default function Shop() {
  const [cart, setCart] = useState({});
  const [coins, setCoins] = useState(null);
  const [coin, setCoin] = useState("");
  const [order, setOrder] = useState(null);
  const [hash, setHash] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const items = Object.entries(cart)
    .filter(([, quantity]) => quantity)
    .map(([id, quantity]) => ({ id, quantity }));

  useEffect(() => {
    api("GET")
      .then(({ coins }) => {
        setCoins(coins);
        setCoin(coins[0] ?? "");
      })
      .catch(() => {
        setCoins([]);
        setError("Zahlungsoptionen konnten nicht geladen werden.");
      });
    const id = localStorage.getItem("freetime-order");
    if (id)
      api("GET", null, `?id=${encodeURIComponent(id)}`)
        .then(setOrder)
        .catch((error) => setError(error.message));
  }, []);

  function change(id, delta) {
    setCart((current) => ({
      ...current,
      [id]: Math.max(0, Math.min(10, (current[id] ?? 0) + delta)),
    }));
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = order
        ? await api("PATCH", { id: order.id, hash })
        : await api("POST", { coin, items });
      localStorage.setItem("freetime-order", result.id);
      setOrder(result);
      if (result.paid) setCart({});
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function copy(value, label) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(`${label} kopiert.`);
    } catch {
      setCopied("Kopieren nicht verfügbar. Bitte markiere den Wert manuell.");
    }
  }

  return (
    <main>
      <header>
        <a className="brand" href="#top">
          ✳ FREETIME<span> / SUPPLY</span>
        </a>
        <a href="#checkout">
          Warenkorb ({items.reduce((n, item) => n + item.quantity, 0)}) ↗
        </a>
      </header>
      <section className="hero" id="top">
        <p className="eyebrow">INDEPENDENT GOODS · DROP 001</p>
        <h1>
          Mehr draußen.
          <br />
          <em>Weniger online.</em>
        </h1>
        <p>
          Alltagsausrüstung für deine freie Zeit. Direkt aus deiner Wallet
          bezahlt.
        </p>
        <a className="button" href="#shop">
          Kollektion ansehen ↓
        </a>
      </section>
      <section id="shop">
        <p className="eyebrow">01 / KOLLEKTION</p>
        <h2>Für unterwegs.</h2>
        <div className="grid">
          {products.map((product) => (
            <article key={product.id}>
              <div className={`art ${product.color}`} aria-hidden="true">
                {product.icon}
              </div>
              <div className="details">
                <small>{product.category}</small>
                <h3>{product.name}</h3>
                <p>{product.description}</p>
                <p className="prices">
                  {Object.entries(product.prices).map(([name, value]) => (
                    <span key={name}>
                      {value} {name}
                    </span>
                  ))}
                </p>
                <button
                  type="button"
                  disabled={!!order || busy || cart[product.id] === 10}
                  onClick={() => change(product.id, 1)}
                >
                  In den Warenkorb +
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section id="checkout" className="checkout">
        <div>
          <p className="eyebrow">02 / CHECKOUT</p>
          <h2>Wallet zu Wallet.</h2>
          <p>
            Ohne Zahlungsdienstleister. Sende ausschließlich im angegebenen
            Netzwerk und übernimm den Betrag exakt.
          </p>
        </div>
        <form onSubmit={submit}>
          {order ? (
            <>
              <p className="eyebrow">
                {order.network} · {order.coin}
              </p>
              <h3>
                {order.paid
                  ? "Zahlung bestätigt ✓"
                  : `${order.amount} ${order.coin}`}
              </h3>
              {!order.paid && (
                <>
                  <p className="wallet">{order.wallet}</p>
                  <div className="actions">
                    <button
                      type="button"
                      onClick={() => copy(order.wallet, "Adresse")}
                    >
                      Adresse kopieren
                    </button>
                    <button
                      type="button"
                      onClick={() => copy(order.amount, "Betrag")}
                    >
                      Betrag kopieren
                    </button>
                  </div>
                  {order.uri && (
                    <p>
                      <a href={order.uri}>In kompatibler Wallet öffnen ↗</a>
                    </p>
                  )}
                  <p>
                    Der Betrag enthält einen kleinen eindeutigen Zuschlag zur
                    Zuordnung. Nutze eine separate Transaktion pro Bestellung.
                  </p>
                  <label>
                    Transaktions-ID / Signatur
                    <input
                      required
                      value={hash}
                      maxLength={100}
                      onChange={(event) => setHash(event.target.value)}
                    />
                  </label>
                  <button className="button" disabled={busy}>
                    {busy ? "Prüfe …" : "Zahlung prüfen"}
                  </button>
                </>
              )}
              <p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (
                      !order.paid &&
                      !window.confirm(
                        "Diese Bestellung lokal verlassen? Eine bereits gesendete Zahlung wird dadurch nicht rückgängig gemacht.",
                      )
                    )
                      return;
                    localStorage.removeItem("freetime-order");
                    setOrder(null);
                    setHash("");
                    setError("");
                    setCopied("");
                  }}
                >
                  Neue Bestellung
                </button>
              </p>
            </>
          ) : (
            <>
              <h3>Dein Warenkorb</h3>
              {!items.length && <p>Noch leer.</p>}
              {items.map(({ id, quantity }) => (
                <div className="cart-row" key={id}>
                  <span>
                    {products.find((p) => p.id === id).name} × {quantity}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`${products.find((p) => p.id === id).name} entfernen`}
                    onClick={() => change(id, -1)}
                  >
                    −
                  </button>
                </div>
              ))}
              {coins?.length > 0 ? (
                <label>
                  Währung
                  <select
                    disabled={busy}
                    value={coin}
                    onChange={(event) => setCoin(event.target.value)}
                  >
                    {coins.map((key) => (
                      <option key={key}>{key}</option>
                    ))}
                  </select>
                </label>
              ) : (
                <p>
                  {coins
                    ? "Keine Zahlungsnetzwerke eingerichtet."
                    : "Zahlungsoptionen werden geladen …"}
                </p>
              )}
              <button
                className="button"
                disabled={busy || !items.length || !coin}
              >
                {busy ? "Erstelle …" : "Zahlungsdaten erstellen"}
              </button>
            </>
          )}
          <p role="status">{copied}</p>
          {error && <p role="alert">{error}</p>}
        </form>
      </section>
      <footer>
        ✳ FREETIME SUPPLY <span>SOLANA · ETHEREUM · POLYGON</span>
      </footer>
    </main>
  );
}
