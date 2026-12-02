export function formatNumero(n: number, money = false) {
  return money
    ? n.toLocaleString("es-ES", { style: "currency", currency: "EUR" })
    : n.toLocaleString("es-ES", { maximumFractionDigits: 2 });
}

export function formatFecha(iso: unknown) {
  if (typeof iso !== "string" || !iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return d && m && y ? `${d}/${m}/${y}` : iso;
}

export function formatHa(ha: number) {
  return `${ha.toLocaleString("es-ES", { maximumFractionDigits: 4 })} ha`;
}
