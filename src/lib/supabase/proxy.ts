import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { accesoDirecto, supabaseEnv } from "./env";

const RUTAS_PUBLICAS = ["/login", "/registro", "/auth"];

// Refresca la sesión en cada petición y protege las rutas privadas.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = supabaseEnv();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;
  const path = request.nextUrl.pathname;

  // Acceso directo (sin pantalla de login): se entra con la cuenta interna de la app.
  const directo = accesoDirecto();
  if (directo) {
    if (!user) {
      const { data: entrada, error } = await supabase.auth.signInWithPassword(directo);
      if (error || !entrada.session)
        return new NextResponse(`No se pudo abrir la aplicación: ${error?.message ?? "sin sesión"}`, { status: 503 });
    }
    if (path === "/login" || path.startsWith("/auth/salir")) {
      const destino = request.nextUrl.clone();
      destino.pathname = "/";
      destino.search = "";
      const r = NextResponse.redirect(destino);
      response.cookies.getAll().forEach((c) => r.cookies.set(c));
      return r;
    }
    return response;
  }

  const publica = RUTAS_PUBLICAS.some((r) => path === r || path.startsWith(`${r}/`));

  if (!user && !publica) {
    const destino = request.nextUrl.clone();
    destino.pathname = "/login";
    destino.search = "";
    return NextResponse.redirect(destino);
  }

  return response;
}
