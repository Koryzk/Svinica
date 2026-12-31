export async function creerEvaluateur() {
  const pyodide = await loadPyodide();
  for (const nom of ["evaluateur.py", "etude.py", "differentiabilite.py", "champs.py", "notions.py", "jacobienne.py", "tangent.py", "jacobien.py", "second.py", "theoremes.py"]) {
    const reponse = await fetch(new URL("../python/" + nom, import.meta.url));
    if (!reponse.ok) throw new Error(nom + " introuvable");
    pyodide.runPython(await reponse.text());
  }

  function appeler(nom, ...args) {
    const fonction = pyodide.globals.get(nom);
    try {
      const resultat = fonction(...args);
      const valeurs = resultat.toJs();
      resultat.destroy();
      return valeurs;
    } finally {
      fonction.destroy();
    }
  }

  return {
    courbe: (expr, borne) => appeler("courbe", expr, borne),
    surface: (expr, n, borne) => appeler("surface", expr, n, borne),
    parametrage: (expr, x, y, borne) => appeler("parametrage", expr, x, y, borne),
    surfacesDerivees: (expr, n, borne) => appeler("surfaces_derivees", expr, n, borne),
    differentiabilite: (expr, x, y, h1, h2, borne) => appeler("differentiabilite", expr, x, y, h1, h2, borne),
    planGradient: (expr, cx, cy, r) => appeler("plan_gradient", expr, cx, cy, r),
    gradientEn: (expr, x, y, r) => appeler("gradient_en", expr, x, y, r),
    jacobienFond: (f, r) => appeler("jacobien_fond", f, r),
    jacobienEn: (f, x, y, h) => appeler("jacobien_en", f, x, y, h),
    carte: (f, r) => appeler("carte", f, r),
    critiques: (f, r) => appeler("critiques", f, r),
    lagrange: (f, g, r) => appeler("lagrange", f, g, r),
    surContrainte: (f, g, x, y) => appeler("sur_contrainte", f, g, x, y),
    compact: (f, r) => appeler("compact", f, r),
    double: (...v) => appeler("double", ...v),
    triple: (...v) => appeler("triple", ...v),
    carteErreur: (...v) => appeler("carte_erreur", ...v),
    tangentEn: (...v) => appeler("tangent_en", ...v),
    carteJacobien: (...v) => appeler("carte_jacobien", ...v),
    jacobienGraphe: (...v) => appeler("jacobien_graphe", ...v),
    carteHessienne: (...v) => appeler("carte_hessienne", ...v),
    schwarz: (...v) => appeler("schwarz", ...v),
    hessienne: (...v) => appeler("hessienne", ...v),
    taylor: (...v) => appeler("taylor", ...v),
    segment: (...v) => appeler("segment", ...v),
    carteComposee: (...v) => appeler("carte_composee", ...v),
    chaine: (...v) => appeler("chaine", ...v),
    implicite: (...v) => appeler("implicite", ...v),
    antecedentsGrad: (...v) => appeler("antecedents_grad", ...v),
    domaine: (expr) => appeler("domaine", expr),
    point: (expr, a, b, borne) => appeler("point", expr, a, b, borne),
  };
}
