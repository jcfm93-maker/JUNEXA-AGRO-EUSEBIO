import { notFound } from "next/navigation";
import ModuleCrud from "@/components/ModuleCrud";
import { getModule, MODULES } from "@/lib/modules";

export function generateStaticParams() {
  return MODULES.map((m) => ({ modulo: m.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ modulo: string }> }) {
  const { modulo } = await params;
  return { title: getModule(modulo)?.title ?? "Módulo" };
}

export default async function ModuloPage({ params }: { params: Promise<{ modulo: string }> }) {
  const { modulo } = await params;
  const mod = getModule(modulo);
  if (!mod) notFound();
  return <ModuleCrud mod={mod} />;
}
