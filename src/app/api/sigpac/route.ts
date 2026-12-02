import { NextResponse } from "next/server";
import * as turf from "@turf/turf";
import type { Feature, FeatureCollection, Polygon, MultiPolygon } from "geojson";

// Servicio OGC API-Features público del FEGA (SIGPAC), licencia CC BY 4.0.
const SIGPAC = "https://sigpac-hubcloud.es/ogcapi/collections/recintos/items";
const KEYS = ["provincia", "municipio", "agregado", "zona", "poligono", "parcela"] as const;

async function fetchRecintos(params: Record<string, string>): Promise<FeatureCollection> {
  const url = new URL(SIGPAC);
  url.searchParams.set("f", "json");
  url.searchParams.set("limit", "500");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, { headers: { Accept: "application/geo+json, application/json" }, next: { revalidate: 86400 } });
  if (!res.ok) throw new Error(`SIGPAC respondió ${res.status}`);
  return res.json();
}

function bad(msg: string, status = 400) {
  return NextResponse.json({ error: msg }, { status });
}

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  try {
    // Búsqueda por punto: buscamos el recinto bajo el clic y devolvemos su parcela completa.
    if (q.has("lon") && q.has("lat")) {
      const lon = Number(q.get("lon"));
      const lat = Number(q.get("lat"));
      if (!Number.isFinite(lon) || !Number.isFinite(lat)) return bad("Coordenadas no válidas");
      const d = 0.00005;
      const near = await fetchRecintos({ bbox: [lon - d, lat - d, lon + d, lat + d].join(",") });
      const pt = turf.point([lon, lat]);
      const hit =
        near.features.find((f) => turf.booleanPointInPolygon(pt, f as Feature<Polygon | MultiPolygon>)) ?? near.features[0];
      if (!hit) return NextResponse.json({ type: "FeatureCollection", features: [] });
      const p = hit.properties as Record<string, number>;
      const params = Object.fromEntries(KEYS.map((k) => [k, String(p[k] ?? 0)]));
      return NextResponse.json(await fetchRecintos(params));
    }

    // Búsqueda por referencia: provincia, municipio, (agregado, zona), polígono, parcela.
    const params: Record<string, string> = {};
    for (const k of KEYS) {
      const v = q.get(k);
      if (v === null || v === "") {
        if (k === "agregado" || k === "zona") params[k] = "0";
        else return bad(`Falta ${k}`);
      } else if (!/^\d{1,5}$/.test(v)) return bad(`${k} debe ser un número`);
      else params[k] = String(Number(v));
    }
    return NextResponse.json(await fetchRecintos(params));
  } catch (e) {
    return bad(e instanceof Error ? e.message : "Error consultando SIGPAC", 502);
  }
}
