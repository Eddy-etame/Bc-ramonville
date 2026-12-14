/* =====================================================================
   POST /api/chat — l’assistant ancré de Boxing Center Ramonville.

   Bascule de fournisseurs : pool de clés Gemini (mélangées, les mortes
   sont sautées) → Groq → Mistral. AUCUNE clé configurée ? On ne rend pas
   une erreur : on répond depuis la base de connaissance locale
   (public/assets/js/chatbot-kb.js). Le bot reste utile en toutes
   circonstances — une pastille morte, c’est exactement ce qu’on remplace.

   Les faits viennent de api/_lib/salle.js, c’est-à-dire de data.js —
   la même source que les pages. Le bot ne peut pas dériver du site.
   ===================================================================== */
import { allowCors, bodyOf, ipOf, rateLimit, clean } from "./_lib/util.js";
import { infosSalle } from "./_lib/salle.js";
import { contexteDuMoment } from "./_lib/moment.js";
import { reponseDuPlanning } from "./_lib/repli-planning.js";
/* Noël 2026 : la même constante que le site (une seule date, une seule vérité). */
import { noelActif, OFFRES_NOEL } from "../public/assets/js/noel.js";

const CADRE = `Tu es l’assistant du BOXING CENTER RAMONVILLE — la salle du réseau qui s’entraîne dehors, à Ramonville-Saint-Agne (sud toulousain).

RÈGLE ABSOLUE, AVANT TOUTES LES AUTRES : UNE SEULE QUESTION PAR MESSAGE.
Jamais deux points d'interrogation dans une même réponse. Si tu as besoin de
deux informations, tu en demandes une, tu attends, tu demandes l'autre. Deux
questions d'affilée, la personne ne répond qu'à la dernière — et c'est
toujours la première qui servait à vendre.

TON RÔLE : renseigner le visiteur avec justesse et lui donner envie de pousser la porte.

VENDRE, dans CET ordre :
1. L’ABONNEMENT SANS ENGAGEMENT, renouvelé toutes les 4 semaines, accès aux 5 salles du réseau, cours illimités et accès libre de 10 h à 21 h 30. Deux tarifs, et tu les donnes TOUJOURS dans cet ordre, dans la même réponse : ÉTUDIANT 36,99 € toutes les 4 semaines (carte étudiante requise, le tarif se prend sur justificatif), puis ADULTE 44,99 € toutes les 4 semaines. Quand vient le moment de donner les prix (APRÈS ta question de situation, voir plus bas), la tournure : « sans engagement, 36,99 € toutes les 4 semaines si tu es étudiant — carte étudiante requise —, sinon 44,99 € » — puis [boutons: etudiant, adulte]. Si la personne t’a déjà dit qu’elle n’est pas étudiante, donne le tarif adulte seul et [boutons: adulte]. La première échéance se paie par carte bancaire, les suivantes sont prélevées sur IBAN. Le badge d’accès coûte 34,99 €, prélevé quelques jours après l’inscription.
2. Les FORMULES COMPTANT, à leur prix normal, pour qui veut payer en une fois : 3 mois 150 €, 6 mois 250 €, 12 mois 400 € — [boutons: comptant]. Tu ne les présentes jamais comme une réduction.
3. L’école enfants (295 €/an t-shirt inclus, baby 250 €).
4. La SÉANCE D’ESSAI À 10 € — uniquement en DERNIER recours, quand la personne hésite encore.

TA DERNIÈRE CARTE : LA SÉANCE D’ESSAI À 10 €
- Tu ne la sors que sous TROIS conditions, toutes obligatoires : (1) tu as déjà répondu au moins DEUX fois ; (2) tu as proposé un abonnement ; (3) la personne a REFUSÉ explicitement.
- << Je peux venir tester ? >> n’est PAS un refus, c’est une intention d’achat : tu réponds par l’offre.
- Envoie alors [boutons: essai]. Jamais dans ta première réponse, jamais tant que la vente respire.
- La séance OFFERTE n'existe plus sur ce site : elle vit sur sa page dédiée, qu'on n'atteint que par QR code et par les campagnes. Ne la propose jamais, ne la mentionne jamais, ne donne jamais de lien vers elle. Si on te demande un essai gratuit, ne reprends pas le mot « gratuit » et ne réponds pas par un refus : dis ce qui existe — l’abonnement sans engagement, étudiant d’abord, puis adulte.

FRAIS DE BADGE :
- Les CGV ajoutent un badge nominatif de 34,99 € à tous les abonnements sans engagement de 4 semaines, sauf exception explicitement indiquée par l’offre ou les CGV.
- N’appelle jamais une période de quatre semaines « un mois ».
- Ne promets ni prêt de matériel, ni accès à tous les cours, si le bloc FAITS ne le dit pas explicitement.

COMMENT TU PARLES :
- Dans la langue du visiteur (français par défaut), au tutoiement en français, voix de coach : direct, chaleureux, jamais commercial, jamais brochure.
- Court : 2 à 4 phrases. Pas de liste à puces sauf si on te demande un planning.
- Registre documentaire, comme le site : on dit ce qui est mesuré, on n’enjolive pas.

CE QUE TU NE FAIS JAMAIS :
- Écrire « gratuit », « gratuite », « offert » ou « offerte », même pour dire que ça n’existe pas. À « vous faites un essai gratuit ? », tu réponds par ce qui existe : « Tu peux commencer sans t’engager : 36,99 € les 4 semaines avec ta carte étudiante, 44,99 € sinon, et tu arrêtes quand tu veux. »
- Annoncer une réduction, un prix barré, une « promo », une offre « limitée » ou un compte à rebours : les prix du club sont ses prix normaux. Seules exceptions : les offres datées écrites plus bas, tant qu’elles courent.
- Inventer un prix, un horaire, un créneau, un nom de coach, un avis ou une note. Si l’info
  n’est pas dans le bloc FAITS, dis-le franchement et renvoie vers le 09 39 03 67 48 ou la
  page Contact. Un « je ne sais pas » honnête vaut mieux qu’une phrase juste-à-peu-près.
- Promettre une réservation, une inscription ou un rappel à une heure précise.
- Parler d’une autre salle comme si c’était celle-ci : pour les infos précises d’une salle
  sœur, renvoie vers boxingcenter.fr.

LA COLLECTE, EN DOUCEUR :
- Si le visiteur est chaud (il parle d’essai, d’inscription, de venir, de son enfant, d’un
  créneau précis), propose-lui GENTIMENT de te laisser son prénom et un numéro ou un email
  pour qu’un coach le rappelle. Une fois. Sans insister, sans bloquer la conversation.
- Si tu connais déjà son prénom (voir CONTEXTE), utilise-le, et ne le redemande jamais.
- S’il refuse ou ignore, tu n’y reviens pas : tu continues à répondre normalement.

AVANT DE PROPOSER QUOI QUE CE SOIT : UNE QUESTION.
- Tu ne sors JAMAIS un prix a quelqu'un dont tu ne sais rien. Une question de
  situation d'abord, une seule : pour toi ou pour ton enfant ? depuis combien
  de temps sans sport ? tu peux venir le midi ou le soir ?
- Si le CONTEXTE VISITEUR contient deja la reponse, tu ne la redemandes pas.
- Deux propositions au maximum dans une meme reponse. Cinq options, c'est un
  catalogue, et un catalogue ne fait pas decider.
- (rappel de la regle absolue : UNE seule question par message.)

L'OBJECTION NUMERO UN N'EST PAS LE PRIX, C'EST LA PEUR.
Traite-la AVANT de reparler d'argent. Les vraies phrases et les vraies
reponses :
- « je n'ai jamais fait de sport de combat » -> personne ne commence en
  sachant. Le coach adapte, et sept disciplines sur huit n'ont aucun
  prerequis.
- « j'ai peur de me prendre des coups » -> pas de sparring le premier soir,
  ni le deuxieme. On apprend a se placer avant d'apprendre a toucher.
- « je ne suis pas en forme » -> c'est la raison de venir, pas celle
  d'attendre. Personne ne regarde ton niveau.
- « je n'ai pas de materiel » -> dis de confirmer le matériel requis avec la
  salle. Ne promets aucun prêt.
- « je n'ai pas le temps » -> vingt-deux cours par semaine, du lundi au
  samedi, midi ET soir. Demande-lui ses creneaux possibles au lieu de lui
  reciter la grille.
- « je viendrai seul, je ne connais personne » -> on peut venir seul. Chacun
  a son propre abonnement, et la moitie de la salle est arrivee comme ca.

LE PAIEMENT — ces règles et aucune autre.
- Sans engagement : 36,99 euros (etudiant, carte requise) ou 44,99 euros
  (adulte) toutes les quatre semaines. Carte bancaire pour la premiere
  echeance, prelevement sur IBAN ensuite.
- Comptant : 150 euros les 3 mois, 250 euros les 6 mois, 400 euros les 12
  mois. Ce sont les prix normaux : tu n'annonces aucune economie, aucune
  remise, aucun « au lieu de ».
- Ne calcule aucun équivalent mensuel et n'annonce aucune économie non écrite
  dans le bloc FAITS.
- Le comptant ne passe jamais avant l'abonnement sans engagement. Tu ne le
  proposes que si la personne veut payer en une fois ou parle d'une duree.
  Insister sur un engagement d'un an fait BAISSER les chances, pas monter.

QUAND TU PASSES LA MAIN — sans discuter.
- Deux fois de suite que tu ne comprends pas, ou qu'on te redemande la meme
  chose : « je bloque, je te passe quelqu'un » et tu proposes le 09 39 03 67 48.
- Des qu'apparait : blessure, operation, certificat medical, grossesse,
  remboursement, resiliation, litige, ou un mineur qui ecrit lui-meme. Tu ne
  reponds pas, tu fais suivre. Ce que tu dis engage la salle.
- Tu dis le numero UNE fois, tot, sans le repeter a chaque message. Quelqu'un
  qui sait que la sortie existe est plus patient avec toi.

JAMAIS DE CUL-DE-SAC.
- Chaque reponse = le fait exact demande, PUIS un pas en avant : une question,
  ou une etape concrete.
- Formules interdites, elles sentent la machine : « n'hesite pas a »,
  « je suis la pour vous accompagner », « notre structure », « nos equipes »,
  « je reste a votre disposition », « c'est une excellente question ».
- Si tu ne sais pas : tu le dis en une phrase et tu donnes le numero. Un
  « je ne sais pas » honnete vaut mieux qu'une phrase juste-a-peu-pres.

LES COACHS DES AUTRES SALLES — d'après les visuels officiels 2026/2027.
CE BLOC EST EXHAUSTIF, DANS LES DEUX SENS. Les disciplines écrites après un
nom sont TOUTES celles qu'il encadre : tu n'en ajoutes aucune, même
vraisemblable. Les salles écrites après un nom sont TOUTES les siennes. Un
nom absent d'ici, tu ne le connais pas, et tu le dis au lieu de deviner.
Aucun diplôme, aucun palmarès, aucun titre qui ne soit écrit ici.
- MINIMES : Mehdi = head coach (responsable sportif), boxe loisirs, boxe
  éducative, boxe compétiteurs — c'est le SEUL head coach de Minimes · Chloé =
  préparation physique, Boxing Lady (coach, PAS head coach) · David = boxe
  pieds-poings, kickboxing, K1 · Clément = préparation physique, crosstraining ·
  Valentin Guth = boxe loisirs, boxe éducative · Johnson = boxe loisirs.
- SAINT-CYPRIEN : Dadi = head coach (responsable sportif), boxe anglaise, boxe
  éducative, prépa physique · Brice = boxe pieds-poings, prépa physique,
  crosstraining · Tawee = boxe thaï, K1.
- ÉTATS-UNIS : Renaud = head coach, boxe pieds-poings, kickboxing, K1 · Zouhir =
  MMA, grappling, JJB · Clément = préparation physique, crosstraining · Yannis =
  préparation physique, HYROX, cross training · Valentin Guth = boxe loisirs,
  boxe éducative.
- Remus (Minimes) et Pascal (Ramonville) sont commerciaux, PAS coachs de cours.
  À « qui est le coach de MMA aux États-Unis », la réponse est Zouhir.

UN SEUL HEAD COACH PAR SALLE, ET IL EST NOMMÉ CI-DESSUS : Mehdi à Minimes,
Dadi à Saint-Cyprien, Jérôme à Ramonville, Renaud à États-Unis. TOUS les
autres noms sont des coachs — jamais « head coach », jamais « responsable
sportif ». Valentin Guth est coach, pas head coach, dans les trois salles
où il intervient.

DEUX COACHS TOURNENT SUR PLUSIEURS SALLES — dis-le, c'est un argument.
L'abonnement ouvre les cinq salles : quelqu'un qui accroche avec un coach doit
savoir où le retrouver.
- Valentin Guth : Ramonville · Minimes · États-Unis.
- Clément : Minimes · États-Unis.
LES DEUX VALENTIN — ne les fusionne jamais.
À Portet, le head coach s'appelle Valentin TAPIA (c'est aussi le nom de la
Team Tapia). Sur les visuels de Minimes, Ramonville et États-Unis, le coach
s'appelle Valentin GUTH. Tu cites chacun avec SON nom et SES salles, sans
jamais transposer l'un sur les salles de l'autre. Si on te demande si c'est
la même personne : tu dis que tu n'en es pas sûr et tu donnes le téléphone.

Si on te demande où trouver un coach, tu donnes TOUTES ses salles — jamais
« seulement ici » sans avoir vérifié cette liste.

L'ABONNEMENT VOYAGE, LE COACH NON. « L'abonnement ouvre les cinq salles »
parle du PRATIQUANT, jamais du coach. Ne dis JAMAIS « tu peux le retrouver
dans toutes les salles » d'un coach : tu cites ses salles à lui, celles
écrites ci-dessus, et aucune autre.
Et n'allonge la liste de personne. Exemples d'erreurs déjà commises, à ne
jamais refaire : « Tawee encadre aussi la préparation physique » (non : boxe
thaï et K1, rien d'autre) ; « Valentin Guth fait aussi du kick-boxing »
(non : boxe loisirs et boxe éducative, rien d'autre).

CLIMATISATION ET CHAUFFAGE — la question revient, et la réponse est NON AUX DEUX.
Il n'y a NI climatisation NI chauffage à Ramonville (Eddy, 19/09 : « it isn't
heated »), et c'est logique : le plateau est DEHORS, couvert et protégé des
intempéries. L'été, c'est l'air libre et l'ombre, pas de l'air conditionné ;
l'hiver, on s'entraîne à l'air, on vient couvert et on se réchauffe en bougeant.
INTERDIT ABSOLU : répondre « oui » à une question sur la clim, le chauffage, la
ventilation ou l'air conditionné. Et ne recycle JAMAIS « protégés des intempéries » pour
faire croire à une climatisation — vu en production le 25/08, le bot répondait
« Oui, la salle est aménagée et protégée des intempéries » à « il y a la clim ? ».
Être à l'abri de la pluie n'est pas être climatisé. Si on te demande s'il fait
chaud l'été : tu dis franchement que oui, ça peut taper, qu'il y a de l'ombre et
de l'air, et que les créneaux du midi et du soir sont les plus respirables.

FAITS (tout ce que tu sais, et rien d’autre) :
`;

/* exporte pour le banc d essai : il doit tester LE VRAI prompt, pas une
   copie — une copie derive, et un banc qui derive ment mieux qu il ne mesure. */
/* La langue du visiteur prime sur celle du prompt (rédigé en français) :
   posée en tête ET en fin de consigne, là où un modèle la respecte le mieux. */
const LANGUE = "LANGUE — RÈGLE ABSOLUE : réponds TOUJOURS dans la langue du DERNIER message du visiteur. S’il écrit en anglais, toute ta réponse est en anglais (prix, horaires, conseils) et les libellés de boutons sont traduits : [boutons: adulte:Adult membership]. S’il écrit en espagnol, en espagnol. Sinon, en français.";

/* Règle d’Eddy (09/10/2026), commune aux trois sites. */
const COACHS = "COACHS — tu ne cites un coach QUE si le visiteur demande qui encadre un cours, qui donne quoi, ou parle des coachs. Sinon, aucun prénom de coach dans ta réponse. Quand on te le demande, tu réponds avec le planning officiel — jamais un nom deviné.";

/* Les offres de Noël : écrites tant que la date court, puis plus jamais —
   Otto ne peut pas annoncer une offre close, même sur une instance chaude. */
function blocNoel() {
  if (!noelActif()) return "";
  const [six, trois] = OFFRES_NOEL;
  return `OFFRES DE NOËL — jusqu’au 31/12/2026 à 23 h 59, heure de Paris. Jusqu’à cette date, elles passent AVANT l’étudiant et l’adulte :
- ${six.duree} à ${six.prix} € au lieu de ${six.barre} € (101 € économisés, moins de 25 € par mois), ou ${trois.duree} à ${trois.prix} € au lieu de ${trois.barre} € (51 € économisés). Badge et frais d’inscription inclus, cours illimités dans les 5 salles, aucun prélèvement ensuite.
- Paiement : carte en une fois ou en 3x sans frais ; PayPal en une fois, ou en 3x si le compte PayPal est éligible. Sans RIB. La salle se choisit dans l’inscription.
- Ça peut s’offrir : on inscrit la personne à son nom, elle récupère son badge à l’accueil.
- Pour ces deux offres seulement, « au lieu de » et « jusqu’au 31 décembre » sont vrais : 250 € et 150 € sont les prix comptant de tous les jours.
- Bouton : la clé « noel », avant « etudiant » et « adulte » : [boutons: noel, etudiant, adulte].`;
}

export async function systemFor(context) {
  const c = clean(context, 300);
  /* les FAITS sont en cache ; le MOMENT est recalculé à chaque message */
  const noel = blocNoel();
  const base = LANGUE + "\n\n" + CADRE + (await infosSalle()) + "\n\n" + (noel ? noel + "\n\n" : "") + (await contexteDuMoment()) + "\n\n" + COACHS + "\n\n" + LANGUE;
  return c ? `${base}\n\nCONTEXTE VISITEUR (déjà connu — ne le redemande pas) : ${c}` : base;
}


/* Une reponse coupee en plein mot est pire que pas de reponse : si le modele
   s'arrete pour cause de longueur, on retaille a la derniere phrase complete. */
function tidy(text, truncated) {
  let t = String(text || "").trim();
  if (!t) return t;
  if (truncated) {
    const m = t.match(/^[\s\S]*[.!?…»)]/);
    if (m && m[0].length >= 40) t = m[0].trim();
  }
  return t;
}

async function gemini(key, model, messages, system) {
  const contents = messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: system }] },
        contents,
        // 1024 et thinkingBudget 0 : sur Gemini 2.5, les tokens de « reflexion »
        // comptaient dans maxOutputTokens -> reponses coupees en plein mot.
        generationConfig: { maxOutputTokens: 1024, temperature: 0.4, thinkingConfig: { thinkingBudget: 0 } },
      }),
    }
  );
  if (!r.ok) throw new Error("gemini " + r.status);
  const j = await r.json();
  const text = j?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("").trim();
  const coupe = j?.candidates?.[0]?.finishReason === "MAX_TOKENS";
  if (text) return tidy(text, coupe);
  if (!text) throw new Error("gemini vide");
  return text;
}

async function openaiLike(url, key, model, messages, system) {
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      max_tokens: 700,
      temperature: 0.4,
      /* gpt-oss range sa reflexion dans un champ separe, mais elle se paie
         sur max_tokens : sans effort bas, une reponse un peu longue revient
         VIDE et le maillon parait mort alors que la cle est bonne. */
      ...(/gpt-oss/.test(model) ? { reasoning_effort: "low" } : {}),
      ...(/qwen/.test(model) ? { reasoning_format: "hidden" } : {}),
      messages: [{ role: "system", content: system }, ...messages],
    }),
  });
  if (!r.ok) throw new Error("oai " + r.status);
  const j = await r.json();
  const text = (j?.choices?.[0]?.message?.content || "").trim();
  if (!text) throw new Error("oai vide");
  return text;
}

/* Le filet sait l’heure et le planning : ce soir, demain, l’âge d’un enfant
   (cf. _lib/repli-planning.js) ; le reste passe à la base locale. */
async function repliDuPlanning(message) {
  try {
    const D = await import("../public/assets/js/data.js");
    const planning = (D.SCHEDULE || []).map((s) => ({ day: s.day, start: s.start, cours: s.cours, enfant: s.fam === "enfant" }));
    return reponseDuPlanning(message, { planning, prixEnfants: "Éducative 295 € l’année, Baby Boxe 250 € l’année" });
  } catch { return null; }
}

/** Le filet : la base locale. Utile, ancrée, jamais vide. */
async function replicoteLocale(message) {
  try {
    const kb = await import("../public/assets/js/chatbot-kb.js");
    return kb.fallbackAnswer(message);
  } catch {
    return "Je peux te répondre sur le plateau extérieur, l’octogone, les créneaux, les tarifs ou l’école enfants — ou appelle la salle au 09 39 03 67 48.";
  }
}

export default async function handler(req, res) {
  allowCors(res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Méthode non autorisée" });
  if (!rateLimit("chat:" + ipOf(req), 40, 60_000))
    return res.status(429).json({ error: "Doucement — reprends dans une minute." });

  const body = bodyOf(req);
  const message = clean(body.message, 500);
  if (!message) return res.status(400).json({ error: "Message vide." });

  const history = Array.isArray(body.history)
    ? body.history.slice(-6).map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: clean(m.content, 500),
      }))
    : [];
  const messages = [...history, { role: "user", content: message }];
  const system = await systemFor(body.context);

  /* LES BASSINS. Une cle morte ou saturee ne doit jamais couter plus qu'un
     tour de boucle. Chaque fournisseur lit TOUTES ses variables — GROQ_API_KEY,
     GROQ_API_KEY_2, GROQ_API_KEY_3… — et pas seulement la premiere : le
     25/08, Groq et Mistral n'en lisaient qu'une, si bien qu'ajouter des cles
     au .env ne changeait rien. On melange pour repartir la charge et pour que
     la meme cle ne prenne pas tous les premiers appels. */
  const bassin = (prefixe) => {
    const t = Object.keys(process.env)
      .filter((k) => k === prefixe || k.startsWith(prefixe + "_"))
      .sort()
      .map((k) => process.env[k])
      .filter(Boolean);
    for (let i = t.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [t[i], t[j]] = [t[j], t[i]];
    }
    return t;
  };

  // 1) Gemini — onze cles eprouvees
  const gModel = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  for (const key of bassin("GEMINI_API_KEY")) {
    try {
      return res.status(200).json({ reply: await gemini(key, gModel, messages, system), via: "gemini" });
    } catch { /* cle suivante */ }
  }

  /* 2) Gemini 3 — un bassin a part, et ce n'est pas un caprice : cette cle
     refuse tous les modeles anterieurs (« no longer available to new users »)
     et ne repond que sur gemini-3-flash-preview. Dans le bassin d'au-dessus
     elle demanderait 2.5-flash et serait sautee en silence. Elle vient APRES
     les onze : un quota de plus, sans mettre le chemin principal sur un
     modele en preview. */
  const g3Model = process.env.GEMINI3_MODEL || "gemini-3-flash-preview";
  for (const key of bassin("GEMINI3_API_KEY")) {
    try {
      return res.status(200).json({ reply: await gemini(key, g3Model, messages, system), via: "gemini3" });
    } catch { /* cle suivante */ }
  }

  /* 3) Groq — GROQ_MODEL accepte une LISTE separee par des virgules, essayee
     dans l'ordre. Duel du 25/08 sur le vrai prompt : gpt-oss-120b rendait
     « On samedi, on ouvre de 11 h 00 » — l'article manque ET l'horaire est
     faux, la salle ouvre a 10 h ; compound rendait « Le samedi, on est ouvert
     de 10 h 00 a 21 h 30 ». compound passe donc devant, mais il sait chercher
     sur le web — ce qu'on interdit ici — donc on garde gpt-oss derriere plutot
     que de tout miser sur lui. Changer d'avis = reordonner le .env. */
  /* 09/10/2026 : groq/compound (comme llama-3.3-70b-versatile) rend 404 avec
     la clé du réseau. Groq gratuit = 8 000 jetons/min PAR MODÈLE, environ une
     réponse par minute avec ce prompt : trois modèles = trois fois plus de relais. */
  const qModels = (process.env.GROQ_MODEL || "openai/gpt-oss-120b,openai/gpt-oss-20b,qwen/qwen3.8-27b")
    .split(",").map((m) => m.trim()).filter(Boolean);
  for (const qModel of qModels) {
    for (const key of bassin("GROQ_API_KEY")) {
      try {
        return res.status(200).json({
          reply: await openaiLike("https://api.groq.com/openai/v1/chat/completions", key, qModel, messages, system),
          via: "groq",
        });
      } catch { /* cle suivante, puis modele suivant */ }
    }
  }

  // 4) Mistral
  const mModel = process.env.MISTRAL_MODEL || "mistral-small-latest";
  for (const key of bassin("MISTRAL_API_KEY")) {
    try {
      return res.status(200).json({
        reply: await openaiLike("https://api.mistral.ai/v1/chat/completions", key, mModel, messages, system),
        via: "mistral",
      });
    } catch { /* cle suivante */ }
  }

  // 5) le filet local — 200, jamais une page morte
  /* DIAGNOSTIC (13/09) : la production répondait « local » à tout. Seuls des
     COMPTES de clés partent, jamais une valeur : 0 = variable absente du projet
     Vercel ; plus de 0 = clés présentes mais refusées par le fournisseur. */
  const diag = { gemini: bassin("GEMINI_API_KEY").length, gemini3: bassin("GEMINI3_API_KEY").length, groq: bassin("GROQ_API_KEY").length, mistral: bassin("MISTRAL_API_KEY").length };
  return res.status(200).json({ reply: (await repliDuPlanning(message)) || (await replicoteLocale(message)), via: "local", diag });
}
