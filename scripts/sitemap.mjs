/* =====================================================================
   RAMONVILLE · scripts/sitemap.mjs — le plan du site, daté pour de vrai

   POURQUOI CE SCRIPT REMPLACE UN FICHIER ÉCRIT À LA MAIN.
   public/sitemap.xml portait huit `<lastmod>2026-07-19</lastmod>` tapés le
   jour où quelqu'un y a pensé. Deux défauts, et le second est le pire :

     · c'est une date en dur dans un fichier inerte — exactement ce que la
       maison s'interdit (rien de périssable dans du balisage figé) ;
     · surtout, c'est FAUX dès le lendemain. Un `lastmod` qui ne bouge pas
       quand la page bouge, ou qui bouge quand elle n'a pas bougé, n'est pas
       une imprécision : c'est un signal que le moteur apprend à ignorer.
       Autant ne rien déclarer que déclarer n'importe quoi.

   COMMENT CELUI-CI DIT LA VÉRITÉ. Après le build, on prend l'empreinte
   SHA-256 du HTML RÉELLEMENT SERVI pour chaque page — commentaires retirés,
   JSON-LD compris, donc tout ce qu'un robot lira. On la compare à celle
   enregistrée dans scripts/sitemap-etat.json :
     · empreinte identique → on garde la date d'avant. Republier ne
       « rafraîchit » rien : reconstruire n'est pas modifier ;
     · empreinte différente → la page a vraiment changé, `lastmod` prend
       la date du jour, et la nouvelle empreinte est enregistrée.

   L'état est versionné avec le dépôt : c'est lui qui porte la mémoire des
   dates, pas le XML, et pas l'horloge de la machine de build.

   Usage : appelé par `npm run build`, après minify ET garde-auteurs (il doit
   voir le HTML définitif, attribution comprise). Écrit dist/sitemap.xml.
   ===================================================================== */
import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
const ETAT = join(ROOT, "scripts", "sitemap-etat.json");
const BASE = "https://mmatoulouse.com";

/* ---------------------------------------------------------------------
   L'INVENTAIRE DES PHOTOS — et pourquoi il est ici plutôt que dans le HTML.

   Les photos du site vivent en fonds CSS et en grilles peintes par le
   JavaScript. Google Images n'indexe QUE ce qu'il voit dans la page : une
   photo en `background-image` ne rapporte rien, aussi belle soit-elle.
   Le sitemap d'images est la seule déclaration officielle qui les rattrape.

   On n'en déclarait qu'UNE par page. On les déclare toutes, chacune avec
   son titre et sa légende — les mots de Ramonville, pas ceux d'une autre
   salle du réseau : le plateau couvert, l'octogone de 7 m, le
   terminus du métro B. Une légende recopiée d'un site frère serait du
   doublon aux yeux du moteur, et un mensonge aux yeux du lecteur.

   Une seule taille par visuel : déclarer `planning-2026` ET
   `planning-2026-full` ferait deux images concurrentes pour la même chose.
   On déclare la version que la page sert en grand.
   --------------------------------------------------------------------- */
const CLUB = "Boxing Center Ramonville";
const I = {
  hero:      ["/assets/img/ram/hero.webp", `L'octogone de 7 m et le grand ring — ${CLUB}`, "Le plateau de Ramonville-Saint-Agne : un octogone de 7 mètres et un grand ring, en plein air, couverts."],
  heroLarge: ["/assets/img/ram/hero-1200.webp", `Le plateau sous la charpente — ${CLUB}`, "Les 300 m² d'entraînement en plein air du club de Ramonville, sous charpente."],
  plateau:   ["/assets/img/ram/plateau.webp", `Le plateau : octogone, ring et tatamis — ${CLUB}`, "L'aire d'entraînement du Boxing Center Ramonville, 33 rue des Ormes, au terminus du métro B."],
  octogone:  ["/assets/img/ram/octogone.webp", `Cours de MMA dans l'octogone — ${CLUB}`, "Cours de MMA dans l’octogone de 7 mètres du club de Ramonville-Saint-Agne."],
  anglaise:  ["/assets/img/ram/anglaise.webp", `Boxe anglaise sur le grand ring — ${CLUB}`, "Cours de boxe anglaise sur le grand ring de Ramonville, débutants acceptés."],
  pieds:     ["/assets/img/ram/pieds-poings.webp", `Boxe pieds-poings — ${CLUB}`, "Cours de boxe pieds-poings au Boxing Center Ramonville : thaï, kick, savate."],
  grappling: ["/assets/img/ram/grappling.webp", `Grappling au sol — ${CLUB}`, "Séance de grappling sur les tatamis du club de Ramonville-Saint-Agne."],
  camp:      ["/assets/img/ram/camp.webp", `Boxing Camp, la ligne de sacs lourds — ${CLUB}`, "Le Boxing Camp de Ramonville : circuit sur la ligne de sacs lourds, cardio et technique."],
  muscu:     ["/assets/img/ram/muscu.webp", `L'étage musculation et cardio — ${CLUB}`, "L'espace musculation-cardio à l'étage du Boxing Center Ramonville, compris dans l'abonnement."],
  /* Les CINQ portraits de la saison 2026/2027, recadres depuis les visuels
     officiels : on garde le coup, on laisse le pave imprime. Ils etaient
     deux ici — les deux seuls qui avaient une photo. */
  jerome:    ["/assets/img/ram/coach-jerome.webp", `Jérôme, head coach au ${CLUB}`, "Jérôme, head coach du Boxing Center Ramonville : MMA, grappling et préparation physique."],
  sonia:     ["/assets/img/ram/coach-sonia.webp", `Sonia, coach au ${CLUB}`, "Sonia encadre la boxe thaï, le kickboxing et le Boxing Lady au Boxing Center Ramonville."],
  hicham:    ["/assets/img/ram/coach-hicham.webp", `Hicham, coach au ${CLUB}`, "Hicham encadre la boxe anglaise des trois midis au Boxing Center Ramonville."],
  farouk:    ["/assets/img/ram/coach-farouk.webp", `Farouk, coach au ${CLUB}`, "Farouk encadre l'anglaise loisirs et compétiteurs au Boxing Center Ramonville."],
  valentin:  ["/assets/img/ram/coach-valentin.webp", `Valentin Guth, coach au ${CLUB}`, "Valentin Guth, boxeur professionnel, tient l'école enfants du Boxing Center Ramonville."],
  /* Les huit photos livrees le 24/08/2026 — une par discipline. Le nom du
     fichier porte les mots qu'on tape : Google indexe l'URL autant que
     l'alt, et « kick-boxing-coup-de-pied-haut-... » remonte la ou
     « pieds-poings.webp » ne disait rien. */
  pAnglaise: ["/assets/img/ram/photos/boxe-anglaise-en-binome-boxing-center-ramonville.webp", `Boxe anglaise en binôme — ${CLUB}`, "Cours de boxe anglaise sur le grand ring du Boxing Center Ramonville, tous niveaux."],
  pKick:     ["/assets/img/ram/photos/kick-boxing-coup-de-pied-haut-boxing-center-ramonville.webp", `Kick-boxing, coup de pied haut — ${CLUB}`, "Coup de pied haut au bouclier pendant le cours de boxe pieds-poings du Boxing Center Ramonville."],
  pGrap:     ["/assets/img/ram/photos/jiu-jitsu-bresilien-au-sol-boxing-center-ramonville.webp", `Jiu-jitsu brésilien au sol — ${CLUB}`, "Contrôle au sol pendant le cours de grappling du Boxing Center Ramonville."],
  pMma:      ["/assets/img/ram/photos/cours-de-mma-groupe-debout-boxing-center-ramonville.webp", `Cours de MMA dans l'octogone — ${CLUB}`, "Le groupe debout dans l'octogone de 7 mètres pendant un cours de MMA au Boxing Center Ramonville."],
  pCamp:     ["/assets/img/ram/photos/boxing-camp-circuit-de-renforcement-boxing-center-ramonville.webp", `Boxing Camp, circuit de renforcement — ${CLUB}`, "Circuit de renforcement du Boxing Camp au Boxing Center Ramonville, en groupe."],
  pLady:     ["/assets/img/ram/photos/lady-punch-boxe-100-pour-cent-feminin-boxing-center-ramonville.webp", `Lady Punch, 100 % féminin — ${CLUB}`, "Une pratiquante du cours Lady Punch au Boxing Center Ramonville, enchaînement aux gants."],
  pEcole:    ["/assets/img/ram/photos/cours-de-renforcement-vue-plongeante-boxing-center-ramonville.webp", `Boxe éducative enfants — ${CLUB}`, "Cours de boxe éducative pour enfants au Boxing Center Ramonville, dès 3 ans."],
  pMuscu:    ["/assets/img/ram/photos/etage-musculation-sous-la-charpente-boxing-center-ramonville.webp", `L'étage musculation — ${CLUB}`, "L'étage musculation du Boxing Center Ramonville sous la charpente, en accès libre."],
  planRent:  ["/assets/img/ram/planning-rentree-2026-full.webp", `Planning de la rentrée 2026 — ${CLUB}`, "Le planning officiel des cours de la rentrée 2026 au Boxing Center Ramonville."],
};

/* LES VINGT-QUATRE CADRES DE /galerie/, LUS DU TABLEAU LUI-MÊME.
   Cette page déclarait six images choisies à la main. La galerie en sert
   vingt-quatre depuis le 24/08 : la déclaration officielle annonçait donc à
   Google six photos qui ne sont plus sur la page, et taisait les vingt-quatre
   qui y sont. Une liste écrite à la main à côté d'un tableau qui bouge finit
   toujours ainsi — on la dérive.

   On déclare le PLEIN CADRE (`plein`), pas la vignette : Google Images
   indexe le fichier qu'il faut servir à quelqu'un qui clique. */
const { GALLERY } = await import(
  pathToFileURL(join(ROOT, "public", "assets", "js", "data.js")).href
);
const IMGS_GALERIE = GALLERY.map((g) => [
  g.plein || g.img,
  `${g.zone} — ${g.place} · ${CLUB}`,
  g.alt,
]);

/* `changefreq` suit le rythme réel : le planning et l'accueil bougent à la
   saison, le reste beaucoup moins. */
/* Une page par discipline, avec sa photo et ses deux photos du plateau. */
import { textes as textesDisciplines } from "./disciplines-lib.mjs";
const LIGNES_DISCIPLINES = Object.values(textesDisciplines()).map((t) => ({
  chemin: `activites/${t.slug}/`, priorite: "0.7", freq: "monthly",
  imgs: [[t.photo.src, `${t.h1} — ${CLUB}`, t.photo.alt], ...t.photos.map((ph) => [ph.src, `${ph.legende} — ${CLUB}`, ph.alt])],
}));

/* Une page par coach, avec son portrait officiel. */
const TCOACHS = JSON.parse(await readFile(join(ROOT, "src", "coachs-pages.json"), "utf8")).pages;
const IMG_COACH = { jerome: I.jerome, sonia: I.sonia, hicham: I.hicham, farouk: I.farouk, "valentin-guth": I.valentin };
const LIGNES_COACHS = Object.values(TCOACHS).map((t) => ({
  chemin: `coachs/${t.slug}/`, priorite: "0.6", freq: "monthly", imgs: IMG_COACH[t.slug] ? [IMG_COACH[t.slug]] : [],
}));

/* Les conseils du club : l'index et chaque article, avec sa photo. */
const CONSEILS = JSON.parse(await readFile(join(ROOT, "src", "conseils-pages.json"), "utf8"));
const LIGNES_CONSEILS = [
  { chemin: "conseils/", priorite: "0.7", freq: "monthly", imgs: [] },
  ...CONSEILS.articles.map((a) => ({ chemin: `conseils/${a.slug}/`, priorite: "0.7", freq: "monthly", imgs: [[a.photo.src, `${a.titre} — ${CLUB}`, a.photo.alt]] })),
];

const PAGES = [
  { chemin: "", priorite: "1.0", freq: "weekly", imgs: [I.hero, I.octogone, I.plateau, I.anglaise] },
  { chemin: "la-salle/", priorite: "0.8", freq: "monthly", imgs: [I.plateau, I.octogone, I.muscu, I.camp, I.heroLarge] },
  { chemin: "activites/", priorite: "0.8", freq: "monthly", imgs: [I.pAnglaise, I.pKick, I.pGrap, I.pMma, I.pCamp, I.pLady, I.pEcole, I.pMuscu] },
  ...LIGNES_DISCIPLINES,
  { chemin: "coachs/", priorite: "0.8", freq: "monthly", imgs: [I.jerome, I.sonia, I.hicham, I.farouk, I.valentin] },
  ...LIGNES_COACHS,
  { chemin: "galerie/", priorite: "0.8", freq: "monthly", imgs: IMGS_GALERIE },
  { chemin: "plannings/", priorite: "0.8", freq: "weekly", imgs: [I.planRent] },
  { chemin: "tarifs/", priorite: "0.8", freq: "monthly", imgs: [I.camp, I.plateau] },
  { chemin: "contact/", priorite: "0.8", freq: "monthly", imgs: [I.plateau] },
  { chemin: "nos-clubs/", priorite: "0.6", freq: "monthly", imgs: [] },
  /* la visite complète, pièce par pièce (08/10/2026) */
  { chemin: "visite-du-club/", priorite: "0.7", freq: "monthly", imgs: [["/assets/img/ram/photos/le-plateau-cage-et-ring-vue-d-ensemble-boxing-center-ramonville.webp", `Le plateau — ${CLUB}`, "La cage de 7 m et le grand ring, sous la charpente du Boxing Center Ramonville."], ["/assets/img/ram/photos/la-cage-et-la-mezzanine-boxing-center-ramonville.webp", `L’octogone — ${CLUB}`, "L’octogone de 7 m du Boxing Center Ramonville et sa mezzanine en bois."], ["/assets/img/ram/photos/le-ring-sous-la-fresque-boxing-center-ramonville.webp", `Le ring — ${CLUB}`, "Le grand ring de boxe sous la fresque Boxing Center, à Ramonville."], ["/assets/img/ram/photos/les-sacs-sous-les-drapeaux-boxing-center-ramonville.webp", `Les sacs — ${CLUB}`, "Les sacs de frappe sous les drapeaux du Boxing Center Ramonville."], ["/assets/img/ram/photos/le-rig-vu-de-la-mezzanine-boxing-center-ramonville.webp", `La muscu — ${CLUB}`, "Le rig de musculation vu de la mezzanine, en accès libre."], ["/assets/img/ram/photos/le-couloir-des-affiches-boxing-center-ramonville.webp", `Le couloir — ${CLUB}`, "Le couloir des affiches de combats de légende du Boxing Center Ramonville."], ["/assets/img/ram/photos/l-accueil-du-club-boxing-center-ramonville.webp", `L’accueil — ${CLUB}`, "L’accueil du Boxing Center Ramonville, où l’on valide sa présence avant chaque cours."]] },
  /* la page du club pour « club de boxe ramonville » : son histoire, et des liens vers tout le site */
  { chemin: "club-de-boxe-ramonville/", priorite: "0.8", freq: "monthly", imgs: [I.plateau, I.anglaise, I.octogone] },
  /* la page de « MMA Toulouse » (12/10/2026) : la cage de Ramonville et les deux autres cages du réseau */
  { chemin: "mma-toulouse/", priorite: "0.8", freq: "monthly", imgs: [["/assets/img/ram/photos/octogone-cours-vue-plongeante-boxing-center-ramonville.webp", `L’octogone de 7 m — ${CLUB}`, "Un cours dans l’octogone de 7 m du Boxing Center Ramonville, vu de la mezzanine."]] },
  ...LIGNES_CONSEILS,
  /* les partenaires du réseau (30/11/2026) : l’affiche « Merci à nos partenaires » et les six logos */
  { chemin: "partenaires/", priorite: "0.4", freq: "monthly", imgs: [
    ["/assets/img/ram/partenaires/affiche-merci-a-nos-partenaires.webp", "Merci à nos partenaires — Boxing Center", "L’affiche des six partenaires du Boxing Center : Karting 2 Muret, Agest, Tutti Pizza, ISP Nettoyage, Hôtel L’Hotan et O2."],
    ...JSON.parse(await readFile(join(ROOT, "src", "partenaires.json"), "utf8")).partenaires.map((p) => [`/assets/img/ram/partenaires/logo-${p.id}.webp`, `${p.nom} — partenaire du Boxing Center`, p.texte]),
  ] },
  /* Les fiches destinees aux IA. Un robot ne les decouvre autrement que par
     robots.txt : les declarer ici les met au meme rang que les pages.
     `fichier: true` : ce ne sont pas des dossiers avec un index.html. */
  /* Les deux pages de confiance : celles qu'un agent verifie avant de
     recommander un commerce. Poids faible, elles ne concurrencent rien. */
  { chemin: "about/", priorite: "0.3", freq: "yearly", imgs: [] },
  /* privacy/ revient (19/09) : Eddy — en production, une page se range dans
     Google. Elle est donc en index ET dans le plan du site, les deux ensemble. */
  { chemin: "privacy/", priorite: "0.3", freq: "yearly", imgs: [] },
];

const aujourdhui = new Date().toISOString().slice(0, 10);
const etat = existsSync(ETAT) ? JSON.parse(await readFile(ETAT, "utf8")) : {};
const neuf = {};
const lignes = [];
let bouges = 0;
let dates = 0;

for (const p of PAGES) {
  const f = p.fichier ? join(DIST, p.chemin) : join(DIST, p.chemin, "index.html");
  const html = await readFile(f, "utf8");
  /* L'empreinte porte sur le contenu de la page, pas sur le pied de page ni la
     barre : un lien ajouté au pied de page ne re-date pas vingt-cinq pages qui
     n'ont pas changé pour la personne qui les lit (vu le 26/09/2026). */
  const corps = html.match(/<main[\s\S]*?<\/main>/)?.[0] ?? html;
  /* 16/10/2026 — le `dateModified` du JSON-LD est écrit ci-dessous à partir du
     lastmod : il sort donc de l'empreinte, sinon chaque nouvelle date
     changerait l'empreinte qui la décide. Les empreintes d'avant le 16/10
     comptaient la date : on les reconnaît encore (`brute`), le temps d'une
     migration, pour ne pas re-dater tout le site d'un coup. */
  const sansDate = (t) => t.replace(/"dateModified":\s*"[^"]*"/g, '"dateModified":"*"');
  const empreinte = createHash("sha256").update(sansDate(corps)).digest("hex").slice(0, 16);
  const brute = createHash("sha256").update(corps).digest("hex").slice(0, 16);
  const ancien = etat[p.chemin || "/"];
  const change = !ancien || (ancien.empreinte !== empreinte && ancien.empreinte !== brute);
  const lastmod = change ? aujourdhui : ancien.lastmod;
  if (change) bouges++;
  neuf[p.chemin || "/"] = { empreinte, lastmod };
  /* Le JSON-LD dit la même date que le plan du site. Sept pages portaient
     « 2026-07-19 » tapé à la main (relevé du 12/10/2026) : une date figée
     qui contredisait le lastmod, et que Google apprend à ignorer. */
  if (/"dateModified":\s*"\d{4}-\d{2}-\d{2}(?:T[^"]*)?"/.test(html)) {
    const date = html.replace(/"dateModified":\s*"\d{4}-\d{2}-\d{2}(?:T[^"]*)?"/g, `"dateModified":"${lastmod}"`);
    if (date !== html) { await writeFile(f, date); dates++; }
  }

  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const photos = p.imgs.map(([src, titre, legende]) =>
    `    <image:image>\n` +
    `      <image:loc>${BASE}${src}</image:loc>\n` +
    `      <image:title>${esc(titre)}</image:title>\n` +
    `      <image:caption>${esc(legende)}</image:caption>\n` +
    `    </image:image>`
  ).join("\n");

  lignes.push(
    `  <url>\n` +
    `    <loc>${BASE}/${p.chemin}</loc>\n` +
    `    <lastmod>${lastmod}</lastmod>\n` +
    `    <changefreq>${p.freq}</changefreq>\n` +
    `    <priority>${p.priorite}</priority>\n` +
    photos + `\n` +
    `  </url>`
  );
}

const xml =
  `<?xml version="1.0" encoding="UTF-8"?>\n` +
  `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
  lignes.join("\n") + "\n</urlset>\n";

await writeFile(join(DIST, "sitemap.xml"), xml);
await writeFile(ETAT, JSON.stringify(neuf, null, 2) + "\n");

const photos = PAGES.reduce((n, p) => n + p.imgs.length, 0);
console.log(
  `[sitemap] ${PAGES.length} URL · ${photos} images déclarées · ${dates} dateModified alignés · ${bouges} page(s) modifiée(s) depuis le dernier relevé` +
  `${bouges ? ` → lastmod ${aujourdhui}` : " → toutes les dates conservées"}`
);
