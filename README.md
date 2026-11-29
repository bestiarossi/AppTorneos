<div align="center">

  <img src="public/icons/icon.svg" alt="AppTorneos Logo" width="120" height="120" />

  # 🏆 AppTorneos
  ### Plataforma Web & PWA Mobile-First para Gestión de Torneos Deportivos y Juegos Sociales

  [![React 19](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
  [![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
  [![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
  [![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%26_Realtime-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
  [![PWA Ready](https://img.shields.io/badge/PWA-Installable-blueviolet?style=for-the-badge&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)

  <p align="center">
    <strong>Ligas · Eliminatorias · Fases de Grupos · Último en Pie · Competencias Multidisciplina por Jornadas con Subtorneos Independientes</strong>
  </p>

</div>

---

## 📌 Descripción General

**AppTorneos** es una aplicación web progresiva (PWA) de alto rendimiento diseñada para organizar, gestionar y disputar torneos competitivos y sociales entre amigos (fútbol 5, pádel, FIFA, truco, ping-pong, etc.).

A diferencia de las plataformas tradicionales de torneos, **AppTorneos** resuelve la complejidad de los **Torneos Personalizados por Jornadas**: una macro-competencia acumulativa dividida en fechas donde cada fecha alberga múltiples subtorneos independientes (con formatos, modalidades y escalas de puntos propias), manteniendo una Tabla General consolidada, estadísticas individuales por categoría, sistema de bombos equilibrados por draft y resúmenes anuales animados estilo *Spotify Wrapped*.

---

## ✨ Características Principales

### 🎯 1. Formatos de Competencia Dinámicos
* **Liga (`league`):** Todos contra todos con vueltas configurables (1 a 4+ vueltas ida/vuelta) y sistema opcional de **Desempate por Penales** (3 pts victoria directa, 2 pts victoria desempate, 1 pt derrota desempate, 0 pts derrota directa).
* **Eliminatoria Directa (`knockout`):** Partidos a ida o ida y vuelta, cruce opcional por el 3.º puesto y avance automático de llaves sincronizado en tiempo real.
* **Grupos + Eliminación (`group_stage`):** Fase de grupos configurable (clasificados directos, playoff previo, mejores terceros) con avance automático a llaves finales en potencias de 2.
* **Último en Pie (`last_standing`):** Modo de supervivencia por vidas iniciales con historial y reversión de eliminados.
* **Personalizado por Jornadas (`custom`):**
  * Selector intuitivo de jornadas con nombre editable (*"Fecha Apertura"*, *"Sábado de Asado"*).
  * Subtorneos internos independientes (Liga, Eliminatoria, Grupos, Supervivencia o Manual).
  * Escala de puntos personalizada por puesto que impacta directamente en la Tabla General.

### 🔴 2. Sorteo de Equipos en Vivo y Sincronizado (WebSockets Realtime)
* **Bolillero animado en pantalla completa** adaptado a smartphones y landscape horizontal.
* **Transmisión en directo (Admin vs. Espectador):** Cuando el organizador realiza el sorteo, a todos los participantes les aparece un banner pulsante `🔴 SORTEO EN VIVO` para ver el bolillero girar en tiempo real.
* Selector de velocidad (Lento, Normal, Rápido) y modo Automático.
* **Equipos por Ranuras:** Asignación manual intuitiva que quita jugadores ya elegidos y autocompleta el último equipo con los restantes.
* **Sistema de Bombos:** Balanceo algorítmico mediante *Snake Draft* (Bombos 1 a 10) para evitar disparidad de nivel.

### ⏱️ 3. Marcador en Vivo y Anotador de Truco
* Carga de resultado numérico exacto o ganador directo.
* **Tablero en Vivo con Cronómetro:**
  * Modo libre o temporizador regresivo con silbato final sintetizado.
  * Selector táctil de goleador y asistente al marcar gol.
  * Asignación rápida de goles y asistencias para evitar desfasajes.
* **Anotador de Truco Argentino:** Modo En Vivo exclusivo para partidas de truco sin reloj, con renderizado dinámico de **palitos y fósforos divididos en Malas (1–15) y Buenas (16–30)**.

### 📊 4. Módulo de Estadísticas y Resumen Spotify Wrapped
* **Resumen y Curiosidades:**
  * Podio oficial con efectos de confeti.
  * MVP del torneo y Cuchara de Madera calculados por categoría y modalidad (según puntos de tabla interna).
  * Récords de equipos puntuales en subtorneos (mayor cantidad de goles y más vulnerados).
  * **Factor Impacto en Equipos:** Cálculo porcentual de probabilidades de *no perder* o *no ganar* según qué jugador integre tu equipo, junto con *Portento Ofensivo* y *Muralla Defensiva*.
  * Selector de visibilidad para el Owner: mantener el resumen público o reservarlo en suspenso hasta finalizar el torneo.
* **Resumen Animado (Wrapped):** Presentación estilo Stories en pantalla completa con reproducción automática, barras de progreso y coreografía animada compatible con los 3 temas.
* **Estadísticas Individuales:** Tablas dedicadas por categoría que reúnen la suma de goles, asistencias o tarjetas de todos sus subtorneos, con desglose interactivo por jugador.
* **Generales y Métricas:**
  * Rankings filtrables por Categoría, Individuales, Equipos y Medallero Olímpico.
  * **Gráfica SVG interactiva** de evolución de puntos por jornada.
  * **Gráfica de barras apiladas** con el origen de puntos por disciplina.
  * Historial Mano a Mano (**H2H**) y registro de socios de equipo.

---

## 🎨 Design System y Temas

Controlado dinámicamente mediante clases en el elemento raíz `<html>`:

| Tema | Nombre | Paleta de Colores | Características Sonoras |
| :--- | :--- | :--- | :--- |
| **Light** | Clean Arena | Blanco `#FFFFFF`, Fondo `#F4F6FA`, Acento Esmeralda `#059669` | Frecuencias altas tipo campana de cristal |
| **Dark** | Sport-Tech | Canvas `#0B0E14`, Slate `#141923`, Electric Lime `#CCFF00` | Síntesis electrónica y transiciones rápidas |
| **Classic** | Club Vintage | Fondo Kraft `#E6D6BC`, Crema `#FBF5E8`, Terracota `#D46F4D` | Tonalidades analógicas y estética retro poster |

* **Audio Nativo Sintetizado:** Utiliza exclusivamente **Web Audio API** (`src/utils/soundEffects.js`) generando ondas sonoras en tiempo real sin requerir archivos MP3 externos.

---

## 🛠️ Stack Tecnológico

* **Frontend:** [React 19](https://react.dev/) + [Vite](https://vitejs.dev/) (ES Modules).
* **Estilos:** [Tailwind CSS v4](https://tailwindcss.com/) (con variables CSS y tokens por tema).
* **Animaciones:** [Framer Motion](https://www.framer.com/motion/) (MotionConfig unificado).
* **Iconos:** [Lucide React](https://lucide.dev/).
* **Backend & Base de Datos:** [Supabase](https://supabase.com/)
  * **PostgreSQL:** Tablas relacionales con integridad referencial y cascading deletes.
  * **Row Level Security (RLS):** Políticas de seguridad para aislamiento de torneos y permisos granulares (Owner, Admin, Miembro).
  * **Realtime Broadcast:** Canales WebSockets para transmisión de sorteos en directo.
  * **Storage:** Bucket para avatares personalizados de participantes y usuarios.
  * **Auth:** Autenticación por Email/Contraseña y OAuth (Google).

---

## 📂 Arquitectura de Archivos

```plaintext
src/
├── components/
│   ├── BrandLogo.jsx                 # Isotipo oficial animado por tema
│   ├── Navbar.jsx                    # Header global con selector de 3 temas y mute
│   ├── Dashboard.jsx                 # Vista principal de torneos y unión por código
│   ├── TournamentView.jsx            # Vista central del torneo, tabs y banner en vivo
│   ├── TournamentStandingsTab.jsx    # Tablas de liga, grupos y eliminatorias
│   ├── CustomStandingsTab.jsx        # Tabla general acumulada de torneos por jornadas
│   ├── CustomMatchdaysTab.jsx        # Selector y gestión de jornadas y subtorneos
│   ├── SubtournamentDetailView.jsx   # Vista interna del subtorneo (cruces, tabla, stats)
│   ├── CustomIndividualStatsTab.jsx  # Tablas de estadísticas individuales por categoría
│   ├── TournamentStatsTab.jsx        # Vista Generales (gráficas SVG, medallero, H2H)
│   ├── TournamentSummaryTab.jsx      # Resumen oficial, premios e impacto en equipos
│   ├── WrappedSummaryModal.jsx       # Resumen animado estilo Spotify Wrapped (3 temas)
│   ├── LiveTeamDrawModal.jsx         # Bolillero interactivo en vivo (admin y espectadores)
│   ├── MatchResultModal.jsx          # Carga de resultado, modo En Vivo y palitos de Truco
│   ├── TeamManagerPanel.jsx          # Armado de equipos por ranuras y bombos
│   ├── PotSetsModal.jsx              # Configuración y asignación de bombos por nivel
│   └── PredictionsTab.jsx            # Prode y encuestas de pronósticos integradas
├── utils/
│   ├── soundEffects.js               # Síntesis de audio nativa Web Audio API
│   ├── tournamentEngine.js           # Algoritmos de fixtures, llaves y desempates
│   ├── customTournamentEngine.js     # Lógica de subtorneos, jornadas y escalas de puntos
│   ├── tournamentStatsEngine.js      # Métricas de partidos, efectividad y H2H
│   ├── statsEngine.js                # Cálculo de premios, impacto en equipos y Wrapped
│   ├── playerStatsUtils.js           # Sincronización de eventos individuales (goles/asistencias)
│   └── potBalancer.js                # Algoritmo Snake Draft para sorteos equilibrados