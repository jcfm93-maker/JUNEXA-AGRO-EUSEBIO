"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { db, type Row } from "@/lib/db";
import { formatFecha, formatNumero } from "@/lib/format";
import type { Field, ModuleDef } from "@/lib/modules";
import { enlaceDocumento, guardarDocumentoOriginal } from "@/lib/documentos";
import { buscarDuplicado } from "@/lib/ocr/duplicados";
import { camposDocumento, valorOcr, type ValorMapeado } from "@/lib/ocr/mapear";
import type { LineaProducto, ResultadoOcr } from "@/lib/ocr/types";
import OcrScanner, { Indicador } from "./OcrScanner";

type Opcion = { id: string; nombre: string; parcela_id?: string };

function hoy() {
  return new Date().toISOString().slice(0, 10);
}

export default function ModuleCrud({ mod }: { mod: ModuleDef }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editando, setEditando] = useState<Record<string, unknown> | null>(null);
  const [parcelas, setParcelas] = useState<Opcion[]>([]);
  const [sectores, setSectores] = useState<Opcion[]>([]);
  const [buscar, setBuscar] = useState("");
  const [confOcr, setConfOcr] = useState<Record<string, ValorMapeado["confianza"]>>({});
  const [archivoOcr, setArchivoOcr] = useState<File | null>(null);
  const [avisoDup, setAvisoDup] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setRows(await db.list(mod.table));
      const ps = await db.list("parcelas");
      const ss = await db.list("sectores");
      setParcelas(ps.map((p) => ({ id: p.id, nombre: String(p.nombre) })));
      setSectores(
        ss.map((s) => {
          const p = ps.find((x) => x.id === s.parcela_id);
          return { id: s.id, nombre: `${p ? p.nombre + " · " : ""}${s.nombre}${s.cultivo ? " (" + s.cultivo + ")" : ""}`, parcela_id: String(s.parcela_id) };
        }),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setCargando(false);
    }
  }, [mod.table]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const columnas = mod.fields.filter((f) => f.list);
  const filtradas = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => mod.fields.some((f) => String(r[f.name] ?? "").toLowerCase().includes(q)));
  }, [rows, buscar, mod.fields]);
  const total = mod.totalField ? filtradas.reduce((s, r) => s + (Number(r[mod.totalField!]) || 0), 0) : null;
  const totalEsDinero = mod.fields.find((f) => f.name === mod.totalField)?.type === "money";

  function abrir(vals: Record<string, unknown>) {
    setConfOcr({});
    setArchivoOcr(null);
    setAvisoDup(null);
    setEditando(vals);
  }

  function nuevo() {
    const vals: Record<string, unknown> = {};
    for (const f of mod.fields) {
      if (f.type === "date") vals[f.name] = hoy();
      if (f.type === "select" && f.required) vals[f.name] = f.options?.[0];
    }
    abrir(vals);
  }

  const dup = mod.duplicados;
  function datosComparables(v: Record<string, unknown>, hash?: string | null) {
    if (!dup) return null;
    return { hash: hash ?? (v.documento_hash as string | undefined), proveedor: v[dup.proveedor], cif: dup.cif ? v[dup.cif] : undefined, numero: dup.numero ? v[dup.numero] : undefined, fecha: v.fecha, importe: dup.importe ? v[dup.importe] : undefined };
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!editando || guardando) return;
    // Aviso de posible duplicado: hay que pulsar «Guardar igualmente»
    const datos = datosComparables(editando);
    if (dup && datos && !avisoDup) {
      const d = buscarDuplicado(rows, datos, dup, editando.id as string | undefined);
      if (d) {
        setAvisoDup(d);
        return;
      }
    }
    setGuardando(true);
    try {
      if (archivoOcr && editando.documento_hash && !editando.documento_ruta) {
        const ruta = await guardarDocumentoOriginal(archivoOcr, String(editando.documento_hash));
        if (ruta) editando.documento_ruta = ruta;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setGuardando(false);
      return;
    }
    const { id, created_at, user_id, ...vals } = editando as Row;
    void created_at; void user_id;
    for (const f of mod.fields) {
      if ((f.type === "number" || f.type === "money") && vals[f.name] !== undefined && vals[f.name] !== "") vals[f.name] = Number(vals[f.name]);
      if (vals[f.name] === "") vals[f.name] = null;
    }
    try {
      if (id) await db.update(mod.table, id, vals);
      else await db.insert(mod.table, vals);
      setEditando(null);
      cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setGuardando(false);
    }
  }

  async function borrar() {
    const id = editando?.id as string | undefined;
    if (!id) return;
    await db.remove(mod.table, id);
    setEditando(null);
    cargar();
  }

  /** Pasa al formulario lo leído por el OCR (solo lo encontrado) y marca la fiabilidad de cada campo. */
  function aplicarOcr(r: ResultadoOcr, archivo: File) {
    const conf: Record<string, ValorMapeado["confianza"]> = {};
    setEditando((prev) => {
      const next: Record<string, unknown> = { ...(prev || {}), ...camposDocumento(r), documento_ruta: null };
      for (const f of mod.fields) {
        if (!f.ocr) continue;
        const v = valorOcr(r, f.ocr);
        conf[f.name] = v.confianza;
        if (v.valor === null) continue;
        if (f.type === "select" && !f.options?.includes(String(v.valor))) continue;
        next[f.name] = v.valor;
      }
      return next;
    });
    setConfOcr(conf);
    setArchivoOcr(archivo);
    setAvisoDup(null);
  }

  function comprobarDuplicadoOcr(r: ResultadoOcr) {
    if (!dup) return null;
    const v: Record<string, unknown> = { fecha: r.documento.fecha.valor };
    for (const f of mod.fields) if (f.ocr) v[f.name] = valorOcr(r, f.ocr).valor;
    return buscarDuplicado(rows, datosComparables(v, r.hash)!, dup);
  }

  // Comprobación de importes del formulario (base + IVA − descuentos = total)
  const descuadre = (() => {
    if (!editando) return null;
    const b = Number(editando.base_imponible), c = Number(editando.cuota_iva), t = Number(editando.importe), d = Number(editando.descuentos) || 0;
    if (!editando.base_imponible || editando.cuota_iva === undefined || editando.cuota_iva === "" || editando.cuota_iva === null || !editando.importe) return null;
    const esperado = Math.round((b + c - d) * 100) / 100;
    if (Math.abs(esperado - t) <= 0.02 || Math.abs(b + c - t) <= 0.02) return null;
    return `Base + IVA${d ? " − descuentos" : ""} = ${formatNumero(esperado, true)}, pero el total es ${formatNumero(t, true)}.`;
  })();

  function mostrar(f: Field, v: unknown) {
    if (v === null || v === undefined || v === "") return "—";
    if (f.type === "date") return formatFecha(v);
    if (f.type === "money") return formatNumero(Number(v), true);
    if (f.type === "number") return formatNumero(Number(v));
    if (f.type === "sector") return sectores.find((s) => s.id === v)?.nombre ?? "—";
    if (f.type === "parcela") return parcelas.find((s) => s.id === v)?.nombre ?? "—";
    return String(v);
  }

  function input(f: Field) {
    const v = (editando?.[f.name] ?? "") as string;
    const set = (val: unknown) => {
      setEditando((p) => ({ ...(p || {}), [f.name]: val }));
      // al corregir a mano, el campo deja de marcarse como dudoso
      if (confOcr[f.name]) setConfOcr(({ [f.name]: _q, ...resto }) => resto);
      if (avisoDup) setAvisoDup(null);
    };
    const common = { id: f.name, required: f.required, value: v, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => set(e.target.value) };
    switch (f.type) {
      case "textarea":
        return <textarea {...common} />;
      case "select":
        return (
          <select {...common}>
            {!f.required && <option value="">—</option>}
            {f.options?.map((o) => <option key={o}>{o}</option>)}
          </select>
        );
      case "parcela":
      case "sector": {
        let ops = f.type === "parcela" ? parcelas : sectores;
        if (f.type === "sector" && editando?.parcela_id) ops = ops.filter((s) => s.parcela_id === editando.parcela_id);
        return (
          <select {...common}>
            <option value="">{ops.length ? "—" : f.type === "sector" ? "Crea sectores en Parcelas" : "Crea parcelas en el mapa"}</option>
            {ops.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
          </select>
        );
      }
      case "number":
      case "money":
        return <input {...common} type="number" step="any" inputMode="decimal" />;
      case "date":
        return <input {...common} type="date" />;
      default:
        return <input {...common} />;
    }
  }

  return (
    <>
      <div className="cabecera">
        <div>
          <h1>{mod.icon} {mod.title}</h1>
          <p>{mod.description}</p>
        </div>
        <div className="acciones">
          <input className="btn-ghost" style={{ borderRadius: 10, padding: "9px 12px", border: "1px solid var(--borde)" }} placeholder="Buscar…" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
          <button className="btn" onClick={nuevo}>+ Añadir {mod.singular}</button>
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      <div className="tarjeta">
        {cargando ? (
          <div className="vacio">Cargando…</div>
        ) : filtradas.length === 0 ? (
          <div className="vacio">Aún no hay {mod.title.toLowerCase()}. Pulsa «Añadir {mod.singular}» para empezar.</div>
        ) : (
          <div className="tabla-wrap">
            <table className="tabla">
              <thead>
                <tr>{columnas.map((c) => <th key={c.name} className={c.type === "number" || c.type === "money" ? "num" : ""}>{c.label}</th>)}</tr>
              </thead>
              <tbody>
                {filtradas.map((r) => (
                  <tr key={r.id} onClick={() => abrir({ ...r })}>
                    {columnas.map((c) => {
                      const bajo = mod.slug === "stock" && c.name === "cantidad" && r.minimo != null && Number(r.cantidad) < Number(r.minimo);
                      return (
                        <td key={c.name} className={c.type === "number" || c.type === "money" ? "num" : ""}>
                          {bajo ? <span className="chip bajo">{mostrar(c, r[c.name])} · bajo mínimo</span> : mostrar(c, r[c.name])}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {total !== null && filtradas.length > 0 && (
          <div className="total"><span>Total</span><span>{formatNumero(total, totalEsDinero)}</span></div>
        )}
      </div>

      {editando && (
        <div className="overlay" onClick={() => setEditando(null)}>
          <form className="tarjeta modal" onClick={(e) => e.stopPropagation()} onSubmit={guardar}>
            <h2>{editando.id ? `Editar ${mod.singular}` : `Nuevo ${mod.singular}`}</h2>
            {mod.ocr && !editando.id && <OcrScanner onAplicar={aplicarOcr} comprobarDuplicado={comprobarDuplicadoOcr} />}
            {Boolean(editando.documento_nombre) && <DocumentoAdjunto v={editando} />}
            <div className="form-grid">
              {mod.fields.map((f) => (
                <div key={f.name} className={`campo ${f.type === "textarea" ? "ancho" : ""} ${confOcr[f.name] ? "campo-" + confOcr[f.name] : ""}`}>
                  <label htmlFor={f.name}>
                    {f.label}{f.required ? " *" : ""} {confOcr[f.name] && <Indicador c={confOcr[f.name]} />}
                  </label>
                  {input(f)}
                </div>
              ))}
            </div>
            {Array.isArray(editando.lineas) && (editando.lineas as LineaProducto[]).length > 0 && (
              <details className="ancho">
                <summary>{(editando.lineas as LineaProducto[]).length} líneas de producto del documento</summary>
                <div className="tabla-wrap">
                  <table className="ocr-tabla">
                    <thead><tr><th>Descripción</th><th>Cant.</th><th>Ud.</th><th>Precio</th><th>Importe</th></tr></thead>
                    <tbody>
                      {(editando.lineas as LineaProducto[]).map((l, n) => (
                        <tr key={n}><td>{l.descripcion}</td><td>{l.cantidad ?? "—"}</td><td>{l.unidad ?? "—"}</td><td>{l.precioUnitario ?? "—"}</td><td>{l.importe ?? "—"}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            )}
            {descuadre && <div className="aviso">⚠️ Los importes no cuadran: {descuadre}</div>}
            {avisoDup && <div className="aviso aviso-rojo">⚠️ Posible duplicado: {avisoDup} Si no lo es, pulsa «Guardar igualmente».</div>}
            <div className="acciones">
              {Boolean(editando.id) && <button type="button" className="btn btn-peligro" onClick={borrar} style={{ marginRight: "auto" }}>Eliminar</button>}
              <button type="button" className="btn btn-ghost" onClick={() => setEditando(null)}>Cancelar</button>
              <button className="btn" disabled={guardando}>{guardando ? "Guardando…" : avisoDup ? "Guardar igualmente" : "Guardar"}</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

/** Muestra el documento original enlazado al registro. */
function DocumentoAdjunto({ v }: { v: Record<string, unknown> }) {
  const [abriendo, setAbriendo] = useState(false);
  const ruta = v.documento_ruta as string | null | undefined;
  return (
    <div className="chip" style={{ display: "flex", gap: 8, alignItems: "center", padding: "6px 10px", borderRadius: 10, flexWrap: "wrap" }}>
      📎 {String(v.documento_nombre)}
      {v.documento_paginas ? ` · ${v.documento_paginas} pág.` : ""}
      {ruta ? (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={abriendo}
          onClick={async () => {
            setAbriendo(true);
            const url = await enlaceDocumento(ruta);
            setAbriendo(false);
            if (url) window.open(url, "_blank", "noopener");
          }}
        >
          Ver original
        </button>
      ) : (
        <span style={{ fontWeight: 400 }}>{v.id ? "(original no guardado en modo demo)" : "(se enlazará al guardar)"}</span>
      )}
    </div>
  );
}
