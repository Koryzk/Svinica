// Langues, mise en cartes, aides et sommaire
import { TITRES } from "./titres.js";
import { lireJSON, ecrireAvecFormules } from "./latex.js";
import { EXACTS, PAIRES } from "./traductions.js";

let langue = "fr";
try { langue = localStorage.getItem("langue") || "fr"; } catch {}
const paires = [...PAIRES].sort((a, b) => b[0].length - a[0].length);

export function tr(texte) {
  if (langue === "fr") return texte;
  const exact = EXACTS[texte.trim()];
  if (exact) return texte.replace(texte.trim(), exact);
  // « de » et « à » ne sont traduits que devant un nombre
  return paires.reduce((s, [fr, en]) => (fr === "de " || fr === " à " || fr === " et "
    ? s.replace(new RegExp(`(?<![\\p{L}])${fr}(?=-?\\d)`, "gu"), en) : s.split(fr).join(en)), texte);
}

// textes dessinés dans les canvas
for (const nom of ["fillText", "strokeText"]) {
  const origine = CanvasRenderingContext2D.prototype[nom];
  CanvasRenderingContext2D.prototype[nom] = function (texte, ...reste) {
    return origine.call(this, tr(String(texte)), ...reste);
  };
}

const memoire = new WeakMap(); // nœud -> [français, dernier texte écrit]
function traduireNoeud(noeud) {
  if (noeud.parentElement?.closest("[data-bilingue], script, style")) return;
  let m = memoire.get(noeud);
  if (!m || noeud.nodeValue !== m[1]) m = [noeud.nodeValue];
  m[1] = tr(m[0]);
  memoire.set(noeud, m);
  if (noeud.nodeValue !== m[1]) noeud.nodeValue = m[1];
}
function traduire(racine) {
  if (racine.nodeType === 3) return traduireNoeud(racine);
  const marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
  while (marcheur.nextNode()) traduireNoeud(marcheur.currentNode);
}

const i = () => (langue === "fr" ? 0 : 1);
const ENTETE = [["Analyse de f(x, y)", "Dérivées, extrema, intégrales : tout part de la formule que vous saisissez."],
  ["Analysis of f(x, y)", "Derivatives, extrema, integrals: everything starts from the formula you type."]];

// Sommaire : un chapitre commence à la partie indiquée
const CHAPITRES = {
  plot: ["La fonction", "The function"],
  surfaceDx: ["Dérivées partielles", "Partial derivatives"],
  diff: ["Différentiabilité", "Differentiability"],
  swPlan: ["Ordre 2 et théorèmes", "Second order and theorems"],
  carte1: ["Extrema", "Extrema"],
  tranche: ["Intégration", "Integration"],
};

// Textes des deux boutons d'aide, modifiables dans textes/*.json
const FICHIERS = ["a_quoi_ca_sert", "comment_lire"];
const SECOURS = [{ fr: "À quoi ça sert", en: "Why it matters" }, { fr: "Comment lire le graphe", en: "How to read the graph" }];
let aides = FICHIERS.map(() => null);

async function lireAide(nom) {
  try {
    const reponse = await fetch(new URL(`../textes/${nom}.json`, import.meta.url), { cache: "no-cache" });
    if (!reponse.ok) throw new Error("fichier introuvable");
    return lireJSON(await reponse.text());
  } catch (e) {
    return { erreur: `Impossible de lire textes/${nom}.json : ${e.message}` };
  }
}

function texteAide(k, cle) {
  const fichier = aides[k];
  if (!fichier) return "…";
  return fichier.erreur ?? fichier.textes?.[cle]?.[langue]
    ?? `Texte « ${langue} » manquant pour « ${cle} » dans textes/${FICHIERS[k]}.json`;
}

let observateur = null; // surligne dans le sommaire la partie à l'écran

function sommaire(cartes) {
  const nav = document.querySelector("nav");
  nav.replaceChildren();
  let liste = null;
  for (const c of cartes) {
    const chapitre = CHAPITRES[c.dataset.cle];
    if (chapitre || !liste) {
      liste = document.createElement("div");
      liste.append(Object.assign(document.createElement("strong"), { textContent: chapitre?.[i()] ?? "" }));
      nav.append(liste);
    }
    liste.append(Object.assign(document.createElement("a"), { href: "#" + c.id, textContent: TITRES[c.dataset.cle][i()] }));
  }
  observateur?.disconnect();
  observateur = new IntersectionObserver((entrees) => {
    for (const e of entrees) {
      if (!e.isIntersecting) continue;
      for (const a of nav.querySelectorAll("a")) {
        const actif = a.hash === "#" + e.target.id;
        a.classList.toggle("actif", actif);
        // on fait défiler le sommaire seul, jamais la page
        if (actif) {
          const r = a.getBoundingClientRect(), n = nav.getBoundingClientRect();
          if (r.top < n.top || r.bottom > n.bottom) nav.scrollTop += r.top - n.top - n.height / 2;
        }
      }
    }
  }, { rootMargin: "-30% 0px -65% 0px" });
  cartes.forEach((c) => observateur.observe(c));
}

function remplir() {
  const [titre, sousTitre] = ENTETE[i()];
  document.documentElement.lang = langue;
  document.title = titre;
  document.querySelector("h1").textContent = titre;
  document.querySelector("#sousTitre").textContent = sousTitre;
  for (const carte of document.querySelectorAll(".carte[data-cle]")) {
    const cle = carte.dataset.cle;
    carte.querySelector("h3").textContent = TITRES[cle][i()];
    carte.querySelectorAll(":scope > .texte .aide button").forEach((bouton, k) => {
      bouton.textContent = aides[k]?.bouton?.[langue] ?? SECOURS[k][langue];
    });
    carte.querySelectorAll(":scope > .texte .bulle").forEach((bulle, k) => { ecrireAvecFormules(bulle, texteAide(k, cle)); });
  }
  const sombre = document.documentElement.dataset.theme === "sombre";
  document.querySelector("#theme").textContent = sombre ? ["Mode clair", "Light mode"][i()] : ["Mode sombre", "Dark mode"][i()];
  const visibles = [...document.querySelectorAll(".carte[data-cle]")].filter((c) => !c.closest("[hidden]"));
  // une partie sur deux a son graphe à droite
  visibles.forEach((c, k) => c.classList.toggle("inverse", k % 2 === 1));
  sommaire(visibles);
  for (const b of document.querySelectorAll(".langue button[value]")) b.setAttribute("aria-pressed", b.value === langue);
}

// deux colonnes : le graphe d'un côté, titre, boutons d'aide, réglages et résultats de l'autre
function disposer(carte, h3, cle) {
  const texte = Object.assign(document.createElement("div"), { className: "texte" });
  const visuel = Object.assign(document.createElement("div"), { className: "visuel" });
  const aide = Object.assign(document.createElement("div"), { className: "aide" });
  aide.dataset.bilingue = "";
  aide.innerHTML = [0, 1].map((k) =>
    `<span><button type="button" aria-expanded="false" aria-controls="bulle-${cle}-${k}"></button>` +
    `<span class="bulle" role="tooltip" id="bulle-${cle}-${k}" hidden></span></span>`).join("");
  texte.append(h3, aide);
  const apres = []; // les sous-parties (∂f en fonction de t) restent sur toute la largeur
  for (const n of [...carte.children]) {
    if (n.id === "parametre") apres.push(n);
    else if (n.matches("canvas, #domaine") || n.querySelector("canvas")) visuel.append(n);
    else texte.append(n);
  }
  carte.append(visuel, texte, ...apres);
}

function fermerBulles(sauf) {
  for (const bouton of document.querySelectorAll(".aide button")) {
    if (bouton === sauf) continue;
    bouton.setAttribute("aria-expanded", "false");
    bouton.nextElementSibling.hidden = true;
  }
}

// met chaque titre et son contenu dans une carte (sans effet si déjà fait)
export function habiller() {
  for (const h3 of document.querySelectorAll("h3")) {
    if (h3.parentElement.matches(".carte, .texte")) continue;
    const carte = document.createElement("section");
    carte.className = "carte";
    h3.before(carte);
    carte.append(h3);
    while (carte.nextSibling && carte.nextSibling.nodeName !== "H3" && carte.nextSibling.id !== "notions") carte.append(carte.nextSibling);
    const cle = Object.keys(TITRES).find((k) => carte.querySelector("#" + k));
    if (!cle) continue;
    carte.dataset.cle = cle;
    carte.id = "partie-" + cle;
    h3.dataset.bilingue = "";
    h3.removeAttribute("style");
    carte.querySelectorAll(":scope > p").forEach((p) => {
      if (!p.id && !p.querySelector("input, select, canvas")) p.remove();
    });
    disposer(carte, h3, cle);
  }
  remplir();
  traduire(document.body);
}

export function demarrer(redessiner) {
  new MutationObserver((liste) => {
    for (const m of liste) {
      if (m.type === "characterData") traduireNoeud(m.target);
      else m.addedNodes.forEach(traduire);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true });
  for (const b of document.querySelectorAll(".langue button[value]")) {
    b.addEventListener("click", () => {
      langue = b.value;
      try { localStorage.setItem("langue", langue); } catch {}
      remplir();
      traduire(document.body);
      redessiner();
    });
  }
  document.querySelector("#theme").addEventListener("click", () => {
    const theme = document.documentElement.dataset.theme === "sombre" ? "clair" : "sombre";
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("theme", theme); } catch {}
    remplir();
  });
  document.addEventListener("click", (e) => {
    const bouton = e.target.closest(".aide button");
    if (!bouton) { if (!e.target.closest(".bulle")) fermerBulles(); return; }
    fermerBulles(bouton);
    const ouvrir = bouton.getAttribute("aria-expanded") !== "true";
    bouton.setAttribute("aria-expanded", ouvrir);
    bouton.nextElementSibling.hidden = !ouvrir;
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") fermerBulles(); });
  habiller();
  Promise.all(FICHIERS.map(lireAide)).then((lus) => { aides = lus; remplir(); });
}
