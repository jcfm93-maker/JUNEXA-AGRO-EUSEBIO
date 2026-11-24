import { FormularioAcceso } from "./formulario";

// Todas estas pantallas dependen de la sesión: se renderizan en cada petición.
export const instant = false;

export default async function PaginaLogin({ searchParams }: PageProps<"/login">) {
  const { modo } = await searchParams;
  const registro = modo === "registro";

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm rounded-2xl border border-linea bg-white p-8 shadow-sm">
        <p className="font-titulo text-xl font-semibold text-campo-oscuro">JUNEXA Agro</p>
        <h1 className="mt-6 font-titulo text-2xl font-semibold">{registro ? "Crear cuenta" : "Iniciar sesión"}</h1>
        <p className="mt-1 mb-6 text-sm text-gris">
          {registro ? "Después darás de alta tu explotación." : "Accede a la gestión de tu explotación."}
        </p>
        <FormularioAcceso key={registro ? "r" : "e"} modo={registro ? "registro" : "entrar"} />
      </div>
    </main>
  );
}
