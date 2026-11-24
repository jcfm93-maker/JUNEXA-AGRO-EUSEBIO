import Link from "next/link";
import { BotonAccion, Cajon, Formulario } from "@/components/cajon";
import { FiltroCasilla } from "@/components/filtros";
import { puedeEditar } from "@/lib/acciones";
import { ha, plural } from "@/lib/formato";
import { obtenerContexto } from "@/lib/sesion";
import { createClient } from "@/lib/supabase/server";
import { archivarFinca, guardarFinca } from "./acciones";

// Depende de la sesión: se renderiza en cada petición.
export const instant = false;

type Finca = {
  id: string;
  nombre: string;
  municipio: string | null;
  provincia: string | null;
  regimen: string;
  notas: string | null;
  archivado_en: string | null;
};

function CamposFinca({ f }: { f?: Finca }) {
  return (
    <>
      <label className="f">
        Nombre
        <input name="nombre" defaultValue={f?.nombre} required autoFocus />
      </label>
      <div className="grid2">
        <label className="f">
          Municipio
          <input name="municipio" defaultValue={f?.municipio ?? ""} />
        </label>
        <label className="f">
          Provincia
          <input name="provincia" defaultValue={f?.provincia ?? "Murcia"} />
        </label>
      </div>
      <label className="f">
        Régimen
        <select name="regimen" defaultValue={f?.regimen ?? "Propia"}>
          <option>Propia</option>
          <option>Arrendada</option>
          <option>Aparcería</option>
        </select>
      </label>
      <label className="f">
        Observaciones
        <textarea name="notas" defaultValue={f?.notas ?? ""} />
      </label>
      <p className="hint">La superficie de la finca se calcula sumando sus parcelas.</p>
    </>
  );
}

export default async function Fincas({ searchParams }: PageProps<"/fincas">) {
  const sp = (await searchParams) as Record<string, string | undefined>;
  const { organizacion, rol } = await obtenerContexto();
  const editar = puedeEditar(rol);
  const supabase = await createClient();

  const [{ data: fincas, error }, { data: parcelas }, { data: campana }] = await Promise.all([
    supabase.from("fincas").select("id, nombre, municipio, provincia, regimen, notas, archivado_en").eq("organizacion_id", organizacion.id).order("nombre"),
    supabase.from("parcelas").select("id, finca_id, superficie_ha").eq("organizacion_id", organizacion.id).is("archivado_en", null),
    supabase.from("campanas").select("id, nombre").eq("organizacion_id", organizacion.id).eq("estado", "abierta").is("archivado_en", null).maybeSingle(),
  ]);
  if (error) throw new Error(error.message);

  const { data: cultivos } = campana
    ? await supabase.from("cultivos").select("parcela_id, cultivo").eq("campana_id", campana.id).is("archivado_en", null)
    : { data: [] as { parcela_id: string; cultivo: string }[] };

  const verArch = sp.archivadas === "1";
  const lista = ((fincas ?? []) as Finca[]).filter((f) => verArch || !f.archivado_en);
  const activas = (fincas ?? []).filter((f) => !f.archivado_en).length;
  const total = (parcelas ?? []).reduce((s, p) => s + Number(p.superficie_ha), 0);

  return (
    <>
      <div className="head">
        <div>
          <h1>Fincas</h1>
          <p>
            {plural(activas, "finca", "fincas")} · {ha(total)} ha en parcelas activas
          </p>
        </div>
        <div className="row">
          <FiltroCasilla etiqueta="Ver archivadas" clave="archivadas" params={sp} />
          {editar && (
            <Cajon titulo="Nueva finca" boton="Nueva finca" clase="btn primary" auto={sp.nuevo === "1"}>
              <Formulario accion={guardarFinca.bind(null, null)}>
                <CamposFinca />
              </Formulario>
            </Cajon>
          )}
        </div>
      </div>
      <div className="cards">
        {lista.map((f) => {
          const ps = (parcelas ?? []).filter((p) => p.finca_id === f.id);
          const sup = ps.reduce((s, p) => s + Number(p.superficie_ha), 0);
          const ids = new Set(ps.map((p) => p.id));
          const cults = [...new Set((cultivos ?? []).filter((c) => ids.has(c.parcela_id)).map((c) => c.cultivo))];
          return (
            <article key={f.id} className="card" style={f.archivado_en ? { opacity: 0.6 } : undefined}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <h3>{f.nombre}</h3>
                <span className={`pill ${f.archivado_en ? "" : f.regimen === "Propia" ? "ok" : "warn"}`}>{f.archivado_en ? "Archivada" : f.regimen}</span>
              </div>
              <div className="meta">{[f.municipio, f.provincia].filter(Boolean).join(" · ") || "Sin municipio"}</div>
              <div className="figs">
                <span>
                  <b>{ps.length}</b>{ps.length === 1 ? "parcela" : "parcelas"}
                </span>
                <span>
                  <b>{ha(sup)}</b>hectáreas
                </span>
              </div>
              <div className="meta">
                {campana && cults.length ? `Cultivos ${campana.nombre}: ${cults.join(", ")}` : "Sin cultivos en la campaña abierta"}
              </div>
              {f.notas && <div className="meta">{f.notas}</div>}
              <div className="row">
                <Link className="btn link" href={`/parcelas?finca=${f.id}`}>
                  Ver parcelas
                </Link>
                {editar && (
                  <>
                    <Cajon titulo="Editar finca" boton="Editar" clase="btn link">
                      <Formulario accion={guardarFinca.bind(null, f.id)}>
                        <CamposFinca f={f} />
                      </Formulario>
                    </Cajon>
                    {f.archivado_en ? (
                      <BotonAccion accion={archivarFinca.bind(null, f.id, false)}>Restaurar</BotonAccion>
                    ) : (
                      <BotonAccion
                        accion={archivarFinca.bind(null, f.id, true)}
                        clase="btn link danger"
                        confirmar={{ titulo: "Archivar finca", texto: `«${f.nombre}» dejará de aparecer en las listas. Su historial se conserva y podrás restaurarla.` }}
                      >
                        Archivar
                      </BotonAccion>
                    )}
                  </>
                )}
              </div>
            </article>
          );
        })}
        {!lista.length && <p className="empty">Todavía no hay fincas. Crea la primera con «Nueva finca».</p>}
      </div>
    </>
  );
}
