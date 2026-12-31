// Un plan par notion, tous reliés à la fonction f saisie en haut
const $ = (id) => document.getElementById(id);
const n = (v) => (Number.isFinite(v) ? Number(v.toFixed(3)).toString() : "non défini");
const num = (id) => Number($(id).value);
const R = 3;
let ev, expr, fond, crit = [], pret = false, clic = [2, 0];

const toile = (id) => `<canvas id="${id}" width="360" height="360"></canvas>`;
const champ = (id, v, nom) => `<label>${nom} <input id="${id}" value="${v}" size="${String(v).length > 4 ? 16 : 4}"></label> `;
const bloc = (titre, aide, champs, ids, k) => `<h3>${titre}</h3><p>${aide}</p><p>${champs}</p>
  <div class="graphes">${ids.map(toile).join("")}</div>
  <pre id="${k}" style="white-space:pre-wrap"></pre>`;

const ecran = (x, y, r = R) => [180 + (x / r) * 180, 180 - (y / r) * 180];

function point(c, x, y, couleur, r = R, nom = "") {
  const [u, v] = ecran(x, y, r);
  c.fillStyle = couleur;
  c.beginPath();
  c.arc(u, v, 6, 0, 2 * Math.PI);
  c.fill();
  c.fillStyle = "#0f172a";
  c.font = "14px sans-serif";
  c.fillText(nom, u + 7, v - 7);
}

// cases colorées par bandes de niveau : les frontières sont les lignes de niveau
function niveaux(id, [xs, z], r = R) {
  const c = $(id).getContext("2d");
  c.clearRect(0, 0, 360, 360);
  const v = z.flat().filter(Number.isFinite);
  const min = Math.min(...v), max = Math.max(...v);
  const t = 360 / (xs.length - 1);
  z.forEach((l, j) => l.forEach((w, i) => {
    const k = Math.floor((12 * (w - min)) / (max - min || 1));
    c.fillStyle = Number.isFinite(w) ? `hsl(${220 - 18 * k}, 70%, ${k % 2 ? 68 : 76}%)` : "#94a3b8";
    const [u, q] = ecran(xs[i], xs[j], r);
    c.fillRect(u - t / 2, q - t / 2, t + 1, t + 1);
  }));
  return c;
}

function courbes(id, xs, series, marque) {
  const c = $(id).getContext("2d");
  c.clearRect(0, 0, 360, 360);
  const v = series.flat().filter(Number.isFinite);
  const min = Math.min(0, ...v), max = Math.max(0, ...v);
  const X = (x) => 20 + (320 * (x - xs[0])) / (xs.at(-1) - xs[0]);
  const Y = (y) => 330 - (300 * (y - min)) / (max - min || 1);
  c.fillStyle = "#94a3b8";
  c.fillRect(20, Y(0), 320, 1);
  series.forEach((s, k) => {
    c.strokeStyle = ["#2563eb", "#dc2626"][k];
    c.lineWidth = 2;
    c.beginPath();
    s.forEach((y, i) => (i && Number.isFinite(s[i - 1]) ? c.lineTo(X(xs[i]), Y(y)) : c.moveTo(X(xs[i]), Y(y))));
    c.stroke();
  });
  c.fillStyle = "#0f172a";
  c.font = "12px sans-serif";
  c.fillText(`de ${n(xs[0])} à ${n(xs.at(-1))} ; valeurs de ${n(min)} à ${n(max)}`, 20, 350);
  if (marque !== undefined) c.fillRect(X(marque), 30, 1, 300);
}

function essayer(k, action) {
  try {
    action();
  } catch (e) {
    $(k).textContent = "Erreur : " + String(e.message || e).trim().split("\n").pop();
  }
}

// 1 et 2
function nature() {
  const i = num("choix"), p = crit[i];
  const c = niveaux("carte2", fond);
  if (!p) {
    $("t2").textContent = "Aucun point critique à étudier.";
    $("coupes").getContext("2d").clearRect(0, 0, 360, 360);
    return;
  }
  const [x, y, z, a, b, d, det, nom, coupes] = p;
  point(c, x, y, "#dc2626", R, `P${i + 1}`);
  courbes("coupes", coupes[0].map((_, k) => -1 + k / 40), coupes, 0);
  $("t2").textContent = `P${i + 1} = (${n(x)} ; ${n(y)}), f = ${n(z)}
H = | ${n(a)}  ${n(b)} |
    | ${n(b)}  ${n(d)} |
det H = ${n(det)}, ∂²f/∂x² = ${n(a)}  →  ${nom}
À droite : f le long des deux directions propres de H (bleu, rouge).`;
}

function pointsCritiques() {
  crit = ev.critiques(expr, R);
  const c = niveaux("carte1", fond);
  crit.forEach(([x, y], i) => point(c, x, y, "#dc2626", R, `P${i + 1}`));
  $("t1").textContent = crit.length
    ? crit.map((p, i) => `P${i + 1} (${n(p[0])} ; ${n(p[1])}) : ${p[7]}`).join("\n")
      + (crit.length === 30 ? "\nListe limitée à 30 : les points critiques ne sont peut-être pas isolés." : "")
    : "Aucun point critique trouvé dans [-3 ; 3]².";
  $("choix").innerHTML = crit.map((_, i) => `<option value="${i}">P${i + 1}</option>`).join("");
  nature();
}

// 3
function contrainte() {
  const g = "x**2 + y**2 - 4";
  const [zg, sols] = ev.lagrange(expr, g, R);
  const c = niveaux("carte3", fond);
  c.fillStyle = "#000";
  const xs = fond[0];
  // g = 0 : on marque les changements de signe entre voisins
  zg.forEach((l, j) => l.forEach((v, i) => {
    for (const [w, di, dj] of [[l[i + 1], 1, 0], [zg[j + 1]?.[i], 0, 1]]) {
      if (v * w <= 0) {
        const t = v / (v - w || 1);
        const [u, q] = ecran(xs[i] + t * di * 0.1, xs[j] + t * dj * 0.1);
        c.fillRect(u - 2, q - 2, 4, 4);
      }
    }
  }));
  sols.forEach(([x, y], i) => point(c, x, y, "#dc2626", R, `L${i + 1}`));
  const [x, y, z, df, dg, reste] = ev.surContrainte(expr, g, ...clic);
  if (Math.abs(reste) < 1e-4) {
    for (const [vec, couleur] of [[df, "#7c3aed"], [dg, "#047857"]]) {
      const l = Math.hypot(...vec) || 1;
      c.strokeStyle = couleur;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(...ecran(x, y));
      c.lineTo(...ecran(x + (0.8 * vec[0]) / l, y + (0.8 * vec[1]) / l));
      c.stroke();
    }
    point(c, x, y, "#fff");
  }
  const valeurs = Array.from({ length: 24 }, (_, i) =>
    ev.surContrainte(expr, g, 2 * Math.cos((i * Math.PI) / 12), 2 * Math.sin((i * Math.PI) / 12))[2]);
  if (Math.max(...valeurs) - Math.min(...valeurs) < 1e-8 * (1 + Math.abs(valeurs[0]))) {
    niveaux("carte3", fond);
    c.strokeStyle = "#000";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(...ecran(0, 0), 120, 0, 2 * Math.PI);
    c.stroke();
    $("t3").textContent = `f est constante sur le cercle (f = ${n(valeurs[0])}) : tous ses points sont à la fois minimum et maximum sous la contrainte.`;
    return;
  }
  $("t3").textContent = `Point mobile (${n(x)} ; ${n(y)}), f = ${n(z)} — ∇f violet, ∇g vert (directions).
Aux candidats L (cherchés où ∇g ≠ 0, dans [-3 ; 3]²), les deux gradients sont alignés : ∇f = λ∇g.
Les points où f n'est pas dérivable ne sont pas détectés : à examiner à part.
` + sols.map((s, i) => `L${i + 1} (${n(s[0])} ; ${n(s[1])}) : f = ${n(s[2])}, λ = ${n(s[3])}`).join("\n");
}

// 4
function global() {
  const r = num("r4");
  if (!(r > 0)) throw new Error("R doit être positif");
  const [dedans, bord, extremes, defini] = ev.compact(expr, r);
  const c = niveaux("carte4", ev.carte(expr, r), r);
  const tous = [...dedans, ...bord, ...extremes].filter((p) => Number.isFinite(p[2]));
  courbes("bord", bord.map((_, i) => i / 201), [bord.map((p) => p[2])]);
  dedans.forEach(([x, y]) => point(c, x, y, "#0f172a", r));
  if (!defini || bord.some((p) => !Number.isFinite(p[2]))) {
    $("t4").textContent = "f n'est pas définie sur tout le carré : le théorème des bornes ne s'applique pas.";
    return;
  }
  const mini = tous.reduce((a, b) => (b[2] < a[2] ? b : a));
  const maxi = tous.reduce((a, b) => (b[2] > a[2] ? b : a));
  point(c, mini[0], mini[1], "#2563eb", r, "min");
  point(c, maxi[0], maxi[1], "#dc2626", r, "max");
  $("t4").textContent = `Si f est continue sur le carré, les extrema existent.
Intérieur : ${dedans.length} point(s) critique(s) (en noir). Bord : courbe de droite (4 côtés à la suite).
min = ${n(mini[2])} en (${n(mini[0])} ; ${n(mini[1])})
max = ${n(maxi[2])} en (${n(maxi[0])} ; ${n(maxi[1])})`;
}

// 5
const bornes = () => ["xa", "xb", "yc", "yd"].map(num);

function doubleInt() {
  const [a, b, c, d] = bornes();
  const y0 = c + (num("y0") / 100) * (d - c);
  const [ys, A, dxdy, dydx, Ay, xs, coupe, fiable] = ev.double(expr, a, b, c, d, y0);
  courbes("tranche", xs, [coupe], undefined);
  courbes("aire", ys, [A], y0);
  $("t5").textContent = `Gauche : tranche x → f(x ; ${n(y0)}), son intégrale est A(y) = ${n(Ay)}.
Droite : y → A(y) ; l'aire sous cette courbe est l'intégrale double.
∫(∫f dx)dy = ${n(dxdy)}
∫(∫f dy)dx = ${n(dydx)}
Fubini : les deux ordres coïncident si f est continue sur le rectangle.
${fiable ? "" : "ATTENTION : le calcul numérique ne converge pas, ces valeurs ne sont pas fiables."}`;
}

function tripleInt() {
  const [zs, B, total, fiable] = ev.triple(expr, "f + z", ...bornes(), num("ze"), num("zf"));
  courbes("vol", zs, [B]);
  $("t6").textContent = `Courbe : B(z) = ∬ h(x, y, z) dx dy (tranche à hauteur z).
∭ h dV = ∫ B(z) dz = ${n(total)}
${fiable ? "" : "ATTENTION : le calcul numérique ne converge pas, ces valeurs ne sont pas fiables."}`;
}

function monter() {
  $("notions").innerHTML =
    bloc("1. Points critiques : ∇f = 0", "Là où le plan tangent est horizontal. Recherche numérique sur [-3 ; 3]².", "", ["carte1"], "t1")
    + bloc("2. Nature par la hessienne", "det H &lt; 0 : col. det H &gt; 0 : minimum si ∂²f/∂x² &gt; 0, maximum sinon.", '<label>Point <select id="choix"></select></label>', ["carte2", "coupes"], "t2")
    + bloc("3. Extrema sous contrainte (Lagrange)", "La contrainte est fixée : le cercle x² + y² = 4 (g = 0, en noir). Cliquez pour déplacer le point blanc dessus.", "", ["carte3"], "t3")
    + bloc("4. Extrema globaux sur un compact", "Compact : le carré [-R ; R]². On compare l'intérieur puis le bord.", champ("r4", 2, "R"), ["carte4", "bord"], "t4")
    + bloc("5a. Intégrale double et Fubini", "Intégration de f sur un rectangle.",
      champ("xa", -2, "x de") + champ("xb", 2, "à") + champ("yc", -2, "y de") + champ("yd", 2, "à")
      + '<label>Tranche y <input id="y0" type="range" min="0" max="100" value="50"></label>', ["tranche", "aire"], "t5")
    + bloc("5b. Intégrale triple", "Intégrande h(x, y, z) = f(x, y) + z, avec f de la case du haut, sur le pavé formé du rectangle ci-dessus et de l'intervalle en z.",
      champ("ze", 0, "z de") + champ("zf", 2, "à"), ["vol"], "t6");
  const sur = (id, evt, k, f) => $(id).addEventListener(evt, () => essayer(k, f));
  sur("choix", "change", "t2", nature);
  sur("r4", "change", "t4", global);
  sur("y0", "input", "t5", doubleInt);
  for (const id of ["xa", "xb", "yc", "yd"]) {
    sur(id, "change", "t5", doubleInt);
    sur(id, "change", "t6", tripleInt);
  }
  for (const id of ["ze", "zf"]) sur(id, "change", "t6", tripleInt);
  $("carte3").addEventListener("click", (e) => {
    const b = e.target.getBoundingClientRect();
    clic = [((e.clientX - b.left) / b.width - 0.5) * 2 * R, (0.5 - (e.clientY - b.top) / b.height) * 2 * R];
    essayer("t3", contrainte);
  });
}

export function notions(evaluateur, formule) {
  ev = evaluateur;
  expr = formule;
  if (!pret) monter();
  pret = true;
  essayer("t1", () => {
    fond = ev.carte(expr, R);
    pointsCritiques();
  });
  essayer("t3", contrainte);
  essayer("t4", global);
  essayer("t5", doubleInt);
  essayer("t6", tripleInt);
}
