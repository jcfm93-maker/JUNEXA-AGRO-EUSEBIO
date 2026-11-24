import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { FormularioEmpresa } from "./formulario";

// Todas estas pantallas dependen de la sesión: se renderizan en cada petición.
export const instant = false;

export default async function NuevaEmpresa() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-linea bg-white p-8 shadow-sm">
        <h1 className="font-titulo text-2xl font-semibold">Da de alta tu explotación</h1>
        <p className="mt-1 mb-6 text-sm text-gris">Serás su administrador. Más adelante podrás invitar a encargados y trabajadores.</p>
        <FormularioEmpresa />
      </div>
    </main>
  );
}
