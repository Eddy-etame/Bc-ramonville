/* =====================================================================
   NOËL 2026 — LA VITRINE DES DEUX AFFICHES, QUI NAÎT D'UN TALON
   (Eddy, 17/12 : « the hook that's in top of the chatbot, needs to grow
   bigger and smaller […] the bigger version to literally be the images
   of the offers, one by one » ; puis « now applicable to all the
   websites », avec les deux affiches de la campagne).

   · LE TALON : au-dessus du bouton de l'assistant, le bloc du prix de
     l'affiche elle-même (« 6 MOIS 149 € 250 € — 101 € économisés »),
     découpé net, qui passe de six à trois mois et respire.
   · LA VITRINE : le talon grandit en affiche entière (le même coin, la
     même ancre), l'offre de six mois puis celle de trois, puis il
     redevient talon. Jamais pendant que l'assistant est ouvert : il se
     ferme, PUIS le talon grandit.
   · Sur l'affiche, rien ne se pose (elle dit tout) : un zoom à peine
     sensible, la feuille d'or qui passe, un éclat sur le prix quand
     l'offre change, la lueur qui respire ; sur ordinateur, la carte
     s'incline sous le pointeur. Survol ou focus : elle attend. La
     croix : plus de vitrine pour la visite. Mouvement réduit : fondus.

   Réglage par site (avant ce script) :
     window.NOEL_VITRINE = { fin, source, images, ancre, chat, talon, muet }
       fin    : NOEL_FIN du site (rien après l'heure)
       source : utm_source du site
       images : dossier des affiches (noel-6-mois-720.webp, -1080.webp…)
       ancre  : le bouton au-dessus duquel tout se pose (l'assistant, le gant…)
       chat   : sélecteur vrai quand l'assistant est OUVERT
       talon  : false si l'ancre est déjà un crochet (le gant d'États-Unis)
       muet   : fonction, vraie si le son du site est coupé
   ===================================================================== */
(function () {
  var C = window.NOEL_VITRINE;
  if (!C || !C.fin || !(Date.now() < Date.parse(C.fin))) return;
  if (document.querySelector(".nv")) return;
  try { if (sessionStorage.getItem("noel-vitrine-off")) return; } catch (e) { /* rien */ }
  var reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var DUREE = 4300, PREMIER = C.premier || 6500, ENTRE = 20000, MAX = 4;
  var OFFRES = [
    { cle: "noel-6", img: C.images + "noel-6-mois", lu: "6 mois à 149 € au lieu de 250 €",
      alt: "Cette année, Noël monte sur le ring. 6 mois 149 € au lieu de 250 €, 101 € économisés, badge et frais d’inscription inclus, 3x sans frais via PayPal ou carte." },
    { cle: "noel-3", img: C.images + "noel-3-mois", lu: "3 mois à 99 € au lieu de 150 €",
      alt: "Cette année, Noël monte sur le ring. 3 mois 99 € au lieu de 150 €, 51 € économisés, badge et frais d’inscription inclus, 3x sans frais via PayPal ou carte." }
  ];
  var lien = function (contenu) {
    return "https://boutique.boxingcenter.fr/offre-noel?utm_source=" + encodeURIComponent(C.source) + "&utm_medium=vitrine&utm_campaign=noel-2026&utm_content=" + contenu;
  };
  var jours = function () {
    var p = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()).split("/");
    var n = Math.round((Date.UTC(2026, 11, 31) - Date.UTC(+p[2], +p[1] - 1, +p[0])) / 864e5);
    return n <= 0 ? "dernier jour" : "J-" + n;
  };
  var muet = function () { try { return C.muet ? !!C.muet() : false; } catch (e) { return false; } };
  var chatOuvert = function () { return !!(C.chat && document.querySelector(C.chat)); };

  /* ---------------- le talon ---------------- */
  var t = null;
  if (C.talon !== false) {
    t = document.createElement("button");
    t.type = "button";
    t.className = "nv-talon";
    t.setAttribute("data-noel-seul", "");
    t.setAttribute("aria-label", "Voir les offres de Noël : 6 mois à 149 €, 3 mois à 99 €");
    t.innerHTML = OFFRES.map(function (o, i) {
      return '<span class="nv-talon__v' + (i === 0 ? " is-la" : "") + '"><img src="' + o.img + '-720.webp" width="1080" height="1350" alt="" decoding="async"></span>';
    }).join("") + '<span class="nv-talon__reflet" aria-hidden="true"></span>';
    document.body.appendChild(t);
  }

  /* ---------------- la vitrine ---------------- */
  var v = document.createElement("aside");
  v.className = "nv";
  v.setAttribute("aria-label", "Offres de Noël");
  v.setAttribute("data-noel-seul", "");
  v.setAttribute("data-lenis-prevent", "");
  v.innerHTML = '<div class="nv__tete"><span class="nv__barre" aria-hidden="true">' + OFFRES.map(function () { return "<i><b></b></i>"; }).join("") +
    '</span><span class="nv__j" aria-hidden="true">' + jours() + '</span></div>' +
    '<button class="nv__x" type="button" aria-label="Fermer la vitrine des offres de Noël"><span aria-hidden="true">✕</span></button>' +
    OFFRES.map(function (o, i) {
      return '<a class="nv__o' + (i === 0 ? " is-la" : "") + '" href="' + lien("vitrine-" + o.cle) + '" target="_blank" rel="noopener"' + (i === 0 ? "" : ' tabindex="-1" aria-hidden="true"') + '>' +
        '<span class="nv__img"><img src="' + o.img + '-720.webp" srcset="' + o.img + '-720.webp 720w, ' + o.img + '-1080.webp 1080w" sizes="(max-width: 600px) 68vw, 330px" width="1080" height="1350" alt="' + o.alt + '" decoding="async" loading="lazy"></span>' +
        '<span class="nv__lueur" aria-hidden="true"></span></a>';
    }).join("");
  v.style.setProperty("--nv-duree", DUREE + "ms");
  document.body.appendChild(v);

  var offres = [].slice.call(v.querySelectorAll(".nv__o"));
  var traits = [].slice.call(v.querySelectorAll(".nv__barre i"));
  var ouverte = false, eteinte = false, fois = 0, i = 0, pas = 0, attente = 0, debut = 0, reste = DUREE, survol = false;

  /* le talon et la vitrine se posent au-dessus de l'ancre (même bord droit), recalculé à chaque taille */
  var placer = function () {
    var a = document.querySelector(C.ancre);
    if (!a || !a.getClientRects().length) { if (t) t.classList.add("nv-talon--cache"); return false; }
    var r = a.getBoundingClientRect();
    /* l'ancre peut vivre à gauche (le gant d'États-Unis au téléphone) : la vitrine s'accroche alors par la gauche */
    var gauche = (r.left + r.right) / 2 < innerWidth / 2;
    var bas = Math.max(8, Math.round(innerHeight - r.top)) + 12;
    [t, v].forEach(function (e) {
      if (!e) return;
      e.classList.toggle("nv--gauche", gauche);
      if (gauche) { e.style.left = Math.max(8, Math.round(r.left)) + "px"; e.style.right = "auto"; }
      else { e.style.right = Math.max(8, Math.round(innerWidth - r.right)) + "px"; e.style.left = "auto"; }
      e.style.bottom = bas + "px";
    });
    return true;
  };
  var ancreVisible = function () {
    var a = document.querySelector(C.ancre);
    if (!a || !a.getClientRects().length) return false;
    var r = a.getBoundingClientRect(), cs = getComputedStyle(a);
    return +cs.opacity > .5 && cs.visibility !== "hidden" && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight;
  };
  var talonVisible = function () { return t ? (!t.classList.contains("nv-talon--cache") && t.classList.contains("is-in")) : ancreVisible(); };
  var libre = function () {
    return !eteinte && !document.hidden && !chatOuvert() && talonVisible()
      && !document.querySelector("dialog[open]") && !document.documentElement.classList.contains("is-menu-open");
  };

  var montrer = function (k) {
    offres.forEach(function (o, n) {
      var oui = n === k;
      o.classList.toggle("is-la", oui);
      o.classList.remove("joue");
      if (oui) { o.removeAttribute("aria-hidden"); o.removeAttribute("tabindex"); } else { o.setAttribute("aria-hidden", "true"); o.tabIndex = -1; }
    });
    traits.forEach(function (tr, n) { tr.classList.toggle("is-fait", n < k); tr.classList.toggle("is-cours", n === k); tr.classList.remove("is-pause"); });
    void offres[k].offsetWidth;
    offres[k].classList.add("joue");
    if (!reduit && !muet() && window.NoelSon && window.NoelSon.tinte) setTimeout(function () { if (ouverte) window.NoelSon.tinte(k ? 1318.5 : 1568); }, 160);
    debut = performance.now(); reste = DUREE;
    clearTimeout(pas); pas = setTimeout(suivant, reste);
  };
  var suivant = function () {
    if (!ouverte) return;
    if (!libre() && !survol) { fermer(); return; }
    i++;
    if (i >= offres.length) { fermer(); return; }
    montrer(i);
  };
  var ouvrir = function (aLaMain) {
    if (ouverte || (!aLaMain && !libre()) || eteinte || chatOuvert()) return;
    placer();
    ouverte = true; fois++; i = 0;
    offres.forEach(function (o) { var im = o.querySelector("img"); if (im) im.removeAttribute("loading"); });
    if (t) t.classList.add("nv-talon--grandit");
    else { var an = document.querySelector(C.ancre); if (an) (C.efface ? an.closest(C.efface) || an : an).classList.add("nv-ancre--grandit"); }
    v.classList.add("is-ouverte");
    montrer(0);
  };
  var fermer = function (pourDeBon) {
    clearTimeout(pas);
    if (ouverte) {
      ouverte = false;
      v.classList.remove("is-ouverte");
      if (t) t.classList.remove("nv-talon--grandit");
      [].forEach.call(document.querySelectorAll(".nv-ancre--grandit"), function (e) { e.classList.remove("nv-ancre--grandit"); });
      if (v.contains(document.activeElement) && t) t.focus();
    }
    clearTimeout(attente);
    if (pourDeBon) {
      eteinte = true;
      try { sessionStorage.setItem("noel-vitrine-off", "1"); } catch (e) { /* rien */ }
      return;
    }
    if (fois < MAX) attente = setTimeout(essayer, ENTRE);
  };
  var essayer = function () {
    clearTimeout(attente);
    if (eteinte || fois >= MAX) return;
    if (libre()) ouvrir(false); else attente = setTimeout(essayer, 2500);
  };

  /* survol, focus : la vitrine attend */
  var tenir = function () {
    if (survol || !ouverte) return;
    survol = true; clearTimeout(pas);
    reste = Math.max(600, reste - (performance.now() - debut));
    if (traits[i]) traits[i].classList.add("is-pause");
  };
  var relacher = function () {
    if (!survol) return;
    survol = false;
    if (!ouverte) return;
    debut = performance.now();
    if (traits[i]) traits[i].classList.remove("is-pause");
    pas = setTimeout(suivant, reste);
  };
  if (!reduit && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    v.addEventListener("pointermove", function (e) {
      var r = v.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      v.style.setProperty("--rx", (-y * 7).toFixed(2) + "deg"); v.style.setProperty("--ry", (x * 9).toFixed(2) + "deg");
      v.style.setProperty("--lx", ((x + .5) * 100).toFixed(1) + "%"); v.style.setProperty("--ly", ((y + .5) * 100).toFixed(1) + "%");
    });
    v.addEventListener("pointerleave", function () { v.style.removeProperty("--rx"); v.style.removeProperty("--ry"); });
  }
  v.addEventListener("pointerenter", tenir);
  v.addEventListener("pointerleave", relacher);
  v.addEventListener("focusin", tenir);
  v.addEventListener("focusout", function (e) { if (!v.contains(e.relatedTarget)) relacher(); });
  v.querySelector(".nv__x").addEventListener("click", function () { fermer(true); });
  v.addEventListener("keydown", function (e) { if (e.key === "Escape") fermer(true); });
  if (t) t.addEventListener("click", function () { if (ouverte) fermer(); else ouvrir(true); });

  /* le talon : il apparaît après le premier écran, passe de six à trois mois, respire ; il se cache quand l'assistant s'ouvre */
  var alterne = 0;
  var tourner = function () {
    if (!t || ouverte) return;
    var vs = t.querySelectorAll(".nv-talon__v");
    alterne = (alterne + 1) % vs.length;
    [].forEach.call(vs, function (e, n) { e.classList.toggle("is-la", n === alterne); });
    if (!reduit) { t.classList.remove("nv-talon--respire"); void t.offsetWidth; t.classList.add("nv-talon--respire"); }
  };
  var etat = function () {
    if (!t) return;
    var cache = chatOuvert() || !placer();
    t.classList.toggle("nv-talon--cache", cache);
    t.classList.toggle("is-in", !cache && (scrollY > innerHeight * .35 || document.documentElement.scrollHeight <= innerHeight * 1.4));
    if (cache && ouverte) fermer();
  };
  var etaitOuvert = chatOuvert();
  var surveiller = function () {
    var o = chatOuvert();
    etat();
    if (o && ouverte) fermer();
    if (!o && etaitOuvert && !eteinte && fois < MAX) { clearTimeout(attente); attente = setTimeout(essayer, 2500); }
    etaitOuvert = o;
  };
  /* l'assistant se monte tard (import à la demande) : on regarde son état deux fois par seconde, sans écouter toute la page */
  setInterval(surveiller, 500);
  addEventListener("scroll", etat, { passive: true });
  addEventListener("resize", function () { placer(); etat(); });
  document.addEventListener("visibilitychange", function () { if (document.hidden && ouverte) fermer(); });
  setInterval(tourner, 5200);
  setTimeout(function () { etat(); attente = setTimeout(essayer, PREMIER); }, 800);
  /* les deux affiches se chargent avant la première vitrine : elle ne s'ouvre jamais sur un cadre vide */
  setTimeout(function () { OFFRES.forEach(function (o) { var im = new Image(); im.decoding = "async"; im.src = o.img + "-720.webp"; }); }, 2500);
  /* une porte pour le reste du site (et pour la relecture) : ouvrir la vitrine à la demande */
  window.NoelVitrine = { ouvrir: function () { ouvrir(true); }, fermer: function () { fermer(); } };
  /* minuit le 31 : la vitrine et le talon s'en vont d'eux-mêmes */
  var resteFin = Date.parse(C.fin) - Date.now();
  if (resteFin < 2147483647) setTimeout(function () { fermer(true); v.remove(); if (t) t.remove(); }, resteFin + 1000);
})();
