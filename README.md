# Junta de Agua · Control financiero comunitario

**[Español](#español) · [English](#english)**

**Demo en vivo · Live demo: [junta-agua-finanzas.pages.dev](https://junta-agua-finanzas.pages.dev)**

![Resumen en móvil](docs/capturas/resumen-movil.jpg)

---

# Español

Aplicación web progresiva (PWA) para que una **junta de agua comunitaria** lleve sus ingresos y egresos sin Excel: registro rápido desde el celular, resumen del mes en vivo y **Estado de Resultados en PDF** con el formato de un reporte contable en papel. Funciona sin señal y se instala como una app.

> Nació de una necesidad real (una junta rural en Honduras que llevaba sus cuentas en Excel y papel). Este repositorio es la **versión pública de demostración**: toda la información de la organización original fue reemplazada por datos ficticios y trae un **modo demo que no necesita cuentas ni servidor**.

## Demo

- **Demo en vivo:** **[junta-agua-finanzas.pages.dev](https://junta-agua-finanzas.pages.dev)**: sin registro, con un toque se entra como administrador o como solo consulta.
- **En su computadora, sin crear cuentas:**

```bash
npm install
npm run dev:demo
```

Abra la dirección que muestra la terminal y toque **«Entrar como administrador»** (o **«Entrar solo para consultar»** para ver cómo cambia la interfaz con el rol de solo lectura). Los datos son ficticios, se generan según la fecha de hoy y viven solo en su navegador; el botón **«Restablecer datos»** los vuelve a crear.

| Resumen (escritorio, oscuro) | Reportes (escritorio) |
|---|---|
| ![Resumen en escritorio](docs/capturas/resumen-escritorio-oscuro.jpg) | ![Reportes en escritorio](docs/capturas/reportes-escritorio.jpg) |

| Resumen (móvil) | Movimientos (móvil) |
|---|---|
| <img src="docs/capturas/resumen-movil.jpg" width="260" alt="Resumen en móvil"> | <img src="docs/capturas/movimientos-movil.jpg" width="260" alt="Movimientos en móvil"> |

## Funcionalidades

- **Registro rápido**: elegir el concepto, con su tarifa ya cargada (por ejemplo, una cuota fija), método (efectivo / transferencia), cantidad, fecha y nota. Un registro puede agrupar varios recibos iguales.
- **Resumen del mes en vivo**: balance neto, ingresos y egresos con comparación contra el mes anterior, gráfico por semana y desglose efectivo vs. transferencia (el neto en efectivo es lo que debería haber en caja).
- **Movimientos**: lista por día con filtros (todos / ingresos / egresos), navegación por mes, **edición y eliminación** con confirmación dentro de la app.
- **Estado de Resultados en PDF** por rango de fechas: filas por concepto y método, columna VALOR solo en tarifas fijas, totales y balance. Se puede descargar o compartir (Web Share API).
- **Funciona sin señal**: los registros se guardan en el dispositivo y se envían solos al volver la conexión, **sin duplicarse** (cada registro lleva un UUID generado en el cliente; la base rechaza el duplicado y la cola lo trata como ya enviado). Los últimos resúmenes y reportes se muestran desde caché.
- **Actualización en vivo** entre dispositivos (Supabase Realtime).
- **Roles**: `admin`, `tesorero` (registran, editan y eliminan) y `consulta` (solo lectura). La interfaz oculta lo que el rol no puede hacer **y** la base de datos lo impide.
- **PWA instalable** en Android, iPhone/iPad y computadora, con pantallas de carga para iOS y modo claro / oscuro.
- **Diseño adaptable**: menú inferior en el celular y superior en tablet / computadora; probado de 320 a 1440 px de ancho.

## Tecnologías

| Capa | Tecnología |
|---|---|
| Interfaz | React 19, TypeScript, Vite, React Router |
| Estilos y componentes | Tailwind CSS v4, shadcn/ui (Radix UI), Lucide, Vaul, Sonner, fuente Geist |
| Gráficos | Recharts (carga diferida) |
| PDF | jsPDF + jspdf-autotable (carga diferida) |
| PWA | vite-plugin-pwa (Workbox), `@vite-pwa/assets-generator` + script con `sharp` para íconos y pantallas de carga |
| Backend | Supabase: PostgreSQL, Auth, PostgREST, Realtime |
| Seguridad de datos | Row Level Security, triggers, funciones `security invoker` |

## Arquitectura

```mermaid
flowchart LR
  subgraph Cliente["Navegador (PWA · React + Vite)"]
    UI["Resumen · Registrar<br/>Movimientos · Reportes"]
    Cola["Cola sin señal<br/>(localStorage + UUID)"]
    PDF["Generador de PDF<br/>(jsPDF)"]
  end
  UI --> SB["supabase-js"]
  Cola --> SB
  SB -- "HTTPS + JWT" --> API["Supabase<br/>Auth · PostgREST · Realtime"]
  API --> DB[("PostgreSQL<br/>RLS · triggers · funciones SQL")]
  SB -. "modo demo" .-> Demo["Servidor simulado<br/>en el navegador"]
```

**Modelo de datos** (`supabase/migrations/`)

| Tabla | Para qué sirve |
|---|---|
| `perfiles` | Un perfil por usuario con su rol. Sin perfil, un usuario autenticado no ve nada. |
| `categorias` | Conceptos (filas del reporte): tipo, tarifa fija opcional, si se desglosa por método y su orden. |
| `movimientos` | Cada ingreso o egreso. `total = cantidad × monto_unitario` es una **columna generada** por la base, nunca se calcula a mano. |

**Decisiones de diseño**

- **La seguridad vive en la base de datos, no en la interfaz.** Las políticas RLS y la función `rol_actual()` deciden quién lee, registra, edita o elimina. La clave que usa el navegador es solo la pública.
- **Integridad de la autoría.** Un trigger impide cambiar `creado_por` y `creado_en`, aunque el rol pueda editar el resto. Al borrar un usuario, sus movimientos se conservan sin autor.
- **Los reportes se calculan en SQL.** `resumen_periodo` y `reporte_estado_resultados` agregan en el servidor; el cliente solo da formato. Así el resumen y el PDF no pueden discrepar (se verifica en las pruebas).
- **Idempotencia sin conexión.** El identificador del movimiento nace en el cliente; reenviar la cola es seguro.
- **Demo sin duplicar la aplicación.** En modo demo, `supabase-js` recibe un `fetch` propio (`src/demo/servidor.ts`) que responde con el mismo formato de PostgREST y GoTrue. La app corre **sin cambios** sobre datos simulados. La bandera es una constante de compilación (`vite --mode demo`): una compilación normal **no incluye** nada de la demo.
- **Carga rápida con poca señal**: gráficos y PDF se descargan solo cuando se abren esas pantallas.

## Estructura del proyecto

```
src/
  components/    UI compartida (shadcn/ui en ui/), Layout, instalación de la PWA
  features/      auth · dashboard · registro · movimientos · reportes (incluye generarPdf.ts)
  hooks/         useConsulta (consultas con caché y modo sin señal), useCategorias
  lib/           supabase, colaOffline, enVivo, fechas, formato, tipos, marca, demo
  demo/          servidor simulado y datos ficticios (solo con --mode demo)
supabase/
  migrations/    esquema, RLS, funciones, permisos (se ejecutan en orden)
  seed.sql       datos de ejemplo 100 % ficticios
scripts/         generación de íconos de la PWA
```

## Instalación

Requisitos: **Node.js ^20.19 o ≥22.12** (lo que pide Vite 8) y npm.

### A) Solo la demo (sin cuentas)

```bash
npm install
npm run dev:demo        # desarrollo
npm run build:demo      # compilación de la demo en dist/
```

### B) Con su propio proyecto de Supabase

1. Cree un proyecto gratuito en [supabase.com](https://supabase.com) (use uno **de pruebas**, no uno con datos reales).
2. En **SQL Editor**, ejecute en orden los archivos de `supabase/migrations/` y luego `supabase/seed.sql`.
3. En **Authentication → Users → Add user**, cree un usuario (marque *Auto Confirm*). Luego, en el SQL Editor, déle un perfil:

   ```sql
   insert into public.perfiles (id, nombre, rol)
   select id, 'Usuario Demo', 'admin'
   from auth.users where email = 'su-correo@ejemplo.com'
   on conflict (id) do update set nombre = excluded.nombre, rol = excluded.rol;
   ```
4. En **Authentication → Sign In / Providers**, desactive *Allow new users to sign up* (los usuarios los crea el administrador).
5. Copie `.env.example` como `.env` y escriba la **URL** y la clave **pública** (`anon` / `publishable`) de **Settings → API**. Nunca la clave `service_role`.
6. Inicie:

   ```bash
   npm install
   npm run dev
   ```

### Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` / `npm run build` | Desarrollo / compilación de producción (con su Supabase) |
| `npm run dev:demo` / `npm run build:demo` | Desarrollo / compilación de la demo con datos ficticios |
| `npm run preview` | Sirve localmente lo compilado en `dist/` |
| `npm run iconos` | Regenera los íconos de la PWA |

### Publicar la demo

`npm run build:demo` deja un sitio estático en `dist/`, que se puede subir a cualquier hosting estático con reescritura a `index.html` (Cloudflare Pages, Netlify, Vercel). `public/_headers` ya trae las cabeceras del manifiesto y del service worker. La demo en vivo está desplegada así, en Cloudflare Pages. Este repositorio **no publica nada por sí solo**: el flujo de CI solo compila.

## Seguridad y privacidad

- El repositorio **no contiene** claves privadas, `.env`, URLs de proyectos reales, correos ni cifras reales; `.env.example` solo tiene marcadores.
- El navegador solo usa la clave pública de Supabase; la protección de los datos es la RLS.
- Los usuarios y la contraseña de la demo (`admin@ejemplo.com` / `consulta@ejemplo.com`, `demo1234`) son ficticios y no dan acceso a ningún servicio: no existe ningún servidor detrás.
- Si encuentra un problema de seguridad, por favor escríbame por mi perfil de GitHub (ver Autor) en lugar de abrir un *issue* público.

## Desarrollo asistido por IA

Este proyecto se construyó con un flujo de trabajo **asistido por inteligencia artificial** (Claude Code, de Anthropic). Quien lo dirige define los requisitos con la persona usuaria, revisa cada cambio, prueba la app en dispositivos reales y decide qué se publica; la IA escribe, refactoriza y verifica código bajo esa dirección. Además de compilar con TypeScript estricto, la verificación incluyó:

- pruebas SQL **con reversión automática** (roles, RLS, triggers, cuadre resumen = reporte);
- recorridos de punta a punta de los flujos principales sobre una base simulada (registrar, editar, eliminar, sin señal, PDF, rol de solo consulta);
- revisión visual en celular, tablet y computadora, en modo claro y oscuro.

**Lo que aún no tiene:** una suite de pruebas automatizadas (unitarias y de extremo a extremo) en el repositorio; es el siguiente paso natural.

## Próximos pasos

Pruebas automatizadas (Vitest + Playwright), internacionalización y otras monedas, varias organizaciones en una misma instalación, bitácora de cambios, exportación a Excel.

## Licencia y autoría

[MIT](LICENSE). Autor: **SmokeTKg** · [github.com/SmokeTKg](https://github.com/SmokeTKg)

---

# English

A **Progressive Web App (PWA)** that lets a **community water board** keep its income and expenses without spreadsheets: fast entry from a phone, a live monthly summary and a **PDF income statement** that follows the layout of a paper accounting report. It works offline and installs like a native app.

> It started from a real need (a rural water board in Honduras that kept its books in Excel and on paper). This repository is the **public demo version**: all data from the original organization was replaced with fictional data, and it ships a **demo mode that needs no accounts and no server**.

## Demo

- **Live demo:** **[junta-agua-finanzas.pages.dev](https://junta-agua-finanzas.pages.dev)**: no sign-up, one click to enter as admin or read-only.
- **On your machine, no accounts needed:**

```bash
npm install
npm run dev:demo
```

Open the printed address and click **“Entrar como administrador”** (admin) or **“Entrar solo para consultar”** (read-only) to see how the UI changes with the role. All data is fictional, generated from today's date and stored only in your browser; **“Restablecer datos”** regenerates it. (The interface language is Spanish.)

## Features

- **Fast entry**: pick a concept with its fixed fee pre-filled, payment method (cash / transfer), quantity, date and note. One entry can group several identical receipts.
- **Live monthly summary**: net balance, income and expenses compared with the previous month, weekly chart, and a cash vs. transfer breakdown (net cash is what should be in the cash box).
- **Transactions**: day-grouped list with filters, month navigation, **edit and delete** with an in-app confirmation.
- **PDF income statement** for any date range: rows per concept and payment method, a VALUE column only for fixed fees, totals and balance. Download or share (Web Share API).
- **Offline-first entry**: records are saved on the device and sent automatically when the connection returns, **without duplicates** (each record carries a client-generated UUID; the database rejects a repeat and the queue treats it as already sent). Recent summaries and reports are served from a local cache.
- **Live updates** across devices (Supabase Realtime).
- **Roles**: `admin` and `tesorero` (create, edit, delete) and `consulta` (read-only). The UI hides what a role cannot do **and** the database enforces it.
- **Installable PWA** on Android, iPhone/iPad and desktop, with iOS splash screens and light / dark themes.
- **Responsive**: bottom navigation on phones, top navigation on tablets and desktops; checked from 320 to 1440 px.

## Tech stack

| Layer | Technology |
|---|---|
| UI | React 19, TypeScript, Vite, React Router |
| Styling & components | Tailwind CSS v4, shadcn/ui (Radix UI), Lucide, Vaul, Sonner, Geist font |
| Charts | Recharts (lazy-loaded) |
| PDF | jsPDF + jspdf-autotable (lazy-loaded) |
| PWA | vite-plugin-pwa (Workbox), `@vite-pwa/assets-generator` + a `sharp` script for icons and splash screens |
| Backend | Supabase: PostgreSQL, Auth, PostgREST, Realtime |
| Data security | Row Level Security, triggers, `security invoker` functions |

## Architecture

```mermaid
flowchart LR
  subgraph Client["Browser (PWA · React + Vite)"]
    UI["Summary · New entry<br/>Transactions · Reports"]
    Queue["Offline queue<br/>(localStorage + UUID)"]
    PDF["PDF generator<br/>(jsPDF)"]
  end
  UI --> SB["supabase-js"]
  Queue --> SB
  SB -- "HTTPS + JWT" --> API["Supabase<br/>Auth · PostgREST · Realtime"]
  API --> DB[("PostgreSQL<br/>RLS · triggers · SQL functions")]
  SB -. "demo mode" .-> Demo["Simulated server<br/>in the browser"]
```

**Data model** (`supabase/migrations/`)

| Table | Purpose |
|---|---|
| `perfiles` (profiles) | One profile per user, with a role. An authenticated user without a profile sees nothing. |
| `categorias` (concepts) | The report's rows: type, optional fixed fee, whether it is split by payment method, and its order. |
| `movimientos` (transactions) | Every income or expense. `total = quantity × unit amount` is a **generated column**, never computed by hand. |

**Design decisions**

- **Security lives in the database, not in the UI.** RLS policies and the `rol_actual()` function decide who can read, create, edit or delete. The browser only ever holds the public key.
- **Authorship integrity.** A trigger prevents changing `creado_por` and `creado_en`, even for roles that can edit everything else. Deleting a user keeps their transactions, authorless.
- **Reports are computed in SQL.** `resumen_periodo` and `reporte_estado_resultados` aggregate on the server; the client only formats. The summary and the PDF therefore cannot disagree (this is checked in the tests).
- **Offline idempotency.** The transaction ID is created on the client, so replaying the queue is safe.
- **A demo without duplicating the app.** In demo mode, `supabase-js` receives a custom `fetch` (`src/demo/servidor.ts`) that answers in the same PostgREST / GoTrue format, so the app runs **unchanged** on simulated data. The switch is a compile-time constant (`vite --mode demo`): a normal build **contains none** of the demo code.
- **Fast on poor networks**: charts and PDF code are downloaded only when those screens open.

## Project structure

```
src/
  components/    shared UI (shadcn/ui in ui/), Layout, PWA install flow
  features/      auth · dashboard · registro · movimientos · reportes (incl. generarPdf.ts)
  hooks/         useConsulta (cached queries, offline mode), useCategorias
  lib/           supabase, colaOffline, enVivo, fechas, formato, tipos, marca, demo
  demo/          simulated server and fictional data (only with --mode demo)
supabase/
  migrations/    schema, RLS, functions, grants (run in order)
  seed.sql       100% fictional sample data
scripts/         PWA icon generation
```

## Getting started

Requirements: **Node.js ^20.19 or ≥22.12** (what Vite 8 requires) and npm.

### A) Demo only (no accounts)

```bash
npm install
npm run dev:demo        # development
npm run build:demo      # demo build into dist/
```

### B) With your own Supabase project

1. Create a free project at [supabase.com](https://supabase.com) (use a **throwaway** one, never one with real data).
2. In the **SQL Editor**, run the files in `supabase/migrations/` in order, then `supabase/seed.sql`.
3. In **Authentication → Users → Add user**, create a user (tick *Auto Confirm*). Then give them a profile in the SQL Editor:

   ```sql
   insert into public.perfiles (id, nombre, rol)
   select id, 'Demo User', 'admin'
   from auth.users where email = 'your-email@example.com'
   on conflict (id) do update set nombre = excluded.nombre, rol = excluded.rol;
   ```
4. In **Authentication → Sign In / Providers**, turn off *Allow new users to sign up* (admins create users).
5. Copy `.env.example` to `.env` and fill in the **URL** and the **public** key (`anon` / `publishable`) from **Settings → API**. Never the `service_role` key.
6. Run:

   ```bash
   npm install
   npm run dev
   ```

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `npm run build` | Development / production build (against your Supabase) |
| `npm run dev:demo` / `npm run build:demo` | Development / build of the fictional-data demo |
| `npm run preview` | Serves the `dist/` build locally |
| `npm run iconos` | Regenerates the PWA icons |

### Publishing the demo

`npm run build:demo` outputs a static site in `dist/`, deployable to any static host with a rewrite to `index.html` (Cloudflare Pages, Netlify, Vercel). `public/_headers` already sets the manifest and service-worker headers. The live demo is deployed exactly this way, on Cloudflare Pages. This repository **does not publish anything by itself**: the CI workflow only builds.

## Security & privacy

- The repository **contains no** private keys, `.env` files, real project URLs, emails or real figures; `.env.example` holds placeholders only.
- The browser only uses Supabase's public key; data protection is enforced by RLS.
- The demo users and password (`admin@ejemplo.com` / `consulta@ejemplo.com`, `demo1234`) are fictional and unlock nothing: there is no server behind them.
- If you find a security issue, please reach out through my GitHub profile (see Author) instead of opening a public issue.

## AI-assisted development

This project was built with an **AI-assisted workflow** (Claude Code by Anthropic). The person directing it defines the requirements with the end user, reviews every change, tests the app on real devices and decides what ships; the AI writes, refactors and verifies code under that direction. Besides strict TypeScript compilation, verification included:

- SQL tests **with automatic rollback** (roles, RLS, triggers, summary = report reconciliation);
- end-to-end walkthroughs of the main flows on a simulated backend (create, edit, delete, offline, PDF, read-only role);
- visual review on phone, tablet and desktop, in light and dark themes.

**What it does not have yet:** an automated test suite (unit and end-to-end) in the repository; it is the natural next step.

## Roadmap

Automated tests (Vitest + Playwright), internationalization and other currencies, multiple organizations per installation, an audit log, Excel export.

## License & author

[MIT](LICENSE). Author: **SmokeTKg** · [github.com/SmokeTKg](https://github.com/SmokeTKg)

---

*Third-party credits: [shadcn/ui](https://ui.shadcn.com), [Radix UI](https://www.radix-ui.com), [Lucide](https://lucide.dev), [Recharts](https://recharts.org), [Geist](https://vercel.com/font) (SIL OFL), [jsPDF](https://github.com/parallax/jsPDF), [Supabase](https://supabase.com).*