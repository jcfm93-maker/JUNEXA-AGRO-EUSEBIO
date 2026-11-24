import { obtenerContexto } from "@/lib/sesion";

const FASES = [
  { n: 2, titulo: "Fincas, parcelas y campañas", texto: "Superficie, cultivo, variedad y fechas de cada parcela." },
  { n: 3, titulo: "Gastos y reparto", texto: "Imputa cada gasto a una o varias parcelas sin duplicarlo." },
  { n: 4, titulo: "Cosechas e ingresos", texto: "Kilos, liquidaciones, facturas, cobros y rentabilidad real." },
  { n: 5, titulo: "Control de agua", texto: "Contadores, lecturas con foto, consumo y coste por parcela." },
  { n: 6, titulo: "Archivo documental", texto: "Facturas, contratos, análisis y fotos vinculados a su registro." },
  { n: 7, titulo: "Exportación y copias", texto: "Excel, CSV, PDF y copias de seguridad con archivos." },
];

export default async function Inicio() {
  const { organizacion } = await obtenerContexto();
  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <div>
        <h1 className="font-titulo text-3xl font-semibold">{organizacion.nombre}</h1>
        <p className="mt-1 text-sm text-gris">
          La base de la aplicación está lista. Los módulos se irán activando por fases.
        </p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FASES.map((f) => (
          <li key={f.n} className="flex flex-col gap-1 rounded-xl border border-linea bg-white p-5">
            <span className="text-xs font-semibold text-gris">Fase {f.n}</span>
            <span className="font-semibold">{f.titulo}</span>
            <span className="text-sm text-gris">{f.texto}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
