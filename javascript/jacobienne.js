// Matrice jacobienne : un petit carré au départ, son image à l'arrivée
const $ = (id) => document.getElementById(id);
const n = (v) => (Number.isFinite(v) ? Number(v.toPrecision(4)).toString() : "non défini");
const R = 3; // plan de départ : [-R, R]²
let ev = null;
let expr = "";
let branche = false;
let a = [1, 0.5];
let fond = null;

const repere = (canvas, cx, cy, r) => ([x, y]) => [
  canvas.width * (0.5 + (x - cx) / (2 * r)),
  canvas.height * (0.5 - (y - cy) / (2 * r)),
];

function trace(ctx, points, couleur, epaisseur = 1, tirets = []) {
  ctx.strokeStyle = couleur;
  ctx.lineWidth = epaisseur;
  ctx.setLineDash(tirets);
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
  ctx.stroke();
  ctx.setLineDash([]);
}

// lignes : 5 « horizontales » puis 5 « verticales » ; les bords 0 et 4 portent les couleurs
function quadrillage(ctx, lignes, ecran) {
  lignes.forEach((l, i) => {
    const couleur = i === 0 ? "#dc2626" : i === 5 ? "#16a34a" : "#0f172a";
    trace(ctx, l.map(ecran), couleur, i === 0 || i === 5 ? 3 : 1);
  });
}

function dessiner() {
  const h = Number($("jacH").value);
  const [Fa, J, lignes] = ev.jacobienEn(expr, ...a, h);
  const [j11, j12, j21, j22] = J;
  const det = j11 * j22 - j12 * j21;

  // Départ : fond coloré selon le signe de det J
  const g = $("jacDepart").getContext("2d");
  const E = repere($("jacDepart"), 0, 0, R);
  g.clearRect(0, 0, 400, 400);
  const [xs, z] = fond;
  const max = Math.max(...z.flat().filter(Number.isFinite).map(Math.abs)) || 1;
  const d = xs[1] - xs[0];
  z.forEach((rangee, j) => rangee.forEach((v, i) => {
    const [x, y] = E([xs[i] - d / 2, xs[j] + d / 2]);
    g.fillStyle = Number.isFinite(v)
      ? `hsl(${v >= 0 ? 0 : 220}, 80%, ${100 - 35 * Math.sqrt(Math.abs(v) / max)}%)` : "#94a3b8";
    g.fillRect(x, y, 400 * d / (2 * R) + 1, 400 * d / (2 * R) + 1);
  }));
  trace(g, [E([-R, 0]), E([R, 0])], "#475569");
  trace(g, [E([0, -R]), E([0, R])], "#475569");
  const s = [-2, -1, 0, 1, 2].map((k) => (k * h) / 4);
  quadrillage(g, [
    ...s.map((t) => [[a[0] - h / 2, a[1] + t], [a[0] + h / 2, a[1] + t]]),
    ...s.map((t) => [[a[0] + t, a[1] - h / 2], [a[0] + t, a[1] + h / 2]]),
  ], E);

  // Arrivée : vraie image (traits pleins) et parallélogramme ∇f(a) + J·k (pointillés)
  const para = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([u, v]) => [
    Fa[0] + (j11 * u + j12 * v) * h / 2,
    Fa[1] + (j21 * u + j22 * v) * h / 2,
  ]);
  const ecarts = [...lignes.flat(), ...para]
    .map(([x, y]) => Math.max(Math.abs(x - Fa[0]), Math.abs(y - Fa[1])))
    .filter(Number.isFinite);
  const r = 1.3 * Math.max(...ecarts, 1e-6); // zoom automatique autour de ∇f(a)
  const c = $("jacArrivee");
  const k = c.getContext("2d");
  k.clearRect(0, 0, 400, 400);
  if (Fa.every(Number.isFinite)) {
    const G = repere(c, ...Fa, r);
    quadrillage(k, lignes, G);
    if (Number.isFinite(det)) trace(k, para.map(G), "#7c3aed", 3, [8, 5]);
    k.fillStyle = "#0f172a";
    k.font = "12px sans-serif";
    k.fillText(`centré en ∇f(a), demi-largeur ${n(r)}`, 8, 390);
  }

  // Aire de l'image (formule du lacet sur le bord)
  const bord = [...lignes[0], ...lignes[9], ...[...lignes[4]].reverse(), ...[...lignes[5]].reverse()];
  const aire = Math.abs(bord.reduce((t, [x, y], i) => {
    const [u, v] = bord[(i + 1) % bord.length];
    return t + (x - Fa[0]) * (v - Fa[1]) - (u - Fa[0]) * (y - Fa[1]);
  }, 0)) / 2;

  let sens = "J n'est pas définie en a.";
  if (Math.abs(det) <= 1e-4 * Math.max(...J.map(Math.abs), 1e-6) ** 2) sens = "det J = 0 : le carré est aplati (au premier ordre), l'inversion locale ne s'applique pas.";
  else if (det > 0) sens = "det J > 0 : l'orientation est conservée.";
  else if (det < 0) sens = "det J < 0 : l'image est retournée, comme dans un miroir.";
  $("jacInfo").textContent =
    `a = (${n(a[0])} ; ${n(a[1])})   ∇f(a) = (${n(Fa[0])} ; ${n(Fa[1])})   h = ${h}\n\n` +
    `J(a) = | ∂²f/∂x²   ∂²f/∂y∂x | = | ${n(j11)}  ${n(j12)} |\n` +
    `       | ∂²f/∂x∂y  ∂²f/∂y² |   | ${n(j21)}  ${n(j22)} |\n\n` +
    `det J(a) = ${n(det)}\n` +
    `aire de l'image / aire du carré = ${n(aire / (h * h))}  → |det J| = ${n(Math.abs(det))} quand h → 0\n${sens}`;
}

function executer(action) {
  try {
    action();
    $("jacErreur").textContent = "";
  } catch (err) {
    $("jacErreur").textContent = "Erreur : " + String(err.message || err).trim().split("\n").pop();
  }
}

export function jacobienne(evaluateur, formule) {
  ev = evaluateur;
  expr = formule;
  const tout = () => executer(() => {
    fond = null;
    fond = ev.jacobienFond(expr, R);
    dessiner();
  });
  if (branche) return tout();
  branche = true;
  const bouger = () => executer(() => fond && dessiner());
  $("jacH").addEventListener("input", bouger);
  const c = $("jacDepart");
  const placer = (e) => {
    const b = c.getBoundingClientRect();
    a = [((e.clientX - b.left) / b.width - 0.5) * 2 * R, (0.5 - (e.clientY - b.top) / b.height) * 2 * R]
      .map((v) => Number(v.toFixed(2)));
    bouger();
  };
  c.addEventListener("pointerdown", (e) => { c.setPointerCapture(e.pointerId); placer(e); });
  c.addEventListener("pointermove", (e) => { if (e.buttons) placer(e); });
  tout();
}
