"use client";

import { useActionState } from "react";
import { comprobarClave, type EstadoClave } from "./acciones";

export function FormularioClave() {
  const [estado, enviar, pendiente] = useActionState<EstadoClave, FormData>(comprobarClave, {});
  return (
    <form action={enviar} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <label className="f">
        Clave de acceso
        <input name="clave" type="password" autoComplete="current-password" autoFocus required />
      </label>
      {estado.error && (
        <p className="msg err" role="alert">
          {estado.error}
        </p>
      )}
      <button className="btn primary" disabled={pendiente}>
        {pendiente ? "Comprobando…" : "Entrar"}
      </button>
    </form>
  );
}
