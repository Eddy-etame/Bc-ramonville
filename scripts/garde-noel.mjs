/* =====================================================================
   RAMONVILLE · scripts/garde-noel.mjs — Noël 2026 tient sa parole

   Dernier maillon du postbuild. Tant que NOEL_FIN n'est pas passé, il
   fait tomber le build si :
     · la date de fin est recopiée ailleurs que dans noel.js (une seule
       constante pour tout le site) ;
     · un lien vers la boutique part sans utm_campaign=noel-2026 (HTML
       servi hors JSON-LD, et les liens des modules de données) ;
     · « Noel » sans tréma apparaît dans le texte visible ;
     · un ancien prix de promotion du réseau revient (la liste du brief) ;
     · les redirections /offre-noel et /noel ne sont pas des 302 vers la
       page de Noël balisée ;
     · une page n'a pas son bandeau, ou porte plus d'un encart ;
     · le texte mobile du bandeau dépasse 70 caractères, compte compris ;
     · le JSON-LD ne porte pas 149.00 et 99.00 jusqu'à NOEL_FIN.
   Après NOEL_FIN : il vérifie au contraire que plus rien de Noël n'est
   publié (le build suivant la date doit rendre le site d'avant).
   ===================================================================== */
import { readdir, readFile } from "node:fs/promises";
import { join, extname, relative, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
const js = (f) => pathToFileURL(join(ROOT, "public", "assets", "js", f)).href;
const { NOEL_FIN, noelActif, OFFRES_NOEL } = await import(js("noel.js"));

async function fichiers(dir, ext, out = []) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) await fichiers(p, ext, out);
    else if (ext.includes(extname(e.name))) out.push(p);
  }
  return out;
}
const visible = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ");

const fautes = [];
/* le vestiaire (/admin/) est un outil d'équipe, pas une page du site */
const pages = (await fichiers(DIST, [".html"])).filter((f) => !/^admin[\\/]/.test(relative(DIST, f)));

if (!noelActif()) {
  for (const f of pages) {
    const h = await readFile(f, "utf8");
    if (/data-noel-seul|noel\.css|Offres de Noël/.test(h)) fautes.push(`${relative(DIST, f)} : Noël publié après ${NOEL_FIN}`);
  }
} else {
  /* 1. une seule date */
  /* git grep sort en 1 quand rien ne correspond : ce n'est pas une erreur */
  let liste = "";
  try {
    liste = execFileSync("git", ["grep", "--untracked", "-l", "-F", NOEL_FIN.slice(0, 19), "--", ".", ":!dist", ":!*.md", ":!tests"], { cwd: ROOT, encoding: "utf8" });
  } catch (e) { if (e.status !== 1) throw e; }
  const copies = liste.split("\n").filter(Boolean).filter((f) => f !== "public/assets/js/noel.js");
  for (const f of copies) fautes.push(`${f} : NOEL_FIN recopiée (elle ne vit que dans noel.js)`);

  /* 2. les liens de la boutique, dans le HTML servi */
  for (const f of pages) {
    const h = await readFile(f, "utf8");
    const sansLd = h.replace(/<script[^>]*application\/ld\+json[^>]*>[\s\S]*?<\/script>/g, "");
    for (const m of sansLd.matchAll(/href="(https:\/\/boutique\.boxingcenter\.fr[^"]*)"/g)) {
      if (!m[1].includes("utm_campaign=noel-2026")) fautes.push(`${relative(DIST, f)} : lien boutique sans campagne de Noël — ${m[1]}`);
    }
    const txt = visible(h);
    if (/\bNoel\b/i.test(txt)) fautes.push(`${relative(DIST, f)} : « Noel » sans tréma dans le texte visible`);
    if (/\b(?:89|29|259)\s?(?:€|euros?\b)/.test(txt)) fautes.push(`${relative(DIST, f)} : ancien prix de promotion`);
    const route = "/" + relative(DIST, f).replace(/\\/g, "/").replace(/index\.html$/, "");
    if ((h.match(/class="noel-bandeau"/g) || []).length !== 1) fautes.push(`${route} : bandeau de Noël absent ou doublé`);
    if ((h.match(/class="noel-encart"/g) || []).length > 1) fautes.push(`${route} : plus d'un encart de Noël`);
    const court = h.match(/<span class="noel-bandeau__court">([^<]*)<\/span>/);
    if (court && court[1].length + " · dernier jour".length > 70) fautes.push(`${route} : bandeau mobile trop long (${court[1].length} car.)`);
    /* les offres de Noël sont exigées là où la page DÉFINIT la salle (un nœud
       typé #salle) ; une page qui ne fait que la citer peut s'en passer */
    const ID = "https://mmatoulouse.com/#salle";
    const definit = [...h.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)].some((m) => {
      let trouve = false;
      const marcher = (n) => {
        if (trouve || !n || typeof n !== "object") return;
        if (Array.isArray(n)) { n.forEach(marcher); return; }
        if (n["@id"] === ID && n["@type"]) { trouve = true; return; }
        Object.values(n).forEach(marcher);
      };
      try { marcher(JSON.parse(m[1])); } catch { /* un bloc illisible est le travail d'un autre garde */ }
      return trouve;
    });
    if (definit || h.includes("#offre-noel-6-mois")) {
      for (const o of OFFRES_NOEL) {
        if (!h.includes(`"price":"${o.prix}.00"`)) fautes.push(`${route} : JSON-LD de Noël sans ${o.prix}.00`);
      }
      if (!h.includes(`"validThrough":"${NOEL_FIN}"`)) fautes.push(`${route} : JSON-LD de Noël sans validThrough`);
    }
  }

  /* 3. les liens des modules de données (peints par le navigateur) */
  const marcher = (v, chemin, out) => {
    if (typeof v === "string") { if (v.startsWith("https://boutique.boxingcenter.fr") && !v.includes("utm_campaign=noel-2026")) out.push(`${chemin} : ${v}`); }
    else if (Array.isArray(v)) v.forEach((x, i) => marcher(x, `${chemin}[${i}]`, out));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) marcher(x, `${chemin}.${k}`, out);
  };
  for (const mod of ["data.js"]) {
    const m = await import(js(mod));
    const out = [];
    for (const [k, v] of Object.entries(m)) marcher(v, `${mod}:${k}`, out);
    for (const o of out) fautes.push(`lien sans campagne de Noël — ${o}`);
  }
  for (const fichier of ["conseils-pages.json"]) {
    const donnees = JSON.parse(await readFile(join(ROOT, "src", fichier), "utf8"));
    const out = [];
    marcher(donnees, fichier, out);
    for (const o of out) fautes.push(`lien sans campagne de Noël — ${o}`);
  }

  /* 4. les redirections */
  const vercel = JSON.parse(await readFile(join(ROOT, "vercel.json"), "utf8"));
  const cible = "https://boutique.boxingcenter.fr/offre-noel?utm_source=mmatoulouse.com&utm_medium=redirect&utm_campaign=noel-2026";
  for (const s of ["/offre-noel", "/offre-noel/", "/noel", "/noel/"]) {
    const r = (vercel.redirects || []).find((x) => x.source === s);
    if (!r || r.destination !== cible || r.statusCode !== 302) fautes.push(`vercel.json : ${s} doit être une 302 vers la page de Noël balisée`);
  }
}

if (fautes.length) {
  console.error("[noel] rien ne part en ligne :\n  " + fautes.join("\n  "));
  process.exit(1);
}
console.log(noelActif()
  ? `[noel] ${pages.length} pages relues : bandeau partout, liens balisés noel-2026, JSON-LD 149.00 / 99.00 jusqu'au ${NOEL_FIN}`
  : `[noel] ${pages.length} pages relues : plus rien de Noël après ${NOEL_FIN}`);
