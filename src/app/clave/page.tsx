import { Logo } from "@/components/iconos";
import { FormularioClave } from "./formulario";

export default function PaginaClave() {
  return (
    <main className="acceso">
      <div className="caja" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <span className="logo">
          <Logo tam={48} />
        </span>
        <div>
          <h1 style={{ fontSize: 24 }}>Acceso a la explotación</h1>
          <p style={{ margin: "4px 0 0", color: "var(--muted)", fontSize: 14 }}>Escribe la clave una vez. Este dispositivo la recordará.</p>
        </div>
        <FormularioClave />
      </div>
    </main>
  );
}
