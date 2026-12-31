# Gradient. Chargé après evaluateur.py et etude.py.
import math

def _fonction(expr):
    code = compiler(expr, ("x", "y"))
    return lambda x, y: evaluer(code, x=x, y=y)

def _derivees(f, x, y):
    return derivee(lambda u: f(u, y), x), derivee(lambda v: f(x, v), y)

def _grille(cx, cy, r, n):
    return echantillons(cx - r, cx + r, n), echantillons(cy - r, cy + r, n)

def plan_gradient(expr, cx, cy, r):
    f = _fonction(expr)
    xs, ys = _grille(cx, cy, r, 81)
    z = [[f(x, y) for x in xs] for y in ys]
    ax, ay = _grille(cx, cy, r * 0.92, 13)
    fleches = [(x, y, *_derivees(f, x, y)) for y in ay for x in ax]
    return xs, ys, z, fleches

def gradient_en(expr, x, y, r):
    """f, gradient et chemin de plus forte montée à partir de (x, y)."""
    f = _fonction(expr)
    z = f(x, y)
    gx, gy = _derivees(f, x, y)
    chemin, px, py, pz = [(x, y)], x, y, z
    pas = r / 60
    for _ in range(300):
        dx, dy = _derivees(f, px, py)
        norme = math.hypot(dx, dy)
        if not (math.isfinite(norme) and norme > 1e-6):
            break
        nx, ny = px + pas * dx / norme, py + pas * dy / norme
        nz = f(nx, ny)
        if not nz > pz:  # sommet atteint : on affine le pas
            pas /= 2
            if pas < r / 2000:
                break
            continue
        px, py, pz = nx, ny, nz
        chemin.append((px, py))
    return z, gx, gy, chemin
