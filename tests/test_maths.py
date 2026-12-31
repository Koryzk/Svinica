"""Tests des calculs, sur des cas dont la réponse exacte est connue.

Lancer depuis la racine du projet :  python -m unittest discover tests
"""
import math
import re
import unittest
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent


def charger():
    """Charge les fichiers Python comme le fait le site : même ordre, même espace de noms."""
    js = (RACINE / "javascript" / "evaluateur.js").read_text(encoding="utf-8")
    liste = re.search(r"for \(const nom of \[(.*?)\]\)", js).group(1)
    espace = {}
    for nom in re.findall(r'"(\w+\.py)"', liste):
        source = (RACINE / "python" / nom).read_text(encoding="utf-8")
        exec(compile(source, nom, "exec"), espace)
    return espace


g = charger()


def evalue(formule, x=0.0, y=0.0):
    return g["evaluer"](g["compiler"](formule, ("x", "y")), x=x, y=y)


class Formules(unittest.TestCase):
    def test_ecritures_acceptees(self):
        cas = [("x^2 + y", 2, 1, 5), ("x**2 - y**2", 3, 2, 5), ("sqrt(x**2+y**2)", 3, 4, 5),
               ("log(x, 2)", 8, 0, 3), ("x % 3 + x // 3", 7, 0, 3), ("-abs(x) + pi - pi", -2, 0, -2),
               ("x*y/(x**2+y**2) if x or y else 0", 0, 0, 0), ("  x + y ", 1, 2, 3)]
        for formule, x, y, attendu in cas:
            with self.subTest(formule=formule):
                self.assertAlmostEqual(evalue(formule, x, y), attendu)

    def test_ecritures_refusees(self):
        for formule in ["(lambda: ().__class__)()", "().__class__", "x.real", "[x for x in (1,)]",
                        "(1, 2)[0]", "'a' * 3", "__import__('os')", "open('f')", "x(1)",
                        "log(x, base=2)", "z + 1", "x := 2", "x if x in (1,) else 0"]:
            with self.subTest(formule=formule):
                with self.assertRaises((ValueError, SyntaxError)):
                    g["compiler"](formule, ("x", "y"))

    def test_non_defini(self):
        for formule in ["1/x", "sqrt(x - 1)", "log(x)", "(x-1)**0.5", "10**10**10"]:
            with self.subTest(formule=formule):
                self.assertTrue(math.isnan(evalue(formule)))


class Derivees(unittest.TestCase):
    def derivees(self, formule, x, y):
        return g["_derivees"](g["_fonction"](formule), x, y)

    def test_valeurs_exactes(self):
        for formule, x, y, fx, fy in [("x**2*y", 2, 3, 12, 4), ("sin(x)*cos(y)", 0, 0, 1, 0),
                                      ("1000*(x**2+y**2)", 0, 0, 0, 0), ("exp(x*y)", 1, 0, 0, 1)]:
            with self.subTest(formule=formule):
                a, b = self.derivees(formule, x, y)
                self.assertAlmostEqual(a, fx, places=4)
                self.assertAlmostEqual(b, fy, places=4)

    def test_points_anguleux(self):
        for formule in ["abs(x)", "0.0001*abs(x)", "sqrt(x**2+y**2)"]:
            with self.subTest(formule=formule):
                self.assertTrue(math.isnan(self.derivees(formule, 0, 0)[0]))


class Differentiabilite(unittest.TestCase):
    def verdict(self, formule):
        resultat = g["differentiabilite"](formule, "0", "0", 1, 0.5, 0)
        return resultat[8] if resultat[0] else resultat[1]

    def test_differentiable(self):
        for formule in ["x**2+y**2", "1000*(x**2+y**2)",
                        "x*y*(x**2-y**2)/(x**2+y**2) if x or y else 0"]:
            with self.subTest(formule=formule):
                self.assertIn("semble différentiable", self.verdict(formule))

    def test_non_differentiable(self):
        for formule in ["abs(x*y)**0.5", "x**3*y/(x**6+y**2) if x or y else 0"]:
            with self.subTest(formule=formule):
                self.assertIn("ne semble pas différentiable", self.verdict(formule))


class Extrema(unittest.TestCase):
    def natures(self, formule):
        return {ligne[7] for ligne in g["critiques"](formule, 3)}

    def test_nature(self):
        for formule, nature in [("x**2+y**2", "minimum local"), ("-x**2-y**2", "maximum local"),
                                ("x**2-y**2", "point col"), ("1e-5*(x**2+y**2)", "minimum local")]:
            with self.subTest(formule=formule):
                self.assertEqual(self.natures(formule), {nature})

    def test_cas_degeneres(self):
        for formule in ["x**3+y**2", "x**4+y**4", "(x-0.1)**2"]:
            with self.subTest(formule=formule):
                self.assertEqual(self.natures(formule), {"test non concluant (det H ≈ 0)"})

    def test_lagrange(self):
        points = g["lagrange"]("x+y", "x**2+y**2-4", 3)[1]
        self.assertEqual(len(points), 2)
        self.assertAlmostEqual(points[0][2], -2 * math.sqrt(2), places=5)
        self.assertAlmostEqual(points[1][2], 2 * math.sqrt(2), places=5)

    def test_compact(self):
        resultat = g["compact"]("x**2-y**2", 2)
        self.assertTrue(resultat[3])
        self.assertEqual([p[2] for p in resultat[2]], [-4, 4])
        self.assertFalse(g["compact"]("1/(x-0.005)", 2)[3])


class Integrales(unittest.TestCase):
    def test_double(self):
        resultat = g["double"]("x*y**2", 0, 2, 0, 3, 1)
        self.assertAlmostEqual(resultat[2], 18)
        self.assertAlmostEqual(resultat[3], 18)
        self.assertTrue(resultat[7])

    def test_triple(self):
        resultat = g["triple"]("x*y", "f + z", 0, 1, 0, 1, 0, 2)
        self.assertAlmostEqual(resultat[2], 2.5)
        self.assertTrue(resultat[3])

    def test_divergente_signalee(self):
        self.assertFalse(g["double"]("1/(x-0.1)", -2, 2, -2, 2, 0)[7])


class Jacobienne(unittest.TestCase):
    def test_facteur_d_aire(self):
        resultat = g["jacobien_graphe"]("x", "y", "x**2+y**2", 1, 1, 0.1)
        self.assertAlmostEqual(resultat[3], 3, places=5)


if __name__ == "__main__":
    unittest.main()
