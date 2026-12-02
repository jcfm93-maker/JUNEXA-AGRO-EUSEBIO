"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { signOut } from "@/lib/auth";
import { db } from "@/lib/db";
import { MODULES } from "@/lib/modules";
import { formatHa, formatNumero } from "@/lib/format";

type Resumen = Record<string, { n: number; total?: number }>;

export default function Inicio() {
  const router = useRouter();
  const [res, setRes] = useState<Resumen>({});
  const [ha, setHa] = useState<{ parcelas: number; sectores: number; ha: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const out: Resumen = {};
        for (const m of MODULES) {
          const rows = await db.list(m.table);
          out[m.slug] = {
            n: rows.length,
            total: m.totalField ? rows.reduce((s, r) => s + (Number(r[m.totalField!]) || 0), 0) : undefined,
          };
        }
        setRes(out);
        const parcelas = await db.list("parcelas");
        const sectores = await db.list("sectores");
        setHa({ parcelas: parcelas.length, sectores: sectores.length, ha: parcelas.reduce((s, p) => s + (Number(p.superficie_ha) || 0), 0) });
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    })();
  }, []);

  return (
    <>
      <div className="cabecera">
        <div>
          <h1>Inicio</h1>
          <p>Resumen de tu explotación</p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={async () => { await signOut(); router.replace("/login"); }}>Salir</button>
      </div>
      {error && <p className="error">No se pudieron cargar los datos: {error}</p>}
      <div className="grid-mod">
        <Link href="/mapa" className="tarjeta mod">
          <span className="ico">🗺️</span>
          <h3>Parcelas</h3>
          <p>Localiza tus tierras en SIGPAC y divídelas en sectores</p>
          {ha && <span className="dato">{ha.parcelas} parcelas · {ha.sectores} sectores · {formatHa(Math.round(ha.ha * 100) / 100)}</span>}
        </Link>
        {MODULES.map((m) => {
          const r = res[m.slug];
          return (
            <Link key={m.slug} href={`/m/${m.slug}`} className="tarjeta mod">
              <span className="ico">{m.icon}</span>
              <h3>{m.title}</h3>
              <p>{m.description}</p>
              {r && (
                <span className="dato">
                  {r.n} registros
                  {r.total !== undefined && r.total > 0 && ` · ${formatNumero(r.total, m.fields.find((f) => f.name === m.totalField)?.type === "money")}`}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </>
  );
}
