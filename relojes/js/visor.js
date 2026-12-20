/* Visor de fotos a pantalla completa para la ficha de Sky Relojes.
   SkyVisor.abrir(fotos, indice, alCerrar): fotos = [{ src: url, alt: texto }].
   Celular: deslizar para pasar, pellizcar o doble toque para agrandar, arrastrar hacia abajo o la X para cerrar.
   Computador: flechas, rueda del mouse para agrandar, doble clic, Esc para cerrar.
   El botón atrás del celular también lo cierra. Sin librerías. */
(function () {
  "use strict";
  var MAX = 4, ZOOM_DOBLE = 2.5;
  var el, pista, cuenta, ant, sig, fotos = [], idx = 0, alCerrar = null, abierto = false;
  var s = 1, tx = 0, ty = 0; /* zoom y posición de la foto actual */
  var ptrs = {}, n = 0, g = null, ultimoToque = null;

  function crear() {
    var css = document.createElement("style");
    css.textContent =
      ".visor{position:fixed;inset:0;z-index:200;background:rgba(14,15,12,.97);touch-action:none;user-select:none;-webkit-user-select:none;overflow:hidden}" +
      ".visor[hidden]{display:none}" +
      ".visor-pista{display:flex;height:100%;will-change:transform}" +
      ".visor-diapo{flex:0 0 100%;height:100%;display:flex;align-items:center;justify-content:center;overflow:hidden}" +
      ".visor-diapo img{max-width:100%;max-height:100%;transform-origin:center;will-change:transform;-webkit-user-drag:none;pointer-events:none}" +
      ".visor button{position:absolute;display:grid;place-items:center;border:0;border-radius:50%;background:rgba(255,255,255,.14);color:#fff;cursor:pointer}" +
      ".visor-cerrar{top:max(12px,env(safe-area-inset-top));right:12px;width:44px;height:44px}" +
      ".visor-cerrar svg{width:22px;height:22px}" +
      ".visor-cuenta{position:absolute;top:max(24px,calc(env(safe-area-inset-top) + 12px));left:16px;color:#fff;font:500 14px/1 var(--t-texto,sans-serif);letter-spacing:.06em}" +
      ".visor-ant,.visor-sig{top:50%;width:48px;height:48px;margin-top:-24px;font-size:30px;line-height:1}" +
      ".visor-ant{left:16px}.visor-sig{right:16px}" +
      ".visor button[hidden]{display:none}" +
      "@media (hover:none){.visor-ant,.visor-sig{display:none!important}}";
    document.head.appendChild(css);
    el = document.createElement("div");
    el.className = "visor";
    el.hidden = true;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "Fotos ampliadas");
    el.innerHTML = '<div class="visor-pista"></div><span class="visor-cuenta"></span>' +
      '<button type="button" class="visor-ant" aria-label="Foto anterior">‹</button><button type="button" class="visor-sig" aria-label="Foto siguiente">›</button>' +
      '<button type="button" class="visor-cerrar" aria-label="Cerrar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
    document.body.appendChild(el);
    pista = el.querySelector(".visor-pista");
    cuenta = el.querySelector(".visor-cuenta");
    ant = el.querySelector(".visor-ant");
    sig = el.querySelector(".visor-sig");
    el.querySelector(".visor-cerrar").addEventListener("click", cerrar);
    ant.addEventListener("click", function () { ir(idx - 1, true); });
    sig.addEventListener("click", function () { ir(idx + 1, true); });
    el.addEventListener("pointerdown", abajo);
    el.addEventListener("pointermove", mover);
    el.addEventListener("pointerup", arriba);
    el.addEventListener("pointercancel", arriba);
    el.addEventListener("wheel", rueda, { passive: false });
    /* Safari: evita que el pellizco agrande toda la página */
    el.addEventListener("gesturestart", function (e) { e.preventDefault(); });
    document.addEventListener("keydown", function (e) {
      if (!abierto) return;
      if (e.key === "Escape") cerrar();
      else if (e.key === "ArrowLeft") ir(idx - 1, true);
      else if (e.key === "ArrowRight") ir(idx + 1, true);
    });
    window.addEventListener("popstate", function () { if (abierto) ocultar(); });
    window.addEventListener("resize", function () { if (abierto) { reset(true); moverPista(0, false); } });
  }

  function img(i) { var d = pista.children[i]; return d && d.firstChild; }
  function cargar(i) { var im = img(i); if (im && !im.getAttribute("src")) im.src = fotos[i].src; }
  function aplicar(anim) {
    var im = img(idx); if (!im) return;
    im.style.transition = anim ? "transform .25s ease" : "none";
    im.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + s + ")";
  }
  function limites() {
    var im = img(idx), w = el.clientWidth, h = el.clientHeight;
    return { x: Math.max(0, (im.offsetWidth * s - w) / 2), y: Math.max(0, (im.offsetHeight * s - h) / 2) };
  }
  function ajustar() {
    if (s < 1.05) { s = 1; tx = 0; ty = 0; return; }
    var l = limites();
    tx = Math.max(-l.x, Math.min(l.x, tx));
    ty = Math.max(-l.y, Math.min(l.y, ty));
  }
  function reset(sinAnim) { s = 1; tx = 0; ty = 0; aplicar(!sinAnim); }
  /* Agranda a "nueva" escala dejando fijo el punto (px, py) de la pantalla */
  function zoomEn(nueva, px, py) {
    var cx = px - el.clientWidth / 2, cy = py - el.clientHeight / 2;
    nueva = Math.max(1, Math.min(MAX, nueva));
    tx = cx - (cx - tx) * nueva / s;
    ty = cy - (cy - ty) * nueva / s;
    s = nueva;
  }
  function moverPista(dx, anim) {
    pista.style.transition = anim ? "transform .3s ease" : "none";
    pista.style.transform = "translateX(" + (-idx * el.clientWidth + dx) + "px)";
  }
  function pintarUI() {
    cuenta.textContent = fotos.length > 1 ? (idx + 1) + " / " + fotos.length : "";
    ant.hidden = idx === 0;
    sig.hidden = idx === fotos.length - 1;
  }
  function ir(i, anim) {
    i = Math.max(0, Math.min(fotos.length - 1, i));
    if (i !== idx) { reset(true); idx = i; }
    cargar(idx); cargar(idx + 1); cargar(idx - 1);
    moverPista(0, anim);
    pintarUI();
  }

  function centro() {
    var k = Object.keys(ptrs), a = ptrs[k[0]], b = ptrs[k[1]];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
  }
  function empezarUno(p) { g = { modo: null, x0: p.x, y0: p.y, tx0: tx, ty0: ty, t0: Date.now() }; }

  function abajo(e) {
    if (e.target.closest("button")) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    el.setPointerCapture && el.setPointerCapture(e.pointerId);
    ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
    n = Object.keys(ptrs).length;
    if (n === 1) empezarUno(ptrs[e.pointerId]);
    else if (n === 2) {
      if (g && g.modo === "pasar") moverPista(0, true);
      if (g && g.modo === "cerrar") { el.style.background = ""; ty = 0; }
      var c = centro();
      g = { modo: "pellizco", d0: c.d, s0: s, cx: c.x, cy: c.y };
    }
  }

  function mover(e) {
    if (!ptrs[e.pointerId]) return;
    ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (!g) return;
    if (g.modo === "pellizco" && n >= 2) {
      var c = centro();
      zoomEn(g.s0 * c.d / g.d0, c.x, c.y);
      tx += c.x - g.cx; ty += c.y - g.cy;
      g.cx = c.x; g.cy = c.y;
      aplicar(false);
      return;
    }
    if (n !== 1) return;
    var dx = e.clientX - g.x0, dy = e.clientY - g.y0;
    if (!g.modo) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      g.modo = s > 1 ? "mover" : Math.abs(dx) > Math.abs(dy) ? "pasar" : "cerrar";
    }
    if (g.modo === "mover") { tx = g.tx0 + dx; ty = g.ty0 + dy; aplicar(false); }
    else if (g.modo === "pasar") {
      var borde = (idx === 0 && dx > 0) || (idx === fotos.length - 1 && dx < 0);
      moverPista(borde ? dx / 3 : dx, false);
    } else if (g.modo === "cerrar") {
      tx = 0; ty = dy; aplicar(false);
      el.style.background = "rgba(14,15,12," + Math.max(0.35, 0.97 - Math.abs(dy) / 500) + ")";
    }
  }

  function arriba(e) {
    if (!ptrs[e.pointerId]) return;
    var p = ptrs[e.pointerId];
    delete ptrs[e.pointerId];
    n = Object.keys(ptrs).length;
    if (!g) return;
    if (g.modo === "pellizco") {
      if (n === 1) { ajustar(); aplicar(true); empezarUno(ptrs[Object.keys(ptrs)[0]]); g.modo = s > 1 ? "mover" : "fin"; }
      else if (n === 0) { ajustar(); aplicar(true); g = null; }
      return;
    }
    if (n > 0) return;
    var dx = p.x - g.x0, dy = p.y - g.y0, dt = Math.max(1, Date.now() - g.t0);
    if (g.modo === "mover") { ajustar(); aplicar(true); }
    else if (g.modo === "pasar") {
      var rapido = Math.abs(dx) / dt > 0.5 && Math.abs(dx) > 30;
      if (Math.abs(dx) > el.clientWidth * 0.18 || rapido) ir(idx + (dx < 0 ? 1 : -1), true);
      else moverPista(0, true);
    } else if (g.modo === "cerrar") {
      if (Math.abs(dy) > 110 || (Math.abs(dy) / dt > 0.6 && Math.abs(dy) > 40)) cerrar();
      else { el.style.background = ""; reset(); }
    } else if (!g.modo) {
      /* Toque sin moverse: doble toque agranda o vuelve al tamaño normal */
      var ahora = Date.now();
      if (ultimoToque && ahora - ultimoToque.t < 320 && Math.hypot(p.x - ultimoToque.x, p.y - ultimoToque.y) < 40) {
        if (s > 1) reset(); else { zoomEn(ZOOM_DOBLE, p.x, p.y); ajustar(); aplicar(true); }
        ultimoToque = null;
      } else ultimoToque = { t: ahora, x: p.x, y: p.y };
    }
    g = null;
  }

  function rueda(e) {
    e.preventDefault();
    zoomEn(s * Math.exp(-e.deltaY * 0.0025), e.clientX, e.clientY);
    ajustar(); aplicar(false);
  }

  function abrir(lista, i, cb) {
    if (!el) crear();
    fotos = lista; alCerrar = cb || null; idx = Math.max(0, Math.min(lista.length - 1, i || 0));
    pista.innerHTML = lista.map(function (f) {
      return '<div class="visor-diapo"><img alt="' + String(f.alt || "").replace(/"/g, "&quot;") + '" draggable="false" decoding="async"></div>';
    }).join("");
    s = 1; tx = 0; ty = 0; ptrs = {}; n = 0; g = null; ultimoToque = null;
    el.style.background = "";
    el.hidden = false;
    abierto = true;
    document.documentElement.style.overflow = "hidden";
    ir(idx, false);
    history.pushState({ skyVisor: 1 }, "");
    el.querySelector(".visor-cerrar").focus({ preventScroll: true });
  }
  function ocultar() {
    abierto = false;
    el.hidden = true;
    document.documentElement.style.overflow = "";
    if (alCerrar) alCerrar(idx);
  }
  /* Cerrar vuelve atrás en el historial para que el botón atrás del celular no saque de la ficha */
  function cerrar() {
    if (!abierto) return;
    if (history.state && history.state.skyVisor) history.back(); else ocultar();
  }

  window.SkyVisor = { abrir: abrir, cerrar: cerrar };
})();
