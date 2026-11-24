import { BotonAccion, Cajon, Formulario } from "@/components/cajon";
import { FiltroCasilla } from "@/components/filtros";
import { puedeEditar } from "@/lib/acciones";
import { euros, fecha, hoyISO, vencimiento } from "@/lib/formato";
import { obtenerContexto } from "@/lib/sesion";
import { createClient } from "@/lib/supabase/server";
import { archivarVehiculo, guardarMantenimiento, guardarVehiculo } from "./acciones";
import { CamposMantenimiento, CamposVehiculo } from "./campos";
import { avisosVehiculos, CAMPOS_VEHICULO, contador, type Mantenimiento, type Vehiculo } from "./datos";

// Depende de la sesión: se renderiza en cada petición.
export const instant = false;

export default async function Vehiculos({ searchParams }: PageProps<"/vehiculos">) {
  const sp = (await searchParams) as Record<string, string | undefined>;
  const { organizacion, rol } = await obtenerContexto();
  const editar = puedeEditar(rol);
  const supabase = await createClient();

  const [{ data: vs, error }, { data: ms }] = await Promise.all([
    supabase.from("vehiculos").select(CAMPOS_VEHICULO).eq("organizacion_id", organizacion.id).order("nombre"),
    supabase
      .from("mantenimientos")
      .select("id, vehiculo_id, fecha, tipo, descripcion, contador, importe")
      .eq("organizacion_id", organizacion.id)
      .is("archivado_en", null)
      .order("fecha", { ascending: false }),
  ]);
  if (error) throw new Error(error.message);

  const vehiculos = (vs ?? []) as Vehiculo[];
  const mants = (ms ?? []) as Mantenimiento[];
  const activos = vehiculos.filter((v) => !v.archivado_en);
  const lista = vehiculos.filter((v) => sp.archivados === "1" || !v.archivado_en);
  const avisos = avisosVehiculos(vehiculos);
  const anio = hoyISO().slice(0, 4);
  const gasto = mants.filter((m) => m.fecha.startsWith(anio)).reduce((s, m) => s + Number(m.importe), 0);

  return (
    <>
      <div className="head">
        <div>
          <h1>Vehículos y maquinaria</h1>
          <p>Tractores, aperos y vehículos: ITV, seguros, contadores y mantenimientos.</p>
        </div>
        <div className="row">
          <FiltroCasilla etiqueta="Ver archivados" clave="archivados" params={sp} />
          {activos.length > 0 && (
            <Cajon titulo="Registrar mantenimiento" boton="Registrar mantenimiento" clase="btn">
              <Formulario accion={guardarMantenimiento.bind(null, null)}>
                <CamposMantenimiento vehiculos={activos} />
              </Formulario>
            </Cajon>
          )}
          {editar && (
            <Cajon titulo="Nuevo vehículo" boton="Nuevo vehículo" clase="btn primary" auto={sp.nuevo === "1"}>
              <Formulario accion={guardarVehiculo.bind(null, null)}>
                <CamposVehiculo />
              </Formulario>
            </Cajon>
          )}
        </div>
      </div>
      <div className="stats">
        <div className="stat">
          <span>Vehículos activos</span>
          <strong>{activos.length}</strong>
        </div>
        <div className="stat">
          <span>Avisos de ITV o seguro</span>
          <strong>{avisos.length}</strong>
        </div>
        <div className="stat">
          <span>Mantenimientos {anio}</span>
          <strong>{euros(gasto)}</strong>
        </div>
      </div>
      {avisos.length > 0 && (
        <section className="panel">
          <h2>Vencimientos próximos</h2>
          {avisos.map((a) => (
            <div key={a.v.id + a.que} className="row" style={{ justifyContent: "space-between", borderBottom: "1px solid var(--line)", paddingBottom: 8 }}>
              <span>
                <b>{a.v.nombre}</b> · {a.que}
              </span>
              <span className={`pill ${a.x.clase}`}>{a.x.texto}</span>
            </div>
          ))}
        </section>
      )}
      <section className="panel">
        <div className="tablewrap">
          <table style={{ minWidth: 900 }}>
            <thead>
              <tr>
                <th>Vehículo</th>
                <th>Tipo</th>
                <th>Matrícula</th>
                <th className="num">Contador</th>
                <th>ITV</th>
                <th>Seguro</th>
                <th>Último mantenimiento</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {lista.map((v) => {
                const itv = vencimiento(v.proxima_itv);
                const seg = vencimiento(v.vencimiento_seguro);
                const ult = mants.find((m) => m.vehiculo_id === v.id);
                return (
                  <tr key={v.id} className={v.archivado_en ? "archived" : undefined}>
                    <td>
                      <b>{v.nombre}</b>
                      <br />
                      <span style={{ fontSize: 13, color: "var(--muted)" }}>{[v.marca_modelo, v.anio].filter(Boolean).join(" · ") || "—"}</span>
                    </td>
                    <td>{v.tipo}</td>
                    <td className="sigpac" style={{ whiteSpace: "nowrap" }}>
                      {v.matricula || "—"}
                    </td>
                    <td className="num" style={{ whiteSpace: "nowrap" }}>
                      {contador(v.contador, v.unidad)}
                    </td>
                    <td>
                      <span className={`pill ${itv.clase}`}>{itv.texto}</span>
                    </td>
                    <td>
                      <span className={`pill ${seg.clase}`}>{seg.texto}</span>
                    </td>
                    <td>{ult ? `${fecha(ult.fecha)} · ${ult.tipo}` : "—"}</td>
                    <td style={{ whiteSpace: "nowrap", textAlign: "right" }}>
                      {editar && (
                        <>
                          <Cajon titulo="Editar vehículo" boton="Editar" clase="btn link">
                            <Formulario accion={guardarVehiculo.bind(null, v.id)}>
                              <CamposVehiculo v={v} />
                            </Formulario>
                          </Cajon>
                          {v.archivado_en ? (
                            <BotonAccion accion={archivarVehiculo.bind(null, v.id, false)}>Restaurar</BotonAccion>
                          ) : (
                            <BotonAccion
                              accion={archivarVehiculo.bind(null, v.id, true)}
                              clase="btn link danger"
                              confirmar={{ titulo: "Archivar vehículo", texto: `«${v.nombre}» dejará de aparecer en las listas. Su historial de mantenimientos se conserva.` }}
                            >
                              Archivar
                            </BotonAccion>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!lista.length && (
                <tr>
                  <td colSpan={8} className="empty">
                    Todavía no hay vehículos. Añade el primero con «Nuevo vehículo».
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
