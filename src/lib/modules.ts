export type FieldType = "text" | "number" | "money" | "date" | "select" | "textarea" | "sector" | "parcela";

export type Field = {
  name: string;
  label: string;
  type: FieldType;
  options?: string[];
  required?: boolean;
  /** Se muestra como columna en la lista */
  list?: boolean;
  /** Campo que puede rellenar el OCR */
  ocr?: "fecha" | "importe" | "proveedor" | "numero" | "texto";
};

export type ModuleDef = {
  slug: string;
  table: string;
  title: string;
  singular: string;
  icon: string;
  description: string;
  fields: Field[];
  /** Permite escanear un documento con OCR para rellenar el formulario */
  ocr?: boolean;
  /** Campo numérico que se suma en el total de la lista */
  totalField?: string;
};

export const MODULES: ModuleDef[] = [
  {
    slug: "gastos",
    table: "gastos",
    title: "Gastos",
    singular: "gasto",
    icon: "€",
    description: "Facturas y tickets de la explotación",
    ocr: true,
    totalField: "importe",
    fields: [
      { name: "fecha", label: "Fecha", type: "date", required: true, list: true, ocr: "fecha" },
      { name: "proveedor", label: "Proveedor", type: "text", list: true, ocr: "proveedor" },
      { name: "concepto", label: "Concepto", type: "text", required: true, list: true },
      {
        name: "categoria",
        label: "Categoría",
        type: "select",
        list: true,
        options: ["Abonos", "Fitosanitarios", "Semillas y planta", "Gasóleo", "Agua y riego", "Mano de obra", "Maquinaria", "Reparaciones", "Seguros", "Otros"],
      },
      { name: "importe", label: "Importe (€)", type: "money", required: true, list: true, ocr: "importe" },
      { name: "parcela_id", label: "Parcela", type: "parcela" },
      { name: "sector_id", label: "Sector", type: "sector" },
      { name: "notas", label: "Notas", type: "textarea", ocr: "texto" },
    ],
  },
  {
    slug: "albaranes",
    table: "albaranes",
    title: "Albaranes",
    singular: "albarán",
    icon: "🧾",
    description: "Albaranes de entrada y salida",
    ocr: true,
    totalField: "importe",
    fields: [
      { name: "fecha", label: "Fecha", type: "date", required: true, list: true, ocr: "fecha" },
      { name: "numero", label: "Nº albarán", type: "text", list: true, ocr: "numero" },
      { name: "tipo", label: "Tipo", type: "select", options: ["Entrada", "Salida"], required: true, list: true },
      { name: "empresa", label: "Proveedor / cliente", type: "text", list: true, ocr: "proveedor" },
      { name: "importe", label: "Importe (€)", type: "money", list: true, ocr: "importe" },
      { name: "texto", label: "Contenido", type: "textarea", ocr: "texto" },
    ],
  },
  {
    slug: "stock",
    table: "stock",
    title: "Stock",
    singular: "producto",
    icon: "📦",
    description: "Productos en almacén",
    fields: [
      { name: "producto", label: "Producto", type: "text", required: true, list: true },
      { name: "tipo", label: "Tipo", type: "select", list: true, options: ["Abono", "Fitosanitario", "Semilla / planta", "Gasóleo", "Envases", "Otros"] },
      { name: "cantidad", label: "Cantidad", type: "number", required: true, list: true },
      { name: "unidad", label: "Unidad", type: "select", list: true, options: ["kg", "L", "unidades", "sacos", "cajas"] },
      { name: "minimo", label: "Aviso si baja de", type: "number" },
      { name: "ubicacion", label: "Ubicación", type: "text" },
    ],
  },
  {
    slug: "riego",
    table: "riegos",
    title: "Riego",
    singular: "riego",
    icon: "💧",
    description: "Registro de riegos por sector",
    totalField: "m3",
    fields: [
      { name: "fecha", label: "Fecha", type: "date", required: true, list: true },
      { name: "sector_id", label: "Sector", type: "sector", required: true, list: true },
      { name: "horas", label: "Horas", type: "number", list: true },
      { name: "m3", label: "Agua (m³)", type: "number", list: true },
      { name: "abonado", label: "Fertirrigación", type: "text" },
      { name: "notas", label: "Notas", type: "textarea" },
    ],
  },
  {
    slug: "cosechas",
    table: "cosechas",
    title: "Cosechas",
    singular: "cosecha",
    icon: "🌾",
    description: "Kilos recogidos por sector",
    totalField: "kg",
    fields: [
      { name: "fecha", label: "Fecha", type: "date", required: true, list: true },
      { name: "sector_id", label: "Sector", type: "sector", required: true, list: true },
      { name: "cultivo", label: "Cultivo", type: "text", list: true },
      { name: "kg", label: "Kilos", type: "number", required: true, list: true },
      { name: "calidad", label: "Calidad", type: "select", options: ["Extra", "Primera", "Segunda", "Industria"] },
      { name: "notas", label: "Notas", type: "textarea" },
    ],
  },
  {
    slug: "entregas",
    table: "entregas",
    title: "Entregas",
    singular: "entrega",
    icon: "🚚",
    description: "Entregas a cooperativa o clientes",
    totalField: "kg",
    fields: [
      { name: "fecha", label: "Fecha", type: "date", required: true, list: true },
      { name: "destino", label: "Cooperativa / cliente", type: "text", required: true, list: true },
      { name: "producto", label: "Producto", type: "text", list: true },
      { name: "kg", label: "Kilos", type: "number", required: true, list: true },
      { name: "precio_kg", label: "Precio €/kg", type: "money" },
      { name: "albaran", label: "Nº albarán", type: "text", list: true },
    ],
  },
];

export function getModule(slug: string) {
  return MODULES.find((m) => m.slug === slug);
}
