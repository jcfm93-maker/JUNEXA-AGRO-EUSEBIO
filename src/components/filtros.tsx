"use client";

import { usePathname, useRouter } from "next/navigation";

type Params = Record<string, string | undefined>;

function useCambiar(params: Params) {
  const router = useRouter();
  const ruta = usePathname();
  return (clave: string, valor: string | null) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v && k !== clave && k !== "nuevo") q.set(k, v);
    if (valor) q.set(clave, valor);
    const s = q.toString();
    router.push(s ? `${ruta}?${s}` : ruta, { scroll: false });
  };
}

// Desplegable de filtro que guarda su valor en la dirección (se puede compartir y recargar).
export function FiltroSelect({
  etiqueta,
  clave,
  params,
  opciones,
  valor,
}: {
  etiqueta: string;
  clave: string;
  params: Params;
  opciones: [string, string][];
  valor: string;
}) {
  const cambiar = useCambiar(params);
  return (
    <label className="f">
      {etiqueta}
      <select value={valor} onChange={(e) => cambiar(clave, e.target.value || null)}>
        {opciones.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </label>
  );
}

export function FiltroCasilla({ etiqueta, clave, params }: { etiqueta: string; clave: string; params: Params }) {
  const cambiar = useCambiar(params);
  const activo = params[clave] === "1";
  return (
    <label className="check">
      <input type="checkbox" checked={activo} onChange={(e) => cambiar(clave, e.target.checked ? "1" : null)} />
      {etiqueta}
    </label>
  );
}
