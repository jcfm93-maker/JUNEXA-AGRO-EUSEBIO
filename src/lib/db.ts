"use client";
import { DEMO_MODE } from "./config";
import { getSupabase } from "./supabase";

export type Row = { id: string; created_at?: string; [key: string]: unknown };

const LS_PREFIX = "junexa-db-";

function lsRead(table: string): Row[] {
  try {
    return JSON.parse(localStorage.getItem(LS_PREFIX + table) || "[]");
  } catch {
    return [];
  }
}
function lsWrite(table: string, rows: Row[]) {
  localStorage.setItem(LS_PREFIX + table, JSON.stringify(rows));
}
function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/** Capa de datos mínima: Supabase si está configurado, si no localStorage. */
export const db = {
  async list(table: string, filter?: Record<string, unknown>): Promise<Row[]> {
    if (DEMO_MODE) {
      let rows = lsRead(table);
      if (filter) rows = rows.filter((r) => Object.entries(filter).every(([k, v]) => r[k] === v));
      return rows.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    }
    let q = getSupabase()!.from(table).select("*").order("created_at", { ascending: false });
    if (filter) for (const [k, v] of Object.entries(filter)) q = q.eq(k, v as string);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return (data as Row[]) || [];
  },

  async insert(table: string, values: Record<string, unknown>): Promise<Row> {
    if (DEMO_MODE) {
      const row: Row = { ...values, id: newId(), created_at: new Date().toISOString() };
      lsWrite(table, [row, ...lsRead(table)]);
      return row;
    }
    const { data, error } = await getSupabase()!.from(table).insert(values).select().single();
    if (error) throw new Error(error.message);
    return data as Row;
  },

  async update(table: string, id: string, values: Record<string, unknown>): Promise<void> {
    if (DEMO_MODE) {
      lsWrite(table, lsRead(table).map((r) => (r.id === id ? { ...r, ...values } : r)));
      return;
    }
    const { error } = await getSupabase()!.from(table).update(values).eq("id", id);
    if (error) throw new Error(error.message);
  },

  async remove(table: string, id: string): Promise<void> {
    if (DEMO_MODE) {
      lsWrite(table, lsRead(table).filter((r) => r.id !== id));
      return;
    }
    const { error } = await getSupabase()!.from(table).delete().eq("id", id);
    if (error) throw new Error(error.message);
  },
};
