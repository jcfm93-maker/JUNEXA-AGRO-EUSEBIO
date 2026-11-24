"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Aviso, Boton, Campo } from "@/components/campo";
import { entrar, registrarse, type EstadoAcceso } from "./actions";

export function FormularioAcceso({ modo }: { modo: "entrar" | "registro" }) {
  const accion = modo === "entrar" ? entrar : registrarse;
  const [estado, enviar, pendiente] = useActionState<EstadoAcceso, FormData>(accion, {});

  return (
    <form action={enviar} className="flex flex-col gap-4">
      <Campo etiqueta="Correo electrónico" name="email" type="email" autoComplete="email" required />
      <Campo
        etiqueta="Contraseña"
        name="password"
        type="password"
        autoComplete={modo === "entrar" ? "current-password" : "new-password"}
        minLength={modo === "registro" ? 8 : undefined}
        required
      />
      <Aviso mensaje={estado.error} />
      <Aviso mensaje={estado.mensaje} tipo="ok" />
      <Boton pendiente={pendiente}>{modo === "entrar" ? "Entrar" : "Crear cuenta"}</Boton>
      <p className="text-center text-sm text-gris">
        {modo === "entrar" ? (
          <>¿No tienes cuenta? <Link className="font-semibold text-campo" href="/login?modo=registro">Crear cuenta</Link></>
        ) : (
          <>¿Ya tienes cuenta? <Link className="font-semibold text-campo" href="/login">Entrar</Link></>
        )}
      </p>
    </form>
  );
}
