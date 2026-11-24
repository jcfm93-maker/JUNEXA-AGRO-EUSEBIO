import { Logo } from "@/components/iconos";
import { FormularioAcceso } from "./formulario";

// Todas estas pantallas dependen de la sesión: se renderizan en cada petición.
export const instant = false;

export default async function PaginaLogin({ searchParams }: PageProps<"/login">) {
  const { modo } = await searchParams;
  const registro = modo === "registro";

  return (
    <main className="acceso">
      <div className="caja">
        <span className="logo">
          <Logo tam={48} />
        </span>
        <h1 className="mt-6 font-titulo text-2xl font-semibold">{registro ? "Crear cuenta" : "Iniciar sesión"}</h1>
        <p className="mt-1 mb-6 text-sm text-gris">
          {registro ? "Después darás de alta tu explotación." : "Accede a la gestión de tu explotación."}
        </p>
        <FormularioAcceso key={registro ? "r" : "e"} modo={registro ? "registro" : "entrar"} />
      </div>
    </main>
  );
}
