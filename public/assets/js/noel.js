/* =====================================================================
   RAMONVILLE · noel.js — les Offres de Noël 2026, et tout ce qui en dépend

   UNE constante décide de tout : NOEL_FIN. Elle est lue
     · au BUILD par les composants Astro (src/components/Noel*.astro) : un build lancé après cette heure ne publie plus
       rien de Noël ;
     · dans le NAVIGATEUR par le script de tête (NoelTete.astro), qui pose
       html[data-noel] tant que l'heure n'est pas passée, html[data-noel-fini]
       ensuite : le CSS efface alors tout [data-noel-seul], sans nouveau build ;
     · par ce module et offres.js, pour l'horloge des offres (boutons et plaques), la barre, le menu et le panneau.
   scripts/garde-noel.mjs fait tomber le build si la date est recopiée.

   LES FAITS viennent de la boutique (/offre-noel et /api/products, relus
   le 14/12/2026) : noel-6-mois 149 € (le comptant 6 mois est à 250 €),
   noel-3-mois 99 € (le comptant 3 mois est à 150 €), badge et frais
   d'inscription compris, aucun prélèvement ensuite. Le prix barré est donc
   un vrai prix : celui qu'on paie le reste de l'année.
   ===================================================================== */

export const NOEL_FIN = "2026-12-31T23:59:59+01:00";
const FIN = Date.parse(NOEL_FIN);

/** Vrai tant que l'offre court. `t` permet de tester une autre heure. */
export const noelActif = (t = Date.now()) => t < FIN;

/* Le texte du bouton est imposé, mot pour mot, sur tout le réseau. */
export const BOUTON_NOEL = "JE PROFITE DES OFFRES DE NOËL";
export const INCLUS = "Badge et frais d’inscription inclus";

/* UTM : la source dit le site, le support l'endroit du clic, le contenu
   (quand il y en a un) la page ou le choix « pour moi / cadeau ». */
const PAGE = "https://boutique.boxingcenter.fr/offre-noel";
export function lienNoel(support, contenu = "") {
  const q = new URLSearchParams({ utm_source: "mmatoulouse.com", utm_medium: support, utm_campaign: "noel-2026" });
  if (contenu) q.set("utm_content", contenu);
  return `${PAGE}?${q}`;
}

/* Les deux formules, dans l'ordre imposé : six mois, puis trois. */
export const OFFRES_NOEL = [
  { cle: "noel-6", duree: "6 mois", prix: 149, barre: 250, eco: "101 € économisés, moins de 25 € par mois", mois: "moins de 25 € par mois" },
  { cle: "noel-3", duree: "3 mois", prix: 99, barre: 150, eco: "51 € économisés", mois: "33 € par mois" },
];

/** Le prix tel qu'on le voit (149, « € » collé, 250 barré) et tel qu'on
    l'entend : un lecteur d'écran dit « 149 euros au lieu de 250 euros ». */
/** L'économie qui saute aux yeux (Eddy, 15/12) : tampon rouge, équivalent mensuel en italique. */
export const ecoNoel = (o) => `<span class="noel-eco" aria-hidden="true"><b>−${o.barre - o.prix} €</b><i>${o.mois}</i></span>`;

export function prixNoel(o) {
  return `<span class="noel-prix"><span class="noel-prix__vu" aria-hidden="true"><b>${o.prix}</b><i>€</i><s>${o.barre} €</s></span><span class="sr-only">${o.prix} euros au lieu de ${o.barre} euros</span></span>`;
}

/* Le compte des jours, au calendrier de Paris : « J-17 » le 14 décembre,
   « dernier jour » le 31. */
const JOUR_PARIS = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });
export function joursRestants(t = Date.now()) {
  const [j, m, a] = JOUR_PARIS.format(new Date(t)).split("/").map(Number);
  return Math.round((Date.UTC(2026, 11, 31) - Date.UTC(a, m - 1, j)) / 864e5);
}
export function compte(t = Date.now()) {
  const n = joursRestants(t);
  if (n <= 0) return { court: "dernier jour", long: "Dernier jour : l’offre s’arrête ce soir à minuit" };
  return { court: `J-${n}`, long: n === 1 ? "Demain soir à minuit, c’est terminé" : `Plus que ${n} jours pour en profiter` };
}

/* Pages où rien ne s'ouvre tout seul : on y vient chercher une adresse, un
   horaire, un formulaire ou un texte légal. */
const PAGES_CALMES = new Set(["contact", "plannings", "mentions-legales", "privacy"]);

/* ===================== LA PLAQUE S'OUVRE EN GRAND =====================
   La plaque de poche (en bas à gauche) reste le rappel de toujours. À Noël, une fois
   par 24 h, quand le visiteur a montré qu'il lit (45 % de la page, ou 12 s)
   ou qu'il s'apprête à partir (souris vers les onglets, sur ordinateur), il
   s'ouvre en grand : un panneau en bas d'écran sur téléphone (40 % au
   plus), une carte au centre sur ordinateur. Jamais au premier affichage,
   jamais sur contact, planning, mentions ou confidentialité.
   <dialog> + showModal() : la page devient inerte, Échap ferme, le focus
   revient où il était. */
const CLE_PANNEAU = "bcr-noel-panneau";

function dejaVu() {
  try { return Date.now() - Number(localStorage.getItem(CLE_PANNEAU) || 0) < 864e5; }
  catch (e) { return true; /* sans mémoire, on ne promet pas « une fois par jour » : on s'abstient */ }
}
function marquerVu() {
  try { localStorage.setItem(CLE_PANNEAU, String(Date.now())); } catch (e) { /* rien */ }
}

/* l'échéancier 3x aux vraies dates (noel-saison.js) ; sans lui, la règle écrite */
const troisFois = () => (window.NoelEcheancier ? window.NoelEcheancier(149).join(", ") : "49,68 € aujourd’hui, puis 49,66 € à 30 et 60 jours");

function panneauHTML() {
  const c = compte();
  const lignes = OFFRES_NOEL.map((o) => `
      <li class="noel-pop__offre">
        <span class="noel-pop__duree">${o.duree}</span>
        ${prixNoel(o)}
        ${ecoNoel(o)}
      </li>`).join("");
  return `
    <button class="noel-pop__x" type="button" data-noel-fermer aria-label="Fermer les offres de Noël"><span aria-hidden="true">✕</span></button>
    <div class="noel-pop__visuel"><img src="/assets/img/noel/ring-sapin-640.webp" srcset="/assets/img/noel/ring-sapin-640.webp 640w, /assets/img/noel/ring-sapin-1200.webp 1200w" sizes="(max-width: 760px) 100vw, 640px" width="1200" height="622" alt="" decoding="async" /></div>
    <div class="noel-pop__boite">
      <p class="noel-pop__kicker">Offres de Noël · ${c.court}</p>
      <h2 class="noel-pop__titre" id="noel-pop-titre" data-pour-moi="Six mois sous l’octogone, réglés une fois." data-cadeau="Offre-lui six mois sous l’octogone.">Six mois sous l’octogone, réglés une fois.</h2>
      <div class="noel-pop__pour" role="radiogroup" aria-label="Pour qui ?">
        <button type="button" role="radio" aria-checked="true" data-pour="pour-moi">C’est pour moi</button>
        <button type="button" role="radio" aria-checked="false" data-pour="cadeau">C’est un cadeau</button>
      </div>
      <ul class="noel-pop__offres">${lignes}</ul>
      <p class="noel-pop__inclus">${INCLUS} · <span data-pour-moi="rien ne se prélève ensuite" data-cadeau="son nom sur l’inscription, son badge au comptoir de Ramonville">rien ne se prélève ensuite</span></p>
      <p class="noel-pop__3x">En 3x par carte, les 6 mois : ${troisFois()}</p>
      <a class="btn btn--noel noel-pop__go" href="${lienNoel("popup", "pour-moi")}"><span>${BOUTON_NOEL}</span></a>
      <p class="noel-pop__pied">Carte bancaire en une fois ou en 3x sans frais · PayPal en une fois, ou en 3x si ton compte est éligible.</p>
    </div>`;
}

function ouvrirPanneau(cadran) {
  if (document.querySelector("dialog.noel-pop")) return;
  const d = document.createElement("dialog");
  d.className = "noel-pop";
  /* la molette appartient au pop-up (17/12) : Lenis la laissait à la page, qui défilait derrière */
  d.setAttribute("data-lenis-prevent", "");
  d.setAttribute("aria-labelledby", "noel-pop-titre");
  d.setAttribute("aria-modal", "true");
  d.innerHTML = panneauHTML();
  document.body.appendChild(d);

  const go = d.querySelector(".noel-pop__go");
  const choisir = (pour) => {
    d.querySelectorAll("[data-pour]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.pour === pour)));
    const attr = pour === "cadeau" ? "data-cadeau" : "data-pour-moi";
    d.querySelectorAll("[data-cadeau]").forEach((el) => { el.textContent = el.getAttribute(attr); });
    go.setAttribute("href", lienNoel("popup", pour));
  };
  d.querySelectorAll("[data-pour]").forEach((b) => b.addEventListener("click", () => choisir(b.dataset.pour)));
  d.querySelector(".noel-pop__pour").addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const autre = d.querySelector('[data-pour][aria-checked="false"]');
    choisir(autre.dataset.pour); autre.focus(); e.preventDefault();
  });

  const fermer = () => { if (d.open) d.close(); };
  d.querySelector("[data-noel-fermer]").addEventListener("click", fermer);
  d.addEventListener("click", (e) => { if (e.target === d) fermer(); });   /* clic sur le voile */
  d.addEventListener("close", () => {
    window.BC?.lenis?.start();
    document.documentElement.classList.remove("noel-pop-ouvert");
    cadran?.classList.remove("is-hidden-noel");
    setTimeout(() => d.remove(), 400);
  });

  cadran?.classList.add("is-hidden-noel");
  /* noel-pop-vu : l'assistant ne se présente plus pendant cette visite */
  document.documentElement.classList.add("noel-pop-ouvert", "noel-pop-vu");
  window.BC?.lenis?.stop();
  d.showModal();
  d.querySelector('[data-pour="pour-moi"]')?.focus();
  marquerVu();
}

function armerPanneau(cadran) {
  if (PAGES_CALMES.has(document.body.dataset.page || "") || document.querySelector("main form")) return;
  if (dejaVu() || typeof HTMLDialogElement !== "function") return;

  let fait = false, minuterie = 0;
  /* un seul appel à la fois : ni sur le menu, ni sur l'assistant ou sa
     bulle, ni pendant qu'on tape */
  const occupe = () =>
    document.documentElement.classList.contains("is-menu-open") ||
    /* l'assistant de Ramonville est ouvert quand son lanceur porte .is-open */
    document.querySelector(".bcr-chat__launcher.is-open, .chatbot.is-open, .bc-amorce") ||
    (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
  const declencher = () => {
    if (fait || !noelActif() || occupe()) return;
    fait = true;
    clearTimeout(minuterie);
    removeEventListener("scroll", auDefilement);
    document.removeEventListener("mouseout", alaSortie);
    ouvrirPanneau(cadran);
  };
  const auDefilement = () => {
    const h = document.documentElement.scrollHeight - innerHeight;
    if (h > 0 && scrollY / h >= 0.45) declencher();
  };
  const alaSortie = (e) => { if (!e.relatedTarget && e.clientY <= 0) declencher(); };

  minuterie = setTimeout(declencher, 12000);
  addEventListener("scroll", auDefilement, { passive: true });
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) document.addEventListener("mouseout", alaSortie);
}

/* ================= L'HORLOGE DES OFFRES PASSE À NOËL ==================
   Ramonville a UNE horloge pour toute la page (offres.js) : chaque bouton,
   chaque plaque montre la même offre au même instant, et passe à la
   suivante par la fente de lumière. À Noël, offres.js glisse ces deux faces
   en tête de chaque alternance : Noël 6 mois, Noël 3 mois, puis l'étudiant
   et l'adulte. Trois gabarits, comme les faces existantes :
   · « plaque » — les grandes plaques et la plaque de poche ;
   · « bouton » — le texte d'un bouton (« Noël · 149€ / 6 mois ») ;
   · « ligne »  — la ligne de détail sous un bouton. */
const LU = (o) => `Offre de Noël : ${o.duree} à ${o.prix} € au lieu de ${o.barre} €, badge et frais d’inscription inclus, jusqu’au 31 décembre. J’en profite`;
export function facesNoel(gabarit, contenu = "") {
  if (!noelActif()) return [];
  return OFFRES_NOEL.map((o) => {
    const href = lienNoel("piege", (contenu ? contenu + "-" : "") + o.cle);
    const base = { href, label: LU(o) };
    if (gabarit === "plaque") return { ...base, html: `<span class="plaque__sur">Noël · ${o.duree}</span><span class="plaque__prix"><b>${o.prix}</b><i>€</i></span><span class="plaque__note"><s>${o.barre} €</s> · badge inclus</span><span class="plaque__unit">jusqu’au 31/12</span>` };
    if (gabarit === "bouton") return { ...base, html: `Noël · <span class="px">${o.prix}<i>€</i></span> / ${o.duree}` };
    return { ...base, html: `Noël · ${o.duree} à ${o.prix}&nbsp;€ au lieu de ${o.barre}&nbsp;€ · badge et inscription inclus` };
  });
}

/** L'entrée de Noël dans la barre (un lien de plus, doré) et dans le menu
    (le bouton du site, en or) : rien après l'heure. */
export function boutonNav(ou) {
  if (!noelActif()) return "";
  return ou === "menu"
    ? `<a class="btn btn--noel" href="${lienNoel("nav", "menu")}"><span>Offres de Noël</span></a>`
    : `<a class="nav__noel" href="${lienNoel("nav", "barre")}" aria-label="Offres de Noël"><span class="noel-nav__etoile" aria-hidden="true">★</span>Noël</a>`;
}

/* Les grilles de prix (/tarifs/, /activites/) prennent ces deux cartes en
   tête, devant l'étudiant et l'adulte. */
export const CARTES_NOEL = [
  { ...OFFRES_NOEL[0], nom: "Noël · 6 mois", accroche: "L’octogone et le plateau six mois durant, en un seul paiement", items: ["Toutes les disciplines adultes", "Les 5 salles du réseau Boxing Center", "Badge et frais d’inscription inclus", "Aucun prélèvement ensuite"] },
  { ...OFFRES_NOEL[1], nom: "Noël · 3 mois", accroche: "Un trimestre pour savoir si la cage est pour toi", items: ["Toutes les disciplines adultes", "Les 5 salles du réseau Boxing Center", "Badge et frais d’inscription inclus", "Aucun prélèvement ensuite"] },
];
export const cartesNoel = () => (noelActif() ? CARTES_NOEL : []);

/** Point d'entrée, appelé par offres.js une fois la plaque de poche posée. */
const PHRASE_FAQ = `Avant le 31\u00a0décembre à minuit, l’offre de Noël fait mieux\u00a0: <a href="${lienNoel("faq")}" target="_blank" rel="noopener"><strong>149\u00a0€ les six mois</strong></a> au lieu de 250\u00a0€, <a href="${lienNoel("faq")}" target="_blank" rel="noopener"><strong>99\u00a0€ les trois</strong></a> au lieu de 150\u00a0€, badge et inscription compris, en un seul paiement.`;
/* FAQ (Eddy, 17/12 : « 2. yes ») — dans une réponse qui donne un prix courant (abonnement ou badge), l'offre de Noël passe
   devant : sa phrase se pose juste avant la phrase du prix (un « Oui. » reste en tête), la réponse reste
   entière, et la phrase s'efface d'elle-même à minuit le 31 ([data-noel-seul]). Les FAQ que la page
   écrit après coup (tarifs, contact) sont suivies. */
function faqNoel() {
  const PRIX = /(36|44|34)[,.]99/;
  const poser = () => document.querySelectorAll(".faq details, .dp-faq details, details.faq, .faq > section, .faq__item").forEach((d) => {
    if (d.querySelector(".noel-faq")) return;
    const w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement && n.parentElement.closest("summary, h3, .faq__q") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const m = PRIX.exec(n.data);
      if (!m) continue;
      /* le début de la phrase du prix ; si elle renvoie à la précédente (« Elle ouvre le tarif… »), on remonte
         d'une phrase : la phrase de Noël ne coupe jamais un pronom de ce qu'il désigne */
      const bord = (x) => Math.max(x.lastIndexOf(". "), x.lastIndexOf("? "), x.lastIndexOf("! "));
      let k = bord(n.data.slice(0, m.index));
      while (k >= 0 && /^(?:(?:Elles?|Ils?|Celle|Celui|Ceux|Cela|Ce)\b|C[’'])/.test(n.data.slice(k + 2))) k = bord(n.data.slice(0, k));
      const suite = k < 0 ? n : n.splitText(k + 2);
      const s = document.createElement("span");
      s.className = "noel-phrase noel-faq";
      s.setAttribute("data-noel-seul", "");
      s.innerHTML = PHRASE_FAQ + " ";
      suite.parentNode.insertBefore(s, suite);
      break;
    }
  });
  poser();
  addEventListener("load", poser);
  document.querySelectorAll(".faq, .dp-faq").forEach((z) => new MutationObserver(poser).observe(z, { childList: true, subtree: true }));
}
export function monterNoel({ cadran } = {}) {
  if (!noelActif()) {
    document.documentElement.removeAttribute("data-noel");
    return;
  }
  armerPanneau(cadran);
  faqNoel();
  /* une offre à la fois sous les yeux : la plaque de poche s'efface aussi quand
     l'encart de Noël (accueil, pages qui vendent) est à l'écran */
  const poche = document.querySelector(".plaque.flotte");
  const encarts = [...document.querySelectorAll(".noel-hero, .noel-encart")];
  if (poche && encarts.length && "IntersectionObserver" in window) {
    const vus = new Set();
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => (e.isIntersecting ? vus.add(e.target) : vus.delete(e.target)));
      poche.classList.toggle("is-noel-vue", vus.size > 0);
    }, { threshold: 0.15 });
    encarts.forEach((e) => io.observe(e));
  }
  /* la nuit du 31 tombe pendant que la page est ouverte : on éteint */
  const reste = FIN - Date.now();
  if (reste < 2 ** 31 - 1) setTimeout(() => {
    document.documentElement.removeAttribute("data-noel");
    document.documentElement.setAttribute("data-noel-fini", "");
  }, reste + 1000);
}

/* =================== CE QUE LE BUILD CUIT DANS LES PAGES ================
   Ramonville fabrique une partie de ses pages (disciplines, coachs, conseils,
   clubs…) par des générateurs, puis repasse sur dist/ (cuisson, minify,
   empreintes). Noël suit la même route : scripts/cuire-noel.mjs pose ces
   morceaux dans CHAQUE page construite, avant le minify et l'empreinte. Ils
   ne sont posés que si le build a lieu avant NOEL_FIN. */
export function teteNoel() {
  return `<script>(function(){var d=document.documentElement,f=Date.parse(${JSON.stringify(NOEL_FIN)});if(Date.now()>=f){d.setAttribute("data-noel-fini","");return}d.setAttribute("data-noel","");try{var t=+localStorage.getItem("bcr-noel-bandeau");if(t&&Date.now()-t<864e5)d.setAttribute("data-noel-clos","")}catch(e){}
document.addEventListener("click",function(e){var x=e.target.closest&&e.target.closest(".noel-bandeau__x");if(!x)return;d.setAttribute("data-noel-clos","");try{localStorage.setItem("bcr-noel-bandeau",String(Date.now()))}catch(e){}});
document.addEventListener("DOMContentLoaded",function(){var p=new Intl.DateTimeFormat("fr-FR",{timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()).split("/"),n=Math.round((Date.UTC(2026,11,31)-Date.UTC(+p[2],+p[1]-1,+p[0]))/864e5),c=n<=0?"dernier jour":"J-"+n,l=n<=0?"Dernier jour : l’offre s’arrête ce soir à minuit":(n===1?"Demain soir à minuit, c’est terminé":"Plus que "+n+" jours pour en profiter");[].forEach.call(document.querySelectorAll("[data-noel-jours]"),function(el){el.textContent=el.getAttribute("data-noel-jours")==="long"?l:c})})})();</script>
<script>window.NOEL_SAISON={fin:${JSON.stringify(NOEL_FIN)},matiere:"cristaux",vent:true,zone:".hero",objet:function(){var o=document.querySelector(".hero__octa");if(!o||o.dataset.neige)return;o.dataset.neige="1";var h=o.closest(".hero");if(h&&!h.querySelector(".br-astuce")){var a=document.createElement("p");a.className="noel-astuce br-astuce";a.setAttribute("aria-hidden","true");a.setAttribute("data-noel-seul","");a.textContent="❄ Secoue l’octogone : il neige dedans";o.parentNode.insertBefore(a,o.nextSibling)}o.addEventListener("pointerdown",function(e){var r=o.getBoundingClientRect();if(window.NoelEclat){window.NoelEclat(r.left+r.width/2,r.top+r.height/2,46,true)}if(window.NoelSon)window.NoelSon.phrase();o.classList.remove("is-secoue");void o.offsetWidth;o.classList.add("is-secoue");var a2=document.querySelector(".br-astuce");if(a2)a2.classList.add("is-vu")})},couleurs:["#ffffff","#e3f1ff","#cfe6ff","#f2b24a"],opacite:.75,nombre:innerWidth<760?40:72,z:7990,cadre:function(){var n=document.querySelector(".nav");if(!n||n.querySelector(".br-givre"))return;var g=document.createElement("div");g.className="br-givre";g.setAttribute("aria-hidden","true");var k=innerWidth<760?9:22,h="";for(var i=0;i<k;i++)h+='<i style="--i:'+i+'"></i>';g.innerHTML=h;n.appendChild(g)}};</script>
<script src="/assets/js/noel-saison.js?v=2" defer></script>
<link rel="stylesheet" href="/assets/css/noel.css?v=2" />`;
}

export function jsonLdNoel() {
  const offre = (o) => ({
    "@type": "Offer",
    "@id": `https://mmatoulouse.com/#offre-noel-${o.duree.replace(" ", "-")}`,
    name: `Offre de Noël Boxing Center — ${o.duree} d’abonnement`,
    description: `${o.duree} de cours illimités dans les 5 salles Boxing Center de Toulouse et de son agglomération, badge et frais d’inscription inclus, aucun prélèvement ensuite. Jusqu’au 31 décembre 2026 à 23 h 59.`,
    price: `${o.prix}.00`,
    priceCurrency: "EUR",
    priceSpecification: [
      { "@type": "UnitPriceSpecification", price: `${o.prix}.00`, priceCurrency: "EUR" },
      { "@type": "UnitPriceSpecification", priceType: "https://schema.org/StrikethroughPrice", price: `${o.barre}.00`, priceCurrency: "EUR" },
    ],
    validThrough: NOEL_FIN,
    availability: "https://schema.org/InStock",
    url: "https://boutique.boxingcenter.fr/offre-noel",
    offeredBy: { "@id": "https://mmatoulouse.com/#salle" },
  });
  return `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": OFFRES_NOEL.map(offre) })}</script>`;
}

export function bandeauNoel() {
  return `<div class="noel-bandeau" data-noel-seul><a class="noel-bandeau__lien" href="${lienNoel("bandeau")}"><span class="noel-bandeau__etoile" aria-hidden="true">★</span><span class="noel-bandeau__long">Noël sous le ciel de Ramonville · <b>6 mois 149 €</b> au lieu de 250 € · <b>3 mois 99 €</b> au lieu de 150 € · le badge est compris</span><span class="noel-bandeau__court">Noël · <b>149 € les 6 mois</b></span><span class="noel-bandeau__jours noel-bandeau__jours--chrono" data-noel-chrono>jusqu’au 31/12</span><span class="noel-bandeau__go" aria-hidden="true">→</span></a><button class="noel-bandeau__x" type="button" aria-label="Fermer le bandeau des offres de Noël"><span aria-hidden="true">✕</span></button></div>`;
}

export function accueilNoel() {
  const lignes = OFFRES_NOEL.map((o) => `<li class="noel-hero__offre"><span class="noel-hero__duree">${o.duree}</span>${prixNoel(o)}${ecoNoel(o)}</li>`).join("");
  return `<div class="noel-hero" data-noel-seul><p class="noel-hero__k"><span class="noel-hero__etoile" aria-hidden="true">★</span> Offres de Noël <span aria-hidden="true">·</span> <span data-noel-jours="court">jusqu’au 31/12</span></p><ul class="noel-hero__offres">${lignes}</ul><p class="br-chrono" data-noel-chrono><span class="br-chrono__l">Dernier round</span><b data-u="j">--</b><small>j</small><b data-u="h">--</b><i>:</i><b data-u="m">--</b><i>:</i><b data-u="s">--</b></p><p class="noel-hero__inclus">${INCLUS} · en 3x par carte : <span data-noel-3x="149">49,68 € puis 2 × 49,66 €</span></p><a class="btn btn--noel noel-hero__go" href="${lienNoel("encart", "accueil")}"><span>${BOUTON_NOEL}</span></a></div>`;
}

export function encartNoel({ titre, texte, contenu }) {
  const lignes = OFFRES_NOEL.map((o) => `<li class="noel-encart__offre"><span class="noel-encart__duree">${o.duree}</span>${prixNoel(o)}<span class="noel-encart__eco">${o.eco}</span></li>`).join("");
  return `<aside class="noel-encart" data-noel-seul aria-label="Offres de Noël"><div class="noel-encart__visuel"><img src="/assets/img/noel/ring-sapin-1200.webp" srcset="/assets/img/noel/ring-sapin-640.webp 640w, /assets/img/noel/ring-sapin-1200.webp 1200w" sizes="(min-width: 900px) 44vw, 92vw" width="1200" height="622" alt="Le ring Boxing Center illuminé en sapin de Noël, une étoile au sommet, des gants rouges et un cadeau au pied du poteau." loading="lazy" decoding="async" /></div><div class="noel-encart__corps"><p class="noel-encart__k">Offres de Noël · <span data-noel-jours="long">jusqu’au 31 décembre</span></p><p class="noel-encart__t">${titre}</p><p class="noel-encart__p">${texte}</p><ul class="noel-encart__offres">${lignes}</ul><p class="noel-encart__inclus">${INCLUS} · rien ne se prélève ensuite</p><a class="btn btn--noel noel-encart__go" href="${lienNoel("encart", contenu)}"><span>${BOUTON_NOEL}</span></a></div></aside>`;
}
/* LA VITRINE DES DEUX AFFICHES (Eddy, 17/12 au soir : « now applicable to all the websites ») — au-dessus du
   bouton de l'assistant, le bloc du prix de l'affiche (le talon) grandit en affiche entière, six mois puis trois,
   et redevient talon ; jamais pendant que l'assistant est ouvert (public/assets/js/noel-vitrine.js). */
if (typeof document !== "undefined" && noelActif()) {
  window.NOEL_VITRINE = { fin: NOEL_FIN, source: "mmatoulouse.com", images: "/assets/img/noel/vitrine/", ancre: "a.chatbot, button.chatbot", chat: ".chatbot.is-open, .bc-amorce",
    muet: () => !!(window.NOEL_SAISON && window.NOEL_SAISON.muet && window.NOEL_SAISON.muet()) };
  if (!document.querySelector('link[href*="noel-vitrine.css"]')) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/assets/css/noel-vitrine.css?v=3"; document.head.appendChild(l); }
  if (!document.querySelector('script[src*="noel-vitrine.js"]')) { const s = document.createElement("script"); s.src = "/assets/js/noel-vitrine.js?v=3"; s.defer = true; document.head.appendChild(s); }
}
/* ===================== SAISON SEULE, PARTOUT (17 décembre) =====================
   Eddy : l'étudiant et l'adulte restent sur /tarifs/ et dans la section des tarifs de l'accueil ;
   partout ailleurs, la saison seule. scripts/cuire-noel.mjs pose ces morceaux dans les pages construites :
   les offres courantes restent dans le HTML, marquées [data-hors-noel], cachées jusqu'au 31 à minuit. */
const nb = (s) => String(s).replace(/(\d) (€|mois\b)/g, "$1\u00a0$2");
/** Deux plaques de Noël en tête d'un piège : la plaque du site (octogone, rivets), l'or et la nuit de Noël. */
export function plaquesNoel(page) {
  return OFFRES_NOEL.map((o) => nb(`<a class="plaque plaque--noel" data-noel-seul href="${lienNoel("piege", page + "-" + o.cle)}" aria-label="Offre de Noël : ${o.duree} à ${o.prix} € au lieu de ${o.barre} €, badge et frais d’inscription inclus, jusqu’au 31 décembre">`
    + `<span class="plaque__sur">Noël · ${o.duree}</span>`
    + `<span class="plaque__prix"><b>${o.prix}</b><i>€</i></span>`
    + `<span class="plaque__barre"><s>${o.barre} €</s> <em>−${o.barre - o.prix} €</em></span>`
    + `<span class="plaque__note">badge et inscription inclus · réglé une fois</span>`
    + `<span class="plaque__go">${BOUTON_NOEL} <i aria-hidden="true">→</i></span></a>`)).join("");
}
/** Deux cartes de Noël en tête des tarifs d'une discipline. */
export function cartesDisciplineNoel(page) {
  return OFFRES_NOEL.map((o) => nb(`<a class="dp-carte dp-carte--lien dp-carte--hot dp-carte--noel" data-noel-seul href="${lienNoel("piege", page + "-" + o.cle)}">`
    + `<h3>Noël · ${o.duree}</h3><p class="dp-prix"><b>${o.prix}</b><i>€</i> <s>${o.barre} €</s> <em>−${o.barre - o.prix} €</em></p>`
    + `<p>${INCLUS}, réglé une fois, jusqu’au 31 décembre</p><span class="dp-go">${BOUTON_NOEL} <span aria-hidden="true">→</span></span></a>`)).join("");
}
/** La ligne « Pour commencer » de la fiche pratique, pendant Noël. */
export const POUR_COMMENCER_NOEL = nb(`Offres de Noël, jusqu’au 31/12 : 6 mois 149 € au lieu de 250 € · 3 mois 99 € au lieu de 150 € · badge et frais d’inscription inclus. <a href="/tarifs/">Les offres en détail →</a>`);
/** Le bouton de Noël d'un bandeau d'appel. */
export const boutonNoelBande = (page) => `<a class="btn btn--primary btn--noel-or" data-noel-seul data-magnetic href="${lienNoel("cta", page)}"><span>${BOUTON_NOEL}</span></a>`;
