import assert from "node:assert/strict";
import * as turf from "@turf/turf";
import { dividirConLinea, hectareas, recortarSector, unir, type Area } from "../src/lib/geo";
import { parseAmount, parseOcrText } from "../src/lib/ocr-parse";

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

assert.equal(parseAmount("1.234,56"), 1234.56);
assert.equal(parseAmount("12,50"), 12.5);
assert.equal(parseAmount("99.90"), 99.9);

const ticket = `AGROSUMINISTROS LA VEGA S.L.
CIF B30123456
C/ Mayor 12, Murcia
Factura nº F-2026/0153
Fecha: 14/11/2026
Nitrato potásico 25kg   2   48,00
Subtotal   96,00
IVA 10%    9,60
TOTAL      105,60 €`;
const o = parseOcrText(ticket);
assert.equal(o.fecha, "2026-11-14");
assert.equal(o.importe, 105.6);
assert.equal(o.proveedor, "AGROSUMINISTROS LA VEGA S.L.");
assert.equal(o.numero, "F-2026/0153");
console.log("OK: todas las pruebas pasan", { ha, trozos: trozos.map(hectareas) });
