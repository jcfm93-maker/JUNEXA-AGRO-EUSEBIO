
// Depende de la sesión: se renderiza en cada petición.
export const instant = false;
export default function Acerca() {
  return (
    <>
      <div className="head">
        <div>
          <h1>Acerca de JUNEXA Agrocontrol</h1>
          <p>Gestión de explotaciones agrícolas: fincas, cultivos, maquinaria, rentabilidad, agua y documentos.</p>
        </div>
      </div>
      <section className="panel">
        <h2>Qué hay disponible</h2>
        <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
          <li>Fincas, parcelas con referencia SIGPAC, campañas y cultivos.</li>
          <li>Vehículos y maquinaria con avisos de ITV y seguro, y registro de mantenimientos.</li>
          <li>Histórico de todas las operaciones. Nada se borra: los registros se archivan.</li>
        </ul>
        <h2>Próximas fases</h2>
        <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
          <li>Fase 3: gastos y reparto entre parcelas, gasóleo y horas de uso.</li>
          <li>Fase 4: cosechas, ingresos y rentabilidad real por parcela.</li>
          <li>Fase 5: control de agua con contadores y lecturas.</li>
          <li>Fase 6: archivo documental.</li>
          <li>Fase 7: exportación y copias de seguridad.</li>
        </ul>
      </section>
    </>
  );
}
