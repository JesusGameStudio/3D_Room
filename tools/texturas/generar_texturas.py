"""Fase 4.2: genera las texturas tileables (color, normal y rugosidad) de forma procedural,
con los colores de muestras/paleta.json. Se ejecuta una vez; la app no depende de Python.

Uso (desde la raíz):  python tools/texturas/generar_texturas.py

Salida en public/textures/: <material>_color.jpg, _normal.jpg, _rough.jpg (1024 px) y una
copia de 512 px de cada una (sufijo _512) para la calidad baja del móvil.
La escala real de cada textura (cuántos cm cubre) va en public/textures/textures.json.
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

from normal_desde_altura import normal_from_height

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / "public" / "textures"
PALETTE = json.loads((HERE / "muestras" / "paleta.json").read_text(encoding="utf-8"))
rng = np.random.default_rng(7)


def rgb(name):
    c = PALETTE[name]["color"]
    return np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float64)


def periodic_noise(h, w, sigma_y, sigma_x, seed=None):
    """Ruido blanco filtrado en frecuencia: sale tileable por construcción. Normalizado 0..1."""
    g = np.random.default_rng(seed) if seed is not None else rng
    n = g.standard_normal((h, w))
    fy = np.fft.fftfreq(h)[:, None]
    fx = np.fft.fftfreq(w)[None, :]
    filt = np.exp(-2 * (np.pi ** 2) * ((fy * sigma_y) ** 2 + (fx * sigma_x) ** 2))
    out = np.real(np.fft.ifft2(np.fft.fft2(n) * filt))
    out -= out.min()
    return out / max(out.max(), 1e-9)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def save(name, color, normal, rough, only_color=False):
    OUT.mkdir(parents=True, exist_ok=True)
    maps = (("color", color),) if only_color else (("color", color), ("normal", normal), ("rough", rough))
    for suffix, size in (("", None), ("_512", 512)):
        for kind, arr in maps:
            im = Image.fromarray(np.clip(arr, 0, 255).round().astype(np.uint8))
            if size:
                ratio = size / im.size[0]
                im = im.resize((size, max(1, int(im.size[1] * ratio))), Image.LANCZOS)
            im.save(OUT / f"{name}_{kind}{suffix}.jpg", quality=88 if kind != "rough" else 80)
    print("ok", name)


def gotele(size=1024):
    """Manchas de 1-3 cm (la textura cubre 50 cm: ~20 px/cm) con bordes suaves."""
    big = periodic_noise(size, size, 9, 9)
    mid = periodic_noise(size, size, 4, 4)
    fine = periodic_noise(size, size, 1.2, 1.2)
    blobs = smoothstep(0.52, 0.66, big * 0.75 + mid * 0.25)
    return np.clip(blobs * 0.8 + fine * 0.2, 0, 1)


def paint_maps(name, height, palette_key, normal_strength, rough_base, variation=0.05, only_color=False):
    base = rgb(palette_key)
    shade = 1 + (height - 0.5) * variation * 2 + (periodic_noise(*height.shape, 40, 40) - 0.5) * 0.03
    color = base[None, None, :] * shade[..., None]
    normal = normal_from_height(height, normal_strength)
    rough = np.repeat(((rough_base - height * 0.08) * 255)[..., None], 3, axis=-1)
    save(name, color, normal, rough, only_color)


def laminado(w=1024, h=2048):
    """Lamas de 19 x 120 cm a lo largo (eje v). La textura cubre 114 x 240 cm: 6 lamas de
    ancho y 2 de largo, con las juntas desfasadas y 6 tablas distintas."""
    px_cm_x = w / 114
    px_cm_y = h / 240
    base = rgb("laminado")
    color = np.zeros((h, w, 3))
    height = np.ones((h, w)) * 0.6
    rough = np.zeros((h, w))
    # vetas: ruido muy estirado a lo largo de la lama
    boards = []
    for k in range(6):
        grain = periodic_noise(h, w, 60 + 10 * k, 1.6, seed=100 + k)
        rings = periodic_noise(h, w, 120, 8, seed=200 + k)
        tone = 1 + (k - 2.5) * 0.035 + (rng.random() - 0.5) * 0.03
        boards.append((grain, rings, tone))
    cols = 6
    yy = np.arange(h)[:, None]
    xx = np.arange(w)[None, :]
    col_w = w / cols
    plank_len = 120 * px_cm_y
    for c in range(cols):
        x0, x1 = int(round(c * col_w)), int(round((c + 1) * col_w))
        offset = (c * 0.37 % 1) * plank_len  # juntas desfasadas
        seg = ((yy - offset) % h) // plank_len  # 0 o 1
        for s in (0, 1):
            k = (c * 2 + s * 3 + c // 2) % 6
            grain, rings, tone = boards[k]
            mask = (seg == s) & (xx >= x0) & (xx < x1)
            v = 0.86 + grain * 0.18 + (rings - 0.5) * 0.12
            col = base[None, None, :] * (tone * v)[..., None]
            color = np.where(mask[..., None], col, color)
            rough = np.where(mask, 0.5 + grain * 0.15, rough)
        # junta longitudinal (entre columnas)
        for xj in (x0,):
            color[:, xj:xj + 2] *= 0.55
            height[:, xj:xj + 2] = 0.0
        # juntas de testa
        for s in (0, 1):
            yj = int((offset + s * plank_len) % h)
            color[yj:yj + 2, x0:x1] *= 0.6
            height[yj:yj + 2, x0:x1] = 0.0
    height = height * 0.9 + periodic_noise(h, w, 30, 1, seed=5) * 0.1
    normal = normal_from_height(height, 3.0)
    save("laminado", color, normal, np.repeat((rough * 255)[..., None], 3, axis=-1))


def caoba(size=1024):
    """Veta lineal oscura a lo largo de v (la textura cubre 40 cm)."""
    base = rgb("caoba")
    grain = periodic_noise(size, size, 90, 1.3, seed=31)
    figure = periodic_noise(size, size, 200, 14, seed=32)
    v = 0.8 + grain * 0.3 + (figure - 0.5) * 0.25
    color = base[None, None, :] * v[..., None]
    normal = normal_from_height(grain * 0.4, 1.5)
    rough = np.repeat(((0.35 + grain * 0.12) * 255)[..., None], 3, axis=-1)
    save("caoba", color, normal, rough)


def tela(size=512):
    """Tejido muy sutil para las cajas de tela (cubre 10 cm). Gris neutro: el color va en el material."""
    yy, xx = np.mgrid[0:size, 0:size]
    period = size / 64
    weave = (np.sin(2 * np.pi * xx / period) * np.sin(2 * np.pi * yy / period) + 1) / 2
    height = weave * 0.6 + periodic_noise(size, size, 2, 2, seed=41) * 0.4
    color = np.repeat((200 + (height - 0.5) * 40)[..., None], 3, axis=-1)
    normal = normal_from_height(height, 2.0)
    rough = np.full((size, size, 3), 0.9 * 255)
    save("tela", color, normal, rough)


def main():
    g = gotele()
    paint_maps("gotele", g, "gotele", normal_strength=5.0, rough_base=0.95)
    # techo y zócalo rojo comparten relieve con gotelé y zócalo azul: solo cambia el color
    paint_maps("techo", g, "techo", normal_strength=5.0, rough_base=0.95, only_color=True)
    # el zócalo es pintura plástica encima del mismo gotelé: relieve más suave
    soft = g * 0.6 + 0.2
    paint_maps("pintura_azul", soft, "pintura_azul", normal_strength=2.5, rough_base=0.8, variation=0.03)
    paint_maps("pintura_roja", soft, "pintura_roja", normal_strength=2.5, rough_base=0.8, variation=0.03,
               only_color=True)
    laminado()
    caoba()
    tela()
    scale = {  # cm que cubre cada textura (ancho, alto)
        "gotele": [50, 50], "techo": [50, 50], "pintura_azul": [50, 50], "pintura_roja": [50, 50],
        "laminado": [114, 240], "caoba": [40, 40], "tela": [10, 10],
    }
    (OUT / "textures.json").write_text(json.dumps(scale, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
