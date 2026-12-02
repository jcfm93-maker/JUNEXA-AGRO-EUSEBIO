"use client";
import dynamic from "next/dynamic";

const MapaParcelas = dynamic(() => import("@/components/MapaParcelas"), {
  ssr: false,
  loading: () => <div className="vacio">Cargando mapa…</div>,
});

export default function MapaPage() {
  return (
    <>
      <div className="cabecera">
        <div>
          <h1>🗺️ Parcelas</h1>
          <p>Localiza tus tierras en SIGPAC, guárdalas y divídelas en sectores de cultivo</p>
        </div>
      </div>
      <MapaParcelas />
    </>
  );
}
