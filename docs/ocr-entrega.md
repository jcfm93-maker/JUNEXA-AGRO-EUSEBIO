# OCR con Tesseract: informe de entrega

## 1. Archivos creados y modificados

**Creados**
- `src/server/ocr/validar.ts`: comprueba el tipo real del archivo por sus primeros bytes, el tamaño (15 MB) y las páginas (10).
- `src/server/ocr/preprocesar.ts`: corrige la orientación EXIF, pasa a gris, ajusta la escala al tamaño de letra, corrige la inclinación (±10°) y mejora contraste, ruido y nitidez.
- `src/server/ocr/pdf.ts`: convierte cada página del PDF en imagen a unos 250 ppp.
- `src/server/ocr/motor.ts`: worker de Tesseract reutilizable (spa + eng, LSTM) que reconstruye las filas de las tablas.
- `src/server/ocr/servicio.ts`: el servicio único. Detecta si la página está girada 90/180/270°, procesa cada página y devuelve el resultado estructurado.
- `src/app/api/ocr/route.ts`: ruta `POST /api/ocr`. Comprueba la sesión, limita las peticiones por IP y no muestra rutas internas en los errores.
- `src/lib/ocr/extract.ts`: reglas de extracción (proveedor, documento, importes, IVA, líneas) y comprobaciones cruzadas.
- `src/lib/ocr/nif.ts`: valida DNI, NIE y CIF, y corrige confusiones típicas del OCR (B↔8, Z↔7…) solo si el resultado es válido.
- `src/lib/ocr/mapear.ts`: pasa los datos leídos a los campos de cada módulo.
- `src/lib/ocr/duplicados.ts`: detecta posibles duplicados.
- `src/lib/ocr/types.ts`: tipos compartidos.
- `src/lib/documentos.ts`: guarda el original en Supabase Storage al confirmar y da un enlace temporal para verlo.
- `ocr-data/spa.traineddata.gz` y `ocr-data/eng.traineddata.gz`: modelos de idioma de Tesseract (tessdata 4.0 best_int, unos 5 MB en total).
- `supabase/migrations/002_ocr_documentos.sql`: cambios de base de datos.
- `tests/extract.test.ts`, `tests/ocr.test.ts`, `tests/documentos.ts`: pruebas.
- `docs/ocr-entrega.md`: este informe.

**Modificados**
- `src/components/OcrScanner.tsx`: reescrito. Botones para cámara y para galería o PDF, envío al servidor, revisión con indicadores, avisos y posibles duplicados.
- `src/components/ModuleCrud.tsx`: aplica los datos al formulario y marca cada campo como «Leído con seguridad», «Revisar», «Dudoso» o «No encontrado». Avisa si los importes no cuadran, pide confirmación ante un posible duplicado («Guardar igualmente»), enlaza el documento original y muestra las líneas de producto.
- `src/lib/modules.ts`: nuevos campos económicos y su correspondencia con el OCR en gastos, albaranes y entregas.
- `src/app/globals.css`: estilos de la revisión.
- `next.config.ts`: paquetes de servidor y archivos que Vercel debe incluir en la función.
- `package.json`: dependencias (`sharp`, `pdfjs-dist`, `@napi-rs/canvas`, `server-only`; `pdf-lib` solo para pruebas) y scripts de prueba.
- `README.md`, `.gitignore`.
- **Eliminado** `src/lib/ocr-parse.ts`: el OCR anterior, que funcionaba en el navegador.

## 2. Instalación y configuración de Tesseract

- **Motor:** Tesseract 5 compilado a WebAssembly (`tesseract.js` y `tesseract.js-core`), ejecutado en el servidor (Node.js). No hace falta instalar ningún binario en el sistema, así que funciona en Vercel tal cual.
- **Idiomas:** `spa` como principal y `eng` como secundario, cargados juntos. Los modelos van en el repositorio (`ocr-data/`), así que no se descarga nada en tiempo de ejecución.
- **Parámetros:** OEM LSTM, PSM 3 (segmentación automática), `preserve_interword_spaces=1` y `user_defined_dpi=300`. Las filas de las tablas se rehacen a partir de la posición de cada palabra.
- **Vercel:** `maxDuration = 60` s, runtime Node.js. `outputFileTracingIncludes` añade los modelos, el núcleo WASM y las fuentes de pdf.js a la función.
- **En otro servidor:** `npm install && npm run build && npm start`. Si en el futuro se quiere usar el binario nativo (`apt install tesseract-ocr tesseract-ocr-spa tesseract-ocr-eng`), solo hay que cambiar `src/server/ocr/motor.ts`.

## 3. Integración con los módulos

| Formulario | Datos que rellena el OCR |
|---|---|
| **Gastos** (facturas, tickets, recibos) | fecha, tipo de documento, número, proveedor, CIF/NIF, concepto, base imponible, % IVA, cuota de IVA, descuentos, total |
| **Albaranes** | fecha, número, proveedor/cliente, CIF/NIF, base, % IVA, cuota, total, contenido |
| **Entregas** (albaranes y liquidaciones de cooperativa) | fecha, cooperativa/cliente, producto, kilos (líneas en kg), precio €/kg, total, nº de albarán |

Los tres usan el mismo componente y el mismo servicio, sin código OCR duplicado. Stock, riego y cosechas no recogen información económica, así que no llevan OCR. La app no tiene módulo de contabilidad, así que no se ha creado ni tocado nada de eso.

Flujo: foto o archivo → servidor (Tesseract) → revisión con indicadores → «Usar estos datos» → el usuario corrige → «Guardar». No se guarda nada sin confirmación.

## 4. Cambios en la base de datos

En `supabase/migrations/002_ocr_documentos.sql`:
- **gastos:** `tipo_documento`, `numero`, `cif`, `base_imponible`, `iva_pct`, `cuota_iva`, `descuentos`.
- **albaranes:** `cif`, `base_imponible`, `iva_pct`, `cuota_iva`.
- **entregas:** `importe`.
- **En las tres:** `documento_hash` (SHA-256 del original, con índice para detectar duplicados), `documento_nombre`, `documento_paginas`, `documento_ruta`, `ocr_confianza` y `lineas` (jsonb).
- **Bucket privado `documentos`** (15 MB, solo imágenes y PDF), con políticas para que cada usuario acceda únicamente a su carpeta `<user_id>/`.

En modo demo, sin Supabase, los campos se guardan en el navegador como el resto de datos. El original no se guarda, porque no hay almacenamiento en servidor; queda su huella y su nombre.

## 5. Pruebas ejecutadas

- `npm test`: 16 casos de extracción (factura con tabla resumen, factura con descuento, ticket con IVA incluido, varios tipos de IVA, total descuadrado, albarán, documento ilegible, NIF/CIF/NIE) y pruebas del mapa. Todo correcto.
- `npm run test:ocr`: Tesseract real sobre 9 documentos generados. **9 de 9 correctos**:

| Documento | Resultado |
|---|---|
| Factura limpia (2 líneas) | total, base, IVA 10 %, cuota, fecha, nº, CIF y líneas correctos |
| Factura con 8 líneas | 8 líneas con cantidad, precio e importe, y los importes cuadran |
| Ticket hecho con el móvil, inclinado 4° y con poco contraste | enderezado −4°; total y fecha correctos; no inventa base ni cuota |
| Albarán girado 90° | detecta el giro; nº, fecha, total y línea en toneladas correctos |
| Factura boca abajo | detecta 180°; datos correctos |
| Factura de baja calidad (640 px, JPEG 30 %, ruido) | total, fecha, nº y CIF correctos (el CIF se corrige de «865410011» a B65410011); la línea con la cantidad mal leída sale marcada como dudosa |
| PDF escaneado de 2 páginas | 2 páginas; totales de la página 2 y 8 líneas correctos |
| PDF digital | correcto |
| Imagen ilegible (ruido) | marcada como ilegible, sin datos y con «Usar estos datos» desactivado |

Tiempos: entre 1 y 3 s por imagen y unos 4,5 s el PDF de 2 páginas (sin contar el arranque del worker).

- **Navegador (Playwright, escritorio y móvil):** gasto escaneado y guardado; el mismo documento otra vez avisa de «Posible duplicado» y pide «Guardar igualmente»; la imagen ilegible no deja aplicar datos; el PDF de 2 páginas funciona en albaranes en móvil.

## 6. Limitaciones encontradas

- **Documentos de prueba sintéticos:** se han generado por código (incluidos giros, ruido, baja calidad y PDF escaneado). Falta probar con facturas y tickets reales de vuestros proveedores; seguramente aparezcan formatos que pidan afinar alguna regla.
- **Letra manuscrita:** Tesseract no la lee de forma fiable.
- **Cantidades de un solo dígito** aisladas en una columna: a veces se leen mal en fotos pobres. Se detecta porque cantidad × precio no da el importe, y la línea sale como «Dudoso».
- **Fotos HEIC de iPhone:** se rechazan con un mensaje. Al hacer la foto desde la app, el navegador ya la envía en JPG.
- **Inclinación:** se corrige hasta ±10°. Las fotos muy en perspectiva (documento en la mesa visto de lado) no se corrigen.
- **Vercel gratuito:** máximo 60 s por petición. Un PDF de 10 páginas de mala calidad podría acercarse a ese límite. La primera petición tras un rato sin uso tarda 2 o 3 s más mientras arranca el motor.
- **Modo demo:** no hay usuarios en el servidor, así que la ruta de OCR solo está limitada por IP, y el original no se guarda. Con Supabase configurado, la ruta exige sesión y el original se guarda en el bucket privado.
- **Contabilidad:** no existe en esta app, así que no se ha tocado.

## 7. Servicios de pago

**Confirmado: no se ha incorporado ningún servicio OCR externo ni de pago.** Todo el reconocimiento lo hace Tesseract (licencia Apache 2.0) dentro de la propia app. Las demás piezas también son de código abierto y gratuitas: sharp (Apache 2.0), pdf.js (Apache 2.0) y @napi-rs/canvas (MIT). No se envía ningún documento a terceros.
