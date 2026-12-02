# JUNEXA Agro · Eusebio

App de gestión de la explotación agrícola: gastos, albaranes, stock, riego, cosechas, entregas y **parcelas en mapa** (SIGPAC) con división en sectores de cultivo. Incluye **OCR gratuito** (Tesseract) para escanear tickets y albaranes.

## Funciones

- **Acceso** con usuario y contraseña. El administrador crea los usuarios y cambia contraseñas.
- **Parcelas (mapa)**
  - Busca por referencia SIGPAC (provincia, municipio, agregado, zona, polígono, parcela) o pinchando en el mapa.
  - Guarda la parcela con su superficie (todos los recintos SIGPAC unidos).
  - Divide la parcela en sectores: *Cortar con línea* o *Dibujar sector*. Cada sector tiene nombre, cultivo, color y superficie calculada.
  - Capas: ortofoto PNOA (IGN), mapa OpenStreetMap y líneas de Catastro.
- **Gastos / Albaranes** con botón *Escanear documento*: foto → Tesseract en el navegador (español) → rellena fecha, proveedor, nº e importe para revisar.
- **Stock** con aviso de producto bajo mínimo.
- **Riego / Cosechas** enlazados a sectores. **Entregas** a cooperativa o clientes.

## Puesta en marcha

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # pruebas de geometría y OCR
```

Sin variables de entorno funciona en **modo demo**: entra con cualquier usuario y los datos se guardan en el navegador.

### Con Supabase (datos reales y multiusuario)

1. Crea un proyecto en Supabase y ejecuta `supabase/schema.sql` en el SQL Editor.
2. En *Authentication › Providers › Email* desactiva “Confirm email”.
3. Crea cada usuario en *Authentication › Users* con el email `USUARIO@usuarios.junexa-agro.app` y su contraseña. En la app entrará escribiendo solo `USUARIO`.
4. Copia `.env.example` a `.env.local` (o a las variables de Vercel) y rellena `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Datos externos (gratuitos)

- SIGPAC: OGC API-Features del FEGA (`sigpac-hubcloud.es/ogcapi`, CC BY 4.0), consultado a través de `/api/sigpac`.
- Ortofoto PNOA © IGN, Catastro © DGC, OpenStreetMap © colaboradores.
- OCR: [tesseract.js](https://github.com/naptha/tesseract.js) (Apache 2.0). Descarga los datos del idioma (~10 MB) la primera vez.
