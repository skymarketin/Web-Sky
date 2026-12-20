/* Fotos livianas de Sky Relojes.
   skyFoto("img/x.jpg", 600) -> "/relojes/img/opt/x.jpg.600.webp". Tamaños: 200 (miniaturas, carrito), 600 (tarjetas), 1000 (ficha).
   Las crea scripts/optimizar-fotos.py: correrlo cada vez que se agregue o cambie una foto en relojes/img.
   Si una versión liviana no existe, la imagen vuelve sola a la foto original. */
(function () {
  "use strict";
  window.skyFoto = function (p, w) { return "/relojes/" + String(p).replace(/^img\//, "img/opt/") + "." + w + ".webp"; };
  document.addEventListener("error", function (e) {
    var i = e.target;
    if (i && i.tagName === "IMG" && /\/img\/opt\/.+\.\d+\.webp$/.test(i.src)) i.src = i.src.replace("/img/opt/", "/img/").replace(/\.\d+\.webp$/, "");
  }, true);
})();
