import { notFound } from "next/navigation";
import { FiltroSelect } from "@/components/filtros";
import { obtenerContexto } from "@/lib/sesion";
import { createClient } from "@/lib/supabase/server";

// Depende de la sesión: se renderiza en cada petición.
export const instant = false;

const OPERACIONES: Record<string, [string, string]> = {
  crear: ["Alta", "ok"],
  modificar: ["Modificación", ""],
  archivar: ["Archivado", "warn"],
  restaurar: ["Restauración", ""],
  eliminar: ["Eliminación", "bad"],
};

const TABLAS: Record<string, string> = {
  organizaciones: "Empresa",
  miembros: "Usuario",
  fincas: "Finca",
  parcelas: "Parcela",
  campanas: "Campaña",
  cultivos: "Cultivo",
  vehiculos: "Vehículo",
  mantenimientos: "Mantenimiento",
};

const CAMPOS: Record<string, string> = {
  nombre: "Nombre",
  nif: "NIF",
  rol: "Rol",
  municipio: "Municipio",
  provincia: "Provincia",
  regimen: "Régimen",
  notas: "Observaciones",
  finca_id: "Finca",
  poligono: "Polígono",
  parcela: "Parcela",
  recinto: "Recinto",
  superficie_ha: "Superficie (ha)",
  riego: "Riego",
  inicio: "Inicio",
  fin: "Fin",
  estado: "Estado",
  campana_id: "Campaña",
  parcela_id: "Parcela",
  cultivo: "Cultivo",
  variedad: "Variedad",
  fecha_siembra: "Siembra",
  fecha_cosecha: "Cosecha",
  tipo: "Tipo",
  matricula: "Matrícula",
  marca_modelo: "Marca y modelo",
  anio: "Año",
  contador: "Contador",
  unidad: "Unidad",
  proxima_itv: "Próxima ITV",
  vencimiento_seguro: "Seguro",
  vehiculo_id: "Vehículo",
  fecha: "Fecha",
  descripcion: "Descripción",
  importe: "Importe (€)",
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

const IGNORAR = new Set(["actualizado_en", "creado_en", "archivado_en"]);
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export default async function Historico({ searchParams }: PageProps<"/historico">) {
  const sp = (await searchParams) as Record<string, string | undefined>;
  const { organizacion, rol, usuario } = await obtenerContexto();
  if (rol !== "administrador") notFound();

  const supabase = await createClient();
  let q = supabase
    .from("auditoria")
    .select("id, ocurrido_en, usuario_id, tabla, registro_id, operacion, datos_antes, datos_despues")
    .eq("organizacion_id", organizacion.id)
    .order("ocurrido_en", { ascending: false })
    .limit(300);
  const tabla = sp.tabla && TABLAS[sp.tabla] ? sp.tabla : "";
  if (tabla) q = q.eq("tabla", tabla);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const filas = (data ?? []) as Fila[];

  // Nombres legibles para los ids que aparecen en los cambios.
  const nombres = new Map<string, string>();
  const [{ data: f }, { data: p }, { data: c }, { data: v }] = await Promise.all([
    supabase.from("fincas").select("id, nombre").eq("organizacion_id", organizacion.id),
    supabase.from("parcelas").select("id, nombre").eq("organizacion_id", organizacion.id),
    supabase.from("campanas").select("id, nombre").eq("organizacion_id", organizacion.id),
    supabase.from("vehiculos").select("id, nombre").eq("organizacion_id", organizacion.id),
  ]);
  for (const x of [...(f ?? []), ...(p ?? []), ...(c ?? []), ...(v ?? [])]) nombres.set(x.id, x.nombre);

  const valor = (k: string, x: unknown) => {
    if (x === null || x === undefined || x === "") return "—";
    const s = String(x);
    if (k.endsWith("_id")) return nombres.get(s) ?? s.slice(0, 8);
    if (FECHA.test(s)) return new Date(`${s}T00:00:00`).toLocaleDateString("es-ES");
    if (typeof x === "number") return x.toLocaleString("es-ES");
    return s;
  };

  const describir = (r: Fila) => {
    const d = r.datos_despues ?? r.datos_antes ?? {};
    const partes = [TABLAS[r.tabla] ?? r.tabla];
    if (d.nombre) partes.push(String(d.nombre));
    if (r.tabla === "cultivos") partes.push(`${valor("parcela_id", d.parcela_id)} · ${d.cultivo} ${d.variedad} (${valor("campana_id", d.campana_id)})`);
    if (r.tabla === "mantenimientos") partes.push(`${valor("vehiculo_id", d.vehiculo_id)} · ${d.tipo}`);
    if (r.tabla === "parcelas" && d.finca_id) partes.push(`(${valor("finca_id", d.finca_id)})`);
    return partes.join(" · ");
  };

  const cambios = (r: Fila) => {
    if (r.operacion !== "modificar" || !r.datos_antes || !r.datos_despues) return [];
    return Object.keys(r.datos_despues)
      .filter((k) => !IGNORAR.has(k) && JSON.stringify(r.datos_antes![k]) !== JSON.stringify(r.datos_despues![k]))
      .map((k) => `${CAMPOS[k] ?? k}: ${valor(k, r.datos_antes![k])} → ${valor(k, r.datos_despues![k])}`);
  };

  return (
    <>
      <div className="head">
        <div>
          <h1>Histórico de operaciones</h1>
          <p>Cada alta, cambio y archivado queda registrado y no se puede modificar.</p>
        </div>
      </div>
      <div className="filters">
        <FiltroSelect etiqueta="Tipo de registro" clave="tabla" params={sp} valor={tabla} opciones={[["", "Todos"], ...Object.entries(TABLAS)]} />
      </div>
      <section className="panel">
        <ul className="log">
          {filas.map((r) => {
            const [op, cls] = OPERACIONES[r.operacion] ?? [r.operacion, ""];
            const ch = cambios(r);
            return (
              <li key={r.id}>
                <time>{new Date(r.ocurrido_en).toLocaleString("es-ES", { timeZone: "Europe/Madrid", dateStyle: "short", timeStyle: "short" })}</time>
                <span className={`pill ${cls}`}>{op}</span>
                <span>{describir(r)}</span>
                <span style={{ color: "var(--muted)", fontSize: 13 }}>{r.usuario_id === usuario.id ? "por ti" : r.usuario_id ? "por otro usuario" : "automático"}</span>
                {ch.length > 0 && <span className="change">{ch.join(" · ")}</span>}
              </li>
            );
          })}
          {!filas.length && <li className="empty">Todavía no hay operaciones.</li>}
        </ul>
      </section>
    </>
  );
}
