"use client";
import { useEffect, useRef, useState } from "react";
import { tokenSesion } from "@/lib/documentos";
import { formatNumero } from "@/lib/format";
import type { Confianza, ResultadoOcr } from "@/lib/ocr/types";

const MAX_MB = 15;

export function Indicador({ c }: { c: Confianza | "no-encontrado" }) {
  const t = { alta: "Leído con seguridad", media: "Revisar", baja: "Dudoso", "no-encontrado": "No encontrado" }[c];
  return <span className={`ind ind-${c}`} title={t}>{t}</span>;
}

type Props = {
  /** Se llama cuando el usuario decide usar los datos leídos */
  onAplicar: (r: ResultadoOcr, archivo: File) => void;
  /** Comprueba si el documento ya está registrado */
  comprobarDuplicado?: (r: ResultadoOcr) => string | null;
};

/**
 * Escanea una foto o PDF: lo envía al servidor (Tesseract), muestra lo leído con indicadores de fiabilidad
 * y deja que el usuario decida si lo usa. No guarda nada por sí mismo.
 */
export default function OcrScanner({ onAplicar, comprobarDuplicado }: Props) {
  const camara = useRef<HTMLInputElement>(null);
  const galeria = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [res, setRes] = useState<ResultadoOcr | null>(null);
  const [duplicado, setDuplicado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aplicado, setAplicado] = useState(false);

  useEffect(() => {
    if (!leyendo) return;
    const t = setInterval(() => setSegundos((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [leyendo]);
  useEffect(() => () => abort.current?.abort(), []);

  async function leer(f: File) {
    setError(null);
    setRes(null);
    setDuplicado(null);
    setAplicado(false);
    if (f.size > MAX_MB * 1024 * 1024) {
      setError(`El archivo pesa más de ${MAX_MB} MB.`);
      return;
    }
    setArchivo(f);
    setPreview(f.type.startsWith("image/") ? URL.createObjectURL(f) : null);
    setLeyendo(true);
    setSegundos(0);
    abort.current = new AbortController();
    try {
      const fd = new FormData();
      fd.append("archivo", f);
      const token = await tokenSesion();
      const r = await fetch("/api/ocr", {
        method: "POST",
        body: fd,
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        signal: abort.current.signal,
      });
      const data = await r.json().catch(() => ({ error: "Respuesta no válida del servidor." }));
      if (!r.ok) throw new Error(data.error || "No se ha podido leer el documento.");
      const resultado = data as ResultadoOcr;
      setRes(resultado);
      setDuplicado(comprobarDuplicado?.(resultado) ?? null);
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError((e as Error).message);
    } finally {
      setLeyendo(false);
    }
  }

  function elegir(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) leer(f);
    e.target.value = "";
  }

  const i = res?.importes;
  const filas: [string, string | number | null, Confianza, boolean?][] = res
    ? [
        ["Proveedor", res.proveedor.nombre.valor, res.proveedor.nombre.confianza],
        ["CIF/NIF", res.proveedor.cif.valor, res.proveedor.cif.confianza],
        ["Dirección", res.proveedor.direccion.valor, res.proveedor.direccion.confianza],
        ["Tipo", res.documento.tipo.valor, res.documento.tipo.confianza],
        ["Número", res.documento.numero.valor, res.documento.numero.confianza],
        ["Fecha", res.documento.fecha.valor?.split("-").reverse().join("/") ?? null, res.documento.fecha.confianza],
        ["Concepto", res.documento.concepto.valor, res.documento.concepto.confianza],
        ["Base imponible", i!.base.valor, i!.base.confianza, true],
        ["IVA", i!.ivaPct.valor !== null ? `${i!.ivaPct.valor} %` : null, i!.ivaPct.confianza],
        ["Cuota IVA", i!.cuotaIva.valor, i!.cuotaIva.confianza, true],
        ["Descuentos", i!.descuentos.valor, i!.descuentos.confianza, true],
        ["Importe total", i!.total.valor, i!.total.confianza, true],
      ]
    : [];

  return (
    <div className="ocr">
      <div className="fila">
        <button type="button" className="btn btn-acento btn-sm" onClick={() => camara.current?.click()} disabled={leyendo}>📷 Hacer foto</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => galeria.current?.click()} disabled={leyendo}>🖼️ Galería o PDF</button>
        <span className="ocr-ayuda">Lee el documento y rellena el formulario. Tú revisas antes de guardar.</span>
      </div>
      <input ref={camara} type="file" accept="image/*" capture="environment" hidden onChange={elegir} />
      <input ref={galeria} type="file" accept="image/jpeg,image/png,image/webp,image/tiff,application/pdf" hidden onChange={elegir} />

      {archivo && (
        <div className="fila" style={{ alignItems: "flex-start" }}>
          {preview ? <img src={preview} alt="Documento" /> : <span className="chip">📄 {archivo.name}</span>}
          {leyendo && (
            <div style={{ display: "grid", gap: 6, flex: 1, minWidth: 160 }}>
              <span style={{ fontSize: 13 }}>Leyendo el documento… {segundos > 0 && `${segundos} s`}</span>
              <div className="barra"><div className="barra-indet" /></div>
              <button type="button" className="btn btn-ghost btn-sm" style={{ justifySelf: "start" }} onClick={() => abort.current?.abort()}>Cancelar</button>
            </div>
          )}
        </div>
      )}
      {error && <span className="error">{error}</span>}

      {res && (
        <div className="ocr-res">
          <div className="fila" style={{ justifyContent: "space-between" }}>
            <b>{res.legible ? "Datos leídos" : "Documento ilegible"}</b>
            <span className="ocr-ayuda">
              {res.paginas} pág. · lectura {res.confianzaOcr}% · {(res.duracionMs / 1000).toFixed(1)} s
              {res.rotaciones.some((r) => r !== 0) && ` · enderezado ${res.rotaciones.map((r) => `${r}°`).join("/")}`}
            </span>
          </div>
          {duplicado && <div className="aviso aviso-rojo">⚠️ Posible duplicado: {duplicado}</div>}
          {res.avisos.length > 0 && (
            <ul className="ocr-avisos">
              {res.avisos.map((a) => <li key={a}>{a}</li>)}
            </ul>
          )}
          {res.legible && (
            <>
              <table className="ocr-tabla">
                <tbody>
                  {filas.map(([k, v, c, dinero]) => (
                    <tr key={k}>
                      <td>{k}</td>
                      <td>{v === null ? <span style={{ color: "var(--suave)" }}>—</span> : dinero ? formatNumero(Number(v), true) : String(v)}</td>
                      <td><Indicador c={v === null ? "no-encontrado" : c} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {res.lineas.length > 0 && (
                <details>
                  <summary>{res.lineas.length} línea{res.lineas.length > 1 ? "s" : ""} de producto</summary>
                  <div className="tabla-wrap">
                    <table className="ocr-tabla">
                      <thead><tr><th>Descripción</th><th>Cant.</th><th>Ud.</th><th>Precio</th><th>Importe</th><th /></tr></thead>
                      <tbody>
                        {res.lineas.map((l, n) => (
                          <tr key={n}>
                            <td>{l.descripcion}</td>
                            <td>{l.cantidad ?? "—"}</td>
                            <td>{l.unidad ?? "—"}</td>
                            <td>{l.precioUnitario !== null ? formatNumero(l.precioUnitario, true) : "—"}</td>
                            <td>{l.importe !== null ? formatNumero(l.importe, true) : "—"}</td>
                            <td><Indicador c={l.confianza} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              )}
            </>
          )}
          <details>
            <summary>Ver texto leído</summary>
            <pre className="ocr-texto">{res.texto || "(sin texto)"}</pre>
          </details>
          <div className="acciones">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setRes(null); setArchivo(null); setPreview(null); }}>Descartar</button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!res.legible || aplicado}
              onClick={() => { onAplicar(res, archivo!); setAplicado(true); }}
            >
              {aplicado ? "✓ Datos pasados al formulario" : "Usar estos datos"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
