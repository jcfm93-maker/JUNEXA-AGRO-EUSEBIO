"use client";

import { useActionState } from "react";
import { Aviso, Boton, Campo } from "@/components/campo";
import { guardarEmpresa, type EstadoConfig } from "./actions";

export function FormularioConfig({ nombre, nif, editable }: { nombre: string; nif: string | null; editable: boolean }) {
  const [estado, enviar, pendiente] = useActionState<EstadoConfig, FormData>(guardarEmpresa, {});
  return (
    <form action={enviar} className="flex max-w-md flex-col gap-4">
      <Campo etiqueta="Nombre de la explotación" name="nombre" defaultValue={nombre} disabled={!editable} required />
      <Campo etiqueta="NIF" name="nif" defaultValue={nif ?? ""} disabled={!editable} />
      <Aviso mensaje={estado.error} />
      <Aviso mensaje={estado.mensaje} tipo="ok" />
      {editable && <Boton pendiente={pendiente}>Guardar</Boton>}
    </form>
  );
}
