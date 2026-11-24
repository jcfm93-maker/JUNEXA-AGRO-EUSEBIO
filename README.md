# JUNEXA Agro

Aplicación de gestión para explotaciones agrícolas: rentabilidad real por parcela, control de agua,
archivo documental e histórico de operaciones. Empieza para Agro Eusebio y está preparada para
varias empresas (multi-empresa) desde el primer día.

- Plan y modelo de datos: https://claude.ai/artifact/BmyFLzzoaGzsVTwFSJZVcR
- Vista previa de pantallas: https://claude.ai/artifact/8oHUZTu9tMJVht7PkzFikR

## Stack

- Next.js 16 (App Router, TypeScript, Tailwind CSS 4)
- Supabase: Postgres con seguridad por filas (RLS), Auth y Storage

## Puesta en marcha

1. Crea un proyecto en [Supabase](https://supabase.com).
2. Aplica las migraciones de `supabase/migrations/` (con la CLI: `supabase link` y `supabase db push`,
   o pegando el SQL en el editor SQL del panel).
3. Copia `.env.example` a `.env.local` y rellena la URL y la clave publicable del proyecto.
4. `npm install` y `npm run dev`. Abre http://localhost:3000, crea una cuenta y da de alta la explotación.

## Pruebas de la base de datos

`npm run test:db` aplica las migraciones en una base de datos temporal de un Postgres local y comprueba
aislamiento entre empresas, permisos por rol, auditoría y borrado lógico:

```bash
DATABASE_URL=postgres://postgres@localhost:5432/postgres npm run test:db
```

## Reglas del modelo de datos

- Toda tabla de negocio lleva `organizacion_id` y políticas RLS basadas en `es_miembro()` y `tiene_rol()`.
- Toda tabla importante activa la auditoría con `select auditar_tabla('tabla');`.
- Los registros económicos y documentales no se borran: se archivan (`archivado_en`), y
  `select proteger_borrado('tabla');` impide el borrado físico.
- El histórico (`auditoria`) no se puede modificar ni borrar.
- Permisos: administrador y encargado crean y editan; el trabajador consulta y registra mantenimientos.
- Las claves ajenas incluyen `organizacion_id`, así un registro nunca puede apuntar a datos de otra empresa.

## Fases

1. Base: acceso, empresas y roles, auditoría, borrado lógico. Hecha.
2. Fincas, parcelas (SIGPAC), campañas y cultivos; vehículos y maquinaria con ITV, seguro y mantenimientos. Hecha.
3. Gastos y reparto entre parcelas.
4. Cosechas, ingresos y rentabilidad.
5. Control de agua.
6. Archivo documental.
7. Exportación y copias de seguridad.
