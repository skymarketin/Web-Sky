"""Crea versiones livianas (WebP) de las fotos de Sky Relojes.

Uso (desde la raíz del repo):  python scripts/optimizar-fotos.py
Lee relojes/img/*.jpg|png|webp y relojes/img/vida/*, y escribe
relojes/img/opt/<archivo>.<ancho>.webp, ej. opt/mtp-v002d-1b3udf.jpg.600.webp
(y opt/vida/...). relojes/js/fotos.js arma esas rutas y, si falta una, vuelve a la original. Las fotos originales
no se tocan: siguen sirviendo para og:image, catálogos de Meta y como respaldo.
Solo regenera lo que falta o lo que cambió (compara fechas). Volver a correrlo
cada vez que se agregue o cambie una foto.
"""
import os, sys
from PIL import Image, ImageOps

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "relojes", "img")
ANCHOS = [200, 600, 1000]   # 200 miniaturas y carrito, 600 tarjetas, 1000 ficha del producto
HERO = {"hero-relojes.jpg": [1200, 1800, 2400], "hero-relojes-movil.jpg": [700, 1000]}
SALTAR = {"favicon.png", "logo-sky.png"}
CALIDAD = 80

def guardar(im, w, destino):
    w = min(w, im.width)
    h = round(im.height * w / im.width)
    out = im if w == im.width else im.resize((w, h), Image.LANCZOS)
    out.save(destino, "WEBP", quality=CALIDAD, method=6)

def procesar(sub):
    origen = os.path.join(RAIZ, sub)
    salida = os.path.join(RAIZ, "opt", sub)
    os.makedirs(salida, exist_ok=True)
    n = 0
    for f in sorted(os.listdir(origen)):
        p = os.path.join(origen, f)
        base, ext = os.path.splitext(f)
        if not os.path.isfile(p) or ext.lower() not in (".jpg", ".jpeg", ".png", ".webp") or f in SALTAR:
            continue
        anchos = HERO.get(f, ANCHOS)
        destinos = [os.path.join(salida, "%s.%d.webp" % (f, w)) for w in anchos]
        if all(os.path.exists(d) and os.path.getmtime(d) >= os.path.getmtime(p) for d in destinos):
            continue
        im = ImageOps.exif_transpose(Image.open(p))
        im = im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") else "RGB")
        for w, d in zip(anchos, destinos):
            guardar(im, w, d)
        n += 1
    return n

if __name__ == "__main__":
    total = procesar("") + procesar("vida")
    print("Fotos procesadas:", total)
