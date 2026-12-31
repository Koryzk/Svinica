// Plan du gradient
const $ = (id) => document.getElementById(id);
const n = (v) => (Number.isFinite(v) ? Number(v.toPrecision(4)).toString() : "non défini");
let evaluateur = null;
let formule = "";

function fleche(ctx, [x1, y1], [x2, y2], couleur, epaisseur) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const t = Math.min(4 + 2 * epaisseur, Math.hypot(x2 - x1, y2 - y1) * 0.6);
  ctx.strokeStyle = couleur;
  ctx.lineWidth = epaisseur;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  for (const e of [-0.45, 0.45]) {
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - t * Math.cos(a + e), y2 - t * Math.sin(a + e));
  }
  ctx.stroke();
}

function ligne(ctx, points, couleur, epaisseur) {
  ctx.strokeStyle = couleur;
  ctx.lineWidth = epaisseur;
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
  ctx.stroke();
}

// Plan que l'on peut déplacer, zoomer, et sur lequel on clique pour poser un point
class Plan {
  constructor(id, { charger, placer, dessiner }) {
    this.canvas = $(id);
    this.ctx = this.canvas.getContext("2d");
    Object.assign(this, { charger, placer, dessiner });
    this.depart = { cx: 0, cy: 0, r: 5 };
    Object.assign(this, this.depart);
    this.point = [2, 1];
    this.ecouter();
  }

  ecran(x, y) {
    const k = this.canvas.width / (2 * this.r);
    return [this.canvas.width / 2 + (x - this.cx) * k, this.canvas.height / 2 - (y - this.cy) * k];
  }

  monde(px, py) {
    const k = this.canvas.width / (2 * this.r);
    return [this.cx + (px - this.canvas.width / 2) / k, this.cy - (py - this.canvas.height / 2) / k];
  }

  recharger() {
    try {
      this.donnees = this.charger(this);
      this.info = this.placer(this);
      $(this.canvas.id + "Erreur").textContent = "";
    } catch (err) {
      this.donnees = null;
      $(this.canvas.id + "Erreur").textContent =
        "Erreur : " + String(err.message || err).trim().split("\n").pop();
    }
    this.debut = performance.now();
    this.afficher(this.debut);
  }

  // Carte colorée : valeurs[j][i] -> couleur
  fond(xs, ys, valeurs, couleur) {
    const dx = (xs[1] - xs[0]) / 2;
    const dy = (ys[1] - ys[0]) / 2;
    valeurs.forEach((rangee, j) => rangee.forEach((v, i) => {
      const [x1, y1] = this.ecran(xs[i] - dx, ys[j] + dy);
      const [x2, y2] = this.ecran(xs[i] + dx, ys[j] - dy);
      this.ctx.fillStyle = Number.isFinite(v) ? couleur(v) : "#94a3b8";
      this.ctx.fillRect(x1, y1, x2 - x1 + 1, y2 - y1 + 1);
    }));
  }

  axes() {
    const { ctx, canvas } = this;
    const [ox, oy] = this.ecran(0, 0);
    ligne(ctx, [[0, oy], [canvas.width, oy]], "#475569", 1);
    ligne(ctx, [[ox, 0], [ox, canvas.height]], "#475569", 1);
    ctx.fillStyle = "#0f172a";
    ctx.font = "12px sans-serif";
    const [x0, y0] = this.monde(0, canvas.height);
    const [x1, y1] = this.monde(canvas.width, 0);
    ctx.fillText(`x de ${n(x0)} à ${n(x1)}   y de ${n(y0)} à ${n(y1)}`, 8, canvas.height - 8);
  }

  afficher(maintenant) {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!this.donnees) return;
    this.dessiner(this, Math.max(0, maintenant - this.debut) / 1000);
    const p = this.ecran(...this.point);
    this.ctx.fillStyle = "#000";
    this.ctx.beginPath();
    this.ctx.arc(p[0], p[1], 5, 0, 2 * Math.PI);
    this.ctx.fill();
  }

  ecouter() {
    const c = this.canvas;
    let dernier = null;
    let parcouru = 0;
    let attente = null;
    const position = (e) => {
      const b = c.getBoundingClientRect();
      return [((e.clientX - b.left) * c.width) / b.width, ((e.clientY - b.top) * c.height) / b.height];
    };
    c.addEventListener("pointerdown", (e) => {
      dernier = position(e);
      parcouru = 0;
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener("pointermove", (e) => {
      if (!dernier) return;
      const p = position(e);
      const k = c.width / (2 * this.r);
      parcouru += Math.hypot(p[0] - dernier[0], p[1] - dernier[1]);
      this.cx -= (p[0] - dernier[0]) / k;
      this.cy += (p[1] - dernier[1]) / k;
      dernier = p;
      this.afficher(performance.now());
    });
    c.addEventListener("pointerup", (e) => {
      if (!dernier) return;
      dernier = null;
      if (parcouru < 4) this.point = this.monde(...position(e)).map((v) => Number(v.toFixed(2)));
      this.recharger();
    });
    c.addEventListener("pointercancel", () => { dernier = null; });
    c.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.r = Math.max(0.1, Math.min(200, this.r * Math.exp(e.deltaY * 0.001)));
      this.afficher(performance.now());
      clearTimeout(attente);
      attente = setTimeout(() => this.recharger(), 200);
    }, { passive: false });
    c.addEventListener("dblclick", () => {
      Object.assign(this, this.depart);
      this.recharger();
    });
  }
}

function fleches(plan, liste, couleur) {
  const normes = liste.map(([, , u, v]) => Math.hypot(u, v)).filter(Number.isFinite);
  const max = Math.max(...normes, 1e-12);
  const pas = plan.canvas.width / 16;
  for (const [x, y, u, v] of liste) {
    const norme = Math.hypot(u, v);
    if (!Number.isFinite(norme) || norme < 1e-9) continue;
    const longueur = pas * (0.25 + 0.75 * Math.sqrt(norme / max));
    const p = plan.ecran(x, y);
    fleche(plan.ctx, p, [p[0] + (longueur * u) / norme, p[1] - (longueur * v) / norme], couleur, 1.5);
  }
}

// Lignes de niveau f = c (marching squares)
function niveau(plan, xs, ys, z, c, couleur, epaisseur) {
  const segments = [];
  for (let j = 0; j < ys.length - 1; j++) {
    for (let i = 0; i < xs.length - 1; i++) {
      const coins = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      const v = coins.map(([p, q]) => z[q][p]);
      if (!v.every(Number.isFinite)) continue;
      const points = [];
      for (let s = 0; s < 4; s++) {
        const t = (s + 1) % 4;
        if ((v[s] < c) === (v[t] < c)) continue;
        const k = (c - v[s]) / (v[t] - v[s]);
        const [a, b] = [coins[s], coins[t]];
        points.push(plan.ecran(xs[a[0]] + k * (xs[b[0]] - xs[a[0]]), ys[a[1]] + k * (ys[b[1]] - ys[a[1]])));
      }
      for (let s = 0; s + 1 < points.length; s += 2) segments.push([points[s], points[s + 1]]);
    }
  }
  for (const s of segments) ligne(plan.ctx, s, couleur, epaisseur);
}

const planGradient = () => new Plan("planGrad", {
  charger: (p) => evaluateur.planGradient(formule, p.cx, p.cy, p.r),
  placer: (p) => {
    const info = evaluateur.gradientEn(formule, ...p.point, p.r);
    const [z, gx, gy] = info;
    $("infoGrad").textContent =
      `Point (${p.point.join(" ; ")})   f = ${n(z)}\n` +
      `grad f = (∂f/∂x ; ∂f/∂y) = (${n(gx)} ; ${n(gy)})\n` +
      `||grad f|| = ${n(Math.hypot(gx, gy))} : pente maximale en ce point`;
    return info;
  },
  dessiner: (p, t) => {
    const [xs, ys, z, liste] = p.donnees;
    const [ici, gx, gy, chemin] = p.info;
    const tri = z.flat().filter(Number.isFinite).sort((a, b) => a - b);
    const bas = tri[Math.floor(0.02 * (tri.length - 1))];
    const haut = tri[Math.floor(0.98 * (tri.length - 1))];
    p.fond(xs, ys, z, (v) =>
      `hsl(${240 * (1 - Math.max(0, Math.min(1, (v - bas) / (haut - bas || 1))))}, 70%, 72%)`);
    for (let k = 1; k < 10; k++) niveau(p, xs, ys, z, bas + (k * (haut - bas)) / 10, "#ffffff", 1);
    if (Number.isFinite(ici)) niveau(p, xs, ys, z, ici, "#0f172a", 2);
    p.axes();
    fleches(p, liste, "#334155");

    // Chemin de plus forte montée et bille qui le parcourt
    const points = chemin.map(([x, y]) => p.ecran(x, y));
    ligne(p.ctx, points, "#7c3aed", 3);
    const bille = points[Math.floor((t * 30) % points.length)];
    p.ctx.fillStyle = "#7c3aed";
    p.ctx.beginPath();
    p.ctx.arc(bille[0], bille[1], 7, 0, 2 * Math.PI);
    p.ctx.fill();

    const norme = Math.hypot(gx, gy);
    if (Number.isFinite(norme) && norme > 1e-9) {
      const o = p.ecran(...p.point);
      fleche(p.ctx, o, [o[0] + (80 * gx) / norme, o[1] - (80 * gy) / norme], "#000", 4);
    }
  },
});

let plan = null;

function animer(maintenant) {
  // n'anime le plan que s'il est visible à l'écran
  const b = plan.canvas.getBoundingClientRect();
  if (b.width && b.bottom > 0 && b.top < window.innerHeight) plan.afficher(maintenant);
  requestAnimationFrame(animer);
}

export function illustrer(ev, expr) {
  evaluateur = ev;
  formule = expr;
  const premier = !plan;
  plan ??= planGradient();
  plan.recharger();
  if (premier) requestAnimationFrame(animer);
}

export { Plan, fleche, ligne, niveau };
