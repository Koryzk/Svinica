// En-tête : les lignes de niveau de la fonction saisie, tracées en fond
let dernier = null; // [xs, z]

const RAYON = 12; // demi-largeur du carré échantillonné

function tracer() {
  const canvas = document.getElementById("niveaux");
  const { clientWidth: l, clientHeight: h } = canvas;
  if (!dernier || !l) return;
  const k = window.devicePixelRatio || 1;
  canvas.width = l * k;
  canvas.height = h * k;
  const ctx = canvas.getContext("2d");
  ctx.scale(k, k);
  const [xs, z] = dernier;
  const valeurs = z.flat().filter(Number.isFinite).sort((a, b) => a - b);
  if (!valeurs.length) return;
  const bas = valeurs[Math.floor(0.02 * (valeurs.length - 1))];
  const haut = valeurs[Math.floor(0.98 * (valeurs.length - 1))];
  const echelle = l / (1.4 * RAYON);
  // l'origine est placée à droite, à l'écart du titre
  const ecran = (x, y) => [l * 0.66 + x * echelle, h / 2 - y * echelle];

  ctx.lineWidth = 1;
  for (let n = 1; n < 9; n++) {
    const c = bas + (n * (haut - bas)) / 9;
    ctx.strokeStyle = `rgba(150, 180, 255, ${n % 3 ? 0.2 : 0.38})`;
    ctx.beginPath();
    for (let j = 0; j < xs.length - 1; j++) {
      for (let i = 0; i < xs.length - 1; i++) {
        const coins = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
        const v = coins.map(([p, q]) => z[q][p]);
        if (!v.every(Number.isFinite)) continue;
        const points = [];
        for (let s = 0; s < 4; s++) {
          const t = (s + 1) % 4;
          if ((v[s] < c) === (v[t] < c)) continue;
          const r = (c - v[s]) / (v[t] - v[s]);
          const [a, b] = [coins[s], coins[t]];
          points.push(ecran(xs[a[0]] + r * (xs[b[0]] - xs[a[0]]), xs[a[1]] + r * (xs[b[1]] - xs[a[1]])));
        }
        for (let s = 0; s + 1 < points.length; s += 2) {
          ctx.moveTo(...points[s]);
          ctx.lineTo(...points[s + 1]);
        }
      }
    }
    ctx.stroke();
  }
}

export function dessinerNiveaux(evaluateur, expr) {
  try {
    dernier = evaluateur.carte(expr, RAYON);
    tracer();
  } catch { /* décor seulement : l'erreur est déjà affichée sous la formule */ }
}

window.addEventListener("resize", tracer);
