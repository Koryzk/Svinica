// Domaine de définition, point choisi et sens des dérivées partielles.
import { GraphPlotter } from "./plotter.js";
const $ = (id) => document.getElementById(id);
const ROUGE = "#dc2626";
const VERT = "#16a34a";
let scene = null; // dernières données, pour redessiner quand la vue bouge
let L = 20; // x et y de -L à L (case « Plage »), comme le graphe principal
const B = 5; // demi-largeur de la boîte à l'écran
const H = 4; // demi-hauteur de la boîte à l'écran
const DEPART = { az: 20, el: 15, zoom: 1, px: 0, py: 0 };
const vue = { ...DEPART };
let plans = null; // les deux plans 2D, créés au premier besoin
let surfaces = null; // les deux surfaces des dérivées
let derniereExpr = null;

// Même matière (fil de fer ou pleine) que le graphe principal
export function matiere(mode) {
  for (const p of surfaces ?? []) {
    if (p.renderMode !== mode) p.toggleRenderMode();
  }
}

const texte = (v) => (Number.isFinite(v) ? v.toFixed(3) : "non définie");

function trait(ctx, points, couleur, epaisseur = 1) {
  ctx.strokeStyle = couleur;
  ctx.lineWidth = epaisseur;
  ctx.beginPath();
  let leve = true;
  for (const p of points) {
    if (!p) { leve = true; continue; }
    if (leve) ctx.moveTo(...p);
    else ctx.lineTo(...p);
    leve = false;
  }
  ctx.stroke();
}

function disque(ctx, p) {
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.arc(p[0], p[1], 5, 0, 2 * Math.PI);
  ctx.fill();
}

// Surface dans la même plage que le graphe principal, les deux coupes passant par le point et leurs tangentes
function dessiner() {
  if (!scene) return;
  const { a, b, z, dx, dy, ts, cx, cy, xs, ys, zs, chemin } = scene;
  const canvas = $("vue");
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const az = (vue.az * Math.PI) / 180;
  const el = (vue.el * Math.PI) / 180;
  const taille = 32 * vue.zoom;

  // z ajusté au minimum et au maximum de la surface
  let min = Infinity, max = -Infinity;
  for (const v of zs.flat()) {
    if (Number.isFinite(v)) { min = Math.min(min, v); max = Math.max(max, v); }
  }
  if (min > max) return;
  if (max - min < 1e-9) { min -= 1; max += 1; }

  // Coordonnées de la fonction -> coordonnées de la boîte
  const boite = (x, y, v) => [(x * B) / L, (y * B) / L, ((v - (min + max) / 2) * 2 * H) / (max - min)];
  const fond = (x, y) => x * Math.sin(az) + y * Math.cos(az);
  const ecran = ([x, y, h]) => [
    canvas.width / 2 + vue.px + taille * (x * Math.cos(az) - y * Math.sin(az)),
    canvas.height / 2 + vue.py - taille * (fond(x, y) * Math.sin(el) + h * Math.cos(el)),
  ];
  const proj = (x, y, v) => ecran(boite(x, y, v));
  const sur = (x, y, v) => (v >= min && v <= max ? proj(x, y, v) : null);
  const segment = (p, q, couleur, epaisseur) => trait(ctx, [ecran(p), ecran(q)], couleur, epaisseur);

  // Boîte et axes, avec les plages affichées
  for (const u of [-B, B]) {
    for (const v of [-H, H]) {
      segment([-B, u, v], [B, u, v], "#cbd5e1");
      segment([u, -B, v], [u, B, v], "#cbd5e1");
    }
    for (const v of [-B, B]) segment([u, v, -H], [u, v, H], "#cbd5e1");
  }
  ctx.font = "13px sans-serif";
  ctx.fillStyle = "#475569";
  const noms = []; // écrits après la surface pour rester lisibles
  for (const [nom, debut, fin] of [
    [`x [-${L}, ${L}]`, [-B, -B, -H], [B + 0.5, -B, -H]],
    [`y [-${L}, ${L}]`, [-B, -B, -H], [-B, B + 0.5, -H]],
    [`z [${min.toFixed(1)}, ${max.toFixed(1)}]`, [-B, -B, -H], [-B, -B, H + 0.5]],
  ]) {
    segment(debut, fin, "#64748b", 2);
    noms.push([nom, ecran(fin)]);
  }

  // Facettes colorées selon la hauteur (bleu : bas, rouge : haut), les plus loin d'abord
  const facettes = [];
  for (let j = 0; j < ys.length - 1; j++) {
    for (let i = 0; i < xs.length - 1; i++) {
      const coins = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]
        .map(([p, q]) => [xs[p], ys[q], zs[q][p]]);
      if (!coins.every((c) => Number.isFinite(c[2]))) continue;
      const poly = coins.map((c) => boite(...c));
      const centre = [0, 1, 2].map((n) => poly.reduce((s, c) => s + c[n], 0) / 4);
      facettes.push({
        points: poly.map(ecran),
        profondeur: fond(centre[0], centre[1]) * Math.cos(el) - centre[2] * Math.sin(el),
        teinte: (240 * (H - centre[2])) / (2 * H),
      });
    }
  }
  facettes.sort((f, g) => g.profondeur - f.profondeur);
  ctx.lineWidth = 0.5;
  for (const { points, teinte } of facettes) {
    ctx.fillStyle = `hsl(${teinte}, 80%, 58%)`;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    points.slice(1).forEach((p) => ctx.lineTo(...p));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = "#0f172a";
  for (const [nom, [px, py]] of noms) ctx.fillText(nom, px + 4, py);

  // Liseré blanc pour que les coupes restent visibles sur les couleurs
  const courbeX = ts.map((t, i) => sur(t, b, cx[i]));
  const courbeY = ts.map((t, i) => sur(a, t, cy[i]));
  trait(ctx, courbeX, "#fff", 4);
  trait(ctx, courbeY, "#fff", 4);
  trait(ctx, courbeX, ROUGE, 2);
  trait(ctx, courbeY, VERT, 2);
  trait(ctx, chemin.map(([x, y, v]) => (Math.abs(x) <= L && Math.abs(y) <= L ? sur(x, y, v) : null)), "#000", 3);

  if (!Number.isFinite(z)) return;
  const tangente = (ux, uy, d, couleur) => {
    if (!Number.isFinite(d)) return;
    const h = L / 4;
    trait(ctx, [proj(a - h * ux, b - h * uy, z - h * d), proj(a + h * ux, b + h * uy, z + h * d)], couleur, 5);
  };
  tangente(1, 0, dx, ROUGE);
  tangente(0, 1, dy, VERT);
  disque(ctx, proj(a, b, z));
}

export function reinitialiserVue() {
  Object.assign(vue, DEPART);
  for (const p of [...(plans ?? []), ...(surfaces ?? [])]) p.resetView();
  dessiner();
}

// Souris et tactile : tourner, déplacer, zoomer
const zone = $("vue");
let dernier = null;
zone.addEventListener("pointerdown", (e) => {
  dernier = [e.clientX, e.clientY];
  zone.setPointerCapture(e.pointerId);
});
zone.addEventListener("pointermove", (e) => {
  if (!dernier) return;
  const mx = e.clientX - dernier[0];
  const my = e.clientY - dernier[1];
  dernier = [e.clientX, e.clientY];
  if (e.shiftKey || e.buttons === 2) {
    vue.px += mx;
    vue.py += my;
  } else {
    vue.az += mx * 0.5;
    vue.el = Math.max(-90, Math.min(90, vue.el + my * 0.5));
  }
  dessiner();
});
for (const type of ["pointerup", "pointercancel"]) {
  zone.addEventListener(type, () => { dernier = null; });
}
zone.addEventListener("contextmenu", (e) => e.preventDefault());
zone.addEventListener("wheel", (e) => {
  e.preventDefault(); // la page ne défile pas pendant le zoom
  vue.zoom = Math.max(0.3, Math.min(8, vue.zoom * Math.exp(-e.deltaY * 0.001)));
  dessiner();
}, { passive: false });
zone.addEventListener("dblclick", reinitialiserVue);

export function etudier(evaluateur, expr, a, b, plage, n) {
  L = plage;
  const conds = evaluateur.domaine(expr);
  const liste = conds.length ? conds : ["Aucune restriction détectée : D = R²"];
  $("domaine").replaceChildren(...liste.map((c) => {
    const li = document.createElement("li");
    li.textContent = c;
    return li;
  }));

  // Recalculées seulement si la formule change : la vue reste en place sinon
  const cle = `${expr}|${L}|${n}`;
  if (cle !== derniereExpr) {
    const [gx, gy, zx, zy] = evaluateur.surfacesDerivees(expr, n, L);
    surfaces ??= [
      new GraphPlotter($("surfaceDx"), $("lectureDx")),
      new GraphPlotter($("surfaceDy"), $("lectureDy")),
    ];
    surfaces[0].set3D(gx, gy, zx, "∂f/∂x");
    surfaces[1].set3D(gx, gy, zy, "∂f/∂y");
    derniereExpr = cle;
  }

  const [avecT, ...donnees] = evaluateur.parametrage(expr, a, b, L);
  const [xs, ys, zs] = evaluateur.surface(expr, n, L);
  scene = { z: NaN, ts: [], cx: [], cy: [], chemin: [], xs, ys, zs };
  $("parametre").hidden = !avecT;

  if (avecT) {
    const [ts, dfx, dfy, chemin] = donnees;
    scene.chemin = chemin;
    $("valeurs").textContent = `x(t) = ${a}   |   y(t) = ${b}   (en noir sur la surface)`;
    plans ??= [
      new GraphPlotter($("planX"), $("lectureX")),
      new GraphPlotter($("planY"), $("lectureY")),
    ];
    plans[0].set2D(ts, dfx, "∂f/∂x(t)");
    plans[1].set2D(ts, dfy, "∂f/∂y(t)");
  } else {
    const [u, v] = donnees;
    if (!(Math.abs(u) <= L && Math.abs(v) <= L)) {
      $("valeurs").textContent = `x et y doivent être des nombres entre -${L} et ${L}, ou dépendre de t.`;
    } else {
      const [z, dx, dy, ts, cx, cy] = evaluateur.point(expr, u, v, L);
      Object.assign(scene, { a: u, b: v, z, dx, dy, ts, cx, cy });
      $("valeurs").textContent = Number.isFinite(z)
        ? `Point (${u}, ${v}, ${texte(z)})   |   ∂f/∂x = ${texte(dx)}   |   ∂f/∂y = ${texte(dy)}`
        : `(${u}, ${v}) n'est pas dans le domaine : pas de point à placer.`;
    }
  }
  dessiner();
}
