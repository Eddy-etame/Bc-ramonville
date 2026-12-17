/* =====================================================================
   RAMONVILLE · scripts/cuire-noel.mjs — Noël entre dans chaque page construite

   Une partie des pages sort des générateurs (disciplines, coachs, conseils,
   clubs, MMA à Toulouse) : poser Noël dans leurs gabarits, c'était le poser
   six fois et le retirer six fois. On le cuit donc dans dist/, comme le site
   cuit déjà sa galerie et ses pages, AVANT minify.mjs et l'empreinte des
   assets (la feuille de Noël reçoit ainsi sa clé de cache comme les autres).

   Ce qui est posé, et seulement si le build a lieu avant NOEL_FIN :
     · dans <head> : le script de tête, la feuille de Noël, et les deux
       offres en JSON-LD sur les pages qui DÉFINISSENT la salle (#salle) ;
     · après « Aller au contenu » : le bandeau ;
     · accueil : le bloc de Noël du héros, sous la ligne de détail ;
     · /tarifs/, /activites/, /la-salle/ : un encart, chacun dans sa voix.
   Un repère introuvable fait tomber le build : rien n'est cuit à côté.
   ===================================================================== */
import { readFile, writeFile, readdir } from "node:fs/promises";
import { join, extname, relative, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
const N = await import(pathToFileURL(join(ROOT, "public", "assets", "js", "noel.js")).href);

if (!N.noelActif()) {
  console.log(`[noel] build après ${N.NOEL_FIN} : rien à cuire`);
  process.exit(0);
}

const ENCARTS = {
  "tarifs/index.html": {
    avant: '<section class="section" aria-label="Les formules">',
    titre: "Tu viens voir, ou tu t’installes\u202f? À Noël, tu t’installes.",
    texte: "Jusqu’au 31 décembre, six mois de cours, d’octogone et de plateau extérieur coûtent 149 € au lieu de 250 €, trois mois 99 € au lieu de 150 € : un seul paiement, le badge compris, rien qui ne se prélève derrière.",
    contenu: "tarifs",
  },
  "activites/index.html": {
    avant: '<section class="section" aria-label="Les disciplines">',
    titre: "Toutes les disciplines adultes sous le même ciel, six mois pour 149 €.",
    texte: "Anglaise, pieds-poings, MMA, grappling, Lady, camp et accès libre : l’offre de Noël ouvre toute la carte adulte de Ramonville, et les quatre autres salles du réseau, réglée en une fois jusqu’au 31 décembre.",
    contenu: "activites",
  },
  "la-salle/index.html": {
    avant: '<section class="section" aria-label="Le relevé du plateau extérieur">',
    titre: "L’octogone de 7 m et le plateau dehors, tout l’hiver.",
    texte: "Ce que tu viens de voir t’est ouvert six mois pour 149 €, ou trois mois pour 99 €, si tu t’inscris avant le 31 décembre : sacs, cage, plateau extérieur, et pas un prélèvement ensuite.",
    contenu: "la-salle",
  },
};

async function pages(dir, out = []) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== "admin") await pages(p, out); }
    else if (extname(e.name) === ".html") out.push(p);
  }
  return out;
}

/** La page définit-elle la salle (un nœud typé #salle) ? */
function definitSalle(html) {
  return [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)].some((m) => {
    let trouve = false;
    const marcher = (n) => {
      if (trouve || !n || typeof n !== "object") return;
      if (Array.isArray(n)) { n.forEach(marcher); return; }
      if (n["@id"] === "https://mmatoulouse.com/#salle" && n["@type"]) { trouve = true; return; }
      Object.values(n).forEach(marcher);
    };
    try { marcher(JSON.parse(m[1])); } catch { /* un bloc illisible relève d'un autre garde */ }
    return trouve;
  });
}

const fautes = [];
let cuites = 0, ld = 0;
for (const f of await pages(DIST)) {
  const rel = relative(DIST, f).replace(/\\/g, "/");
  let h = await readFile(f, "utf8");
  if (h.includes('class="noel-bandeau"')) continue;                 // déjà cuite
  if (!h.includes("</head>")) continue;
  h = h.replace("</head>", N.teteNoel() + (definitSalle(h) ? N.jsonLdNoel() : "") + "\n</head>");
  if (definitSalle(h)) ld++;
  const saut = '<a class="sr-only" href="#main">Aller au contenu</a>';
  if (h.includes(saut)) h = h.replace(saut, saut + N.bandeauNoel());
  else h = h.replace(/<body[^>]*>/, (b) => b + N.bandeauNoel());
  if (rel === "index.html") {
    const i = h.indexOf('class="offre__detail alt"', h.indexOf('class="hero"'));
    const fin = i < 0 ? -1 : h.indexOf("</p>", i);
    if (fin < 0) fautes.push("index.html : ligne de détail du héros introuvable");
    else h = h.slice(0, fin + 4) + N.accueilNoel() + h.slice(fin + 4);
  }
  /* SAISON SEULE (17/12) : hors de /tarifs/ et de l'accueil, la saison seule (public/assets/js/noel.js) */
  if (rel !== "index.html" && rel !== "tarifs/index.html") {
    const page = rel.replace(/\/index\.html$/, "").replace(/\.html$/, "").replace(/\//g, "-") || "page";
    const courant = /<a (class="(?:plaque|dp-carte[^"]*|btn btn--primary)"[^>]*?href="(?:https:\/\/boutique\.boxingcenter\.fr\/inscription\?product=(?:etudiants-4-semaines|44-99-4-semaines)|\/tarifs\/#tarif-(?:abonnement-etudiant|abonnement-adulte|formules-comptant))[^"]*")/g;
    h = h.replace(/<div class="plaques"([^>]*)>/g, (m) => m + N.plaquesNoel(page));
    h = h.replace(/<div class="dp-grille dp-grille--3 dp-tarifs"([^>]*)>/g, (m) => m + N.cartesDisciplineNoel(page));
    h = h.replace(/<div class="ctaband__cta"([^>]*)>/g, (m) => m + N.boutonNoelBande(page));
    h = h.replace(courant, (m, a) => `<a data-hors-noel ${a}`);
    h = h.replace(/<dd>Abonnement étudiant : 36,99[\s\u00a0]€[\s\S]*?<\/dd>/, (m) => m.replace("<dd>", "<dd data-hors-noel>") + `<dd class="noel-phrase" data-noel-seul>${N.POUR_COMMENCER_NOEL}</dd>`);
  }
  const e = ENCARTS[rel];
  if (e) {
    if (!h.includes(e.avant)) fautes.push(`${rel} : repère de l'encart introuvable`);
    else h = h.replace(e.avant, N.encartNoel(e) + e.avant);
  }
  await writeFile(f, h);
  cuites++;
}
if (fautes.length) {
  console.error("[noel] rien de cuit à côté :\n  " + fautes.join("\n  "));
  process.exit(1);
}
console.log(`[noel] ${cuites} pages : bandeau, tête et feuille de Noël ; JSON-LD des offres sur ${ld} pages ; bloc de l'accueil ; 3 encarts`);
