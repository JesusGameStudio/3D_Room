# Planificador de habitación 3D: plan de implementación

Este plan es para Claude Code. Parte del prototipo `prototipo-planificador.html`, que ya funciona: un solo archivo con Three.js r128 y unas 400 líneas. El objetivo es convertirlo en una aplicación web seria, que se pueda instalar en el PC y en el móvil, con las mismas funciones y mejor calidad.

## 0. Cómo empezar con Claude Code

1. Descomprime el zip en una carpeta vacía, por ejemplo `planificador-3d`. Trae este `PLAN.md`, `prototipo-planificador.html` y la carpeta `referencias/` con las fotos de la habitación y `FOTOS.md`.
2. Abre Claude Code en esa carpeta y pídele: "Lee PLAN.md y el prototipo. Haz la Fase 1 y para cuando esté lista para revisar".
3. Haz una fase cada vez. Prueba la app al final de cada una (`npm run dev`) antes de pasar a la siguiente.

## 1. Decisiones

| Tema                               | Elección                                                                               | Por qué                                                                                                           |
| ---------------------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Plataforma                         | Web app (PWA)                                                                          | Funciona en el PC y en el móvil, se instala desde el navegador y se actualiza sola.                               |
| Ejecutable para Windows (opcional) | Tauri, en la Fase 6                                                                    | Envuelve la misma web en un `.exe` ligero (~10 MB). Electron también vale, pero pesa más.                         |
| Lenguaje                           | TypeScript                                                                             | Los tipos evitan errores con las medidas y los ids.                                                               |
| Build                              | Vite                                                                                   | Arranca al instante y es el estándar.                                                                             |
| UI                                 | React 18                                                                               |                                                                                                                   |
| 3D                                 | three.js + @react-three/fiber + @react-three/drei                                      | drei trae controles de cámara, `TransformControls`, `Html` para etiquetas y `Outlines`.                           |
| Estado                             | zustand + zundo (deshacer y rehacer)                                                   | Simple, y deshacer viene casi gratis.                                                                             |
| Guardado                           | IndexedDB (con `idb-keyval`) + exportar e importar `.json`                             | Guarda varios proyectos y distribuciones. Exportar permite copias de seguridad.                                   |
| Tests                              | Vitest para la lógica (choques, encaje, medidas) y Playwright para un recorrido básico |                                                                                                                   |
| Despliegue                         | GitHub Pages o Vercel                                                                  | Gratis. La URL se abre desde el móvil.                                                                            |
| Postprocesado                      | @react-three/postprocessing (Bloom, SMAA, ToneMapping)                                 | El halo de los LED y un acabado menos "plano".                                                                    |
| Texturas                           | Python + Pillow + numpy en `tools/`, una sola vez                                      | Genera texturas a partir de las fotos. Lo que sale se guarda en `public/textures/` y la app no depende de Python. |

No se usa backend en esta versión.

## 2. Modelo de datos (`src/model/types.ts`)

Todas las medidas se guardan en centímetros enteros. Se pasan a metros solo al dibujar.

```ts
type WallId = 'N' | 'S' | 'E' | 'W'; // N = pared de la ventana
interface Room {
  width: number;
  length: number;
  height: number;
  wallColor: string;
  wainscotColor: string;
  wainscotHeight: number;
  floorColor: string;
  structures: Structure[];
} // pilares y vigas
interface Structure {
  id: string;
  kind: 'pillar' | 'beam';
  x: number;
  z: number;
  w: number;
  d: number;
  y: number;
  h: number;
}
interface Opening {
  id: string;
  kind: 'door' | 'window';
  wall: WallId;
  along: number;
  width: number;
  height: number;
  sill: number;
  swing?: 'inward' | 'outward' | 'folding';
  hinge?: 'start' | 'end';
}
type Placement =
  | { mode: 'floor'; x: number; z: number; rotation: 0 | 90 | 180 | 270 }
  | { mode: 'wall'; wall: WallId; along: number; y: number };
interface Item {
  id: string;
  catalogId: string;
  name: string;
  w: number;
  d: number;
  h: number;
  y: number;
  color: string;
  placement: Placement;
  locked: boolean;
  owned: boolean; // mueble real (único) o añadido del catálogo
  clearanceBelow?: number; // hueco libre debajo (cama alta)
  obstacles?: Rect[]; // patas y escalera, en coordenadas locales
}
interface Project {
  id: string;
  name: string;
  room: Room;
  openings: Opening[];
  layouts: { id: string; name: string; placed: Item[]; stored: Item[] }[];
  activeLayout: string;
}
```

- Las aberturas (puerta y ventana) y las estructuras son de la habitación, no de la distribución. Así varias distribuciones comparten la misma habitación.
- `stored` son tus muebles quitados de la habitación. Solo se pueden volver a poner desde ahí, sin duplicarlos.
- Hay que guardar una versión del esquema (`schemaVersion`) e importar los `.json` del prototipo con un pequeño convertidor (`migrateFromPrototype`).

## 3. Arquitectura

```
src/
  model/        types.ts, catalog.ts, migrate.ts, room-defaults.ts (tu habitación)
  logic/        geometry.ts (huellas, SAT, convertir coordenadas), collisions.ts, clearance.ts, snapping.ts
  store/        project.ts (zustand + zundo), persistence.ts (IndexedDB)
  three/        Scene.tsx, Room.tsx, ItemMesh.tsx, models/*.tsx (un componente por tipo),
                ResizeHandles.tsx, WallDrag.ts, FloorDrag.ts, CameraRig.tsx
  ui/           Sidebar.tsx, Inventory.tsx (tus muebles), Catalog.tsx (añadir), Inspector.tsx,
                Toolbar.tsx, LayoutTabs.tsx, Thumbnails.ts
  app/          App.tsx, main.tsx, pwa
  three/lighting/  Lighting.tsx (modos día, noche y LED), LedStrip.tsx, PostFX.tsx
public/textures/   gotele_*.png, laminado_*.png, pintura_*.png, caoba_*.png (color, normal, rugosidad)
tools/texturas/    extraer_muestras.py, hacer_tileable.py, normal_desde_altura.py, README.md
referencias/       fotos originales + FOTOS.md (no se tocan)
```

Regla: `logic/` no importa nada de React ni de three. Son funciones puras con tests.

## 4. Fases

### Fase 1: base del proyecto y paridad con el prototipo

- Vite + React + TS + R3F, con ESLint y Prettier.
- Pasar el modelo de datos, el catálogo, tu habitación por defecto y la lógica de choques del prototipo a `model/` y `logic/`, con tests.
- La escena debe tener suelo, paredes de dos colores, pilar, viga, puerta (batiente con arco) y ventana fija.
- Vista 3D con órbita y vista en planta ortográfica de verdad (`OrthographicCamera`, no un truco de FOV).
- Las paredes que tapan la vista se ocultan, igual que lo que cuelga de ellas.
- **Hecho cuando:** carga tu habitación con las mismas medidas que el prototipo y los tests de choques pasan.

### Fase 2: interacción

- Mover por el suelo con imán de 5 cm (Shift = 1 cm) y encaje a paredes y a otros muebles (bordes alineados, con guía visual).
- Objetos de pared: solo a lo largo y en altura. Pasan de una pared a otra al arrastrarlos por una esquina.
- Tiradores para estirar: 4 laterales en el suelo y 4 en los de pared. Etiqueta en vivo con las medidas mientras estiras.
- Rueda sobre el objeto seleccionado para girarlo 90°. Fuera de él, la rueda hace zoom.
- Doble clic quita el objeto. Tus muebles vuelven a "Tus muebles" y los del catálogo se borran.
- Teclas: R (girar), Supr (quitar), flechas, Ctrl+Z y Ctrl+Y.
- Táctil: un dedo mueve, dos dedos hacen zoom y giran la cámara, y un toque largo abre un menú contextual.
- **Hecho cuando:** todo lo anterior funciona con ratón y en el móvil.

### Fase 3: reglas de la habitación

- Choques con SAT en polígonos convexos. El arco de la puerta es un sector y las patas de la cama alta son obstáculos propios.
- Hueco debajo: lo que cabe en altura bajo un mueble con `clearanceBelow` solo choca con sus patas o escalera.
- Avisos claros en el inspector:
  - con qué choca y por cuántos cm;
  - si tapa la ventana;
  - si la puerta no abre del todo;
  - si queda un paso libre menor de 60 cm.
- Medidas en planta: distancias a las paredes del objeto seleccionado, dibujadas como cotas.
- **Hecho cuando:** hay tests para la cama bajo la litera, la puerta contra la estantería y un objeto que se sale de la pared.

### Fase 4: visuales realistas a partir de las fotos

Antes de empezar, lee `referencias/FOTOS.md` y mira las 7 fotos. Las fotos son de noche, con tinte azul, ruido y gran angular. No sirven como textura directa: sirven como referencia de color, patrón y escala.

**4.1 Paleta corregida**

- Script `tools/texturas/extraer_muestras.py`:
  - corrige el balance de blancos de cada foto, tomando como blanco los marcos blancos de las estanterías;
  - recorta muestras planas de 256–512 px de cada material de la tabla de `FOTOS.md`: gotelé de pared y techo, zócalo azul, banda roja, suelo, caoba del marco;
  - guarda en `tools/texturas/muestras/` los recortes y un `paleta.json` con el color medio de cada material.
- Compara `paleta.json` con los colores de partida de `FOTOS.md` y ajusta si hay mucha diferencia. Enséñame la paleta antes de seguir.

**4.2 Texturas tileables (PBR sencillo)**
Para cada material hay que generar `*_color.png` (1024 px, tileable), `*_normal.png` y `*_rough.png`.

- **Gotelé (pared y techo):** procedural. Ruido de manchas (Worley o blobs + umbral suave) con la escala de las fotos, unas manchas de 1–3 cm. De la altura sale el normal map. El color se toma de `paleta.json` con una variación mínima.
- **Pintura azul y roja:** el mismo relieve de gotelé, más suave, con el color de cada zócalo.
- **Laminado de roble claro:** lamas de ~19 × 120 cm a lo largo de la habitación (eje largo), con veta procedural, juntas finas y 4–6 tablas distintas para que no se note la repetición. Rugosidad media y algo de brillo.
- **Caoba del marco y de la puerta:** veta lineal oscura, brillo medio.
- **Melamina blanca, aluminio y tela de las cajas:** basta con un color y una rugosidad. Si acaso, un normal de tela muy sutil para las cajas.
- `hacer_tileable.py` (desfase + mezcla de bordes) por si se usa algún recorte real de las fotos. Lo preferido es procedural, guiado por las muestras, porque las fotos tienen demasiado ruido.
- Todas las texturas se mapean a escala real (UV en metros, con `repeat` según el tamaño de cada pared) para que el gotelé no se estire.
- **Hecho cuando:** una captura de la pared S en la app, con luz de día, se parece en color y textura a la foto 02 corregida.

**4.3 Detalles de la habitación**

- Zócalo por pared:
  - la pared N tiene la banda roja (`#c0302b`) y las demás azul hasta ~110 cm;
  - la línea azul fina de remate va arriba, en el borde de la viga.
- Hueco real de la ventana en la pared, con marco de aluminio corredero de dos hojas y estor enrollable. El cristal es semitransparente y se ve un cielo sencillo fuera.
- Marco de puerta de caoba con moldura y la hoja de la puerta (abierta o cerrada con un botón).
- Techo visible en la vista 3D desde dentro: interruptor "ver techo", que se oculta automáticamente si la cámara está fuera.
- Ventilador de techo de 4 aspas oscuras con plafón blanco (foto 07). Que gire despacio si el modo "ventilador" está activo.
- Enchufes e interruptores (opcional, foto 06).

**4.4 LED**

- Componente `LedStrip`: tira como tubo fino emisivo que sigue el perímetro del techo, a 1 cm de la unión pared-techo. En la pared E va por el borde inferior de la viga. Bajadas verticales opcionales en las esquinas, como en las fotos 02 y 05.
- **Luz:** no se usa una luz por LED, porque es demasiado caro. Por cada tramo recto va un `RectAreaLight` estrecho, o 1–2 `PointLight` por pared con poca intensidad. Además, Bloom selectivo (solo en los emisivos) para el halo.
- **Modos:**
  - blanco frío;
  - color fijo (selector);
  - RGB "arcoíris" animado, recorriendo la tira;
  - "como en las fotos": blanco con puntos de color sueltos.
- Recorridos editables: añadir o quitar tramos por pared y bajadas por esquina, guardados en el proyecto (`room.leds`).
- **Hecho cuando:** en modo noche con LED blanco, la vista recuerda a la foto 07, con techo y parte alta de las paredes iluminados y el resto en penumbra.

**4.5 Iluminación general y ambiente**

- **Tres modos de luz:**
  - Día: sol entrando por la ventana, con sombras y luz ambiente cálida.
  - Noche: luz del techo encendida.
  - Solo LED: ambiente muy bajo y LED dominantes.
- Sombras suaves (mapa de sombras del sol + `ContactShadows` bajo los muebles) y `Environment` sencillo para los reflejos.
- Tone mapping ACES, sRGB correcto y SMAA.
- Interruptor de calidad (alta y baja) para el móvil: en baja no hay Bloom, ni sombras dinámicas, y las texturas van a 512 px.

**4.6 Modelos de muebles**

- Modelos procedurales mejores para cada tipo: silla de oficina, cama alta con escalera y barandillas, escritorio, estanterías de cubos con cajas de tela, etc.
- Opción de importar un `.glb` propio para cualquier mueble. Encaja con tu perfil de 3ds Max: exportas a glTF y lo cargas.
- Los pósters y cuadros pueden llevar una imagen que suba el usuario. Por defecto, solo un color.
- Miniaturas en el catálogo, renderizadas una vez con la misma iluminación y guardadas en caché.

**Hecho cuando (toda la fase):** la escena va a 60 fps en el PC de sobremesa con calidad alta y fluida en el móvil con calidad baja. Una comparación lado a lado (captura de la app y foto corregida) de las paredes S, E y N y del techo se parece en colores, texturas y LED.

### Fase 5: proyectos y distribuciones

- Varias distribuciones por habitación, en pestañas ("Actual", "Con litera", "Opción B…"), con duplicar y comparar.
- Lista de compras: los objetos añadidos del catálogo con medidas, y un campo de precio y enlace opcionales.
- Exportar: PNG de la vista, PDF de la planta con cotas, y `.json` del proyecto.
- Asistente de habitación nueva: medidas, puerta, ventana, pilares y vigas, paso a paso.
- **Hecho cuando:** puedes crear una segunda habitación desde cero sin tocar código.

### Fase 6 (opcional): instalable

- PWA con manifest e icono, y que funcione sin conexión.
- Tauri para generar un `.exe` de Windows a partir de la misma web.
- Despliegue en GitHub Pages con GitHub Actions.

## 5. Medidas de tu habitación (para `room-defaults.ts`)

- **Habitación:** 193 × 336 cm, 250 cm de alto. Zócalo azul hasta 110 cm.
- **Pilar:** 20 × 26 cm en la esquina pared de la cama / pared del fondo.
- **Viga:** a lo largo de la pared de la cama, de 225 a 250 cm de altura y 20 cm de fondo (estimado).
- **Ventana:** pared corta, a 32 cm de la esquina. Mide 80 × 97 cm y empieza a 103 cm del suelo. Es fija.
- **Puerta:** pared larga opuesta a la cama, 80 cm, a ~20 cm de la esquina del fondo. Se abre hacia dentro y la bisagra es configurable.
- **Muebles reales:**
  - cama 96 × 196;
  - estantería alta 80 × 30 × 180;
  - estantería de la Play 60 × 33 × 130;
  - escritorio blanco 110 × 60;
  - escritorio pequeño 90 × 50;
  - silla de oficina, tele, monitor, aire acondicionado, baldas y estante de figuras, pósters y ventilador de techo.
- **Cama alta (litera):** 204 × 95 × 180, negra, con escritorio integrado de 194 × 40 cm separable y 2 baldas.
- **Pendiente de medir:** el hueco bajo la cama alta, que está estimado en 140 cm, y el lado de la escalera.

## 6. Cosas a evitar

- Usar las fotos tal cual como textura: tienen tinte azul, perspectiva y ruido.
- Una luz por cada LED o por cada metro de tira, porque el rendimiento cae en picado.
- Texturas de más de 2048 px o sin compresión en el móvil.
- Guardar en metros o con decimales sueltos. Las medidas van en cm enteros.
- Lógica de choques dentro de componentes de React.
- Una dependencia por cada detalle. Lo que no sea three, R3F, drei, zustand, zundo o idb-keyval, que lo justifique.
