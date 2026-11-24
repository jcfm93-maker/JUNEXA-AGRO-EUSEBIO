export const ha = (n: number | string | null | undefined) =>
  Number(n ?? 0).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const euros = (n: number | string | null | undefined) =>
  Number(n ?? 0).toLocaleString("es-ES", { style: "currency", currency: "EUR" });

export const fecha = (d: string | null | undefined) =>
  d ? new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString("es-ES") : "—";

export const numES = (n: number | string | null | undefined) =>
  n === null || n === undefined || n === "" ? "" : String(n).replace(".", ",");

export function hoyISO() {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
}

export function diasHasta(d: string) {
  const a = new Date(`${hoyISO()}T00:00:00Z`).getTime();
  const b = new Date(`${d.slice(0, 10)}T00:00:00Z`).getTime();
  return Math.round((b - a) / 864e5);
}

export type Vencimiento = { texto: string; clase: "" | "ok" | "warn" | "bad"; dias: number };

export function vencimiento(d: string | null): Vencimiento {
  if (!d) return { texto: "Sin dato", clase: "", dias: 9999 };
  const n = diasHasta(d);
  if (n < 0) return { texto: `Vencida hace ${-n} ${-n === 1 ? "día" : "días"}`, clase: "bad", dias: n };
  if (n <= 30) return { texto: n === 0 ? "Vence hoy" : `Vence en ${n} ${n === 1 ? "día" : "días"}`, clase: "warn", dias: n };
  return { texto: fecha(d), clase: "ok", dias: n };
}

// "1 parcela", "3 parcelas"
export const plural = (n: number, uno: string, varios: string) => `${n.toLocaleString("es-ES")} ${n === 1 ? uno : varios}`;
