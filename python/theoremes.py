# Règle de la chaîne, fonctions implicites, inversion locale. Chargé après etude.py.
import math

def _th(expr, noms=("x", "y")):
    code = compiler(expr, noms)
    return lambda s, t: evaluer(code, **{noms[0]: s, noms[1]: t})

def _grad(f, x, y):
    return derivee(lambda s: f(s, y), x), derivee(lambda s: f(x, s), y)

def carte_composee(ef, ex, ey, cx, cy, r):
    f, X, Y = _th(ef), _th(ex, ("u", "v")), _th(ey, ("u", "v"))
    us, vs = echantillons(cx - r, cx + r, 71), echantillons(cy - r, cy + r, 71)
    return us, vs, [[f(X(u, v), Y(u, v)) for u in us] for v in vs]

def chaine(ef, ex, ey, u, v):
    f, X, Y = _th(ef), _th(ex, ("u", "v")), _th(ey, ("u", "v"))
    x, y = X(u, v), Y(u, v)
    fx, fy = _grad(f, x, y)
    (xu, xv), (yu, yv) = _grad(X, u, v), _grad(Y, u, v)
    s = echantillons(-1, 1, 81)
    return (x, y, f(x, y), fx, fy, xu, xv, yu, yv,
            [(X(u + t, v), Y(u + t, v)) for t in s], [(X(u, v + t), Y(u, v + t)) for t in s])

def implicite(expr, a, b, r):
    F = _th(expr)
    for _ in range(60):  # projection du clic sur la courbe F = 0
        z, (p, q) = F(a, b), _grad(F, a, b)
        n2 = p * p + q * q
        if not n2 > 1e-14:
            break
        a, b = a - z * p / n2, b - z * q / n2
    p, q = _grad(F, a, b)
    if not abs(F(a, b)) < 1e-6:
        return False, "Aucun point de la courbe trouvé près du clic."
    branche = [(a, b)]
    if abs(q) > 1e-3 * math.hypot(p, q) and math.hypot(p, q) > 1e-4:
        for sens in (-1, 1):
            x, y = a, b
            for _ in range(200):
                x += sens * r / 200
                t = y
                for _ in range(20):
                    d = _grad(F, x, t)[1]
                    if not abs(d) > 1e-9:
                        break
                    t -= F(x, t) / d
                if not (abs(F(x, t)) < 1e-6 and abs(t - y) < r / 25 and _grad(F, x, t)[1] * q > 0):
                    break
                y = t
                branche.insert(0 if sens < 0 else len(branche), (x, y))
    return True, a, b, p, q, branche

def antecedents_grad(expr, a, b, r):
    """Inversion locale pour F = grad f, dont la jacobienne est la hessienne."""
    f = _th(expr)
    G = lambda x, y: _d(f, x, y, 1e-5)[:2]
    cu, cv = G(a, b)
    trouves = [(a, b)]
    for sx in echantillons(-r, r, 9):
        for sy in echantillons(-r, r, 9):
            x, y = a + sx, b + sy
            for _ in range(25):
                e, g = G(x, y)
                e, g = e - cu, g - cv
                p, q, t = _d(f, x, y)[2:]
                d = p * t - q * q
                if not abs(d) > 1e-10:
                    break
                x, y = x - (t * e - q * g) / d, y - (p * g - q * e) / d
            u, v = G(x, y)
            if (abs(u - cu) + abs(v - cv) < 1e-6 and abs(x - a) <= r and abs(y - b) <= r
                    and len(trouves) < 30 and all(math.hypot(x - i, y - j) > 1e-2 for i, j in trouves)):
                trouves.append((x, y))
    p, q, t = _d(f, a, b)[2:] if _lisse(f, a, b) else (math.nan,) * 3
    bord = [(a + 0.3 * math.cos(k * math.pi / 40), b + 0.3 * math.sin(k * math.pi / 40)) for k in range(81)]
    det = p * t - q * q
    if abs(det) <= 1e-4 * max(abs(p), abs(q), abs(t), 1e-6) ** 2:
        det = 0.0
    return cu, cv, det, trouves, bord, [G(x, y) for x, y in bord]
