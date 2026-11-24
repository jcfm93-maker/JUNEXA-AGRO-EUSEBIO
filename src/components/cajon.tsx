"use client";

import { usePathname, useRouter } from "next/navigation";
import type React from "react";
import { createContext, useActionState, useContext, useEffect, useId, useState, useTransition, type ReactNode } from "react";
import type { EstadoForm } from "@/lib/acciones";
import { Icono } from "./iconos";

const CerrarCtx = createContext<() => void>(() => {});

export function avisar(mensaje: string) {
  window.dispatchEvent(new CustomEvent("junexa:aviso", { detail: mensaje }));
}

// Mensajes breves en la parte inferior ("Finca creada").
export function Avisos() {
  const [mensaje, setMensaje] = useState<string | null>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const oir = (e: Event) => {
      setMensaje((e as CustomEvent<string>).detail);
      clearTimeout(t);
      t = setTimeout(() => setMensaje(null), 2800);
    };
    window.addEventListener("junexa:aviso", oir);
    return () => {
      window.removeEventListener("junexa:aviso", oir);
      clearTimeout(t);
    };
  }, []);
  return mensaje ? (
    <div className="toast" role="status">
      {mensaje}
    </div>
  ) : null;
}

// Panel lateral con un formulario. `auto` lo abre al llegar con ?nuevo=…
export function Cajon({
  titulo,
  boton,
  clase = "btn",
  auto = false,
  children,
}: {
  titulo: string;
  boton: ReactNode;
  clase?: string;
  auto?: boolean;
  children: ReactNode;
}) {
  const [abierto, setAbierto] = useState(auto);
  const [autoVisto, setAutoVisto] = useState(auto);
  if (auto !== autoVisto) {
    setAutoVisto(auto);
    if (auto) setAbierto(true);
  }
  const router = useRouter();
  const ruta = usePathname();
  const id = useId();

  const cerrar = () => {
    setAbierto(false);
    if (auto) router.replace(ruta, { scroll: false });
  };

  useEffect(() => {
    if (!abierto) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [abierto]);

  return (
    <>
      <button type="button" className={clase} onClick={() => setAbierto(true)}>
        {boton}
      </button>
      {abierto && (
        <CerrarCtx.Provider value={cerrar}>
          <div className="scrim" onClick={cerrar} />
          <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby={id}>
            <header>
              <h2 id={id}>{titulo}</h2>
              <button className="x" type="button" aria-label="Cerrar" onClick={cerrar}>
                <Icono nombre="x" tam={22} />
              </button>
            </header>
            {children}
          </aside>
        </CerrarCtx.Provider>
      )}
    </>
  );
}

// Formulario que llama a una acción de servidor; al guardar bien, cierra el panel.
export function Formulario({
  accion,
  children,
  textoBoton = "Guardar",
}: {
  accion: (estado: EstadoForm, datos: FormData) => Promise<EstadoForm>;
  children: ReactNode;
  textoBoton?: string;
}) {
  const [estado, enviar, pendiente] = useActionState(accion, {});
  const cerrar = useContext(CerrarCtx);
  useEffect(() => {
    if (estado.ok) {
      avisar(estado.ok);
      cerrar();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado.sello]);

  // Enviar sin que React vacíe el formulario: si hay un error, lo escrito se conserva.
  const [, empezar] = useTransition();
  const alEnviar = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    empezar(() => enviar(datos));
  };

  return (
    <form onSubmit={alEnviar} className="drawer-form" noValidate>
      <div className="drawer-body">
        {children}
        {estado.error && (
          <p className="msg err" role="alert">
            {estado.error}
          </p>
        )}
      </div>
      <footer>
        <button className="btn" type="button" onClick={cerrar}>
          Cancelar
        </button>
        <button className="btn primary" type="submit" disabled={pendiente}>
          {pendiente ? "Guardando…" : textoBoton}
        </button>
      </footer>
    </form>
  );
}

// Botón que ejecuta una acción (archivar, restaurar…), con confirmación opcional.
export function BotonAccion({
  accion,
  children,
  clase = "btn link",
  confirmar,
}: {
  accion: () => Promise<EstadoForm>;
  children: ReactNode;
  clase?: string;
  confirmar?: { titulo: string; texto: string };
}) {
  const [preguntando, setPreguntando] = useState(false);
  const [pendiente, empezar] = useTransition();
  const id = useId();

  const ejecutar = () =>
    empezar(async () => {
      const r = await accion();
      setPreguntando(false);
      avisar(r.ok ?? r.error ?? "Hecho");
    });

  return (
    <>
      <button type="button" className={clase} disabled={pendiente} onClick={() => (confirmar ? setPreguntando(true) : ejecutar())}>
        {children}
      </button>
      {preguntando && confirmar && (
        <>
          <div className="scrim" onClick={() => setPreguntando(false)} />
          <aside className="drawer confirmar" role="alertdialog" aria-modal="true" aria-labelledby={id}>
            <header>
              <h2 id={id}>{confirmar.titulo}</h2>
            </header>
            <div className="drawer-body">
              <p style={{ margin: 0 }}>{confirmar.texto}</p>
            </div>
            <footer>
              <button className="btn" type="button" onClick={() => setPreguntando(false)}>
                Cancelar
              </button>
              <button className="btn primary" type="button" autoFocus disabled={pendiente} onClick={ejecutar}>
                {pendiente ? "Un momento…" : "Confirmar"}
              </button>
            </footer>
          </aside>
        </>
      )}
    </>
  );
}
