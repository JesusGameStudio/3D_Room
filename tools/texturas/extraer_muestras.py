"""Fase 4.1: corrige el balance de blancos de las fotos y saca muestras y colores de cada material.

Uso (desde la raíz del proyecto):  python tools/texturas/extraer_muestras.py

- Cada foto se corrige tomando como blanco algo que en la realidad es blanco
  (el aire acondicionado, una sábana). Las cuentas se hacen en luz lineal.
- Recorta una muestra de cada material de la tabla de referencias/FOTOS.md.
- Guarda en tools/texturas/muestras/ los recortes corregidos, paleta.json
  y paleta.png (comparación con los colores de partida de FOTOS.md).
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
REF = ROOT / "referencias"
OUT = Path(__file__).resolve().parent / "muestras"

# Zonas en fracciones de la foto: (x0, y0, x1, y1)
WHITE = {
    "02": (0.60, 0.285, 0.70, 0.315),  # aire acondicionado
    "05": (0.50, 0.51, 0.56, 0.53),  # sábana
    "07": (0.92, 0.25, 0.95, 0.32),  # aire acondicionado
}
WHITE["06"] = None  # sin blanco fiable: misma luz que la 02
WB_FROM = {"06": "02", "03": "02", "04": "02"}

# Cuánto se fía la paleta final del tono medido (0 = nada, 1 = del todo). La luminosidad
# siempre sale de FOTOS.md: de noche cada zona recibe una cantidad de luz distinta.
#  - techo: la foto 07 está teñida por los LED que le dan de lleno; se usa el gotelé.
#  - azul y línea azul: el LED cian los desplaza hacia el turquesa.
#  - mesa clara: el recorte está quemado.
TRUST = {"gotele": 0.5, "techo": 0.0, "pintura_azul": 0.15, "pintura_roja": 0.5, "linea_azul": 0.0,
         "laminado": 0.5, "caoba": 0.5, "aluminio": 0.6, "mesa_clara": 0.0}

# material: (foto, zona, color de partida en FOTOS.md, modo)
MATERIALS = {
    "gotele": ("02", (0.60, 0.335, 0.78, 0.395), "#c9cbd0", "mediana"),
    "techo": ("07", (0.20, 0.30, 0.35, 0.45), "#c9cbd0", "mediana"),
    "pintura_azul": ("05", (0.75, 0.375, 0.95, 0.43), "#2f5a9e", "mediana"),
    "pintura_roja": ("05", (0.20, 0.375, 0.235, 0.415), "#c0302b", "mediana"),
    "linea_azul": ("02", (0.35, 0.245, 0.80, 0.270), "#2f6db5", "mas_azul"),
    "laminado": ("05", (0.20, 0.80, 0.50, 0.95), "#c9a77c", "mediana"),
    "caoba": ("06", (0.262, 0.25, 0.29, 0.75), "#5a2a22", "mediana"),
    "aluminio": ("05", (0.255, 0.25, 0.27, 0.39), "#b8bcc2", "mediana"),
    "mesa_clara": ("02", (0.13, 0.625, 0.27, 0.645), "#d9c3a0", "mediana"),
}

# Exposición: el blanco de referencia queda como melamina blanca (#eeeeee).
WHITE_LINEAR = 0.855


def to_linear(c):
    c = c / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def to_srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055) * 255.0


def crop(img, box):
    w, h = img.size
    x0, y0, x1, y1 = box
    return img.crop((int(x0 * w), int(y0 * h), int(x1 * w), int(y1 * h)))


def photo(code):
    return Image.open(next(REF.glob(f"{code}-*.png"))).convert("RGB")


def gains_for(code):
    src = WB_FROM.get(code, code)
    box = WHITE.get(src)
    lin = to_linear(np.asarray(crop(photo(src), box), dtype=np.float64)).reshape(-1, 3)
    ref = np.median(lin, axis=0)
    # cada canal al mismo nivel y la exposición a la del blanco
    return WHITE_LINEAR / np.maximum(ref, 1e-4)


def srgb_to_lab(hex_or_rgb):
    rgb = np.array([int(hex_or_rgb[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float64)
    lin = to_linear(rgb)
    m = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = m @ lin / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.array([116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])])


def lab_to_hex(lab):
    fy = (lab[0] + 16) / 116
    f = np.array([fy + lab[1] / 500, fy, fy - lab[2] / 200])
    xyz = np.where(f ** 3 > 0.008856, f ** 3, (f - 16 / 116) / 7.787) * np.array([0.95047, 1.0, 1.08883])
    m = np.array([[3.2406, -1.5372, -0.4986], [-0.9689, 1.8758, 0.0415], [0.0557, -0.2040, 1.0570]])
    return hexc(to_srgb(m @ xyz))


def hexc(rgb):
    return "#" + "".join(f"{int(round(v)):02x}" for v in rgb)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    gains = {}
    palette = {}
    for name, (code, box, start, mode) in MATERIALS.items():
        if code not in gains:
            gains[code] = gains_for(code)
            print(f"foto {code}: ganancias R G B = {np.round(gains[code], 2)}")
        sample = np.asarray(crop(photo(code), box), dtype=np.float64)
        lin = to_linear(sample) * gains[code]
        px = lin.reshape(-1, 3)
        if mode == "mas_azul":
            # la línea es fina: solo los píxeles más azules del recorte
            score = px[:, 2] - px[:, 0]
            px = px[score >= np.quantile(score, 0.85)]
        color = to_srgb(np.median(px, axis=0))
        corrected = Image.fromarray(to_srgb(lin).astype(np.uint8))
        corrected.save(OUT / f"{name}.png")
        measured = hexc(color)
        a, b = srgb_to_lab(start), srgb_to_lab(measured)
        t = TRUST[name]
        final = lab_to_hex(np.array([a[0], a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]))
        palette[name] = {"color": final, "medido": measured, "inicial": start, "foto": code, "confianza": t}
        print(f"{name:13s} medido {measured}  FOTOS.md {start}  final {final}")
    (OUT / "paleta.json").write_text(json.dumps(palette, indent=2, ensure_ascii=False), encoding="utf-8")

    # paleta.png: FOTOS.md, medido (corregido) y final
    sw = 140
    img = Image.new("RGB", (sw * len(palette) + 70, 260), (255, 255, 255))
    d = ImageDraw.Draw(img)
    for j, label in enumerate(["FOTOS.md", "medido", "final"]):
        d.text((4, 40 + j * 72), label, fill=(0, 0, 0))
    for i, (name, p) in enumerate(palette.items()):
        x = 70 + i * sw
        d.text((x + 6, 6), name, fill=(0, 0, 0))
        for j, key in enumerate(["inicial", "medido", "color"]):
            d.rectangle([x + 5, 22 + j * 72, x + sw - 5, 88 + j * 72], fill=p[key])
            d.text((x + 8, 70 + j * 72), p[key], fill=(255, 255, 255) if srgb_to_lab(p[key])[0] < 60 else (0, 0, 0))
    img.save(OUT / "paleta.png")


if __name__ == "__main__":
    main()
