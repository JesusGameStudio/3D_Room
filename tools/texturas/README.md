# Texturas de la habitación

Scripts para sacar los colores de las fotos y generar texturas tileables PBR.
Python 3 con `numpy` y `Pillow`. Las fotos **no** se usan como textura: solo dan el color.

| Script | Qué hace |
|---|---|
| `extraer_muestras.py` | Balance de blancos por foto (referencias blancas: aire acondicionado, sábana), recorta muestras de cada material y calcula la paleta. Escribe `muestras/*.png`, `muestras/paleta.json` y `muestras/paleta.png`. La luminosidad sale de `FOTOS.md`; el tono se mezcla con el de la foto según lo fiable que sea (`TRUST`). |
| `generar_texturas.py` | Genera con ruido periódico (FFT) color, normal y rugosidad de cada material, a 1024 px y a 512 px (calidad baja). Escribe en `public/textures/` y `textures.json` con los cm que cubre cada textura. |
| `hacer_tileable.py` | `make_tileable(img, blend)`: hace repetible una imagen cualquiera mezclando sus bordes. |
| `normal_desde_altura.py` | `normal_from_height(h, strength)`: mapa normal (convención OpenGL) a partir de un mapa de alturas, con bordes que se repiten. |

## Uso

```
cd tools/texturas
python extraer_muestras.py      # paleta
python generar_texturas.py      # texturas (≈15 s)
```

## Materiales

| Material | Cubre | Mapas |
|---|---|---|
| gotele (pared) | 50×50 cm | color, normal, rugosidad |
| techo | 50×50 cm | color (relieve del gotelé) |
| pintura_azul (zócalo) | 50×50 cm | color, normal, rugosidad |
| pintura_roja (zócalo N) | 50×50 cm | color (relieve del azul) |
| laminado | 114×240 cm, 6 tablas de ~19×120 | color, normal, rugosidad |
| caoba (puerta) | 40×40 cm | color, normal, rugosidad |
| tela (cajas) | 10×10 cm | color, normal, rugosidad |

Melamina blanca y aluminio son color + rugosidad en el propio material, sin textura.

Se guardan en JPG (calidad 88–90), no PNG: ocupan unas 10 veces menos (2,4 MB en total) y en
texturas con ruido no se nota. Ninguna pasa de 2048 px.

En la app (`src/three/textures.ts`) las UV van en metros y cada textura se repite según el
tamaño real que cubre, así el gotelé tiene el mismo grano en una pared de 1 m que en una de 3 m.
Los colores que elige el usuario tiñen la textura (color elegido / color base de la paleta).
