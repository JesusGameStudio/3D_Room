"""Hace tileable un recorte real (desfase de media imagen + mezcla de los bordes).

Uso:  python hacer_tileable.py recorte.png salida.png [ancho_mezcla_en_px]

Lo preferido es generar las texturas de forma procedural (generar_texturas.py), porque las
fotos tienen demasiado ruido; esto queda por si se quiere usar algún recorte real.
"""
import sys

import numpy as np
from PIL import Image


def make_tileable(img: np.ndarray, blend: int = 64) -> np.ndarray:
    h, w = img.shape[:2]
    shifted = np.roll(np.roll(img, h // 2, axis=0), w // 2, axis=1).astype(np.float64)
    out = shifted.copy()
    # la costura queda en el centro: se mezcla con la imagen original en una franja
    orig = img.astype(np.float64)
    yy, xx = np.mgrid[0:h, 0:w]
    dist = np.minimum(np.abs(xx - w // 2), np.abs(yy - h // 2))
    t = np.clip(dist / blend, 0, 1)
    if img.ndim == 3:
        t = t[..., None]
    out = orig * (1 - t) + shifted * t
    return out.round().astype(np.uint8)


if __name__ == "__main__":
    a = np.asarray(Image.open(sys.argv[1]).convert("RGB"))
    b = int(sys.argv[3]) if len(sys.argv) > 3 else 64
    Image.fromarray(make_tileable(a, b)).save(sys.argv[2])
