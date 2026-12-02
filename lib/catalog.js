export const products = [
  {
    id: "tee",
    name: "Offline Tee",
    category: "01 / APPAREL",
    icon: "◒",
    color: "violet",
    description: "Schweres Baumwollshirt für Tage ohne Bildschirm.",
    prices: { SOL: "0.25", ETH: "0.01", POL: "100" },
  },
  {
    id: "bag",
    name: "Daypack",
    category: "02 / CARRY",
    icon: "◈",
    color: "lime",
    description: "Kompakter Rucksack für spontane Umwege.",
    prices: { SOL: "0.45", ETH: "0.018", POL: "180" },
  },
  {
    id: "cap",
    name: "After Hours Cap",
    category: "03 / APPAREL",
    icon: "◓",
    color: "peach",
    description: "Verstellbare Cap mit tiefem Profil.",
    prices: { SOL: "0.15", ETH: "0.006", POL: "60" },
  },
];
export const currencies = { SOL: 9, ETH: 18, POL: 18 };

export function formatAmount(amount, decimals) {
  const digits = amount.toString().padStart(decimals + 1, "0");
  const fraction = digits.slice(-decimals).replace(/0+$/, "");
  return digits.slice(0, -decimals) + (fraction ? `.${fraction}` : "");
}
