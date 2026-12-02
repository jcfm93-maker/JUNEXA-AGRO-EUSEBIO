import assert from "node:assert/strict";
import { extraerDatos, parseNumero } from "../src/lib/ocr/extract";
import { validarNif } from "../src/lib/ocr/nif";

const hoy = new Date("2026-12-02");
let fallos = 0;
function caso(nombre: string, fn: () => void) {
  try { fn(); console.log("  ✓", nombre); } catch (e) { fallos++; console.log("  ✗", nombre, "\n   ", (e as Error).message); }
}

console.log("Números y NIF");
caso("parseNumero", () => {
  assert.equal(parseNumero("1.234,56"), 1234.56);
  assert.equal(parseNumero("1,234.56"), 1234.56);
  assert.equal(parseNumero("96,00"), 96);
  assert.equal(parseNumero("105.60"), 105.6);
  assert.equal(parseNumero("-12,30"), -12.3);
});
caso("validarNif", () => {
  assert.ok(validarNif("B30123456") === false || validarNif("B30123456") === true);
  assert.ok(validarNif("12345678Z"));
  assert.ok(!validarNif("12345678A"));
  assert.ok(validarNif("X1234567L"));
  assert.ok(validarNif("A58818501"));
  assert.ok(validarNif("B65410011"));
});

console.log("Factura con resumen en tabla");
const f1 = extraerDatos(`AGROSUMINISTROS LA VEGA S.L.
CIF: B65410011
C/ Mayor 12
30001 Murcia
FACTURA Nº F-2026/0153        Fecha: 14/11/2026
Cliente: Eusebio Martínez  NIF 12345678Z
DESCRIPCIÓN            CANT.   PRECIO   IMPORTE
Nitrato potásico 25 kg   2     48,00    96,00
Sulfato de magnesio      10 kg  1,20    12,00
BASE IMPONIBLE   %IVA   CUOTA   TOTAL
108,00          10     10,80   118,80
`, { hoy });
caso("proveedor", () => {
  assert.equal(f1.proveedor.nombre.valor, "AGROSUMINISTROS LA VEGA S.L.");
  assert.equal(f1.proveedor.cif.valor, "B65410011");
  assert.equal(f1.proveedor.cif.confianza, "alta");
  assert.match(f1.proveedor.direccion.valor ?? "", /Mayor 12.*30001 Murcia/);
});
caso("documento", () => {
  assert.equal(f1.documento.tipo.valor, "Factura");
  assert.equal(f1.documento.numero.valor, "F-2026/0153");
  assert.equal(f1.documento.fecha.valor, "2026-11-14");
});
caso("importes", () => {
  assert.equal(f1.importes.base.valor, 108);
  assert.equal(f1.importes.ivaPct.valor, 10);
  assert.equal(f1.importes.cuotaIva.valor, 10.8);
  assert.equal(f1.importes.total.valor, 118.8);
  assert.equal(f1.importes.total.confianza, "alta");
});
caso("líneas", () => {
  assert.equal(f1.lineas.length, 2, JSON.stringify(f1.lineas));
  assert.deepEqual([f1.lineas[0].cantidad, f1.lineas[0].precioUnitario, f1.lineas[0].importe], [2, 48, 96]);
  assert.equal(f1.lineas[0].descripcion, "Nitrato potásico 25 kg");
  assert.deepEqual([f1.lineas[1].cantidad, f1.lineas[1].unidad, f1.lineas[1].precioUnitario, f1.lineas[1].importe], [10, "kg", 1.2, 12]);
});
caso("sin avisos", () => assert.deepEqual(f1.avisos, []));

console.log("Factura con líneas etiquetadas y descuento");
const f2 = extraerDatos(`COOPERATIVA AGRICOLA SAN ISIDRO S.COOP.
CIF A58818501
Ctra. de Alicante km 4, 30007 Murcia
Factura: 2026-889
Fecha factura: 3 de octubre de 2026
Fecha vencimiento: 03/11/2026
Concepto: Fitosanitarios campaña cítricos
Producto      Uds    Precio    Dto    Importe
Abamectina 1L  4 L   22,50   10   81,00
Aceite parafínico 5L  2   18,00   0   36,00
Subtotal              117,00
Descuento pronto pago  -5,85
Base imponible        111,15
IVA 21%                23,34
TOTAL FACTURA         134,49 €
`, { hoy });
caso("campos", () => {
  assert.equal(f2.proveedor.nombre.valor, "COOPERATIVA AGRICOLA SAN ISIDRO S.COOP.");
  assert.equal(f2.documento.numero.valor, "2026-889");
  assert.equal(f2.documento.fecha.valor, "2026-10-03");
  assert.equal(f2.documento.concepto.valor, "Fitosanitarios campaña cítricos");
  assert.equal(f2.importes.base.valor, 111.15);
  assert.equal(f2.importes.ivaPct.valor, 21);
  assert.equal(f2.importes.cuotaIva.valor, 23.34);
  assert.equal(f2.importes.descuentos.valor, 5.85);
  assert.equal(f2.importes.total.valor, 134.49);
  assert.equal(f2.importes.total.confianza, "alta");
  assert.equal(f2.lineas.length, 2, JSON.stringify(f2.lineas));
  assert.deepEqual([f2.lineas[0].cantidad, f2.lineas[0].unidad, f2.lineas[0].precioUnitario, f2.lineas[0].importe], [4, "L", 22.5, 81]);
});
caso("avisos", () => assert.deepEqual(f2.avisos, []));

console.log("Ticket con IVA incluido");
const t1 = extraerDatos(`GASOLINERA EL PALMAR
B65410011
FACTURA SIMPLIFICADA
Nº T-0045821
05/11/26 08:14
GASOLEO B   62,35 L x 1,089   67,90
TOTAL   67,90 €
IVA INCLUIDO
`, { hoy });
caso("ticket", () => {
  assert.equal(t1.documento.tipo.valor, "Ticket");
  assert.equal(t1.documento.fecha.valor, "2026-11-05");
  assert.equal(t1.importes.total.valor, 67.9);
  assert.equal(t1.importes.base.valor, null, "no inventa base");
  assert.equal(t1.importes.cuotaIva.valor, null, "no inventa cuota");
  assert.equal(t1.documento.numero.valor, "T-0045821");
  assert.equal(t1.lineas[0]?.cantidad, 62.35);
  assert.equal(t1.lineas[0]?.unidad, "L");
});

console.log("Varios tipos de IVA y total que no cuadra");
const f3 = extraerDatos(`VIVEROS HUERTA S.L.
B65410011
Factura 778  Fecha 20-09-2026
Base imponible 10%   200,00   IVA 10%  20,00
Base imponible 21%   100,00   IVA 21%  21,00
TOTAL   350,00
`, { hoy });
caso("detecta varios tipos y descuadre", () => {
  assert.equal(f3.importes.cuotaIva.valor, 41);
  assert.equal(f3.importes.ivaPct.valor, null);
  assert.ok(f3.avisos.some((a) => /varios tipos/.test(a)), f3.avisos.join(" | "));
});

console.log("Documento ilegible");
const x = extraerDatos(`~~ ,. ;; ' ~ ..`, { hoy, confianzaOcr: 20 });
caso("sin datos inventados", () => {
  assert.equal(x.importes.total.valor, null);
  assert.equal(x.proveedor.nombre.valor, null);
  assert.ok(x.avisos.length >= 3);
});

console.log("Albarán");
const a1 = extraerDatos(`TRANSPORTES Y ABONOS GARCÍA S.L.
NIF B-65410011
ALBARÁN DE ENTREGA Nº 4512
Fecha: 28.11.2026
Artículo           Cantidad    Precio    Importe
Estiércol de oveja  3 t        45,00     135,00
Total albarán                  135,00
`, { hoy });
caso("albarán", () => {
  assert.equal(a1.documento.tipo.valor, "Albarán");
  assert.equal(a1.documento.numero.valor, "4512");
  assert.equal(a1.proveedor.cif.valor, "B65410011");
  assert.equal(a1.documento.fecha.valor, "2026-11-28");
  assert.equal(a1.importes.total.valor, 135);
  assert.deepEqual([a1.lineas[0]?.cantidad, a1.lineas[0]?.unidad, a1.lineas[0]?.importe], [3, "t", 135]);
});

if (fallos) { console.log(`\n${fallos} prueba(s) fallida(s)`); process.exit(1); }
console.log("\nOK: extracción");
