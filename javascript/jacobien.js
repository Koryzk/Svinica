// Matrice jacobienne : plan de départ (x, y) et plan d'arrivée (u, v)
import { Plan, fleche, ligne, niveau } from "./champs.js";

const $ = (id) => document.getElementById(id);
const n = (v) => (Number.isFinite(v) ? Number(v.toPrecision(4)).toString() : "non défini");
const ROUGE = "#dc2626", VERT = "#16a34a", BLEU = "#2563eb", NOIR = "#0f172a";
let evaluateur, plan;
const DEPART3D = { az: 30, el: 35, x: 0, y: 0, zoom: 1 };
const vue = { ...DEPART3D }; // vue du graphe de droite
const recadrer = () => Object.assign(vue, DEPART3D);
let formule = "";
const formules = () => ["x", "y", formule]; // F(x, y) = (x, y, f(x, y))
const cote = () => 10 ** Number($("cote").value);

function remplir(ctx, points, couleur) {
  ctx.fillStyle = couleur;
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
  ctx.fill();
}

function disque(ctx, [x, y], rayon, couleur) {
  ctx.fillStyle = couleur;
  ctx.beginPath();
  ctx.arc(x, y, rayon, 0, 2 * Math.PI);
  ctx.fill();
}

function infos(p) {
  const [ok, ...r] = p.info;
  if (!ok) { $("infoJac").textContent = r[0]; return; }
  const [F0, J, det, , , tableau, , plat] = r;
  const [a, b, c, d, e, f] = J;
  const rang = (i) => `[ ${n(J[2 * i])}   ${n(J[2 * i + 1])} ]`;
  const lignes = [
    `a = (${p.point.join(" ; ")})   F(a) = (${F0.slice(0, plat ? 2 : 3).map(n).join(" ; ")})`,
    ``,
    `J_F(a), une ligne par composante, colonnes ∂/∂x et ∂/∂y :`,
    ...(plat ? [rang(0), rang(1)] : [rang(0), rang(1), rang(2)]),
    ``,
  ];
  if (plat) {
    lignes.push(
      `det J_F(a) = (${n(a)})×(${n(d)}) − (${n(b)})×(${n(c)}) = ${n(det)}`,
      det > 0 ? "Orientation conservée." : det < 0 ? "Orientation inversée." : "Carré écrasé au premier ordre.",
      det === 0 ? "Le théorème d'inversion locale ne s'applique pas."
        : "det ≠ 0 : F (de classe C¹ près de a) est inversible au voisinage de a.");
  } else {
    lignes.push(
      `n = 2, p = 3 : la matrice n'est pas carrée, il n'y a pas de déterminant.`,
      `Facteur d'aire ||∂F/∂x ∧ ∂F/∂y|| = ${n(det)} ; les deux colonnes engendrent le plan tangent si f est différentiable en a.`);
  }
  lignes.push(``, `côté h     aire image / h²     erreur max de l'approximation linéaire / h`,
    ...tableau.map(([s, q, err]) => `${n(s).padEnd(11)}${n(q).padEnd(20)}${n(err)}`));
  $("infoJac").textContent = lignes.join("\n");
}

function depart(p, t) {
  const [xs, ys, det] = p.donnees;
  const max = det.flat().filter(Number.isFinite).reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  p.fond(xs, ys, det, (v) => {
    const clarte = 96 - 36 * Math.sqrt(Math.abs(v) / max);
    return v === 0 ? "#fff" : `hsl(${v > 0 ? 215 : 28}, 85%, ${clarte}%)`;
  });
  niveau(p, xs, ys, det, 0, NOIR, 2);
  p.axes();
  const [ok, ...r] = p.info;
  if (!ok) return;
  const bord = r[3].map((q) => p.ecran(...q));
  const [a, b] = p.point, h = cote();
  remplir(p.ctx, bord, "rgba(124, 58, 237, 0.25)");
  ligne(p.ctx, [...bord, bord[0]], NOIR, 1.5);
  fleche(p.ctx, p.ecran(a, b), p.ecran(a + h, b), ROUGE, 3);
  fleche(p.ctx, p.ecran(a, b), p.ecran(a, b + h), VERT, 3);
  disque(p.ctx, bord[Math.floor(t * 40) % bord.length], 6, "#7c3aed");
}

function arrivee(p, t) {
  const c = $("planImage"), ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);
  if (!p.donnees) return;
  const [ok, ...r] = p.info;
  const zoom = ok && $("zoom").checked;
  const h = cote();
  const col = (j) => [0, 1, 2].map((i) => r[1][2 * i + j]);
  const plus = (q, v, s = h) => q.map((x, i) => x + s * v[i]);
  let centre = [0, 0, 0], demi = [1, 1, 1];
  if (zoom) { // même échelle partout : on voit l'image se confondre avec le parallélogramme
    centre = plus(plus(r[0], col(0), h / 2), col(1), h / 2);
    const d = 1.2 * h * Math.max(...col(0).map((x, i) => Math.abs(x) + Math.abs(col(1)[i])), 0.5);
    demi = [d, d, d];
  } else { // une échelle par axe, pour que la surface remplisse le cadre
    const points = p.donnees[3].flatMap(([, l]) => l).filter((q) => q.every(Number.isFinite));
    if (points.length) {
      const bornes = [0, 1, 2].map((i) => {
        const v = points.map((q) => q[i]).sort((x, y) => x - y);
        return [v[Math.floor(0.01 * (v.length - 1))], v[Math.floor(0.99 * (v.length - 1))]];
      });
      centre = bornes.map(([x, y]) => (x + y) / 2);
      demi = bornes.map(([x, y]) => (y - x) / 2 || 1);
    }
  }
  const az = (vue.az * Math.PI) / 180, el = (vue.el * Math.PI) / 180;
  const k = c.height * 0.28 * vue.zoom;
  const P = (q) => {
    const [X, Y, Z] = q.map((x, i) => (x - centre[i]) / demi[i]);
    const prof = X * Math.sin(az) + Y * Math.cos(az);
    return [c.width / 2 + vue.x + k * (X * Math.cos(az) - Y * Math.sin(az)),
      c.height / 2 + vue.y - k * (prof * Math.sin(el) + Z * Math.cos(el))];
  };
  ctx.font = "bold 13px sans-serif";
  // axes partant d'un coin de la boîte, avec l'intervalle affiché
  const coin = centre.map((x, i) => x - demi[i]);
  ["u", "v", "w"].forEach((nom, i) => {
    const bout = P(coin.map((x, j) => (j === i ? x + 2 * demi[i] : x)));
    ligne(ctx, [P(coin), bout], "#475569", 1);
    ctx.fillStyle = NOIR;
    ctx.fillText(nom, ...bout);
    ctx.fillText(`${nom} : [${n(coin[i])} ; ${n(coin[i] + 2 * demi[i])}]`, 10, 18 + 18 * i);
  });
  for (const [sens, l] of zoom ? r[6] : p.donnees[3]) {
    ligne(ctx, l.map(P), sens ? "rgba(220, 38, 38, 0.45)" : "rgba(22, 163, 74, 0.45)", 1);
  }
  if (!ok) return;

  const F0 = r[0], col1 = plus(F0, col(0)), col2 = plus(F0, col(1));
  const para = [F0, col1, plus(col1, col(1)), col2].map(P);
  const bord = r[4].map(P);
  remplir(ctx, bord, "rgba(124, 58, 237, 0.3)");
  ligne(ctx, [...bord, bord[0]], NOIR, 1.5);
  ctx.setLineDash([6, 4]);
  ligne(ctx, [...para, para[0]], BLEU, 2);
  ctx.setLineDash([]);
  fleche(ctx, P(F0), P(col1), ROUGE, 3);
  fleche(ctx, P(F0), P(col2), VERT, 3);
  disque(ctx, P(F0), 5, "#000");
  disque(ctx, bord[Math.floor(t * 40) % bord.length], 6, "#7c3aed");
}

function animer(maintenant) {
  const b = plan.canvas.getBoundingClientRect();
  if (b.width && b.bottom > 0 && b.top < window.innerHeight) plan.afficher(maintenant);
  requestAnimationFrame(animer);
}

function majPoint() {
  if (!plan.donnees) return;
  plan.info = plan.placer(plan);
  plan.afficher(performance.now());
}

export function illustrerJacobien(ev, f) {
  evaluateur = ev;
  formule = f;
  if (plan) { recadrer(); return plan.recharger(); }
  plan = new Plan("planDepart", {
    charger: (p) => evaluateur.carteJacobien(...formules(), p.cx, p.cy, p.r),
    placer: (p) => {
      p.info = evaluateur.jacobienGraphe(...formules(), ...p.point, cote());
      infos(p);
      return p.info;
    },
    dessiner: (p, t) => { depart(p, t); arrivee(p, t); },
  });
  const afficherTout = plan.afficher.bind(plan);
  plan.afficher = (m) => { afficherTout(m); if (!plan.donnees) arrivee(plan, 0); };

  $("cote").addEventListener("input", majPoint);
  const redessiner = () => plan.afficher(performance.now());
  $("zoom").addEventListener("change", () => { recadrer(); redessiner(); });

  // Graphe de droite : glisser, molette, double-clic
  const droite = $("planImage");
  let dernier = null;
  droite.addEventListener("pointerdown", (e) => {
    dernier = [e.clientX, e.clientY];
    droite.setPointerCapture(e.pointerId);
  });
  droite.addEventListener("pointermove", (e) => {
    if (!dernier) return;
    const dX = e.clientX - dernier[0], dY = e.clientY - dernier[1];
    if (e.shiftKey) {
      const k = droite.width / droite.getBoundingClientRect().width;
      vue.x += dX * k;
      vue.y += dY * k;
    } else {
      vue.az += dX * 0.5;
      vue.el = Math.max(-90, Math.min(90, vue.el + dY * 0.5));
    }
    dernier = [e.clientX, e.clientY];
    redessiner();
  });
  for (const type of ["pointerup", "pointercancel"]) {
    droite.addEventListener(type, () => { dernier = null; });
  }
  droite.addEventListener("wheel", (e) => {
    e.preventDefault();
    vue.zoom = Math.max(0.1, Math.min(50, vue.zoom * Math.exp(-e.deltaY * 0.001)));
    redessiner();
  }, { passive: false });
  droite.addEventListener("dblclick", () => { recadrer(); redessiner(); });
  plan.point = [1, 1];
  plan.recharger();
  requestAnimationFrame(animer);
}
