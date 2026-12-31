// Lecture des textes d'aide. Lancer depuis la racine :  node --test tests/test_latex.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lireJSON } from "../javascript/latex.js";

const lire = (formule) => lireJSON(`{"a": "avant ${formule} après"}`).a;

test("LaTeX écrit avec un seul antislash", () => {
  assert.equal(lire(String.raw`$\frac{a}{b} \nabla f$`), String.raw`avant $\frac{a}{b} \nabla f$ après`);
});

test("LaTeX écrit avec des antislashs doublés", () => {
  assert.equal(lire(String.raw`$$\\sqrt{x}$$`), String.raw`avant $$\sqrt{x}$$ après`);
});

test("les deux fichiers de textes sont lisibles et complets", () => {
  for (const nom of ["a_quoi_ca_sert", "comment_lire"]) {
    const { bouton, textes } = lireJSON(readFileSync(new URL(`../textes/${nom}.json`, import.meta.url), "utf8"));
    for (const entree of [bouton, ...Object.values(textes)]) {
      assert.ok(entree.fr && entree.en, `${nom} : texte manquant`);
    }
  }
});
