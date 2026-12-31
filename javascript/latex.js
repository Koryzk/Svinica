// LaTeX dans les textes d'aide : $...$ dans la phrase, $$...$$ centré sur sa ligne

// Dans un fichier .json, « \ » doit normalement s'écrire « \\ ».
// Pour les formules, on accepte aussi le LaTeX écrit normalement : \frac, \nabla...
export function lireJSON(source) {
  const formules = /(?<!\\)(\$\$?)((?:\\.|[^"$\\])+)\1/g;
  return JSON.parse(source.replace(formules, (bloc) => {
    const simple = (bloc.match(/\\+/g) ?? []).some((suite) => suite.length % 2 === 1);
    return simple ? bloc.replace(/\\(?!")/g, "\\\\") : bloc; // sinon : déjà doublé
  }));
}

// Remplace le contenu de l'élément par le texte, formules mises en forme
export function ecrireAvecFormules(element, texte) {
  const morceaux = texte.split(/(?<!\\)(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/);
  element.replaceChildren(...morceaux.map((m, k) => {
    if (k % 2 === 0) return document.createTextNode(m.replaceAll("\\$", "$"));
    if (!window.katex) return document.createTextNode(m); // KaTeX indisponible
    const bloc = m.startsWith("$$");
    const span = document.createElement("span");
    const n = bloc ? 2 : 1;
    katex.render(m.slice(n, -n), span, { displayMode: bloc, throwOnError: false });
    return span;
  }));
}
