import { BotonAccion, Cajon, Formulario } from "@/components/cajon";
import { FiltroSelect } from "@/components/filtros";
import { puedeEditar } from "@/lib/acciones";
import { CULTIVOS } from "@/lib/cultivos";
import { fecha, ha, numES } from "@/lib/formato";
import { obtenerContexto } from "@/lib/sesion";
import { createClient } from "@/lib/supabase/server";
import { cerrarCampana, copiarCultivos, crearCampana, guardarCultivo, quitarCultivo } from "./acciones";

// Depende de la sesión: se renderiza en cada petición.
export const instant = false;

type Campana = { id: string; nombre: string; inicio: string; fin: string; estado: string };
type Cultivo = {
  id: string;
  campana_id: string;
  parcela_id: string;
  cultivo: string;
  variedad: string;
  superficie_ha: number;
  fecha_siembra: string | null;
  fecha_cosecha: string | null;
};
type ParcelaOpc = { id: string; nombre: string; finca_id: string; superficie_ha: number; archivado_en: string | null };

const VARIEDADES = [...new Set(Object.values(CULTIVOS).flat())];

function CamposCultivo({
  t,
  campanas,
  campanaPorDefecto,
  parcelas,
  fincas,
}: {
  t?: Cultivo;
  campanas: Campana[];
  campanaPorDefecto: string;
  parcelas: ParcelaOpc[];
  fincas: Map<string, string>;
}) {
  return (
    <>
      <label className="f">
        Campaña
        <select name="campana" defaultValue={t?.campana_id ?? campanaPorDefecto}>
          {campanas.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre}
            </option>
          ))}
        </select>
      </label>
      <label className="f">
        Parcela
        <select name="parcela" defaultValue={t?.parcela_id ?? ""}>
          <option value="">Elige una parcela</option>
          {parcelas.map((p) => (
            <option key={p.id} value={p.id}>
              {`${fincas.get(p.finca_id)} · ${p.nombre} (${ha(p.superficie_ha)} ha)`}
            </option>
          ))}
        </select>
      </label>
      <div className="grid2">
        <label className="f">
          Cultivo
          <input name="cultivo" list="lista-cultivos" defaultValue={t?.cultivo ?? "Almendro"} />
          <datalist id="lista-cultivos">
            {Object.keys(CULTIVOS).map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        <label className="f">
          Variedad
          <input name="variedad" list="lista-variedades" defaultValue={t?.variedad ?? ""} />
          <datalist id="lista-variedades">
            {VARIEDADES.map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
        </label>
      </div>
      <label className="f">
        Superficie cultivada (ha)
        <input name="superficie" inputMode="decimal" defaultValue={numES(t?.superficie_ha)} />
      </label>
      <p className="hint">Si la dejas vacía se usa la superficie de la parcela entera.</p>
      <div className="grid2">
        <label className="f">
          Fecha de plantación o siembra
          <input type="date" name="siembra" defaultValue={t?.fecha_siembra ?? ""} />
        </label>
        <label className="f">
          Fecha de cosecha
          <input type="date" name="cosecha" defaultValue={t?.fecha_cosecha ?? ""} />
        </label>
      </div>
    </>
  );
}

export default async function Campanas({ searchParams }: PageProps<"/campanas">) {
  const sp = (await searchParams) as Record<string, string | undefined>;
  const { organizacion, rol } = await obtenerContexto();
  const editar = puedeEditar(rol);
  const supabase = await createClient();
  const org = organizacion.id;

  const [{ data: campanasDesc, error }, { data: parcelas }, { data: fincas }] = await Promise.all([
    supabase.from("campanas").select("id, nombre, inicio, fin, estado").eq("organizacion_id", org).is("archivado_en", null).order("inicio", { ascending: false }),
    supabase.from("parcelas").select("id, nombre, finca_id, superficie_ha, archivado_en").eq("organizacion_id", org).order("nombre"),
    supabase.from("fincas").select("id, nombre").eq("organizacion_id", org),
  ]);
  if (error) throw new Error(error.message);
  const campanas = (campanasDesc ?? []) as Campana[];
  const c = campanas.find((x) => x.id === sp.campana) ?? campanas.find((x) => x.estado === "abierta") ?? campanas[0];
  const anterior = c ? campanas[campanas.indexOf(c) + 1] : undefined;

  const { data: cultivosRaw } = c
    ? await supabase
        .from("cultivos")
        .select("id, campana_id, parcela_id, cultivo, variedad, superficie_ha, fecha_siembra, fecha_cosecha")
        .eq("campana_id", c.id)
        .is("archivado_en", null)
    : { data: [] as Cultivo[] };

  const nombreFinca = new Map((fincas ?? []).map((f) => [f.id, f.nombre]));
  const todas = (parcelas ?? []) as ParcelaOpc[];
  const activas = todas.filter((p) => !p.archivado_en);
  const parcela = new Map(todas.map((p) => [p.id, p]));
  const ts = ((cultivosRaw ?? []) as Cultivo[])
    .filter((t) => !parcela.get(t.parcela_id)?.archivado_en)
    .sort((a, b) => {
      const pa = parcela.get(a.parcela_id)!, pb = parcela.get(b.parcela_id)!;
      return (nombreFinca.get(pa.finca_id) ?? "").localeCompare(nombreFinca.get(pb.finca_id) ?? "") || pa.nombre.localeCompare(pb.nombre);
    });
  const totalPar = activas.reduce((s, p) => s + Number(p.superficie_ha), 0);
  const totalCult = ts.reduce((s, t) => s + Number(t.superficie_ha), 0);
  const conCultivo = new Set(ts.map((t) => t.parcela_id));
  const sinCultivo = activas.filter((p) => !conCultivo.has(p.id));
  const porCultivo = new Map<string, number>();
  ts.forEach((t) => porCultivo.set(t.cultivo, (porCultivo.get(t.cultivo) ?? 0) + Number(t.superficie_ha)));
  const orden = [...porCultivo.entries()].sort((a, b) => b[1] - a[1]);
  const max = orden[0]?.[1] || 1;

  // Propuesta para la siguiente campaña (sept-agosto).
  const y = campanas[0] ? Number(campanas[0].inicio.slice(0, 4)) + 1 : new Date().getMonth() >= 8 ? new Date().getFullYear() : new Date().getFullYear() - 1;

  const nuevaCampana = editar && (
    <Cajon titulo="Nueva campaña" boton="Nueva campaña" clase="btn" auto={sp.nuevo === "campana"}>
      <Formulario accion={crearCampana} textoBoton="Crear campaña">
        <label className="f">
          Nombre
          <input name="nombre" defaultValue={`${y}/${String(y + 1).slice(2)}`} />
        </label>
        <div className="grid2">
          <label className="f">
            Inicio
            <input type="date" name="inicio" defaultValue={`${y}-09-01`} />
          </label>
          <label className="f">
            Fin
            <input type="date" name="fin" defaultValue={`${y + 1}-08-31`} />
          </label>
        </div>
        {campanas[0] && (
          <label className="check">
            <input type="checkbox" name="copiar" defaultChecked /> Copiar los cultivos de {campanas[0].nombre} (sin fechas de cosecha)
          </label>
        )}
        <p className="hint">Al crearla, la campaña abierta actual pasa a cerrada.</p>
      </Formulario>
    </Cajon>
  );

  const nuevoCultivo = editar && c && activas.length > 0 && (
    <Cajon titulo="Añadir cultivo" boton="Añadir cultivo" clase="btn primary" auto={sp.nuevo === "cultivo"}>
      <Formulario accion={guardarCultivo.bind(null, null)}>
        <CamposCultivo campanas={campanas} campanaPorDefecto={c.id} parcelas={activas} fincas={nombreFinca} />
      </Formulario>
    </Cajon>
  );

  return (
    <>
      <div className="head">
        <div>
          <h1>Campañas y cultivos</h1>
          <p>Qué se cultiva en cada parcela, campaña a campaña. Es la base para calcular la rentabilidad.</p>
        </div>
        <div className="row">
          {nuevaCampana}
          {nuevoCultivo}
        </div>
      </div>

      {!c ? (
        <section className="panel">
          <p className="empty">Todavía no hay campañas. Crea la primera con «Nueva campaña».</p>
        </section>
      ) : (
        <>
          <div className="filters">
            <FiltroSelect
              etiqueta="Campaña"
              clave="campana"
              params={sp}
              valor={c.id}
              opciones={campanas.map((x) => [x.id, `${x.nombre} · ${x.estado === "abierta" ? "Abierta" : "Cerrada"}`] as [string, string])}
            />
            <span className={`pill ${c.estado === "abierta" ? "ok" : ""}`} style={{ alignSelf: "center" }}>
              {c.estado === "abierta" ? "Abierta" : "Cerrada"} · {fecha(c.inicio)} – {fecha(c.fin)}
            </span>
            {editar && c.estado === "abierta" && (
              <BotonAccion
                accion={cerrarCampana.bind(null, c.id)}
                confirmar={{ titulo: "Cerrar campaña", texto: `La campaña ${c.nombre} quedará cerrada. Podrás seguir consultándola.` }}
              >
                Cerrar campaña
              </BotonAccion>
            )}
            {editar && anterior && !ts.length && (
              <BotonAccion accion={copiarCultivos.bind(null, anterior.id, c.id)} clase="btn">
                Copiar cultivos de {anterior.nombre}
              </BotonAccion>
            )}
          </div>
          <div className="stats">
            <div className="stat">
              <span>Superficie en parcelas</span>
              <strong>{ha(totalPar)} ha</strong>
            </div>
            <div className="stat">
              <span>Superficie cultivada</span>
              <strong>{ha(totalCult)} ha</strong>
            </div>
            <div className="stat">
              <span>Cultivos distintos</span>
              <strong>{orden.length}</strong>
            </div>
            <div className="stat">
              <span>Parcelas sin cultivo</span>
              <strong>{sinCultivo.length}</strong>
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
            <section className="panel" style={{ flex: "2 1 520px" }}>
              <h2>Cultivos de la campaña {c.nombre}</h2>
              <div className="tablewrap">
                <table style={{ minWidth: 760 }}>
                  <thead>
                    <tr>
                      <th>Parcela</th>
                      <th>Cultivo</th>
                      <th>Variedad</th>
                      <th className="num">ha</th>
                      <th>Plantación / siembra</th>
                      <th>Cosecha</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {ts.map((t) => {
                      const p = parcela.get(t.parcela_id)!;
                      return (
                        <tr key={t.id}>
                          <td>
                            <b>{p.nombre}</b>
                            <br />
                            <span className="sigpac">{nombreFinca.get(p.finca_id)}</span>
                          </td>
                          <td>{t.cultivo}</td>
                          <td>{t.variedad}</td>
                          <td className="num">{ha(t.superficie_ha)}</td>
                          <td>{fecha(t.fecha_siembra)}</td>
                          <td>{t.fecha_cosecha ? fecha(t.fecha_cosecha) : <span className="pill warn">Pendiente</span>}</td>
                          <td style={{ whiteSpace: "nowrap", textAlign: "right" }}>
                            {editar && (
                              <>
                                <Cajon titulo="Editar cultivo" boton="Editar" clase="btn link">
                                  <Formulario accion={guardarCultivo.bind(null, t.id)}>
                                    <CamposCultivo t={t} campanas={campanas} campanaPorDefecto={c.id} parcelas={activas} fincas={nombreFinca} />
                                  </Formulario>
                                </Cajon>
                                <BotonAccion
                                  accion={quitarCultivo.bind(null, t.id)}
                                  clase="btn link danger"
                                  confirmar={{ titulo: "Quitar cultivo", texto: `Se quitará ${t.cultivo} ${t.variedad} de ${p.nombre} en ${c.nombre}. Quedará registrado en el histórico.` }}
                                >
                                  Quitar
                                </BotonAccion>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {!ts.length && (
                      <tr>
                        <td colSpan={7} className="empty">
                          Esta campaña no tiene cultivos. Añade uno o copia los de la campaña anterior.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {sinCultivo.length > 0 && (
                <p className="msg err">
                  Sin cultivo en {c.nombre}: {sinCultivo.map((p) => p.nombre).join(", ")}. Sus gastos no podrán imputarse a un cultivo.
                </p>
              )}
            </section>
            <section className="panel" style={{ flex: "1 1 280px" }}>
              <h2>Hectáreas por cultivo</h2>
              <div className="legend">
                {orden.map(([k, v]) => (
                  <div key={k}>
                    <span>{k}</span>
                    <span className="bar">
                      <i style={{ width: `${Math.round((v / max) * 100)}%` }} />
                    </span>
                    <span className="num" style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                      {ha(v)}
                    </span>
                  </div>
                ))}
                {!orden.length && <p className="empty">Sin datos</p>}
              </div>
            </section>
          </div>
        </>
      )}
    </>
  );
}
