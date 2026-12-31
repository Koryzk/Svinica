# Optimisation et intégrales. Chargé après champs.py.
import math

def _d(f, x, y, h=1e-4):
    """Gradient et hessienne par différences centrées."""
    c, xp, xm, yp, ym = f(x, y), f(x+h, y), f(x-h, y), f(x, y+h), f(x, y-h)
    xy = (f(x+h, y+h) - f(x+h, y-h) - f(x-h, y+h) + f(x-h, y-h)) / (4*h*h)
    return (xp-xm)/(2*h), (yp-ym)/(2*h), (xp-2*c+xm)/(h*h), xy, (yp-2*c+ym)/(h*h)

def _newton(F, x, y):
    for _ in range(30):
        u, v = F(x, y)
        if not (math.isfinite(u) and math.isfinite(v)):
            return None
        h = 1e-4
        a, c = ((p - m) / (2*h) for p, m in zip(F(x+h, y), F(x-h, y)))
        b, d = ((p - m) / (2*h) for p, m in zip(F(x, y+h), F(x, y-h)))
        residu, pente = max(abs(u), abs(v)), max(map(abs, (a, b, c, d)))
        if residu < 1e-6 and (residu == 0 and pente == 0 or residu < 1e-4 * pente):
            return x, y
        det = a*d - b*c
        if not math.isfinite(det):
            return None
        if abs(det) > 1e-8 * pente**2:
            x, y = x - (d*u - b*v)/det, y - (a*v - c*u)/det
        else:  # matrice de rang 1 : pas des moindres carrés
            n2 = a*a + b*b + c*c + d*d
            if not n2 > 0:
                return None
            x, y = x - (a*u + c*v)/n2, y - (b*u + d*v)/n2
    return None

def _lisse(f, x, y):
    """False si le gradient n'est pas dérivable en (x, y) : f n'y est pas C²."""
    G = lambda x, y: _d(f, x, y, 1e-5)[:2]
    h, g0 = 1e-3, G(x, y)
    for u, v in ((h, 0), (0, h)):
        for i in (0, 1):
            droite = (G(x+u, y+v)[i] - g0[i]) / h
            gauche = (g0[i] - G(x-u, y-v)[i]) / h
            if not abs(droite - gauche) <= 2e-2 * (1 + abs(droite + gauche)):
                return False
    return True

def _stationnaires(f, r):
    """Points où les dérivées partielles existent ET sont nulles (les pointes sont écartées)."""
    return [p for p in _solutions(lambda x, y: _d(f, x, y)[:2], r)
            if all(abs(v) < 1e-3 for v in _derivees(f, *p))]

def _solutions(F, r):
    trouves = []
    for x0 in echantillons(-r, r, 13):
        for y0 in echantillons(-r, r, 13):
            p = _newton(F, x0, y0)
            if p and max(map(abs, p)) <= r and all(math.dist(p, q) > 0.05 for q in trouves):
                trouves.append(p)
    return trouves[:30]

def _propres(a, b, c):
    m, d = (a + c) / 2, math.hypot((a - c) / 2, b)
    return m - d, m + d

def _concluant(f, x, y, delta=0.01):
    """False si une valeur propre peut s'annuler près du point (cas dégénéré, ex. x**3 + y**2)."""
    centre = _propres(*_d(f, x, y)[2:])
    echelle = max(map(abs, centre))
    if not min(map(abs, centre)) > 1e-2 * echelle:
        return False
    return all(abs(v - c) <= 0.9 * abs(c)
               for u, w in ((delta, 0), (-delta, 0), (0, delta), (0, -delta))
               for v, c in zip(_propres(*_d(f, x + u, y + w)[2:]), centre))

def _singulier(expr, points):
    """True si un dénominateur s'annule ou change de signe sur les points (x, y)."""
    for texte, _ in conditions(expr):
        if not texte.endswith(" ≠ 0"):
            continue
        code = compiler(texte[:-len(" ≠ 0")], ("x", "y"))
        v = [t for t in (evaluer(code, x=x, y=y) for x, y in points) if math.isfinite(t)]
        if v and min(v) <= 0 <= max(v):
            return True
    return False

def _affiner(f, p, r, pas, signe):
    """Recherche locale d'un minimum (signe = 1) ou d'un maximum (signe = -1) dans le carré."""
    x, y, z = p
    while pas > 1e-7:
        for u, v in ((pas, 0), (-pas, 0), (0, pas), (0, -pas), (pas, pas), (-pas, -pas), (pas, -pas), (-pas, pas)):
            nx, ny = max(-r, min(r, x + u)), max(-r, min(r, y + v))
            nz = f(nx, ny)
            if signe * nz < signe * z - 1e-12:
                x, y, z = nx, ny, nz
                break
        else:
            pas /= 2
    return x, y, z

def carte(expr, r):
    f = _fonction(expr)
    xs = echantillons(-r, r, 61)
    return xs, [[f(x, y) for x in xs] for y in xs]

def critiques(expr, r):
    f = _fonction(expr)
    res = []
    for x, y in _stationnaires(f, r):
        _, _, a, b, c = _d(f, x, y)
        det = a*c - b*b
        echelle = max(abs(a), abs(b), abs(c))
        nature = ("f non C² : test inapplicable" if not _lisse(f, x, y)
                  else "test non concluant (det H ≈ 0)" if not (echelle > 0 and _concluant(f, x, y)) else "point col" if det < 0
                  else "minimum local" if a > 0 else "maximum local")
        t = 0.5 * math.atan2(2*b, a - c)  # directions propres de la hessienne
        coupes = [[f(x + s*math.cos(u), y + s*math.sin(u)) for s in echantillons(-1, 1, 81)]
                  for u in (t, t + math.pi/2)]
        res.append((x, y, f(x, y), a, b, c, det, nature, coupes))
    return res

def lagrange(expr, contrainte, r):
    f, g = _fonction(expr), _fonction(contrainte)
    def F(x, y):
        fx, fy = _derivees(f, x, y)
        gx, gy = _derivees(g, x, y)
        return g(x, y), fx*gy - fy*gx
    res = []
    for x, y in _solutions(F, r):
        fx, fy = _derivees(f, x, y)
        gx, gy = _derivees(g, x, y)
        n2 = gx*gx + gy*gy
        if n2 > 1e-10:
            res.append((x, y, f(x, y), (fx*gx + fy*gy) / n2))
    xs = echantillons(-r, r, 61)
    return [[g(x, y) for x in xs] for y in xs], res

def sur_contrainte(expr, contrainte, x, y):
    """Ramène (x, y) sur g = 0 et donne les deux gradients."""
    f, g = _fonction(expr), _fonction(contrainte)
    for _ in range(30):
        gx, gy = _derivees(g, x, y)
        n2 = gx*gx + gy*gy
        if not n2 > 1e-12:
            break
        k = g(x, y) / n2
        x, y = x - k*gx, y - k*gy
    return x, y, f(x, y), _derivees(f, x, y), _derivees(g, x, y), g(x, y)

def compact(expr, r):
    f = _fonction(expr)
    ts = echantillons(-r, r, 201)
    # bord parcouru dans le sens direct à partir de (-r, -r)
    bord = ([(t, -r) for t in ts] + [(r, t) for t in ts]
            + [(-t, r) for t in ts] + [(-r, -t) for t in ts])
    interieur = [p for p in _stationnaires(f, r) if max(map(abs, p)) < r]
    # quadrillage de tout le carré : attrape aussi les points non dérivables
    g = echantillons(-r, r, 201)
    grille = [(x, y, f(x, y)) for y in g for x in g]
    defini = all(math.isfinite(p[2]) for p in grille) and not _singulier(expr, [p[:2] for p in grille])
    extremes = [_affiner(f, choisir(grille, key=lambda p: p[2]), r, r / 100, signe)
                for choisir, signe in ((min, 1), (max, -1))] if defini else []
    return ([(x, y, f(x, y)) for x, y in interieur], [(x, y, f(x, y)) for x, y in bord],
            extremes, defini)

def _simpson(g, a, b, n=40):
    h = (b - a) / n
    return h/3 * sum((1 if i in (0, n) else 4 if i % 2 else 2) * g(a + i*h) for i in range(n+1))

def double(expr, a, b, c, d, y0):
    f = _fonction(expr)
    A = lambda y: _simpson(lambda x: f(x, y), a, b)
    B = lambda x: _simpson(lambda y: f(x, y), c, d)
    ys = echantillons(c, d, 81)
    xs = echantillons(a, b, 81)
    I = _simpson(A, c, d)
    fin = _simpson(lambda y: _simpson(lambda x: f(x, y), a, b, 80), c, d, 80)
    grille = [(x, y) for x in echantillons(a, b, 101) for y in echantillons(c, d, 101)]
    fiable = math.isfinite(I) and abs(I - fin) <= 1e-3 * (1 + abs(fin)) and not _singulier(expr, grille)
    return ys, [A(y) for y in ys], I, _simpson(B, a, b), A(y0), xs, [f(x, y0) for x in xs], fiable

def triple(expr, texte, a, b, c, d, e, g):
    f = _fonction(expr)
    code = compiler(texte, ("x", "y", "z", "f"))
    B = lambda z: _simpson(lambda y: _simpson(lambda x: evaluer(code, x=x, y=y, z=z, f=f(x, y)), a, b, 16), c, d, 16)
    zs = echantillons(e, g, 41)
    valeurs = [B(z) for z in zs]
    h = (g - e) / 40
    total = h/3 * sum((1 if i in (0, 40) else 4 if i % 2 else 2) * v for i, v in enumerate(valeurs))
    grossier = _simpson(lambda z: _simpson(lambda y: _simpson(
        lambda x: evaluer(code, x=x, y=y, z=z, f=f(x, y)), a, b, 8), c, d, 8), e, g, 10)
    grille = [(x, y) for x in echantillons(a, b, 101) for y in echantillons(c, d, 101)]
    fiable = math.isfinite(total) and abs(total - grossier) <= 1e-2 * (1 + abs(total)) and not _singulier(expr, grille)
    return zs, valeurs, total, fiable
