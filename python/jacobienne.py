# Jacobienne de F = grad f : R² -> R² (c'est la hessienne de f). Chargé après notions.py.
import math

def jacobien_fond(expr, r):
    f = _fonction(expr)
    xs = echantillons(-r, r, 41)
    def det(x, y):
        a, b, c = _d(f, x, y)[2:]
        return a * c - b * b
    return xs, [[det(x, y) for x in xs] for y in xs]

def jacobien_en(expr, x, y, h):
    """grad f(a), sa jacobienne et l'image d'un quadrillage de côté h centré en a."""
    f = _fonction(expr)
    F = lambda u, v: _d(f, u, v, 1e-5)[:2]
    if all(map(math.isfinite, _derivees(f, x, y))) and _lisse(f, x, y):
        a, b, c = _d(f, x, y)[2:]
    else:
        a = b = c = math.nan
    pas = echantillons(-h / 2, h / 2, 5)
    fin = echantillons(-h / 2, h / 2, 33)
    lignes = [[F(x + s, y + t) for s in fin] for t in pas]
    lignes += [[F(x + s, y + t) for t in fin] for s in pas]
    return F(x, y), (a, b, b, c), lignes
