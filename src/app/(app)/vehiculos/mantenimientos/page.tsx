import { BotonAccion, Cajon, Formulario } from "@/components/cajon";
import { FiltroSelect } from "@/components/filtros";
import { puedeEditar } from "@/lib/acciones";
import { euros, fecha, plural } from "@/lib/formato";
import { obtenerContexto } from "@/lib/sesion";
import { createClient } from "@/lib/supabase/server";
import { archivarMantenimiento, guardarMantenimiento } from "../acciones";
import { CamposMantenimiento } from "../campos";
import { CAMPOS_VEHICULO, contador, type Mantenimiento, type Vehiculo } from "../datos";

// Depende de la sesión: se renderiza en cada petición.
export const instant = false;

export default async function Mantenimientos({ searchParams }: PageProps<"/vehiculos/mantenimientos">) {
  const sp = (await searchParams) as Record<string, string | undefined>;
  const { organizacion, rol } = await obtenerContexto();
  const editar = puedeEditar(rol);
  const supabase = await createClient();

  const [{ data: vs }, { data: ms, error }] = await Promise.all([
    supabase.from("vehiculos").select(CAMPOS_VEHICULO).eq("organizacion_id", organizacion.id).order("nombre"),
    supabase
      .from("mantenimientos")
      .select("id, vehiculo_id, fecha, tipo, descripcion, contador, importe")
      .eq("organizacion_id", organizacion.id)
      .is("archivado_en", null)
      .order("fecha", { ascending: false })
      .order("creado_en", { ascending: false }),
  ]);
  if (error) throw new Error(error.message);

  const vehiculos = (vs ?? []) as Vehiculo[];
  const activos = vehiculos.filter((v) => !v.archivado_en);
  const vehiculo = new Map(vehiculos.map((v) => [v.id, v]));
  const filtro = sp.vehiculo && vehiculo.has(sp.vehiculo) ? sp.vehiculo : "";
  const lista = ((ms ?? []) as Mantenimiento[]).filter((m) => !filtro || m.vehiculo_id === filtro);
  const total = lista.reduce((s, m) => s + Number(m.importe), 0);

  return (
    <>
      <div className="head">
        <div>
          <h1>Mantenimientos</h1>
          <p>
            {plural(lista.length, "registro", "registros")} · {euros(total)} en total
          </p>
        </div>
        {activos.length > 0 && (
          <Cajon titulo="Registrar mantenimiento" boton="Registrar mantenimiento" clase="btn primary" auto={sp.nuevo === "1"}>
            <Formulario accion={guardarMantenimiento.bind(null, null)}>
              <CamposMantenimiento vehiculos={activos} vehiculoPorDefecto={filtro || undefined} />
            </Formulario>
          </Cajon>
        )}
      </div>
      {!activos.length && <p className="msg err">Para registrar mantenimientos, primero da de alta un vehículo.</p>}
      <div className="filters">
        <FiltroSelect
          etiqueta="Vehículo"
          clave="vehiculo"
          params={sp}
          valor={filtro}
          opciones={[["", "Todos"], ...vehiculos.map((v) => [v.id, v.nombre] as [string, string])]}
        />
      </div>
      <section className="panel">
        <div className="tablewrap">
          <table style={{ minWidth: 780 }}>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Vehículo</th>
                <th>Tipo</th>
                <th>Descripción</th>
                <th className="num">Contador</th>
                <th className="num">Importe</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {lista.map((m) => {
                const v = vehiculo.get(m.vehiculo_id);
                return (
                  <tr key={m.id}>
                    <td style={{ whiteSpace: "nowrap" }}>{fecha(m.fecha)}</td>
                    <td>
                      <b>{v?.nombre}</b>
                    </td>
                    <td>{m.tipo}</td>
                    <td>{m.descripcion || "—"}</td>
                    <td className="num" style={{ whiteSpace: "nowrap" }}>
                      {contador(m.contador, v?.unidad)}
                    </td>
                    <td className="num">{euros(m.importe)}</td>
                    <td style={{ whiteSpace: "nowrap", textAlign: "right" }}>
                      {editar && (
                        <>
                          <Cajon titulo="Editar mantenimiento" boton="Editar" clase="btn link">
                            <Formulario accion={guardarMantenimiento.bind(null, m.id)}>
                              <CamposMantenimiento m={m} vehiculos={vehiculos} />
                            </Formulario>
                          </Cajon>
                          <BotonAccion
                            accion={archivarMantenimiento.bind(null, m.id)}
                            clase="btn link danger"
                            confirmar={{ titulo: "Anular mantenimiento", texto: "El registro dejará de contar en los totales. Quedará guardado en el histórico." }}
                          >
                            Anular
                          </BotonAccion>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!lista.length && (
                <tr>
                  <td colSpan={7} className="empty">
                    Sin mantenimientos registrados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="hint" style={{ margin: 0 }}>
          En la fase 3 cada mantenimiento podrá generar su gasto y repartirse entre parcelas.
        </p>
      </section>
    </>
  );
}
