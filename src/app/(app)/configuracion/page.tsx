import { obtenerContexto } from "@/lib/sesion";
import { createClient } from "@/lib/supabase/server";
import { FormularioConfig } from "./formulario";

export default async function Configuracion() {
  const { organizacion, rol, usuario } = await obtenerContexto();
  const supabase = await createClient();
  const { data: miembros } = await supabase
    .from("miembros")
    .select("usuario_id, rol, creado_en")
    .eq("organizacion_id", organizacion.id)
    .order("creado_en");

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <h1 className="font-titulo text-3xl font-semibold">Configuración</h1>
      <section className="flex flex-col gap-4 rounded-xl border border-linea bg-white p-6">
        <h2 className="text-lg font-semibold">Datos de la explotación</h2>
        <FormularioConfig nombre={organizacion.nombre} nif={organizacion.nif} editable={rol === "administrador"} />
      </section>
      <section className="flex flex-col gap-3 rounded-xl border border-linea bg-white p-6">
        <h2 className="text-lg font-semibold">Usuarios</h2>
        <ul className="divide-y divide-linea text-sm">
          {(miembros ?? []).map((m) => (
            <li key={m.usuario_id} className="flex justify-between py-3">
              <span>{m.usuario_id === usuario.id ? `${usuario.email} (tú)` : m.usuario_id.slice(0, 8)}</span>
              <span className="capitalize text-gris">{m.rol}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-gris">Las invitaciones a encargados y trabajadores llegarán en una próxima fase.</p>
      </section>
    </div>
  );
}
