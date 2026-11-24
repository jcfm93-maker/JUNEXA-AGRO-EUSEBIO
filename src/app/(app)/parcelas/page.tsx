import { BotonAccion, Cajon, Formulario } from "@/components/cajon";
import { FiltroCasilla, FiltroSelect } from "@/components/filtros";
import { puedeEditar } from "@/lib/acciones";
import { ha, numES, plural } from "@/lib/formato";
import { obtenerContexto } from "@/lib/sesion";
import { createClient } from "@/lib/supabase/server";
import { archivarParcela, guardarParcela } from "./acciones";

// Depende de la sesión: se renderiza en cada petición.
export const instant = false;

type Parcela = {
  id: string;
  finca_id: string;
  nombre: string;
  poligono: string | null;
  parcela: string | null;
  recinto: string | null;
  superficie_ha: number;
  riego: string;
  archivado_en: string | null;
};

const sigpac = (p: Parcela) => [p.poligono, p.parcela, p.recinto].map((x) => x || "—").join("-");

function CamposParcela({ p, fincas, fincaPorDefecto }: { p?: Parcela; fincas: { id: string; nombre: string }[]; fincaPorDefecto?: string }) {
  return (
    <>
      <label className="f">
        Finca
        <select name="finca" defaultValue={p?.finca_id ?? fincaPorDefecto}>
          {fincas.map((f) => (
            <option key={f.id} value={f.id}>
              {f.nombre}
            </option>
          ))}
        </select>
      </label>
      <label className="f">
        Nombre
        <input name="nombre" defaultValue={p?.nombre} placeholder="P1 Bancal grande" autoFocus />
      </label>
      <div className="grid2" style={{ gridTemplateColumns: "repeat(3,minmax(0,1fr))" }}>
        <label className="f">
          Polígono
          <input name="poligono" inputMode="numeric" defaultValue={p?.poligono ?? ""} />
        </label>
        <label className="f">
          Parcela
          <input name="parcela" inputMode="numeric" defaultValue={p?.parcela ?? ""} />
        </label>
        <label className="f">
          Recinto
          <input name="recinto" inputMode="numeric" defaultValue={p?.recinto ?? ""} />
        </label>
      </div>
      <p className="hint">Referencia SIGPAC. Sirve para cuadrar con la PAC y el cuaderno de campo.</p>
      <div className="grid2">
        <label className="f">
          Superficie (ha)
          <input name="superficie" inputMode="decimal" defaultValue={numES(p?.superficie_ha)} />
        </label>
        <label className="f">
          Sistema de riego
          <select name="riego" defaultValue={p?.riego ?? "Goteo"}>
            <option>Secano</option>
            <option>Goteo</option>
            <option>Aspersión</option>
            <option>Inundación</option>
          </select>
        </label>
      </div>
    </>
  );
}

export default async function Parcelas({ searchParams }: PageProps<"/parcelas">) {
  const sp = (await searchParams) as Record<string, string | undefined>;
  const { organizacion, rol } = await obtenerContexto();
  const editar = puedeEditar(rol);
  const supabase = await createClient();
  const org = organizacion.id;

  const [{ data: fincas }, { data: parcelas, error }, { data: campanas }] = await Promise.all([
    supabase.from("fincas").select("id, nombre, archivado_en").eq("organizacion_id", org).order("nombre"),
    supabase.from("parcelas").select("id, finca_id, nombre, poligono, parcela, recinto, superficie_ha, riego, archivado_en").eq("organizacion_id", org).order("nombre"),
    supabase.from("campanas").select("id, nombre, estado").eq("organizacion_id", org).is("archivado_en", null).order("inicio", { ascending: false }),
  ]);
  if (error) throw new Error(error.message);

  const camp = (campanas ?? []).find((c) => c.id === sp.campana) ?? (campanas ?? []).find((c) => c.estado === "abierta") ?? campanas?.[0];
  const { data: cultivos } = camp
    ? await supabase.from("cultivos").select("parcela_id, cultivo, variedad, superficie_ha").eq("campana_id", camp.id).is("archivado_en", null)
    : { data: [] as { parcela_id: string; cultivo: string; variedad: string; superficie_ha: number }[] };

  const fincasActivas = (fincas ?? []).filter((f) => !f.archivado_en);
  const nombreFinca = new Map((fincas ?? []).map((f) => [f.id, f.nombre]));
  const filtroFinca = sp.finca && nombreFinca.has(sp.finca) ? sp.finca : "";
  const verArch = sp.archivadas === "1";
  const lista = ((parcelas ?? []) as Parcela[]).filter((p) => (!filtroFinca || p.finca_id === filtroFinca) && (verArch || !p.archivado_en));
  const activas = lista.filter((p) => !p.archivado_en);
  const sup = activas.reduce((s, p) => s + Number(p.superficie_ha), 0);

  const nueva = editar && fincasActivas.length > 0 && (
    <Cajon titulo="Nueva parcela" boton="Nueva parcela" clase="btn primary" auto={sp.nuevo === "1"}>
      <Formulario accion={guardarParcela.bind(null, null)}>
        <CamposParcela fincas={fincasActivas} fincaPorDefecto={filtroFinca || undefined} />
      </Formulario>
    </Cajon>
  );

  return (
    <>
      <div className="head">
        <div>
          <h1>Parcelas</h1>
          <p>
            {plural(activas.length, "parcela", "parcelas")} · {ha(sup)} ha
          </p>
        </div>
        {nueva}
      </div>
      {!fincasActivas.length && <p className="msg err">Para crear parcelas, primero da de alta una finca.</p>}
      <div className="filters">
        <FiltroSelect
          etiqueta="Finca"
          clave="finca"
          params={sp}
          valor={filtroFinca}
          opciones={[["", "Todas"], ...fincasActivas.map((f) => [f.id, f.nombre] as [string, string])]}
        />
        {camp && (
          <FiltroSelect
            etiqueta="Campaña"
            clave="campana"
            params={sp}
            valor={camp.id}
            opciones={(campanas ?? []).map((c) => [c.id, c.nombre] as [string, string])}
          />
        )}
        <FiltroCasilla etiqueta="Ver archivadas" clave="archivadas" params={sp} />
      </div>
      <section className="panel">
        <div className="tablewrap">
          <table style={{ minWidth: 860 }}>
            <thead>
              <tr>
                <th>Parcela</th>
                <th>Finca</th>
                <th>SIGPAC (pol-par-rec)</th>
                <th className="num">Superficie (ha)</th>
                <th>Riego</th>
                <th>Cultivo {camp?.nombre}</th>
                <th className="num">ha cultivadas</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {lista.map((p) => {
                const ts = (cultivos ?? []).filter((c) => c.parcela_id === p.id);
                const hc = ts.reduce((s, t) => s + Number(t.superficie_ha), 0);
                return (
                  <tr key={p.id} className={p.archivado_en ? "archived" : undefined}>
                    <td>
                      <b>{p.nombre}</b> {p.archivado_en && <span className="pill">Archivada</span>}
                    </td>
                    <td>{nombreFinca.get(p.finca_id)}</td>
                    <td className="sigpac" style={{ whiteSpace: "nowrap" }}>
                      {sigpac(p)}
                    </td>
                    <td className="num">{ha(p.superficie_ha)}</td>
                    <td>{p.riego}</td>
                    <td>
                      {ts.length ? (
                        ts.map((t, i) => <div key={i}>{`${t.cultivo} · ${t.variedad}`}</div>)
                      ) : (
                        <span className="pill warn">Sin cultivo</span>
                      )}
                    </td>
                    <td className="num">{ts.length ? ha(hc) : "—"}</td>
                    <td style={{ whiteSpace: "nowrap", textAlign: "right" }}>
                      {editar && (
                        <>
                          <Cajon titulo="Editar parcela" boton="Editar" clase="btn link">
                            <Formulario accion={guardarParcela.bind(null, p.id)}>
                              <CamposParcela p={p} fincas={fincasActivas.some((f) => f.id === p.finca_id) ? fincasActivas : (fincas ?? [])} />
                            </Formulario>
                          </Cajon>
                          {p.archivado_en ? (
                            <BotonAccion accion={archivarParcela.bind(null, p.id, false)}>Restaurar</BotonAccion>
                          ) : (
                            <BotonAccion
                              accion={archivarParcela.bind(null, p.id, true)}
                              clase="btn link danger"
                              confirmar={{ titulo: "Archivar parcela", texto: `«${p.nombre}» dejará de aparecer en las listas y no se copiará a nuevas campañas. Su historial se conserva.` }}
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
                    No hay parcelas con este filtro.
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
