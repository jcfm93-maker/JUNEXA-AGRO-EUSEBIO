# JUNEXA Agro · Eusebio

App de gestión de la explotación agrícola: gastos, albaranes, stock, riego, cosechas, entregas y **parcelas en mapa** (SIGPAC) con división en sectores de cultivo. Incluye **OCR gratuito** (Tesseract) para escanear tickets y albaranes.

## Funciones

- **Acceso** con usuario y contraseña. El administrador crea los usuarios y cambia contraseñas.
- **Parcelas (mapa)**
  - Busca por referencia SIGPAC (provincia, municipio, agregado, zona, polígono, parcela) o pinchando en el mapa.
  - Guarda la parcela con su superficie (todos los recintos SIGPAC unidos).
  - Divide la parcela en sectores: *Cortar con línea* o *Dibujar sector*. Cada sector tiene nombre, cultivo, color y superficie calculada.
  - Capas: ortofoto PNOA (IGN), mapa OpenStreetMap y líneas de Catastro.
- **Gastos, albaranes y entregas** con lectura automática de documentos (OCR con Tesseract en el servidor, ver abajo).
- **Stock** con aviso de producto bajo mínimo.
- **Riego / Cosechas** enlazados a sectores. **Entregas** a cooperativa o clientes.

## Puesta en marcha

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # pruebas de geometría y de extracción de datos
npm run test:ocr   # OCR real con Tesseract sobre documentos de prueba generados
```

Sin variables de entorno funciona en **modo demo**: entra con cualquier usuario y los datos se guardan en el navegador.

### Con Supabase (datos reales y multiusuario)

1. Crea un proyecto en Supabase y ejecuta `supabase/schema.sql` en el SQL Editor.
2. En *Authentication › Providers › Email* desactiva “Confirm email”.
3. Crea cada usuario en *Authentication › Users* con el email `USUARIO@usuarios.junexa-agro.app` y su contraseña. En la app entrará escribiendo solo `USUARIO`.
4. Ejecuta también `supabase/migrations/002_ocr_documentos.sql` (campos del OCR y bucket privado `documentos`).
5. Copia `.env.example` a `.env.local` (o a las variables de Vercel) y rellena `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Datos externos (gratuitos)

- SIGPAC: OGC API-Features del FEGA (`sigpac-hubcloud.es/ogcapi`, CC BY 4.0), consultado a través de `/api/sigpac`.
- Ortofoto PNOA © IGN, Catastro © DGC, OpenStreetMap © colaboradores.
- OCR: Tesseract (Apache 2.0) vía [tesseract.js](https://github.com/naptha/tesseract.js), con los modelos `spa` y `eng` incluidos en `ocr-data/`. Sin servicios de pago.

## OCR de documentos

- Ruta `POST /api/ocr` (campo `archivo`): valida tipo real y tamaño (15 MB, PDF hasta 10 páginas), endereza (EXIF, 90/180/270° e inclinación), ajusta escala, contraste, ruido y nitidez, y lee con Tesseract (español + inglés).
- Devuelve proveedor (nombre, CIF/NIF validado, dirección), documento (tipo, número, fecha, concepto), importes (base, % y cuota de IVA, descuentos, total), líneas de producto y avisos. Cada dato lleva su fiabilidad; lo que no aparece se deja vacío.
- El formulario muestra los datos para revisar, avisa de importes que no cuadran y de posibles duplicados, y solo guarda cuando el usuario confirma. Con Supabase, el original se guarda en el bucket privado `documentos` enlazado al registro.
- Código: `src/server/ocr/` (servicio) y `src/lib/ocr/` (extracción, compartida y probada en `tests/`). Detalle en `docs/ocr-entrega.md`.
