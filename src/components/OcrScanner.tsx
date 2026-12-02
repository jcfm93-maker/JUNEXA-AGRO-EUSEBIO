"use client";
import { useRef, useState } from "react";
import { parseOcrText, type OcrFields } from "@/lib/ocr-parse";

/** Escanea una foto de un ticket/albarán con Tesseract (gratis, en el navegador) y devuelve los datos detectados. */
export default function OcrScanner({ onResult }: { onResult: (f: OcrFields) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [estado, setEstado] = useState<string | null>(null);
  const [progreso, setProgreso] = useState(0);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function leer(file: File) {
    setError(null);
    setPreview(URL.createObjectURL(file));
    setEstado("Preparando el lector…");
    setProgreso(0);
    try {
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker("spa", 1, {
        logger: (m: { status: string; progress: number }) => {
          if (m.status === "recognizing text") {
            setEstado("Leyendo el documento…");
            setProgreso(m.progress);
          } else if (m.status.includes("loading")) {
            setEstado("Descargando el idioma español (solo la primera vez)…");
          }
        },
      });
      const { data } = await worker.recognize(file);
      await worker.terminate();
      const campos = parseOcrText(data.text);
      onResult(campos);
      setEstado(campos.texto ? "Listo. Revisa los datos antes de guardar." : "No se ha podido leer texto. Prueba con una foto más nítida.");
      setProgreso(1);
    } catch (e) {
      setEstado(null);
      setError("No se pudo leer la imagen: " + (e instanceof Error ? e.message : String(e)));
    }
  }

  return (
    <div className="ocr">
      <div className="fila">
        <button type="button" className="btn btn-acento btn-sm" onClick={() => input.current?.click()}>
          📷 Escanear documento
        </button>
        <span style={{ fontSize: 13, color: "var(--suave)" }}>Haz una foto y se rellenan fecha, proveedor e importe.</span>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) leer(f);
          e.target.value = "";
        }}
      />
      {preview && <img src={preview} alt="Documento escaneado" />}
      {estado && (
        <>
          <span style={{ fontSize: 13 }}>{estado}</span>
          {progreso < 1 && <div className="barra"><div style={{ width: `${Math.round(progreso * 100)}%` }} /></div>}
        </>
      )}
      {error && <span className="error">{error}</span>}
    </div>
  );
}
