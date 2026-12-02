# Freetime Supply

Deutschsprachiger Next.js-Demoshop für direkte Zahlungen an Händler-Wallets. Unterstützt native SOL (Solana Kit), ETH (Ethereum) und POL (Polygon PoS, beide mit viem). Keine Verwahrung, keine privaten Schlüssel im Shop, keine Token-Transfers.

## Lokal starten

Node.js ≥ 22.13 wird benötigt.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Trage in `.env.local` pro gewünschtem Coin eine **öffentliche Händler-Empfangsadresse** und einen RPC-Endpunkt ein. Ohne Konfiguration ist nur der Katalog verfügbar. Öffne anschließend `http://localhost:3000`.

| Coin | Standard (`testnet`) | `mainnet`        |
| ---- | -------------------- | ---------------- |
| SOL  | Solana Devnet        | Solana Mainnet   |
| ETH  | Sepolia              | Ethereum Mainnet |
| POL  | Polygon Amoy         | Polygon PoS      |

## Zahlung testen

1. Artikel in den Warenkorb legen, Währung auswählen und Zahlungsdaten erstellen.
2. Mit einer separaten Test-Wallet den exakten Betrag als einfache native Überweisung an die angezeigte Adresse senden. Das angezeigte Netzwerk muss in der Wallet aktiv sein. Nicht von einer Börse senden.
3. Transaktionshash bzw. Solana-Signatur einfügen und **Zahlung prüfen** auswählen. Falls die Transaktion noch nicht finalisiert ist, später erneut prüfen.

Der Server berechnet Festpreise aus `lib/catalog.js`, ergänzt einen eindeutigen Betragssuffix und speichert Bestellungen in SQLite. Er prüft Netzwerk, Finalität, Erfolg, Empfänger, exakten Betrag und Zeitpunkt. Jede Transaktion kann auf einem Netzwerk nur einmal zugeordnet werden. Wallet-Links hängen von der Wallet ab; für Solana Devnet werden Adresse und Betrag zum manuellen Senden angezeigt.

## Vor dem öffentlichen Betrieb

Dies ist ein MVP, kein versandfertiger Shop. Versanddaten, Lagerbestände, Steuern, Rückerstattungen und Händler-Admin fehlen. Die Preise sind Beispiele ohne Fiat-Kursbindung. Für den Betrieb einen persistenten, beschreibbaren SQLite-Pfad mit Backups, einen vertrauenswürdigen RPC-Anbieter, HTTPS, Rate Limits und Monitoring einrichten. Der SQLite-Checkout ist für einen einzelnen Host gedacht; die Betragssuffixe sind auf 999.999 Rechnungen pro Datenbank begrenzt und dürfen nicht zurückgesetzt werden. Test- und Mainnet separat betreiben und ausstehende Bestellungen vor einem Wechsel der Empfangsadresse abschließen. Private Schlüssel niemals in `.env.local` ablegen.

`npm test` prüft Bestelllogik und die Solana-Zahlungsprüfung mit simuliertem RPC; `npm run build` erstellt den Produktionsbuild.
