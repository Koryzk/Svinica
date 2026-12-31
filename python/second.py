# Ordre 2 : Schwarz, hessienne, Taylor-Young, convexité. Chargé après evaluateur.py.
import math

def _f2(expr):
    code = compiler(expr, ("x", "y"))
    return lambda x, y: evaluer(code, x=x, y=y)

def _d(f, x, y, h=1e-4):
    """gx, gy, fxx, fxy, fyy par différences centrées."""
    z, e, o, n, s = f(x, y), f(x + h, y), f(x - h, y), f(x, y + h), f(x, y - h)
    xy = (f(x + h, y + h) - f(x + h, y - h) - f(x - h, y + h) + f(x - h, y - h)) / (4 * h * h)
    return (e - o) / (2 * h), (n - s) / (2 * h), (e - 2 * z + o) / h**2, xy, (n - 2 * z + s) / h**2

def carte_hessienne(expr, cx, cy, r):
    f = _f2(expr)
    xs, ys = echantillons(cx - r, cx + r, 61), echantillons(cy - r, cy + r, 61)
    def genre(x, y):
        bas, haut = _propres(*_d(f, x, y)[2:])
        if not math.isfinite(bas + haut):
            return math.nan
        return 1 if bas >= -1e-5 else -1 if haut <= 1e-5 else 0
    return xs, ys, [[f(x, y) for x in xs] for y in ys], [[genre(x, y) for x in xs] for y in ys]

def schwarz(expr, a, b):
    f, h, k = _f2(expr), 1e-6, 1e-3
    fx = lambda x, y: (f(x + h, y) - f(x - h, y)) / (2 * h)
    fy = lambda x, y: (f(x, y + h) - f(x, y - h)) / (2 * h)
    ts = echantillons(-0.5, 0.5, 101)
    d = _d(f, a, b)
    return (ts, [fx(a, b + t) for t in ts], [fy(a + t, b) for t in ts], fx(a, b), fy(a, b),
            (fx(a, b + k) - fx(a, b - k)) / (2 * k), (fy(a + k, b) - fy(a - k, b)) / (2 * k), d[2], d[4])

def hessienne(expr, a, b, critique):
    f = _f2(expr)
    if critique:  # Newton sur le gradient
        for _ in range(40):
            gx, gy, p, q, s = _d(f, a, b)
            det = p * s - q * q
            if not abs(det) > 1e-9:
                break
            a, b = a - (s * gx - q * gy) / det, b - (p * gy - q * gx) / det
    gx, gy, p, q, s = _d(f, a, b)
    if not all(math.isfinite(v) for v in _derivees(f, a, b)):
        gx = gy = math.nan
    bas, haut = _propres(p, q, s)
    angles = echantillons(0, math.pi, 91)
    courbure = [p * math.cos(t)**2 + 2 * q * math.sin(t) * math.cos(t) + s * math.sin(t)**2 for t in angles]
    return a, b, gx, gy, p, q, s, bas, haut, angles, courbure, _lisse(f, a, b) and _concluant(f, a, b)

def taylor(expr, a, b, angle, w):
    f = _f2(expr)
    z = f(a, b)
    gx, gy, p, q, s = _d(f, a, b)
    P1 = lambda u, v: z + gx * u + gy * v
    P2 = lambda u, v: P1(u, v) + (p * u * u + 2 * q * u * v + s * v * v) / 2
    c, si = math.cos(angle), math.sin(angle)
    ts = echantillons(-w, w, 101)
    coupe = [[g(t * c, t * si) for t in ts] for g in (lambda u, v: f(a + u, b + v), P1, P2)]
    erreurs = []
    for r in (0.5, 0.1, 0.02):
        hs = [(r * math.cos(k * math.pi / 18), r * math.sin(k * math.pi / 18)) for k in range(36)]
        erreurs.append((r, max(abs(f(a + u, b + v) - P1(u, v)) for u, v in hs) / r,
                        max(abs(f(a + u, b + v) - P2(u, v)) for u, v in hs) / r**2))
    g = echantillons(-w, w, 23)
    grilles = [[[h(u, v) for u in g] for v in g] for h in (lambda u, v: f(a + u, b + v) - z,
               lambda u, v: P1(u, v) - z, lambda u, v: P2(u, v) - z)]
    return z, gx, gy, p, q, s, ts, coupe, erreurs, g, grilles, _lisse(f, a, b)

def segment(expr, ax, ay, bx, by):
    f = _f2(expr)
    fa, fb = f(ax, ay), f(bx, by)
    gx, gy = _d(f, ax, ay)[:2]
    ts = echantillons(0, 1, 101)
    pts = [(ax + t * (bx - ax), ay + t * (by - ay)) for t in ts]
    return (ts, [f(*p) for p in pts], [(1 - t) * fa + t * fb for t in ts],
            [fa + t * (gx * (bx - ax) + gy * (by - ay)) for t in ts],
            min((_propres(*_d(f, *p)[2:])[0] for p in pts), key=lambda v: v if v == v else -math.inf))
