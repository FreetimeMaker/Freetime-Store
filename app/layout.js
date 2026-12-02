import "./globals.css";

export const metadata = {
  title: "Freetime Supply",
  description: "Alltagsausrüstung, direkt mit deiner Crypto-Wallet bezahlt.",
};

export default function Layout({ children }) {
  return (
    <html lang="de">
      <body>{children}</body>
    </html>
  );
}
