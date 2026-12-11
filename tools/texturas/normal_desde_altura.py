"""Normal map (convención OpenGL, la de three.js) a partir de un mapa de alturas tileable.

Uso como script:  python normal_desde_altura.py altura.png salida.png [fuerza]
"""
import sys

import numpy as np
from PIL import Image


def normal_from_height(h: np.ndarray, strength: float = 4.0) -> np.ndarray:
    """h: alturas 0..1 (2D). Devuelve RGB uint8. Las derivadas dan la vuelta (tileable)."""
    dx = (np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)) * 0.5
    drow = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) * 0.5
    # en la textura, v sube cuando la fila baja: dh/dv = -dh/dfila
    n = np.stack([-dx * strength, drow * strength, np.ones_like(h)], axis=-1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return ((n * 0.5 + 0.5) * 255).round().astype(np.uint8)


if __name__ == "__main__":
    src, dst = sys.argv[1], sys.argv[2]
    k = float(sys.argv[3]) if len(sys.argv) > 3 else 4.0
    h = np.asarray(Image.open(src).convert("L"), dtype=np.float64) / 255.0
    Image.fromarray(normal_from_height(h, k)).save(dst)
