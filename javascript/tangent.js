// Plan tangent : carte de l'erreur (gauche) et surface en 3D (droite)
import { Plan, ligne, niveau } from "./champs.js";

const $ = (id) => document.getElementById(id);
const n = (v) => (Number.isFinite(v) ? Number(v.toPrecision(7)).toString() : "non défini");
const DEPART = { az: 30, el: 25, zoom: 1 };
const vue = { ...DEPART };
let evaluateur, plan;
let formule = "";
const expr = () => formule;
const h = () => [Number($("th1").value) || 0, Number($("th2").value) || 0];
const fenetre = () => 10 ** Number($("fen").value);

function point(ctx, [x, y], couleur) {
  ctx.fillStyle = couleur;
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, 2 * Math.PI);
  ctx.fill();
}

function carte(p) {
  const [xs, ys, z] = p.donnees;
  const [ok, f0, dx, dy] = p.info;
  if (!ok) { p.axes(); return; }
  const [a, b] = p.point;
  const L = ys.map((y) => xs.map((x) => f0 + dx * (x - a) + dy * (y - b)));
  const eps = Number($("eps").value);
  p.fond(xs, ys, z.map((l, j) => l.map((v, i) => Math.abs(v - L[j][i]))),
    (e) => (e <= eps ? "#86efac" : e <= 10 * eps ? "#fde68a" : "#fca5a5"));
  const finis = z.flat().filter(Number.isFinite);
  const bas = finis.reduce((m, v) => Math.min(m, v), Infinity);
  const haut = finis.reduce((m, v) => Math.max(m, v), -Infinity);
  for (let k = 1; k < 10; k++) {
    const c = bas + (k * (haut - bas)) / 10;
    niveau(p, xs, ys, z, c, "#0f172a", 1.2);
    niveau(p, xs, ys, L, c, "#2563eb", 1);
  }
  p.axes();
  const w = fenetre();
  const cadre = [[-w, -w], [w, -w], [w, w], [-w, w], [-w, -w]].map(([u, v]) => p.ecran(a + u, b + v));
  ligne(p.ctx, cadre, "#7c3aed", 2.5);
  const but = p.ecran(a + h()[0], b + h()[1]);
  ligne(p.ctx, [p.ecran(a, b), but], "#7c3aed", 2);
  point(p.ctx, but, "#7c3aed");
}

function espace(p) {
  const c = $("vueTg"), ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);
  if (!p.donnees || !p.info[0]) return;
  const [, f0, dx, dy, , us, vs, z] = p.info;
  const [a, b] = p.point, w = fenetre();
  const az = (vue.az * Math.PI) / 180, el = (vue.el * Math.PI) / 180;
  const k = 105 * vue.zoom;
  // même échelle sur les trois axes : en réduisant la fenêtre, la surface s'aplatit
  // surface trop raide : on réduit seulement la hauteur pour qu'elle tienne dans le cadre
  const raide = z.flat().filter(Number.isFinite).reduce((m, v) => Math.max(m, Math.abs(v - f0) / w), 0);
  const ez = Math.min(1, 1.1 / (raide || 1));
  const boite = (x, y, v) => [(x - a) / w, (y - b) / w, ((v - f0) / w) * ez];
  const prof = ([X, Y, Z]) => (X * Math.sin(az) + Y * Math.cos(az)) * Math.cos(el) - Z * Math.sin(el);
  const P = ([X, Y, Z]) => [c.width / 2 + k * (X * Math.cos(az) - Y * Math.sin(az)),
    c.height / 2 - k * ((X * Math.sin(az) + Y * Math.cos(az)) * Math.sin(el) + Z * Math.cos(el))];
  const L = (x, y) => f0 + dx * (x - a) + dy * (y - b);
  const faces = [];
  for (let j = 0; j < vs.length - 1; j++) {
    for (let i = 0; i < us.length - 1; i++) {
      const coins = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      for (const [valeur, couleur] of [
        [(q, r) => z[r][q], "rgba(249, 115, 22, 0.75)"],
        [(q, r) => L(us[q], vs[r]), "rgba(37, 99, 235, 0.3)"],
      ]) {
        const s = coins.map(([q, r]) => boite(us[q], vs[r], valeur(q, r)));
        if (s.every((q) => Math.abs(q[2]) <= 4)) faces.push({ s, couleur, d: prof(s[0]) + prof(s[2]) });
      }
    }
  }
  faces.sort((x, y) => y.d - x.d);
  const sol = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([X, Y]) => P([X, Y, -1.5]));
  ligne(ctx, sol, "#7c3aed", 2);
  ctx.fillStyle = "#0f172a";
  ctx.font = "13px sans-serif";
  ctx.fillText("x →", ...P([0.8, -1.2, -1.5]));
  ctx.fillText("y →", ...P([1.2, 0.8, -1.5]));
  let ecart = 0;
  vs.forEach((y, j) => us.forEach((x, i) => {
    const e = Math.abs(z[j][i] - L(x, y));
    if (e > ecart) ecart = e;
  }));
  ctx.fillText(`Carré violet : a = (${n(a)} ; ${n(b)}) ± ${Number(w.toPrecision(2))}`, 10, 18);
  ctx.fillText(`Écart maximal surface / plan : ${Number(ecart.toPrecision(3))}`, 10, 36);
  for (const { s, couleur } of faces) {
    ctx.beginPath();
    s.map(P).forEach((q, i) => (i ? ctx.lineTo(...q) : ctx.moveTo(...q)));
    ctx.closePath();
    ctx.fillStyle = couleur;
    ctx.fill();
    ctx.strokeStyle = "rgba(15, 23, 42, 0.15)";
    ctx.lineWidth = 0.5;
    ctx.stroke();
  }
  point(ctx, P([0, 0, 0]), "#000");
  const [h1, h2] = h();
  const [u, , , ] = p.info[4][0].slice(1);
  if (Math.abs(h1) <= w && Math.abs(h2) <= w && Number.isFinite(u)) {
    const haut = P(boite(a + h1, b + h2, u)), bas = P(boite(a + h1, b + h2, L(a + h1, b + h2)));
    ligne(ctx, [haut, bas], "#dc2626", 4);
    point(ctx, haut, "#ea580c");
    point(ctx, bas, "#2563eb");
  }
}

function infos(p) {
  const [ok, f0, dx, dy, tableau, , , , verdict] = p.info;
  if (!ok) { $("infoTg").textContent = f0; return; }
  const [a, b] = p.point;
  const [, exact, approche, erreur] = tableau[0];
  $("infoTg").textContent = [
    `a = (${n(a)} ; ${n(b)})   f(a) = ${n(f0)}   ∂f/∂x = ${n(dx)}   ∂f/∂y = ${n(dy)}`,
    `${verdict.includes("semble différentiable") ? "Plan tangent" : "Plan affine des dérivées partielles"} : z = ${n(f0)} + (${n(dx)})(x − ${n(a)}) + (${n(dy)})(y − ${n(b)})`,
    ``,
    `Approximation : f(a+h) ≈ f(a) + ∂f/∂x·h1 + ∂f/∂y·h2 = ${n(approche)}`,
    `Valeur exacte : f(a+h) = ${n(exact)}     erreur = ${n(erreur)}`,
    ``,
    `||h||          erreur          erreur / ||h||`,
    ...tableau.map(([t, , , e, q]) => `${n(t).padEnd(15)}${n(e).padEnd(16)}${n(q)}`),
    `f différentiable en a : erreur / ||h|| → 0. Sinon le plan n'approche pas f.`,
    verdict,
  ].join("\n");
}

export function illustrerTangent(ev, f) {
  evaluateur = ev;
  formule = f;
  if (plan) return plan.recharger();
  plan = new Plan("planTg", {
    charger: (p) => evaluateur.carteErreur(expr(), p.cx, p.cy, p.r),
    placer: (p) => {
      p.info = evaluateur.tangentEn(expr(), ...p.point, ...h(), fenetre());
      infos(p);
      return p.info;
    },
    dessiner: (p) => { carte(p); espace(p); },
  });
  for (const id of ["th1", "th2"]) $(id).addEventListener("change", () => plan.recharger());
  $("eps").addEventListener("change", () => plan.afficher(performance.now()));
  $("fen").addEventListener("input", () => plan.recharger());

  const zone = $("vueTg");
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
    espace(plan);
  });
  for (const type of ["pointerup", "pointercancel"]) zone.addEventListener(type, () => { dernier = null; });
  zone.addEventListener("wheel", (e) => {
    e.preventDefault();
    vue.zoom = Math.max(0.3, Math.min(5, vue.zoom * Math.exp(-e.deltaY * 0.001)));
    espace(plan);
  }, { passive: false });
  zone.addEventListener("dblclick", () => { Object.assign(vue, DEPART); espace(plan); });
  plan.recharger();
}
