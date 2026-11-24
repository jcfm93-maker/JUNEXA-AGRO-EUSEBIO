import { notFound } from "next/navigation";
import { obtenerContexto } from "@/lib/sesion";
import { createClient } from "@/lib/supabase/server";

const OPERACIONES: Record<string, string> = {
  crear: "Alta",
  modificar: "Modificación",
  archivar: "Archivado",
  restaurar: "Restauración",
  eliminar: "Eliminación",
};

const TABLAS: Record<string, string> = {
  organizaciones: "Empresa",
  miembros: "Usuarios",
};

type Fila = {
  id: number;
  ocurrido_en: string;
  usuario_id: string | null;
  tabla: string;
  registro_id: string | null;
  operacion: string;
  datos_antes: Record<string, unknown> | null;
  datos_despues: Record<string, unknown> | null;
};

const IGNORAR = new Set(["actualizado_en", "creado_en"]);

function cambios(f: Fila) {
  if (f.operacion !== "modificar" || !f.datos_antes || !f.datos_despues) return [];
  return Object.keys(f.datos_despues)
    .filter((k) => !IGNORAR.has(k) && JSON.stringify(f.datos_antes![k]) !== JSON.stringify(f.datos_despues![k]))
    .map((k) => ({ campo: k, antes: f.datos_antes![k], despues: f.datos_despues![k] }));
}

const texto = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v));

export default async function Historico() {
  const { organizacion, rol, usuario } = await obtenerContexto();
  if (rol !== "administrador") notFound();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("auditoria")
    .select("id, ocurrido_en, usuario_id, tabla, registro_id, operacion, datos_antes, datos_despues")
    .eq("organizacion_id", organizacion.id)
    .order("ocurrido_en", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  const filas = (data ?? []) as Fila[];

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <div>
        <h1 className="font-titulo text-3xl font-semibold">Histórico de operaciones</h1>
        <p className="mt-1 text-sm text-gris">Cada alta, cambio y archivado queda registrado. No se puede modificar.</p>
      </div>
      <div className="overflow-x-auto rounded-xl border border-linea bg-white">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="text-left text-xs text-gris">
            <tr>
              <th className="border-b border-linea px-4 py-3 font-semibold">Fecha</th>
              <th className="border-b border-linea px-4 py-3 font-semibold">Usuario</th>
              <th className="border-b border-linea px-4 py-3 font-semibold">Operación</th>
              <th className="border-b border-linea px-4 py-3 font-semibold">Registro</th>
              <th className="border-b border-linea px-4 py-3 font-semibold">Cambios</th>
            </tr>
          </thead>
          <tbody>
            {filas.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-gris">Todavía no hay operaciones.</td>
              </tr>
            )}
            {filas.map((f) => (
              <tr key={f.id} className="align-top">
                <td className="border-b border-linea/60 px-4 py-3 whitespace-nowrap">
                  {new Date(f.ocurrido_en).toLocaleString("es-ES", { timeZone: "Europe/Madrid" })}
                </td>
                <td className="border-b border-linea/60 px-4 py-3">
                  {f.usuario_id === usuario.id ? "Tú" : f.usuario_id ? f.usuario_id.slice(0, 8) : "Sistema"}
                </td>
                <td className="border-b border-linea/60 px-4 py-3">{OPERACIONES[f.operacion] ?? f.operacion}</td>
                <td className="border-b border-linea/60 px-4 py-3">{TABLAS[f.tabla] ?? f.tabla}</td>
                <td className="border-b border-linea/60 px-4 py-3">
                  {cambios(f).map((c) => (
                    <div key={c.campo}>
                      <span className="font-medium">{c.campo}</span>: {texto(c.antes)} → {texto(c.despues)}
                    </div>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
