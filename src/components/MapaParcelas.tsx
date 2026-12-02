"use client";
import "leaflet/dist/leaflet.css";
import "@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css";
import L from "leaflet";
import "@geoman-io/leaflet-geoman-free";
import type { Feature, FeatureCollection, LineString } from "geojson";
import { useCallback, useEffect, useRef, useState } from "react";
import { db, type Row } from "@/lib/db";
import { COLORES, dividirConLinea, formatHa, hectareas, recortarSector, unir, type Area } from "@/lib/geo";

type Parcela = Row & { nombre: string; ref_sigpac: string; geom: Area; superficie_ha: number };
type Sector = Row & { parcela_id: string; nombre: string; cultivo?: string; color: string; geom: Area; superficie_ha: number };
type Herramienta = "ninguna" | "linea" | "dibujo";

const REF_CAMPOS = [
  ["provincia", "Prov."],
  ["municipio", "Munic."],
  ["agregado", "Agreg."],
  ["zona", "Zona"],
  ["poligono", "Políg."],
  ["parcela", "Parcela"],
] as const;

function refTexto(p: Record<string, unknown>) {
  return REF_CAMPOS.map(([k]) => p[k] ?? 0).join(":");
}

export default function MapaParcelas() {
  const mapDiv = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const capas = useRef<{ base: Record<string, L.TileLayer>; catastro: L.TileLayer.WMS; candidatos: L.GeoJSON; parcelas: L.LayerGroup; sectores: L.LayerGroup } | null>(null);
  const herramientaRef = useRef<Herramienta>("ninguna");
  const seleccionRef = useRef<{ parcela: Parcela | null; sector: Sector | null }>({ parcela: null, sector: null });

  const [parcelas, setParcelas] = useState<Parcela[]>([]);
  const [sectores, setSectores] = useState<Sector[]>([]);
  const [selParcela, setSelParcela] = useState<string | null>(null);
  const [selSector, setSelSector] = useState<string | null>(null);
  const [candidatos, setCandidatos] = useState<FeatureCollection | null>(null);
  const [nombreNueva, setNombreNueva] = useState("");
  const [ref, setRef] = useState<Record<string, string>>({ provincia: "", municipio: "", agregado: "0", zona: "0", poligono: "", parcela: "" });
  const [toast, setToast] = useState<string | null>("Pincha en el mapa sobre tu tierra o busca por polígono y parcela.");
  const [buscando, setBuscando] = useState(false);
  const [herramienta, setHerramienta] = useState<Herramienta>("ninguna");
  const [base, setBase] = useState<"orto" | "mapa">("orto");
  const [verCatastro, setVerCatastro] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const parcela = parcelas.find((p) => p.id === selParcela) ?? null;
  const sectoresParcela = sectores.filter((s) => s.parcela_id === selParcela);
  const sector = sectoresParcela.find((s) => s.id === selSector) ?? (sectoresParcela.length === 1 ? sectoresParcela[0] : null);
  seleccionRef.current = { parcela, sector };
  const sectoresRef = useRef<Sector[]>([]);
  sectoresRef.current = sectores;
  const aplicarDibujoRef = useRef<(gj: Feature) => void>(() => {});

  const cargar = useCallback(async () => {
    try {
      setParcelas((await db.list("parcelas")) as Parcela[]);
      setSectores((await db.list("sectores")) as Sector[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  // ---------- Búsquedas SIGPAC ----------
  const buscar = useCallback(async (qs: string) => {
    setBuscando(true);
    setError(null);
    try {
      const r = await fetch(`/api/sigpac?${qs}`);
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Error al consultar SIGPAC");
      if (!data.features?.length) {
        setCandidatos(null);
        setToast("No hay ninguna parcela SIGPAC ahí.");
        return;
      }
      setCandidatos(data);
      const p = data.features[0].properties;
      setNombreNueva(`Polígono ${p.poligono} · Parcela ${p.parcela}`);
      setSelParcela(null);
      setToast(null);
      const b = L.geoJSON(data).getBounds();
      if (b.isValid()) map.current?.fitBounds(b, { padding: [40, 40], maxZoom: 18 });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBuscando(false);
    }
  }, []);

  // ---------- Inicializar mapa ----------
  useEffect(() => {
    if (!mapDiv.current || map.current) return;
    const m = L.map(mapDiv.current, { center: [38.0, -1.13], zoom: 7, zoomControl: true });
    map.current = m;
    const orto = L.tileLayer(
      "https://www.ign.es/wmts/pnoa-ma?service=WMTS&request=GetTile&version=1.0.0&format=image/jpeg&layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible&tilematrix={z}&tilerow={y}&tilecol={x}",
      { maxZoom: 20, maxNativeZoom: 19, attribution: "PNOA © IGN · SIGPAC © FEGA" },
    );
    const mapa = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 20, maxNativeZoom: 19, attribution: "© OpenStreetMap · SIGPAC © FEGA" });
    const catastro = L.tileLayer.wms("https://ovc.catastro.meh.es/Cartografia/WMS/ServidorWMS.aspx", {
      layers: "Catastro",
      format: "image/png",
      transparent: true,
      minZoom: 15,
      attribution: "Catastro © DGC",
    });
    orto.addTo(m);
    catastro.addTo(m);
    const candidatosLayer = L.geoJSON(undefined, { style: { color: "#ff922b", weight: 3, fillOpacity: 0.25, dashArray: "6 4" } }).addTo(m);
    const parcelasLayer = L.layerGroup().addTo(m);
    const sectoresLayer = L.layerGroup().addTo(m);
    capas.current = { base: { orto, mapa }, catastro, candidatos: candidatosLayer, parcelas: parcelasLayer, sectores: sectoresLayer };

    m.pm.setLang("es");
    m.pm.setGlobalOptions({ snappable: true, snapDistance: 15 } as L.PM.GlobalOptions);

    m.on("click", (e: L.LeafletMouseEvent) => {
      if (herramientaRef.current !== "ninguna") return;
      buscar(`lon=${e.latlng.lng.toFixed(7)}&lat=${e.latlng.lat.toFixed(7)}`);
    });

    m.on("pm:create", (e) => {
      const layer = e.layer as L.Polyline;
      const gj = layer.toGeoJSON() as Feature;
      m.removeLayer(layer);
      aplicarDibujoRef.current(gj);
    });

    // Centrar en la ubicación del usuario si la da
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((p) => m.setView([p.coords.latitude, p.coords.longitude], 15), () => {}, { timeout: 5000 });
    }
    cargar();
    return () => {
      m.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- Cambiar capa base / catastro ----------
  useEffect(() => {
    const c = capas.current;
    const m = map.current;
    if (!c || !m) return;
    const on = c.base[base];
    const off = c.base[base === "orto" ? "mapa" : "orto"];
    if (m.hasLayer(off)) m.removeLayer(off);
    if (!m.hasLayer(on)) on.addTo(m).bringToBack();
    if (verCatastro && !m.hasLayer(c.catastro)) c.catastro.addTo(m);
    if (!verCatastro && m.hasLayer(c.catastro)) m.removeLayer(c.catastro);
  }, [base, verCatastro]);

  // ---------- Pintar candidatos ----------
  useEffect(() => {
    const c = capas.current;
    if (!c) return;
    c.candidatos.clearLayers();
    if (candidatos) c.candidatos.addData(candidatos);
  }, [candidatos]);

  // ---------- Pintar parcelas y sectores ----------
  useEffect(() => {
    const c = capas.current;
    if (!c) return;
    c.parcelas.clearLayers();
    c.sectores.clearLayers();
    for (const p of parcelas) {
      const sel = p.id === selParcela;
      L.geoJSON(p.geom, { style: { color: sel ? "#ffffff" : "#7cc142", weight: sel ? 3 : 2, fillOpacity: sel ? 0 : 0.15 } })
        .bindTooltip(`${p.nombre} · ${formatHa(p.superficie_ha)}`, { sticky: true })
        .on("click", (ev) => {
          if (herramientaRef.current !== "ninguna") return;
          L.DomEvent.stopPropagation(ev);
          setSelParcela(p.id);
          setSelSector(null);
          setCandidatos(null);
          setToast(null);
        })
        .addTo(c.parcelas);
    }
    for (const s of sectores) {
      const sel = s.parcela_id === selParcela;
      if (!sel) continue;
      const activo = s.id === (seleccionRef.current.sector?.id ?? null);
      L.geoJSON(s.geom, { style: { color: activo ? "#ffffff" : s.color, weight: activo ? 3 : 1.5, fillColor: s.color, fillOpacity: 0.45 } })
        .bindTooltip(`${s.nombre}${s.cultivo ? " · " + s.cultivo : ""} · ${formatHa(s.superficie_ha)}`, { sticky: true })
        .on("click", (ev) => {
          if (herramientaRef.current !== "ninguna") return;
          L.DomEvent.stopPropagation(ev);
          setSelSector(s.id);
        })
        .addTo(c.sectores);
    }
  }, [parcelas, sectores, selParcela, selSector]);

  // ---------- Herramientas de división ----------
  function activarHerramienta(h: Herramienta) {
    const m = map.current;
    if (!m) return;
    m.pm.disableDraw();
    if (h === herramienta || h === "ninguna") {
      herramientaRef.current = "ninguna";
      setHerramienta("ninguna");
      setToast(null);
      return;
    }
    if (!seleccionRef.current.sector) {
      setToast("Primero pincha en el sector que quieres dividir.");
      return;
    }
    herramientaRef.current = h;
    setHerramienta(h);
    if (h === "linea") {
      m.pm.enableDraw("Line", {} as L.PM.DrawModeOptions);
      setToast("Marca puntos para dibujar una línea que cruce el sector de lado a lado. Pincha otra vez en el último punto para terminar.");
    } else {
      m.pm.enableDraw("Polygon", {} as L.PM.DrawModeOptions);
      setToast("Dibuja la zona del nuevo sector. Cierra la figura pinchando en el primer punto.");
    }
  }

  async function aplicarDibujo(gj: Feature) {
    const { parcela: p, sector: s } = seleccionRef.current;
    const h = herramientaRef.current;
    herramientaRef.current = "ninguna";
    setHerramienta("ninguna");
    map.current?.pm.disableDraw();
    if (!p || !s) return;
    let trozos: Area[] = [];
    if (h === "linea") {
      trozos = dividirConLinea(s.geom, gj as Feature<LineString>);
      if (trozos.length < 2) {
        setToast("La línea no cruza el sector entero. Prueba a alargarla por los dos lados.");
        return;
      }
    } else if (h === "dibujo") {
      const { sector: nuevo, resto } = recortarSector(s.geom, gj as Area);
      if (!nuevo) {
        setToast("La zona dibujada no toca el sector seleccionado.");
        return;
      }
      trozos = [nuevo, ...resto];
    }
    const existentes = sectoresRef.current.filter((x) => x.parcela_id === p.id);
    await db.remove("sectores", s.id);
    let n = existentes.length;
    let primero: string | null = null;
    for (const [i, t] of trozos.entries()) {
      const row = await db.insert("sectores", {
        parcela_id: p.id,
        nombre: i === 0 ? s.nombre : `Sector ${++n}`,
        cultivo: i === 0 ? s.cultivo ?? null : null,
        color: i === 0 ? s.color : COLORES[n % COLORES.length],
        geom: t,
        superficie_ha: hectareas(t),
      });
      if (i === 1) primero = row.id;
    }
    setToast(`Sector dividido en ${trozos.length} partes. Ponle nombre y cultivo a cada una.`);
    await cargar();
    setSelSector(primero);
  }

  aplicarDibujoRef.current = aplicarDibujo;

  // ---------- Guardar / borrar ----------
  async function guardarParcela() {
    if (!candidatos?.features.length) return;
    const geom = unir(candidatos.features as Area[]);
    if (!geom) return;
    const props = candidatos.features[0].properties as Record<string, number>;
    try {
      const sup = hectareas(geom);
      const row = await db.insert("parcelas", {
        nombre: nombreNueva.trim() || `Parcela ${props.parcela}`,
        ref_sigpac: refTexto(props),
        provincia: props.provincia,
        municipio: props.municipio,
        agregado: props.agregado,
        zona: props.zona,
        poligono: props.poligono,
        parcela: props.parcela,
        recintos: candidatos.features.length,
        geom,
        superficie_ha: sup,
      });
      await db.insert("sectores", { parcela_id: row.id, nombre: "Sector 1", color: COLORES[0], geom, superficie_ha: sup });
      setCandidatos(null);
      await cargar();
      setSelParcela(row.id);
      setToast("Parcela guardada. Ya puedes dividirla en sectores.");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function borrarParcela() {
    if (!parcela || !confirmarSeguro(`¿Borrar la parcela «${parcela.nombre}» y sus sectores?`)) return;
    for (const s of sectoresParcela) await db.remove("sectores", s.id);
    await db.remove("parcelas", parcela.id);
    setSelParcela(null);
    cargar();
  }

  async function reiniciarSectores() {
    if (!parcela || !confirmarSeguro("¿Quitar todas las divisiones y dejar la parcela en un solo sector?")) return;
    for (const s of sectoresParcela) await db.remove("sectores", s.id);
    await db.insert("sectores", { parcela_id: parcela.id, nombre: "Sector 1", color: COLORES[0], geom: parcela.geom, superficie_ha: parcela.superficie_ha });
    setSelSector(null);
    cargar();
  }

  async function editarSector(s: Sector, cambios: Partial<Sector>) {
    setSectores((prev) => prev.map((x) => (x.id === s.id ? { ...x, ...cambios } : x)));
    await db.update("sectores", s.id, cambios);
  }

  async function renombrarParcela(nombre: string) {
    if (!parcela) return;
    setParcelas((prev) => prev.map((x) => (x.id === parcela.id ? { ...x, nombre } : x)));
    await db.update("parcelas", parcela.id, { nombre });
  }

  function verParcela(p: Parcela) {
    setSelParcela(p.id);
    setSelSector(null);
    setCandidatos(null);
    const b = L.geoJSON(p.geom).getBounds();
    if (b.isValid()) map.current?.fitBounds(b, { padding: [40, 40], maxZoom: 18 });
  }

  return (
    <div className="mapa-layout">
      <div className="tarjeta mapa-panel">
        {error && <div className="error">{error}</div>}

        {!parcela && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              buscar(new URLSearchParams(ref).toString());
            }}
            style={{ display: "flex", flexDirection: "column", gap: 10 }}
          >
            <h3>Buscar por referencia SIGPAC</h3>
            <div className="ref-grid">
              {REF_CAMPOS.map(([k, label]) => (
                <div className="campo" key={k}>
                  <label htmlFor={`ref-${k}`}>{label}</label>
                  <input id={`ref-${k}`} inputMode="numeric" value={ref[k]} onChange={(e) => setRef({ ...ref, [k]: e.target.value.replace(/\D/g, "") })} />
                </div>
              ))}
            </div>
            <button className="btn btn-sm" disabled={buscando}>{buscando ? "Buscando…" : "Buscar parcela"}</button>
            <span style={{ fontSize: 12, color: "var(--suave)" }}>O pincha directamente en el mapa sobre la tierra.</span>
          </form>
        )}

        {candidatos && (
          <div className="ocr">
            <h3>Parcela encontrada</h3>
            <span style={{ fontSize: 13 }}>
              Ref. {refTexto(candidatos.features[0].properties ?? {})} · {candidatos.features.length} recinto{candidatos.features.length > 1 ? "s" : ""} ·{" "}
              {formatHa(hectareas(unir(candidatos.features as Area[])!))}
            </span>
            <div className="campo">
              <label htmlFor="nombre-nueva">Nombre</label>
              <input id="nombre-nueva" value={nombreNueva} onChange={(e) => setNombreNueva(e.target.value)} />
            </div>
            <div className="acciones">
              <button className="btn btn-ghost btn-sm" onClick={() => setCandidatos(null)}>Descartar</button>
              <button className="btn btn-acento btn-sm" onClick={guardarParcela}>Guardar en mis parcelas</button>
            </div>
          </div>
        )}

        {parcela && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <button className="btn btn-ghost btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => { activarHerramienta("ninguna"); setSelParcela(null); }}>
              ← Mis parcelas
            </button>
            <div className="campo">
              <label htmlFor="nombre-parcela">Parcela</label>
              <input id="nombre-parcela" value={parcela.nombre} onChange={(e) => renombrarParcela(e.target.value)} />
            </div>
            <span style={{ fontSize: 13, color: "var(--suave)" }}>Ref. SIGPAC {parcela.ref_sigpac} · {formatHa(parcela.superficie_ha)}</span>

            <h3>Dividir en sectores</h3>
            <span style={{ fontSize: 13, color: "var(--suave)" }}>
              {sector ? <>Sector seleccionado: <b>{sector.nombre}</b></> : "Pincha en un sector del mapa para seleccionarlo."}
            </span>
            <div className="herramientas">
              <button className={`btn btn-ghost btn-sm ${herramienta === "linea" ? "activo" : ""}`} onClick={() => activarHerramienta("linea")}>✂️ Cortar con línea</button>
              <button className={`btn btn-ghost btn-sm ${herramienta === "dibujo" ? "activo" : ""}`} onClick={() => activarHerramienta("dibujo")}>✏️ Dibujar sector</button>
            </div>

            <div>
              {sectoresParcela.map((s) => (
                <div key={s.id} className="sector-item" onClick={() => setSelSector(s.id)} style={{ background: s.id === sector?.id ? "#f3f8ee" : undefined }}>
                  <input type="color" value={s.color} onChange={(e) => editarSector(s, { color: e.target.value })} style={{ width: 22, height: 22, padding: 0, border: 0 }} aria-label="Color" />
                  <div className="n" style={{ display: "grid", gap: 4 }}>
                    <input value={s.nombre} onChange={(e) => editarSector(s, { nombre: e.target.value })} aria-label="Nombre del sector" />
                    <input value={s.cultivo ?? ""} placeholder="Cultivo (p. ej. limonero)" onChange={(e) => editarSector(s, { cultivo: e.target.value })} aria-label="Cultivo" />
                  </div>
                  <span style={{ fontSize: 12, whiteSpace: "nowrap" }}>{formatHa(s.superficie_ha)}</span>
                </div>
              ))}
            </div>
            <div className="acciones" style={{ justifyContent: "space-between" }}>
              <button className="btn btn-ghost btn-sm" onClick={reiniciarSectores} disabled={sectoresParcela.length < 2}>Quitar divisiones</button>
              <button className="btn btn-peligro btn-sm" onClick={borrarParcela}>Borrar parcela</button>
            </div>
          </div>
        )}

        {!parcela && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <h3>Mis parcelas ({parcelas.length})</h3>
            {parcelas.length === 0 && <span style={{ fontSize: 13, color: "var(--suave)" }}>Todavía no has guardado ninguna.</span>}
            <div className="lista-parcelas">
              {parcelas.map((p) => (
                <div key={p.id} className="parcela-item" onClick={() => verParcela(p)}>
                  <div className="t"><span>{p.nombre}</span><span>{formatHa(p.superficie_ha)}</span></div>
                  <div className="s">Ref. {p.ref_sigpac} · {sectores.filter((s) => s.parcela_id === p.id).length} sectores</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mapa-box">
        <div ref={mapDiv} className="mapa" />
        {toast && <div className="mapa-toast">{toast}</div>}
        <div className="capas">
          <button className={base === "orto" ? "activo" : ""} onClick={() => setBase("orto")}>Satélite</button>
          <button className={base === "mapa" ? "activo" : ""} onClick={() => setBase("mapa")}>Mapa</button>
          <button className={verCatastro ? "activo" : ""} onClick={() => setVerCatastro(!verCatastro)}>Catastro</button>
        </div>
      </div>
    </div>
  );
}

function confirmarSeguro(msg: string) {
  return typeof window !== "undefined" ? window.confirm(msg) : false;
}
