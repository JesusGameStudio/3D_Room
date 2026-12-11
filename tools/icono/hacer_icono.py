"""Genera los iconos de la app (PWA y Tauri) a partir de un dibujo sencillo: una habitación en 3D.

Uso: python tools/icono/hacer_icono.py
Crea public/icon-192.png, public/icon-512.png y public/icon-maskable-512.png.
"""
from pathlib import Path
from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parents[2]
PUB = RAIZ / "public"


def dibujo(n: int, margen: float) -> Image.Image:
    esc = 4  # se dibuja grande y se reduce, para que quede suave
    S = n * esc
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    r = int(S * 0.22)
    d.rounded_rectangle([0, 0, S - 1, S - 1], radius=r if margen < 0.15 else 0, fill="#2f6fde")
    m = S * margen
    w = S - 2 * m

    def P(x, y):
        return (m + x * w, m + y * w)

    # suelo (rombo), pared izquierda y pared derecha
    suelo = [P(0.5, 0.52), P(0.95, 0.72), P(0.5, 0.95), P(0.05, 0.72)]
    izq = [P(0.05, 0.25), P(0.5, 0.05), P(0.5, 0.52), P(0.05, 0.72)]
    der = [P(0.5, 0.05), P(0.95, 0.25), P(0.95, 0.72), P(0.5, 0.52)]
    d.polygon(izq, fill="#e9e4da")
    d.polygon(der, fill="#d4cdbf")
    d.polygon(suelo, fill="#c9955f")
    # ventana en la pared derecha
    d.polygon([P(0.62, 0.2), P(0.82, 0.29), P(0.82, 0.47), P(0.62, 0.38)], fill="#8fd0ee")
    # cama en el suelo
    d.polygon([P(0.2, 0.7), P(0.45, 0.59), P(0.62, 0.67), P(0.37, 0.78)], fill="#1f3f8f")
    d.polygon([P(0.2, 0.7), P(0.37, 0.78), P(0.37, 0.82), P(0.2, 0.74)], fill="#16306e")
    d.polygon([P(0.37, 0.78), P(0.62, 0.67), P(0.62, 0.71), P(0.37, 0.82)], fill="#122a60")
    return im.resize((n, n), Image.LANCZOS)


if __name__ == "__main__":
    dibujo(192, 0.1).save(PUB / "icon-192.png")
    dibujo(512, 0.1).save(PUB / "icon-512.png")
    dibujo(512, 0.2).save(PUB / "icon-maskable-512.png")
    print("Iconos creados en", PUB)
