import * as turf from "@turf/turf";
import type { Feature, FeatureCollection, LineString, MultiPolygon, Polygon } from "geojson";

export type Area = Feature<Polygon | MultiPolygon>;

export function hectareas(f: Area): number {
  return Math.round((turf.area(f) / 10000) * 10000) / 10000;
}

export { formatHa } from "./format";

/** Une varios recintos SIGPAC en una sola geometría de parcela. */
export function unir(features: Area[]): Area | null {
  if (!features.length) return null;
  if (features.length === 1) return turf.feature(features[0].geometry);
  const u = turf.union(turf.featureCollection(features));
  return u ? turf.feature(u.geometry) : null;
}

/** Divide un área con una línea dibujada. Devuelve los trozos resultantes (≥2 si la línea la cruza entera). */
export function dividirConLinea(area: Area, linea: Feature<LineString>): Area[] {
  // Cortamos restando una franja muy fina (1 cm) a lo largo de la línea.
  const franja = turf.buffer(linea, 0.005, { units: "meters" });
  if (!franja) return [area];
  const resto = turf.difference(turf.featureCollection([area, franja as Area]));
  if (!resto) return [area];
  return explotar(resto as Area);
}

/** Recorta un área dibujada a mano dentro del área base: devuelve [sector, resto]. */
export function recortarSector(base: Area, dibujo: Area): { sector: Area | null; resto: Area[] } {
  const inter = turf.intersect(turf.featureCollection([base, dibujo]));
  const diff = turf.difference(turf.featureCollection([base, dibujo]));
  return {
    sector: inter ? turf.feature(inter.geometry) : null,
    resto: diff ? explotar(diff as Area) : [],
  };
}

/** Separa un MultiPolygon en polígonos sueltos, descartando migajas de menos de 1 m². */
export function explotar(f: Area): Area[] {
  const out: Area[] = [];
  turf.flattenEach(f, (p) => {
    if (turf.area(p) >= 1) out.push(turf.feature(p.geometry) as Area);
  });
  return out;
}

export function featureCollection(features: Area[]): FeatureCollection {
  return turf.featureCollection(features);
}

export const COLORES = ["#2f9e44", "#f59f00", "#1c7ed6", "#e8590c", "#ae3ec9", "#0ca678", "#d6336c", "#5c940d", "#1098ad", "#f08c00"];
