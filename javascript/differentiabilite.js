// Graphe de f(a+h) = f(a) + Df_a(h) + o(||h||)
const $ = (id) => document.getElementById(id);
const BLEU = "#2563eb";
const ROUGE = "#dc2626";
const NOIR = "#0f172a";
const DEPART = { az: 30, el: 20, zoom: 1 };
const vue = { ...DEPART };
let contexte = null; // evaluateur, formule et point courants
let scene = null;

const n = (v) => (Number.isFinite(v) ? Number(v.toPrecision(4)).toString() : "non définie");
const par = (v) => (v < 0 ? `(${n(v)})` : n(v));

function ligne(points, couleur, epaisseur = 1, tirets = []) {
  const ctx = $("diff").getContext("2d");
  ctx.strokeStyle = couleur;
  ctx.lineWidth = epaisseur;
  ctx.setLineDash(tirets);
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
  ctx.stroke();
  ctx.setLineDash([]);
}

function dessiner() {
  const canvas = $("diff");
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!scene) return;
  const { a, b, fa, dx, dy, fah, us, vs, ecarts, h1, h2, L } = scene;
  const plan = (u, v) => dx * u + dy * v;
  const dfh = plan(h1, h2);

  const u0 = us[0], u1 = us[us.length - 1];
  const v0 = vs[0], v1 = vs[vs.length - 1];

  // Hauteurs comptées depuis f(a). bas / haut : limites de ce qui est dessiné
  let bas, haut, zmax, zmin;
  const finis = ecarts.flat().filter(Number.isFinite);
  if (L) { // même échelle que le graphe principal
    bas = finis.reduce((m, z) => Math.min(m, z), Infinity);
    haut = finis.reduce((m, z) => Math.max(m, z), -Infinity);
    if (!(haut - bas > 1e-9)) { bas = -1; haut = 1; }
    zmin = bas; zmax = haut;
  } else { // zoom local : échelle réglée sur les termes de la formule
    const coins = [plan(u1, v1), plan(u1, v0)].map((c) => Math.abs(c) / 2);
    const m = Math.max(...[dfh, fah - fa, ...coins].filter(Number.isFinite).map(Math.abs))
      || finis.reduce((r, z) => Math.max(r, Math.abs(z)), 0) || 1;
    zmin = -1.4 * m; zmax = 1.4 * m;
    bas = -1.5 * m; haut = m;
  }

  const az = (vue.az * Math.PI) / 180;
  const el = (vue.el * Math.PI) / 180;
  const fond = (X, Y) => X * Math.sin(az) + Y * Math.cos(az);
  const boite = L
    ? (u, v, z) => [((a + u) * 5) / L, ((b + v) * 5) / L, ((z - (bas + haut) / 2) * 8) / (haut - bas)]
    : (u, v, z) => [(u * 4) / u1, (v * 4) / v1, (z * 3) / haut];
  const taille = (L ? 30 : 40) * vue.zoom;
  const ecran = ([X, Y, Z]) => [
    320 + taille * (X * Math.cos(az) - Y * Math.sin(az)),
    (L ? 240 : 225) - taille * (fond(X, Y) * Math.sin(el) + Z * Math.cos(el)),
  ];
  const P = (u, v, z) => ecran(boite(u, v, z));

  // Surface (colorée) et plan tangent (bleu transparent), triés par profondeur
  const faces = [];
  const ajouter = (coins, couleur) => {
    if (!coins.every((c) => c[2] >= zmin && c[2] <= zmax)) return;
    const q = coins.map((c) => boite(...c));
    const c = [0, 1, 2].map((i) => q.reduce((s, p) => s + p[i], 0) / 4);
    faces.push({ points: q.map(ecran), couleur, d: fond(c[0], c[1]) * Math.cos(el) - c[2] * Math.sin(el) });
  };
  for (let j = 0; j < vs.length - 1; j++) {
    for (let i = 0; i < us.length - 1; i++) {
      const cases = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      const s = cases.map(([p, q]) => [us[p], vs[q], ecarts[q][p]]);
      const niveau = (s[0][2] - zmin) / (zmax - zmin);
      const teinte = Number.isFinite(niveau) ? 240 * (1 - Math.max(0, Math.min(1, niveau))) : 120;
      ajouter(s, `hsla(${teinte}, 75%, 55%, ${L ? 0.8 : 0.55})`);
      ajouter(cases.map(([p, q]) => [us[p], vs[q], plan(us[p], vs[q])]), "rgba(37, 99, 235, 0.22)");
    }
  }
  faces.sort((x, y) => y.d - x.d);
  for (const { points, couleur } of faces) {
    ctx.fillStyle = couleur;
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
    ctx.fill();
  }

  // Plan horizontal inférieur : a, h et a + h
  ligne([P(u0, v0, bas), P(u1, v0, bas), P(u1, v1, bas), P(u0, v1, bas), P(u0, v0, bas)], "#94a3b8");
  if (L) {
    ctx.fillStyle = "#475569";
    ctx.font = "13px sans-serif";
    ctx.fillText(`x [-${L}, ${L}]`, ...P(u1, v0, bas));
    ctx.fillText(`y [-${L}, ${L}]`, ...P(u0, v1, bas));
    ctx.fillText(`z [${n(fa + bas)}, ${n(fa + haut)}]`, 12, 20);
  }
  const pa = P(0, 0, bas);
  const pb = P(h1, h2, bas);
  ligne([pa, pb], NOIR, 3);
  const angle = Math.atan2(pb[1] - pa[1], pb[0] - pa[0]);
  for (const e of [-0.4, 0.4]) {
    ligne([pb, [pb[0] - 12 * Math.cos(angle + e), pb[1] - 12 * Math.sin(angle + e)]], NOIR, 3);
  }
  ligne([pa, P(0, 0, 0)], "#64748b", 1.5, [5, 4]);
  ligne([pb, P(h1, h2, 0)], "#64748b", 1.5, [5, 4]);

  // Les trois termes, empilés à la verticale de a + h
  ligne([P(0, 0, 0), P(h1, h2, 0)], NOIR, 1.5, [5, 4]); // niveau f(a)
  ligne([P(h1, h2, 0), P(h1, h2, dfh)], BLEU, 6);
  if (Number.isFinite(fah)) ligne([P(h1, h2, dfh), P(h1, h2, fah - fa)], ROUGE, 6);

  const point = (p, couleur) => {
    ctx.fillStyle = couleur;
    ctx.beginPath();
    ctx.arc(p[0], p[1], 5, 0, 2 * Math.PI);
    ctx.fill();
  };
  const nom = (texte, p, couleur, dX = 9, dY = -7) => {
    ctx.font = "bold 14px sans-serif";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#fff";
    ctx.strokeText(texte, p[0] + dX, p[1] + dY);
    ctx.fillStyle = couleur;
    ctx.fillText(texte, p[0] + dX, p[1] + dY);
  };
  point(pa, NOIR);
  point(pb, NOIR);
  point(P(0, 0, 0), NOIR);
  point(P(h1, h2, dfh), BLEU);
  nom("a", pa, NOIR, -16, 16);
  nom("a + h", pb, NOIR, 6, 18);
  nom("h", [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2], NOIR);
  nom("f(a)", P(0, 0, 0), NOIR, -40, -8);
  if (Number.isFinite(fah)) {
    point(P(h1, h2, fah - fa), ROUGE);
    nom("f(a+h)", P(h1, h2, fah - fa), ROUGE, 10, -10);
  }

  // Légende chiffrée, à droite
  [
    [NOIR, "f(a)", fa],
    [BLEU, "Df_a(h)", dfh],
    [ROUGE, "reste o(||h||)", fah - fa - dfh],
    [NOIR, "f(a+h)", fah],
  ].forEach(([couleur, texte, v], i) => {
    ctx.fillStyle = couleur;
    ctx.fillText(`${texte} = ${n(v)}`, 640, 30 + 24 * i);
  });
  ctx.fillStyle = BLEU;
  ctx.fillText(scene.verdict.includes("semble différentiable") ? "Plan bleu : plan tangent" : "Plan bleu : dérivées partielles", 640, 140);
}

function calculer() {
  if (!contexte) return;
  const { evaluateur, expr, x, y } = contexte;
  const k = Number($("taille").value) / 100;
  const h1 = (Number($("h1").value) || 0) * k;
  const h2 = (Number($("h2").value) || 0) * k;
  const L = $("echelle").value === "local" ? 0 : Number($("plage").value) || 20;
  const lignes = [];
  scene = null;

  if (!h1 && !h2) {
    lignes.push("Choisissez un vecteur h non nul.");
  } else {
    const [ok, ...r] = evaluateur.differentiabilite(expr, x, y, h1, h2, L);
    if (!ok) {
      lignes.push(r[0]);
    } else {
      const [a, b, fa, dx, dy, fah, tableau, verdict, us, vs, ecarts] = r;
      scene = { a, b, fa, dx, dy, fah, us, vs, ecarts, h1, h2, L, verdict };
      const dfh = dx * h1 + dy * h2;
      const reste = fah - fa - dfh;
      const norme = Math.hypot(h1, h2);
      lignes.push(
        `a = (${n(a)}, ${n(b)})   h = (${n(h1)}, ${n(h2)})   ||h|| = ${n(norme)}`,
        `f(a) = ${n(fa)}`,
        `∂f/∂x(a) = ${n(dx)}   ∂f/∂y(a) = ${n(dy)}`,
        `Df_a(h) = ∂f/∂x(a)·h1 + ∂f/∂y(a)·h2 = ${par(dx)}×${par(h1)} + ${par(dy)}×${par(h2)} = ${n(dfh)}`,
        `f(a+h) = ${n(fah)}`,
        `reste = f(a+h) − f(a) − Df_a(h) = ${n(reste)}`,
        `reste / ||h|| = ${n(reste / norme)}`,
        "",
        "Plus grand |reste| / ||h|| sur 72 directions et quelques courbes :",
        ...tableau.map(([t, q]) => `   ||h|| = ${t}  →  ${n(q)}`),
        verdict,
      );
    }
  }
  $("calcul").textContent = lignes.join("\n");
  dessiner();
}

export function differentier(evaluateur, expr, x, y) {
  contexte = { evaluateur, expr, x, y };
  calculer();
}

export function reinitialiserDiff() {
  Object.assign(vue, DEPART);
  dessiner();
}

for (const id of ["h1", "h2", "echelle"]) $(id).addEventListener("change", calculer);
$("taille").addEventListener("input", calculer);

const zone = $("diff");
let dernier = null;
zone.addEventListener("pointerdown", (e) => {
  dernier = [e.clientX, e.clientY];
  zone.setPointerCapture(e.pointerId);
});
zone.addEventListener("pointermove", (e) => {
  if (!dernier) return;
  vue.az += (e.clientX - dernier[0]) * 0.5;
  vue.el = Math.max(-90, Math.min(90, vue.el + (e.clientY - dernier[1]) * 0.5));
  dernier = [e.clientX, e.clientY];
  dessiner();
});
for (const type of ["pointerup", "pointercancel"]) {
  zone.addEventListener(type, () => { dernier = null; });
}
zone.addEventListener("wheel", (e) => {
  e.preventDefault();
  vue.zoom = Math.max(0.3, Math.min(5, vue.zoom * Math.exp(-e.deltaY * 0.001)));
  dessiner();
}, { passive: false });
zone.addEventListener("dblclick", reinitialiserDiff);
