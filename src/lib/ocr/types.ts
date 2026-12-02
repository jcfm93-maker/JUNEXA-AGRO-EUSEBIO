export type Confianza = "alta" | "media" | "baja";

export type Campo<T> = { valor: T | null; confianza: Confianza };

export type LineaProducto = {
  descripcion: string;
  cantidad: number | null;
  unidad: string | null;
  precioUnitario: number | null;
  importe: number | null;
  confianza: Confianza;
};

export type TipoDocumento = "Factura" | "Albarán" | "Ticket" | "Recibo";

export type DatosExtraidos = {
  proveedor: { nombre: Campo<string>; cif: Campo<string>; direccion: Campo<string> };
  documento: { tipo: Campo<TipoDocumento>; numero: Campo<string>; fecha: Campo<string>; concepto: Campo<string> };
  importes: {
    base: Campo<number>;
    ivaPct: Campo<number>;
    cuotaIva: Campo<number>;
    descuentos: Campo<number>;
    total: Campo<number>;
  };
  lineas: LineaProducto[];
  avisos: string[];
};

export type ResultadoOcr = DatosExtraidos & {
  legible: boolean;
  /** Confianza media de Tesseract (0-100) */
  confianzaOcr: number;
  paginas: number;
  /** SHA-256 del archivo original, para detectar duplicados y enlazar el documento */
  hash: string;
  nombreArchivo: string;
  tipoArchivo: string;
  texto: string;
  /** Milisegundos de proceso */
  duracionMs: number;
  /** Rotación aplicada (grados) por página */
  rotaciones: number[];
};
