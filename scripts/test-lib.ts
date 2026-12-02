import assert from "node:assert/strict";
import * as turf from "@turf/turf";
import { dividirConLinea, hectareas, recortarSector, unir, type Area } from "../src/lib/geo";

// Cuadrado de ~100 m x 100 m (≈1 ha) en Murcia
const sq = turf.polygon([[[-1.13, 38.0], [-1.12886, 38.0], [-1.12886, 38.0009], [-1.13, 38.0009], [-1.13, 38.0]]]) as Area;
const ha = hectareas(sq);
assert.ok(ha > 0.9 && ha < 1.1, `área ${ha}`);

const linea = turf.lineString([[-1.1294, 37.9995], [-1.1294, 38.0015]]);
const trozos = dividirConLinea(sq, linea);
assert.equal(trozos.length, 2, "línea divide en 2");
const suma = trozos.reduce((s, t) => s + hectareas(t), 0);
assert.ok(Math.abs(suma - ha) < 0.001, `suma ${suma} vs ${ha}`);

const corta = turf.lineString([[-1.1294, 38.0002], [-1.1294, 38.0004]]);
assert.equal(dividirConLinea(sq, corta).length, 1, "línea que no cruza no divide");

const dibujo = turf.polygon([[[-1.131, 37.999], [-1.1294, 37.999], [-1.1294, 38.002], [-1.131, 38.002], [-1.131, 37.999]]]) as Area;
const r = recortarSector(sq, dibujo);
assert.ok(r.sector && r.resto.length === 1);
assert.ok(Math.abs(hectareas(r.sector!) + hectareas(r.resto[0]) - ha) < 0.001);

const a = turf.polygon([[[0, 0], [0.001, 0], [0.001, 0.001], [0, 0.001], [0, 0]]]) as Area;
const b = turf.polygon([[[0.001, 0], [0.002, 0], [0.002, 0.001], [0.001, 0.001], [0.001, 0]]]) as Area;
assert.equal(unir([a, b])!.geometry.type, "Polygon");

console.log("OK: todas las pruebas pasan", { ha, trozos: trozos.map(hectareas) });
