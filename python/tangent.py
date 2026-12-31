# Plan tangent et approximation linéaire. Chargé après evaluateur.py et etude.py.
import math

def tangent_en(expr, a, b, h1, h2, w):
    code = compiler(expr, ("x", "y"))
    f = lambda x, y: evaluer(code, x=x, y=y)
    f0 = f(a, b)
    dx = derivee(lambda x: f(x, b), a)
    dy = derivee(lambda y: f(a, y), b)
    if not all(map(math.isfinite, (f0, dx, dy))):
        return False, "f ou une dérivée partielle n'est pas définie en a : pas de plan tangent ici."
    tableau = []
    for k in (1, 0.1, 0.01):
        u, v = k * h1, k * h2
        exact, approche = f(a + u, b + v), f0 + dx * u + dy * v
        norme = math.hypot(u, v)
        tableau.append((norme, exact, approche, abs(exact - approche),
                        abs(exact - approche) / norme if norme else 0))
    us, vs = echantillons(a - w, a + w, 25), echantillons(b - w, b + w, 25)
    verdict = differentiabilite(expr, repr(float(a)), repr(float(b)), 1, 0)[8]
    return True, f0, dx, dy, tableau, us, vs, [[f(x, y) for x in us] for y in vs], verdict

def carte_erreur(expr, cx, cy, r):
    code = compiler(expr, ("x", "y"))
    xs, ys = echantillons(cx - r, cx + r, 71), echantillons(cy - r, cy + r, 71)
    return xs, ys, [[evaluer(code, x=x, y=y) for x in xs] for y in ys]
