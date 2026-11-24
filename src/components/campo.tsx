import type { InputHTMLAttributes } from "react";

type Props = InputHTMLAttributes<HTMLInputElement> & { etiqueta: string };

export function Campo({ etiqueta, id, ...props }: Props) {
  const campoId = id ?? props.name;
  return (
    <label htmlFor={campoId} className="flex flex-col gap-1.5 text-sm font-medium text-tinta-suave">
      {etiqueta}
      <input
        id={campoId}
        className="rounded-lg border border-borde bg-superficie px-3 py-2.5 text-base font-normal text-tinta outline-none focus:border-campo focus:ring-2 focus:ring-campo/20"
        {...props}
      />
    </label>
  );
}

export function Aviso({ mensaje, tipo = "error" }: { mensaje?: string | null; tipo?: "error" | "ok" }) {
  if (!mensaje) return null;
  const estilos = tipo === "error" ? "bg-[#3b2e14] text-[#f2d08f]" : "bg-campo-claro text-campo-oscuro";
  return (
    <p role={tipo === "error" ? "alert" : "status"} className={`rounded-lg px-3 py-2.5 text-sm ${estilos}`}>
      {mensaje}
    </p>
  );
}

export function Boton({ children, pendiente, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { pendiente?: boolean }) {
  return (
    <button
      disabled={pendiente || props.disabled}
      className="min-h-11 rounded-lg bg-campo px-5 text-sm font-semibold text-[#06140c] hover:bg-campo-oscuro disabled:opacity-60"
      {...props}
    >
      {pendiente ? "Guardando…" : children}
    </button>
  );
}
