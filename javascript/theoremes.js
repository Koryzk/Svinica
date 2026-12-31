import { Plan, fleche, ligne, niveau } from "./champs.js";

const $ = (id) => document.getElementById(id);
const n = (v) => (Number.isFinite(v) ? Number((Math.abs(v) < 1e-8 ? 0 : v).toPrecision(4)).toString() : "non défini");
const val = (id) => $(id).value.trim();

function point(p, q, couleur) {
  p.ctx.fillStyle = couleur;
  p.ctx.beginPath();
  p.ctx.arc(...p.ecran(...q), 5, 0, 2 * Math.PI);
  p.ctx.fill();
}
const trace = (p, l, couleur, e) => ligne(p.ctx, l.map((q) => p.ecran(...q)), couleur, e);

function fixe(id, cx, cy, d) {
  const c = $(id), ctx = c.getContext("2d"), k = c.width / (2 * d);
  ctx.clearRect(0, 0, c.width, c.height);
  return { ctx, ecran: (x, y) => [c.width / 2 + (x - cx) * k, c.height / 2 - (y - cy) * k] };
}

function niveaux(p, xs, ys, z, ici) {
  const t = z.flat().filter(Number.isFinite).sort((a, b) => a - b);
  const bas = t[Math.floor(0.03 * (t.length - 1))], haut = t[Math.floor(0.97 * (t.length - 1))];
  for (let k = 0; k <= 10; k++) niveau(p, xs, ys, z, bas + (k * (haut - bas)) / 10, "#94a3b8", 1);
  niveau(p, xs, ys, z, ici, "#0f172a", 2.5);
}

function vitesse(p, q, [u, v], couleur) {
  const o = p.ecran(...q), norme = Math.hypot(u, v);
  if (norme > 1e-9) fleche(p.ctx, o, [o[0] + (60 * u) / norme, o[1] - (60 * v) / norme], couleur, 3);
}

// Curseur de vue initiale commun aux trois plans
function regler(plan, a, r) {
  Object.assign(plan, { cx: a[0], cy: a[1], r, point: [...a], depart: { cx: a[0], cy: a[1], r } });
  plan.recharger();
}

let F = "";
let plans = null;

export function illustrerTheoremes(ev, formule) {
  F = formule;
  if (plans) return plans.forEach((p) => p.recharger());
  const ch = new Plan("planCh", {
    charger: (p) => ev.carteComposee(F, "u*cos(v)", "u*sin(v)", p.cx, p.cy, p.r),
    placer: (p) => ev.chaine(F, "u*cos(v)", "u*sin(v)", ...p.point),
    dessiner: (p) => {
      const [x, y, g, fx, fy, xu, xv, yu, yv, cu, cv] = p.info;
      const gu = fx * xu + fy * yu, gv = fx * xv + fy * yv;
      niveaux(p, ...p.donnees, g);
      p.axes();
      const [u, v] = p.point;
      trace(p, [[u - 1, v], [u + 1, v]], "#dc2626", 2);
      trace(p, [[u, v - 1], [u, v + 1]], "#16a34a", 2);
      vitesse(p, p.point, [gu, gv], "#7c3aed");

      const q = fixe("imageCh", x, y, 3);
      niveaux(q, ...ev.carteErreur(F, x, y, 3), g);
      trace(q, cu, "#dc2626", 2);
      trace(q, cv, "#16a34a", 2);
      vitesse(q, [x, y], [fx, fy], "#7c3aed");
      vitesse(q, [x, y], [xu, yu], "#dc2626");
      vitesse(q, [x, y], [xv, yv], "#16a34a");
      point(q, [x, y], "#000");
      $("infoCh").textContent = [
        `(u ; v) = (${p.point.join(" ; ")})  →  (x ; y) = (${n(x)} ; ${n(y)})   g = f(x, y) = ${n(g)}`,
        `[∂g/∂u  ∂g/∂v] = [∂f/∂x  ∂f/∂y] · J_φ = [${n(fx)}  ${n(fy)}] · [ ${n(xu)}  ${n(xv)} ; ${n(yu)}  ${n(yv)} ]`,
        `∂g/∂u = (${n(fx)})(${n(xu)}) + (${n(fy)})(${n(yu)}) = ${n(gu)}`,
        `∂g/∂v = (${n(fx)})(${n(xv)}) + (${n(fy)})(${n(yv)}) = ${n(gv)}`,
      ].join("\n");
    },
  });

  const im = new Plan("planImp", {
    charger: (p) => ev.carteErreur(F, p.cx, p.cy, p.r),
    placer: (p) => { // courbe de niveau passant par le point cliqué : f(x, y) - c = 0
      const c = ev.gradientEn(F, ...p.point, p.r)[0];
      p.niveau = c;
      return Number.isFinite(c) ? ev.implicite(`(${F}) - (${c})`, ...p.point, p.r)
        : [false, "f n'est pas définie en ce point."];
    },
    dessiner: (p) => {
      const [xs, ys, brut] = p.donnees;
      const z = brut.map((l) => l.map((v) => v - p.niveau));
      p.fond(xs, ys, z, (v) => (v > 0 ? "#fee2e2" : "#dbeafe"));
      niveau(p, xs, ys, z, 0, "#0f172a", 2);
      p.axes();
      const [ok, a, b, fx, fy, br] = p.info;
      if (!ok) { $("infoImp").textContent = a; return; }
      trace(p, br, "#f97316", 5);
      point(p, [a, b], "#7c3aed");
      vitesse(p, [a, b], [fx, fy], "#16a34a");
      const tete = `Courbe de niveau f(x ; y) = ${n(p.niveau)}, soit F = f − ${n(p.niveau)} = 0\nPoint de la courbe (${n(a)} ; ${n(b)})   ∂F/∂x = ${n(fx)}   ∂F/∂y = ${n(fy)}\n`;
      $("infoImp").textContent = tete + (!Number.isFinite(fx + fy)
        ? `Une dérivée partielle n'existe pas en ce point : le théorème ne s'applique pas.`
        : br.length > 1
        ? `∂F/∂y ≠ 0 : près de ce point, la courbe est le graphe y = φ(x) (en orange),\n` +
          `pour x entre ${n(br[0][0])} et ${n(br[br.length - 1][0])} (intervalle trouvé numériquement).\n` +
          `φ'(x) = −(∂F/∂x)/(∂F/∂y) = ${n(-fx / fy)}, sans jamais avoir la formule de φ.`
        : Math.abs(fx) > 1e-3
          ? `∂F/∂y ≈ 0 : tangente verticale. On exprime plutôt x en fonction de y (∂F/∂x ≠ 0).`
          : `Les deux dérivées sont nulles : point singulier, le théorème ne dit rien.`);
    },
  });

  const inv = new Plan("planInv", {
    charger: (p) => ev.carteErreur("0", p.cx, p.cy, p.r),
    placer: (p) => ev.antecedentsGrad(F, ...p.point, p.r),
    dessiner: (p) => {
      const [u, v, det, liste, bord, image] = p.info;
      p.axes();
      trace(p, bord, "#7c3aed", 2);
      liste.forEach((q, i) => point(p, q, i ? "#f97316" : "#000"));
      const d = 1.6 * Math.max(...image.map(([x, y]) => Math.max(Math.abs(x - u), Math.abs(y - v))).filter(Number.isFinite), 0.1);
      const q = fixe("imageInv", u, v, d);
      trace(q, image, "#7c3aed", 2);
      point(q, [u, v], "#000");
      $("infoInv").textContent =
        `F(a) = (${n(u)} ; ${n(v)})   det J_F(a) = ${n(det)}\n` +
        (!Number.isFinite(det)
          ? `F = ∇f n'est pas de classe C¹ en a : le théorème ne s'applique pas.\n`
          : det !== 0
          ? `det ≠ 0 : F admet un inverse local près de a, et la matrice jacobienne de cet inverse est J⁻¹.\n`
          : `det ≈ 0 : le théorème d'inversion locale ne s'applique pas.\n`) +
        `Antécédents de F(a) trouvés dans la fenêtre : ${liste.length}. ` +
        (liste.length > 1 ? "F n'est donc pas injective globalement." : "");
    },
  });

  plans = [ch, im, inv];
  regler(ch, [1.5, 0.8], 3);
  regler(im, [1.4, 1.4], 3);
  regler(inv, [1, 0.5], 3);
}
