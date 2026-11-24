import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { SpriteIconos } from "@/components/iconos";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const grotesk = Space_Grotesk({ variable: "--font-grotesk", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "JUNEXA Agrocontrol",
  description: "Gestión de explotaciones agrícolas: rentabilidad, agua y documentos.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${inter.variable} ${grotesk.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <SpriteIconos />
        {children}
      </body>
    </html>
  );
}
