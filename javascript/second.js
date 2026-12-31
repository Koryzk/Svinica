import { Plan, fleche, ligne, niveau } from "./champs.js";

const $ = (id) => document.getElementById(id);
const n = (v) => (Number.isFinite(v) ? Number(v.toPrecision(4)).toString() : "non défini");
const val = (id) => $(id).value.trim();

function graphe(id, xs, series, titre) {
  const c = $(id), ctx = c.getContext("2d"), W = c.width, H = c.height;
  ctx.clearRect(0, 0, W, H);
  const t = series.flatMap(([ys]) => ys).filter(Number.isFinite);
  let bas = Math.min(...t), haut = Math.max(...t);
  if (!(haut - bas > 1e-6)) { bas -= 1; haut += 1; }
  const x0 = xs[0], x1 = xs[xs.length - 1];
  const P = (x, y) => [10 + ((x - x0) / (x1 - x0)) * (W - 20), H - 25 - ((y - bas) / (haut - bas)) * (H - 55)];
  for (const [ys, couleur, tirets = []] of series) {
    ctx.setLineDash(tirets);
    ligne(ctx, xs.map((x, i) => P(x, ys[i])), couleur, 2.5);
  }
  ctx.setLineDash([]);
  ctx.fillStyle = "#0f172a";
  ctx.font = "13px sans-serif";
  ctx.fillText(titre, 10, 16);
  ctx.fillText(`abscisse ${n(x0)} à ${n(x1)}   ordonnée ${n(bas)} à ${n(haut)}`, 10, H - 6);
}

function fondNiveaux(p, xs, ys, z, genre) {
  if (genre) p.fond(xs, ys, genre, (v) => (v > 0 ? "#bbf7d0" : v < 0 ? "#fecaca" : "#fde68a"));
  const t = z.flat().filter(Number.isFinite).sort((a, b) => a - b);
  const bas = t[Math.floor(0.03 * (t.length - 1))], haut = t[Math.floor(0.97 * (t.length - 1))];
  for (let k = 0; k <= 12; k++) niveau(p, xs, ys, z, bas + (k * (haut - bas)) / 12, "#475569", 1);
  p.axes();
}

const vue = { az: 30, el: 25 };
function espace([, , , , , , , , , g, grilles], ordre, w) {
  const c = $("vueTa"), ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);
  const az = (vue.az * Math.PI) / 180, el = (vue.el * Math.PI) / 180;
  const raide = [grilles[0], grilles[ordre]].flat(2).filter(Number.isFinite).reduce((m, v) => Math.max(m, Math.abs(v) / w), 0);
  const ez = Math.min(1, 0.9 / (raide || 1));
  const faces = [];
  for (const [z, couleur] of [[grilles[0], "rgba(249,115,22,0.75)"], [grilles[ordre], "rgba(37,99,235,0.35)"]]) {
    for (let j = 0; j < g.length - 1; j++) {
      for (let i = 0; i < g.length - 1; i++) {
        const s = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([p, q]) => [g[p] / w, g[q] / w, (z[q][p] / w) * ez]);
        if (!s.every((q) => Math.abs(q[2]) <= 3)) continue;
        const prof = s.reduce((t, [X, Y, Z]) => t + (X * Math.sin(az) + Y * Math.cos(az)) * Math.cos(el) - Z * Math.sin(el), 0);
        faces.push({ s, couleur, prof });
      }
    }
  }
  for (const { s, couleur } of faces.sort((a, b) => b.prof - a.prof)) {
    ctx.fillStyle = couleur;
    ctx.beginPath();
    for (const [X, Y, Z] of s) {
      ctx.lineTo(210 + 90 * (X * Math.cos(az) - Y * Math.sin(az)),
        160 - 90 * ((X * Math.sin(az) + Y * Math.cos(az)) * Math.sin(el) + Z * Math.cos(el)));
    }
    ctx.fill();
  }
}

const DEPARTS = { sw: [1, 1], he: [0.8, 0.8], ta: [1, 0.5], co: [1.5, 1] };
let F = "";
const plans = [];

export function illustrerOrdre2(ev, formule) {
  F = formule;
  if (plans.length) return plans.forEach((p) => { p.recharger(); });
  const creer = (cle, placer, dessiner) => {
    const plan = new Plan(cle + "Plan", {
      charger: (p) => ev.carteHessienne(F, p.cx, p.cy, p.r),
      placer: (p) => placer(p, F),
      dessiner,
    });
    const depart = { cx: 0, cy: 0, r: 2.5 };
    Object.assign(plan, depart, { depart, point: [...DEPARTS[cle]] });
    plans.push(plan);
    plan.recharger();
    return plan;
  };

  creer("sw", (p, f) => ev.schwarz(f, ...p.point), (p) => {
    fondNiveaux(p, p.donnees[0], p.donnees[1], p.donnees[2]);
    const [ts, c1, c2, fx, fy, yx, xy, xx, yy] = p.info;
    graphe("swG", ts, [[c1, "#dc2626"], [ts.map((t) => fx + yx * t), "#dc2626", [5, 4]]], "∂f/∂x quand y varie (t = écart à b)");
    graphe("swD", ts, [[c2, "#16a34a"], [ts.map((t) => fy + xy * t), "#16a34a", [5, 4]]], "∂f/∂y quand x varie (t = écart à a)");
    $("swInfo").textContent = `∂²f/∂x² = ${n(xx)}   ∂²f/∂y² = ${n(yy)}\n∂²f/∂y∂x = ${n(yx)} (pente rouge)   ∂²f/∂x∂y = ${n(xy)} (pente verte)\n` +
      (!Number.isFinite(yx + xy) ? "Dérivées secondes croisées non définies ici : rien à comparer."
        : Math.abs(yx - xy) <= 1e-2 * (Math.abs(yx) + Math.abs(xy)) + 1e-6 ? "Les deux pentes coïncident, comme le prévoit Schwarz quand f est C²."
        : "Les pentes diffèrent : les dérivées secondes croisées ne sont pas continues ici.");
  });

  const he = creer("he", (p, f) => ev.hessienne(f, ...p.point, $("heCrit").checked), (p) => {
    fondNiveaux(p, ...p.donnees);
    const [a, b, gx, gy, xx, xy, yy, bas, haut, angles, courbure, concluant] = p.info;
    const o = p.ecran(a, b), t = 0.5 * Math.atan2(2 * xy, xx - yy);
    for (const [angle, couleur] of [[t, "#dc2626"], [t + Math.PI / 2, "#2563eb"]]) {
      fleche(p.ctx, o, [o[0] + 60 * Math.cos(angle), o[1] - 60 * Math.sin(angle)], couleur, 3);
    }
    graphe("heG", angles, [[courbure, "#7c3aed"], [angles.map(() => 0), "#94a3b8"]], "Courbure vᵀHv selon la direction θ");
    const echelle = Math.max(Math.abs(bas), Math.abs(haut));
    const critique = Math.hypot(gx, gy) <= 1e-4 * echelle;
    const nature = !concluant ? "cas dégénéré : on ne peut pas conclure"
      : bas > 0 ? "minimum local" : haut < 0 ? "maximum local" : "point col";
    $("heInfo").textContent = `Point (${n(a)} ; ${n(b)})   grad f = (${n(gx)} ; ${n(gy)})\nH = [ ${n(xx)}  ${n(xy)} ; ${n(xy)}  ${n(yy)} ]\n` +
      `Valeurs propres : ${n(haut)} (flèche rouge), ${n(bas)} (flèche bleue)\n` +
      (!Number.isFinite(gx + gy) ? "f n'est pas différentiable ici : la hessienne n'a pas de sens." : critique ? `Point critique : ${nature}.` : "Point non critique : pas d'extremum ici.");
  });
  $("heCrit").addEventListener("change", () => he.recharger());

  const angle = () => (Number($("taAngle").value) * Math.PI) / 180;
  const w = () => Number($("taW").value);
  const taylor = () => {
    if (!ta.donnees) return;
    ta.info = ta.placer(ta);
    ta.afficher(performance.now());
  };
  const ta = creer("ta", (p, f) => ev.taylor(f, ...p.point, angle(), w()), (p) => {
    fondNiveaux(p, p.donnees[0], p.donnees[1], p.donnees[2]);
    const o = p.ecran(...p.point);
    fleche(p.ctx, o, [o[0] + 60 * Math.cos(angle()), o[1] - 60 * Math.sin(angle())], "#7c3aed", 3);
    const [z, gx, gy, xx, xy, yy, ts, coupe, erreurs, , , lisse] = p.info;
    graphe("taG", ts, [[coupe[0], "#ea580c"], [coupe[1], "#16a34a", [3, 3]], [coupe[2], "#2563eb", [7, 4]]], "Coupe : f (orange), ordre 1 (vert), ordre 2 (bleu)");
    espace(p.info, Number($("taOrdre").value), w());
    $("taInfo").textContent = `f(a+h) ≈ ${n(z)} + (${n(gx)})h1 + (${n(gy)})h2 + ½[(${n(xx)})h1² + 2(${n(xy)})h1h2 + (${n(yy)})h2²]\n\n` +
      `||h||      erreur ordre 1 / ||h||     erreur ordre 2 / ||h||²\n` +
      erreurs.map(([r, e1, e2]) => `${n(r).padEnd(11)}${n(e1).padEnd(27)}${n(e2)}`).join("\n") +
      (lisse ? `\nTaylor-Young : l'erreur à l'ordre 2 est o(||h||²), la dernière colonne tend vers 0.`
        : `\nATTENTION : f ne semble pas C² en a, la formule de Taylor-Young ne s'applique pas.`);
  });
  for (const id of ["taAngle", "taW", "taOrdre"]) $(id).addEventListener("input", taylor);
  let dernier = null;
  $("vueTa").addEventListener("pointerdown", (e) => { dernier = [e.clientX, e.clientY]; $("vueTa").setPointerCapture(e.pointerId); });
  $("vueTa").addEventListener("pointerup", () => { dernier = null; });
  $("vueTa").addEventListener("pointermove", (e) => {
    if (!dernier) return;
    vue.az += (e.clientX - dernier[0]) * 0.5;
    vue.el = Math.max(-90, Math.min(90, vue.el + (e.clientY - dernier[1]) * 0.5));
    dernier = [e.clientX, e.clientY];
    espace(ta.info, Number($("taOrdre").value), w());
  });

  creer("co", (p, f) => {
    if (String(p.B) !== String(p.point)) { p.A = p.B ?? [-p.point[0], -p.point[1] / 2]; p.B = [...p.point]; }
    return ev.segment(f, ...p.A, ...p.B);
  }, (p) => {
    fondNiveaux(p, ...p.donnees);
    const A = p.ecran(...p.A), B = p.ecran(...p.B);
    ligne(p.ctx, [A, B], "#7c3aed", 3);
    p.ctx.fillStyle = "#000";
    p.ctx.fillText("A", A[0] + 8, A[1] - 8);
    p.ctx.fillText("B", B[0] + 8, B[1] - 8);
    const [ts, f, corde, tangente, min] = p.info;
    graphe("coG", ts, [[f, "#ea580c"], [corde, "#7c3aed"], [tangente, "#2563eb", [6, 4]]], "f (orange), corde (violet), tangente en A (bleu)");
    const sous = f.every((v, i) => v <= corde[i] + 1e-9);
    $("coInfo").textContent = `Plus petite valeur propre de H sur [A, B] : ${n(min)}\n` +
      (!Number.isFinite(min) ? "f n'est pas définie ou pas dérivable sur tout [A, B] : convexité non testée." : min >= -1e-5 && sous ? "H positive sur le segment : f y est convexe (sous la corde, au-dessus de la tangente)."
        : "H n'est pas positive partout sur [A, B].") + `\nf sous la corde : ${sous ? "oui" : "non"}.`;
  });
}
