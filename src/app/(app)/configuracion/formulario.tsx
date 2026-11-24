"use client";

import { useActionState } from "react";
import { guardarEmpresa, type EstadoConfig } from "./actions";

export function FormularioConfig({ nombre, nif, editable }: { nombre: string; nif: string | null; editable: boolean }) {
  const [estado, enviar, pendiente] = useActionState<EstadoConfig, FormData>(guardarEmpresa, {});
  return (
    <form action={enviar} style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 440 }}>
      <label className="f">
        Nombre de la explotación
        <input name="nombre" defaultValue={nombre} disabled={!editable} required />
      </label>
      <label className="f">
        NIF
        <input name="nif" defaultValue={nif ?? ""} disabled={!editable} />
      </label>
      {estado.error && (
        <p className="msg err" role="alert">
          {estado.error}
        </p>
      )}
      {estado.mensaje && (
        <p className="msg ok" role="status">
          {estado.mensaje}
        </p>
      )}
      {editable && (
        <div>
          <button className="btn primary" disabled={pendiente}>
            {pendiente ? "Guardando…" : "Guardar"}
          </button>
        </div>
      )}
    </form>
  );
}
