"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signIn } from "@/lib/auth";
import { APP_NAME, DEMO_MODE } from "@/lib/config";

export default function LoginPage() {
  const router = useRouter();
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setCargando(true);
    setError(null);
    const err = await signIn(usuario, password);
    setCargando(false);
    if (err) setError(err);
    else router.replace("/inicio");
  }

  return (
    <main className="login">
      <section className="login-hero">
        <div className="marca">
          <span className="marca-logo">🌱</span> {APP_NAME.toUpperCase()}
        </div>
        <div>
          <h1>Toda tu explotación, en el bolsillo.</h1>
          <p>Gastos, albaranes, stock, riego, cosechas, entregas y parcelas en un solo lugar.</p>
        </div>
      </section>
      <section className="login-form">
        <form className="login-card" onSubmit={entrar}>
          <div>
            <h2>Bienvenido</h2>
            <p className="sub">Entra con tu nombre de usuario y tu contraseña.</p>
          </div>
          {DEMO_MODE && <div className="aviso">Modo demo: entra con cualquier usuario y contraseña. Los datos se guardan solo en este navegador.</div>}
          <div className="campo">
            <label htmlFor="usuario">Usuario</label>
            <input id="usuario" autoComplete="username" value={usuario} onChange={(e) => setUsuario(e.target.value)} autoFocus />
          </div>
          <div className="campo">
            <label htmlFor="password">Contraseña</label>
            <input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && <div className="error">{error}</div>}
          <button className="btn" disabled={cargando}>{cargando ? "Entrando…" : "Entrar"}</button>
          <p className="ayuda">¿Has olvidado la contraseña? Pídele al administrador que te ponga una nueva.</p>
        </form>
      </section>
    </main>
  );
}
