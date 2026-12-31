# Svinica — analyse des fonctions de plusieurs variables

Un site pour **explorer** les notions de calcul différentiel et intégral à plusieurs variables :
on saisit une fonction `f(x, y)`, et les graphes et les calculs se mettent à jour.
Interface en français et en anglais.

![Aperçu du site](docs/apercu.png)

## Ce qu'on peut y voir

- graphe de f, domaine de définition, dérivées partielles ;
- différentiabilité, gradient, plan tangent, jacobienne ;
- théorème de Schwarz, hessienne, Taylor-Young, convexité ;
- règle de la chaîne, fonctions implicites, inversion locale ;
- points critiques, extrema liés (Lagrange), extrema sur un carré ;
- intégrales doubles et triples.

## Lancer le site

Il faut un petit serveur local (ouvrir `index.html` par un double-clic ne suffit pas) :

```sh
python -m http.server
```

Puis ouvrir <http://localhost:8000>. Les calculs Python tournent dans le navigateur grâce à
Pyodide. Pyodide, KaTeX et les polices sont téléchargés : une connexion internet est nécessaire.

## Écrire une formule

La syntaxe est celle de Python, et `^` est accepté pour les puissances.

| Élément | Écritures |
|---|---|
| Opérations | `+  -  *  /  **  ^  %  //` |
| Fonctions | `sin cos tan asin acos atan exp log log10 sqrt abs fabs` |
| Constantes | `pi`, `e` |
| Définition par cas | `x*y/(x**2+y**2) if x or y else 0` |

La multiplication s'écrit toujours : `2*x`, et non `2x`. Toute autre écriture est refusée.

## Modifier les textes d'aide

Les boutons « À quoi ça sert » et « Comment lire le graphe » lisent :

- `textes/a_quoi_ca_sert.json`
- `textes/comment_lire.json`

On peut y mettre du LaTeX : `$ … $` dans la phrase, `$$ … $$` centré sur sa ligne.
Dans une formule, `\frac` et `\\frac` sont tous deux acceptés par le site.

## Organisation

```
index.html      page
style.css       apparence
javascript/     interface et graphes
python/         calculs
textes/         textes d'aide
tests/          tests
```

## Tests

```sh
python -m unittest discover tests    # calculs et saisie des formules
node --test tests/test_latex.mjs     # textes d'aide (Node 22 ou plus récent)
```

## Limites

Tout est calculé **numériquement** : les verdicts sont des indices, pas des démonstrations.
À confirmer à la main dans les cas limites.

- La différentiabilité est testée sur des directions et quelques courbes ; des cas comme
  `abs(x*y)**0.51` restent « indécis ».
- Une fonction à peine dérivable, comme `abs(x)**1.1` en 0, peut être déclarée non dérivable.
- Les points critiques sont cherchés dans [-3 ; 3]².
- Les extrema liés aux points non dérivables de la contrainte ne sont pas détectés.
- Sur un carré, un pôle sans changement de signe, comme `1/(x-0.005)**2`, peut passer inaperçu.

## Licence

Ce projet est distribué sous la licence [GNU GPL version 3](LICENSE).
