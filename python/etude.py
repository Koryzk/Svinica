# Domaine et dérivées partielles. Chargé après evaluateur.py.
import ast
import math

def conditions(expr):
    """Conditions de définition lues dans l'expression : (texte, type)."""
    arbre = ast.parse(expr.replace("^", "**"), mode="eval")
    resultat = []

    def variable(noeud):
        return any(isinstance(m, ast.Name) and m.id in ("x", "y") for m in ast.walk(noeud))

    def ajouter(noeud, texte, genre):
        if variable(noeud):
            c = (texte.format(ast.unparse(noeud)), genre)
            if c not in resultat:
                resultat.append(c)

    for n in ast.walk(arbre):
        if isinstance(n, ast.BinOp) and isinstance(n.op, (ast.Div, ast.FloorDiv, ast.Mod)):
            ajouter(n.right, "{} ≠ 0", "stricte")
            if not isinstance(n.op, ast.Div):
                ajouter(n, "{} : continuité à étudier à la main", "inconnue")
        elif isinstance(n, ast.BinOp) and isinstance(n.op, ast.Pow):
            if variable(n.right):
                ajouter(n, "{} : exposant variable, à étudier à la main", "inconnue")
                continue
            p = float(eval(compile(ast.Expression(n.right), "<p>", "eval"), {"__builtins__": {}}, ENV))
            if not p.is_integer():
                ajouter(n.left, "{} ≥ 0" if p > 0 else "{} > 0", "large" if p > 0 else "stricte")
            elif p < 0:
                ajouter(n.left, "{} ≠ 0", "stricte")
        elif isinstance(n, ast.Call) and isinstance(n.func, ast.Name) and n.args:
            nom, u = n.func.id, n.args[0]
            if nom == "sqrt":
                ajouter(u, "{} ≥ 0", "large")
            elif nom in ("log", "log10"):
                ajouter(u, "{} > 0", "stricte")
                if len(n.args) == 2:
                    ajouter(n.args[1], "{} > 0", "stricte")
                    ajouter(n.args[1], "{} - 1 ≠ 0", "stricte")
            elif nom in ("asin", "acos"):
                ajouter(u, "-1 ≤ {} ≤ 1", "large")
            elif nom == "tan":
                ajouter(u, "cos({}) ≠ 0", "stricte")
    return resultat

def domaine(expr):
    compiler(expr, ("x", "y"))
    return [texte for texte, _ in conditions(expr)]

def derivee(g, t):
    """g'(t) numérique ; nan si les pentes à gauche et à droite diffèrent."""
    def pentes(h):
        return (g(t + h) - g(t)) / h, (g(t) - g(t - h)) / h
    droite, gauche = pentes(1e-6)
    if not (math.isfinite(droite) and math.isfinite(gauche)):
        return math.nan
    d = (droite + gauche) / 2
    ecart = abs(droite - gauche)
    if ecart <= 1e-6 * (1 + abs(d)):
        return d
    # fonction lisse : l'écart diminue avec le pas ; point anguleux : il reste le même
    droite, gauche = pentes(1e-7)
    if abs(droite - gauche) <= 0.5 * ecart:
        return (droite + gauche) / 2
    return math.nan

def point(expr, a, b, borne):
    code = compiler(expr, ("x", "y"))
    fx = lambda x: evaluer(code, x=x, y=b)  # y fixé
    fy = lambda y: evaluer(code, x=a, y=y)  # x fixé
    ts = echantillons(-borne, borne, 801)
    return (fx(a), derivee(fx, a), derivee(fy, b),
            ts, [fx(t) for t in ts], [fy(t) for t in ts])

def parametrage(expr, texte_x, texte_y, borne):
    """x et y donnés par des nombres ou des expressions de t."""
    code = compiler(expr, ("x", "y"))
    cx = compiler(texte_x, ("t",))
    cy = compiler(texte_y, ("t",))
    if "t" not in cx.co_names + cy.co_names:
        return False, evaluer(cx), evaluer(cy)

    ts = echantillons(-borne, borne, 801)
    dfx, dfy, chemin = [], [], []
    for t in ts:
        a, b = evaluer(cx, t=t), evaluer(cy, t=t)
        dfx.append(derivee(lambda x: evaluer(code, x=x, y=b), a))
        dfy.append(derivee(lambda y: evaluer(code, x=a, y=y), b))
        chemin.append((a, b, evaluer(code, x=a, y=b)))
    return True, ts, dfx, dfy, chemin

def surfaces_derivees(expr, n, borne):
    """∂f/∂x et ∂f/∂y en chaque point de la grille (nan si non définie)."""
    xs, ys, _ = maillage(expr, n, borne)
    code = compiler(expr, ("x", "y"))
    zx = [[derivee(lambda u: evaluer(code, x=u, y=y), x) for x in xs] for y in ys]
    zy = [[derivee(lambda v: evaluer(code, x=x, y=v), y) for x in xs] for y in ys]
    return xs, ys, zx, zy
