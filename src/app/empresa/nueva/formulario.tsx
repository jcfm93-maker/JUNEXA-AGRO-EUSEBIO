"use client";

import { useActionState } from "react";
import { Aviso, Boton, Campo } from "@/components/campo";
import { crearEmpresa, type EstadoEmpresa } from "./actions";

export function FormularioEmpresa() {
  const [estado, enviar, pendiente] = useActionState<EstadoEmpresa, FormData>(crearEmpresa, {});
  return (
    <form action={enviar} className="flex flex-col gap-4">
      <Campo etiqueta="Nombre de la explotación" name="nombre" placeholder="Agro Eusebio" required />
      <Campo etiqueta="NIF (opcional)" name="nif" />
      <Aviso mensaje={estado.error} />
      <Boton pendiente={pendiente}>Crear explotación</Boton>
    </form>
  );
}
