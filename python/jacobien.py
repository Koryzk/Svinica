# Jacobienne de F = (u, v, w) : R² -> R³ (w constante : cas plan, n = p = 2).
# Chargé après evaluateur.py et etude.py.
import math

def _application(eu, ev, ew):
    codes = [compiler(e, ("x", "y")) for e in (eu, ev, ew)]
    plat = not {"x", "y"} & set(codes[2].co_names)
    return lambda x, y: tuple(evaluer(c, x=x, y=y) for c in codes), plat

def _jacobienne(F, x, y):
    """(du/dx, du/dy, dv/dx, dv/dy, dw/dx, dw/dy)"""
    return tuple(d for i in (0, 1, 2) for d in (
        derivee(lambda s: F(s, y)[i], x), derivee(lambda s: F(x, s)[i], y)))

def _croix(p, q):
    return (p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0])

def _facteur(J, plat):
    """det J (signé) dans le plan, sinon facteur d'aire ||dF/dx ^ dF/dy||."""
    a, b, c, d = J[:4]
    if plat:
        v = a * d - b * c
    else:
        v = math.hypot(*_croix(J[0::2], J[1::2]))
    return 0.0 if abs(v) <= 1e-6 * (abs(a * d) + abs(b * c) + 1e-3) else v

def carte_jacobien(eu, ev, ew, cx, cy, r):
    F, plat = _application(eu, ev, ew)
    xs, ys = echantillons(cx - r, cx + r, 51), echantillons(cy - r, cy + r, 51)
    det = [[_facteur(_jacobienne(F, x, y), plat) for x in xs] for y in ys]
    tx, ty = echantillons(cx - r, cx + r, 81), echantillons(cy - r, cy + r, 81)
    lignes = [(0, [F(x, t) for t in ty]) for x in echantillons(cx - r, cx + r, 11)]
    lignes += [(1, [F(t, y) for t in tx]) for y in echantillons(cy - r, cy + r, 11)]
    return xs, ys, det, lignes

def jacobien_graphe(eu, ev, ew, a, b, h):
    F, _ = _application(eu, ev, ew)
    plat = False  # F(x, y) = (x, y, f) : toujours 3 × 2, même si f est constante
    F0 = F(a, b)
    if not all(map(math.isfinite, F0)):
        return False, "F n'est pas définie en a."
    J = _jacobienne(F, a, b)
    if not all(map(math.isfinite, J)):
        return False, "Une dérivée partielle n'existe pas en a."

    def carre(s):
        k = [i * s / 40 for i in range(40)]
        return ([(a + t, b) for t in k] + [(a + s, b + t) for t in k]
                + [(a + s - t, b + s) for t in k] + [(a, b + s - t) for t in k])

    def ecart(x, y):
        return tuple(p - q for p, q in zip(F(x, y), F0))

    def aire(s):  # aire de l'image / aire du carré
        if plat:
            P = [ecart(x, y) for x, y in carre(s)]
            return sum(p[0] * q[1] - p[1] * q[0] for p, q in zip(P, P[1:] + P[:1])) / 2 / s**2
        n = 16
        G = [[ecart(a + i * s / n, b + j * s / n) for i in range(n + 1)] for j in range(n + 1)]
        total = 0
        for j in range(n):
            for i in range(n):
                p, q, r, t = G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j + 1][i]
                for m, o in ((q, r), (r, t)):
                    total += math.hypot(*_croix([x - y for x, y in zip(m, p)],
                                                [x - y for x, y in zip(o, p)])) / 2
        return total / s**2

    def erreur(s):
        e = []
        for k in range(36):
            h1, h2 = s * math.cos(k * math.pi / 18), s * math.sin(k * math.pi / 18)
            d = ecart(a + h1, b + h2)
            e.append(math.hypot(*(d[i] - J[2 * i] * h1 - J[2 * i + 1] * h2 for i in range(3))) / s)
        return max(e)

    bord = carre(h)
    tableau = [(s, aire(s), erreur(s)) for s in (h, h / 10, h / 100, h / 1000)]
    ks = [k * h / 3 for k in range(-3, 7)]
    t = echantillons(-h, 2 * h, 41)
    voisines = [(0, [F(a + k, b + s) for s in t]) for k in ks]
    voisines += [(1, [F(a + s, b + k) for s in t]) for k in ks]
    return True, F0, J, _facteur(J, plat), bord, [F(x, y) for x, y in bord], tableau, voisines, plat
