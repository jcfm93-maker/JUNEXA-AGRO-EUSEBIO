import Link from "next/link";
import { ha, plural } from "@/lib/formato";
import { obtenerContexto } from "@/lib/sesion";
import { createClient } from "@/lib/supabase/server";
import { avisosVehiculos, CAMPOS_VEHICULO, type Vehiculo } from "./vehiculos/datos";

// Depende de la sesión: se renderiza en cada petición.
export const instant = false;

export default async function Inicio() {
  const { organizacion } = await obtenerContexto();
  const supabase = await createClient();
  const org = organizacion.id;

  const [{ data: fincas }, { data: parcelas }, { data: campana }, { data: vehiculos }] = await Promise.all([
    supabase.from("fincas").select("id, nombre, municipio").eq("organizacion_id", org).is("archivado_en", null).order("nombre"),
    supabase.from("parcelas").select("id, nombre, finca_id, superficie_ha").eq("organizacion_id", org).is("archivado_en", null),
    supabase.from("campanas").select("id, nombre").eq("organizacion_id", org).eq("estado", "abierta").is("archivado_en", null).maybeSingle(),
    supabase.from("vehiculos").select(CAMPOS_VEHICULO).eq("organizacion_id", org).is("archivado_en", null),
  ]);
  const { data: cultivosRaw } = campana
    ? await supabase.from("cultivos").select("parcela_id, cultivo, superficie_ha, fecha_cosecha").eq("campana_id", campana.id).is("archivado_en", null)
    : { data: [] as { parcela_id: string; cultivo: string; superficie_ha: number; fecha_cosecha: string | null }[] };

  const ps = parcelas ?? [];
  const activas = new Set(ps.map((p) => p.id));
  const ts = (cultivosRaw ?? []).filter((t) => activas.has(t.parcela_id));
  const conCultivo = new Set(ts.map((t) => t.parcela_id));
  const sin = ps.filter((p) => !conCultivo.has(p.id));
  const pend = ts.filter((t) => !t.fecha_cosecha).length;
  const avisos = avisosVehiculos((vehiculos ?? []) as Vehiculo[]);
  const supTotal = ps.reduce((s, p) => s + Number(p.superficie_ha), 0);
  const nada = !fincas?.length;

  return (
    <>
      <section className="hero">
        <p>{campana ? `Campaña ${campana.nombre} · Abierta` : "Sin campaña abierta"}</p>
        <h1>Buenas, {organizacion.nombre}</h1>
        <p>
          {plural(fincas?.length ?? 0, "finca", "fincas")} · {plural(ps.length, "parcela", "parcelas")} · {ha(supTotal)} ha
        </p>
      </section>

      {nada ? (
        <section className="panel">
          <h2>Primeros pasos</h2>
          <ol style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 6 }}>
            <li>
              <Link href="/fincas?nuevo=1">Da de alta tu primera finca</Link>.
            </li>
            <li>
              Añade sus <Link href="/parcelas?nuevo=1">parcelas</Link> con la referencia SIGPAC.
            </li>
            <li>
              Crea la <Link href="/campanas?nuevo=campana">campaña</Link> y asigna un cultivo a cada parcela.
            </li>
            <li>
              Registra tus <Link href="/vehiculos?nuevo=1">vehículos y maquinaria</Link> para recibir avisos de ITV y seguro.
            </li>
          </ol>
        </section>
      ) : (
        <>
          <div className="stats">
            <div className="stat">
              <span>Superficie cultivada</span>
              <strong>{ha(ts.reduce((s, t) => s + Number(t.superficie_ha), 0))} ha</strong>
            </div>
            <div className="stat">
              <span>Cultivos en la campaña</span>
              <strong>{new Set(ts.map((t) => t.cultivo)).size}</strong>
            </div>
            <div className="stat">
              <span>Cosechas pendientes</span>
              <strong>{pend}</strong>
            </div>
            <div className="stat">
              <span>Parcelas sin cultivo</span>
              <strong>{sin.length}</strong>
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
            <section className="panel" style={{ flex: "1 1 320px" }}>
              <h2>Fincas</h2>
              {(fincas ?? []).map((f) => {
                const pp = ps.filter((p) => p.finca_id === f.id);
                return (
                  <div key={f.id} className="row" style={{ justifyContent: "space-between", borderBottom: "1px solid var(--line)", paddingBottom: 10 }}>
                    <span>
                      <b>{f.nombre}</b>
                      <br />
                      <span style={{ fontSize: 13, color: "var(--muted)" }}>{f.municipio}</span>
                    </span>
                    <span style={{ fontVariantNumeric: "tabular-nums" }}>
                      {plural(pp.length, "parcela", "parcelas")} · {ha(pp.reduce((s, p) => s + Number(p.superficie_ha), 0))} ha
                    </span>
                  </div>
                );
              })}
              <Link href="/fincas">Ver todas las fincas</Link>
            </section>
            <section className="panel" style={{ flex: "1 1 320px" }}>
              <h2>Pendiente de revisar</h2>
              <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
                {!campana && <li>No hay ninguna campaña abierta.</li>}
                {pend > 0 && campana && (
                  <li>
                    {plural(pend, "cultivo", "cultivos")} de {campana.nombre} sin fecha de cosecha.
                  </li>
                )}
                {sin.length > 0 && campana && (
                  <li>
                    Sin cultivo en {campana.nombre}: {sin.map((p) => p.nombre).join(", ")}.
                  </li>
                )}
                {avisos.map((a) => (
                  <li key={a.v.id + a.que}>
                    {a.v.nombre}: {a.que} · {a.x.texto.toLowerCase()}.
                  </li>
                ))}
                {campana && !pend && !sin.length && !avisos.length && <li>Todo al día.</li>}
              </ul>
              <div className="row" style={{ gap: 16 }}>
                <Link href="/campanas">Campañas y cultivos</Link>
                <Link href="/vehiculos">Vehículos</Link>
              </div>
            </section>
          </div>
        </>
      )}
    </>
  );
}
