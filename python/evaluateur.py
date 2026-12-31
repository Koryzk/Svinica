import ast
import math

NOMS = ("sin", "cos", "tan", "asin", "acos", "atan", "exp",
        "log", "log10", "sqrt", "fabs", "pi", "e")
ENV = {nom: getattr(math, nom) for nom in NOMS}
ENV["abs"] = abs

# Seules ces écritures sont acceptées dans une formule : tout le reste
# (attributs, lambda, listes, indices, texte...) est refusé.
OPERATIONS = (ast.Expression, ast.BinOp, ast.UnaryOp, ast.BoolOp, ast.Compare, ast.IfExp, ast.Load,
              ast.Add, ast.Sub, ast.Mult, ast.Div, ast.FloorDiv, ast.Mod, ast.Pow,
              ast.UAdd, ast.USub, ast.Not, ast.And, ast.Or,
              ast.Eq, ast.NotEq, ast.Lt, ast.LtE, ast.Gt, ast.GtE)

def _verifier(noeud, variables):
    if isinstance(noeud, ast.Name):
        if noeud.id not in variables and noeud.id not in ENV:
            raise ValueError(f"Symbole non autorisé : {noeud.id}")
    elif isinstance(noeud, ast.Constant):
        if type(noeud.value) not in (int, float):
            raise ValueError("Écriture non autorisée dans la formule")
        # en flottant, 10**10**10 déborde tout de suite au lieu de bloquer le navigateur
        noeud.value = float(noeud.value)
    elif isinstance(noeud, ast.Call):
        if not (isinstance(noeud.func, ast.Name) and noeud.func.id in ENV) or noeud.keywords:
            raise ValueError("Écriture non autorisée dans la formule")
    elif not isinstance(noeud, OPERATIONS):
        raise ValueError("Écriture non autorisée dans la formule")
    for enfant in ast.iter_child_nodes(noeud):
        _verifier(enfant, variables)

def compiler(expr, variables):
    arbre = ast.parse(expr.replace("^", "**").strip(), mode="eval")
    _verifier(arbre, variables)
    return compile(arbre, "<f>", "eval")

def evaluer(code, **valeurs):
    try:
        v = float(eval(code, {"__builtins__": {}}, {**ENV, **valeurs}))
        return v if math.isfinite(v) else math.nan
    except (ZeroDivisionError, ValueError, OverflowError, TypeError):
        # TypeError : puissance à résultat complexe, ex. (-1)**0.5
        return math.nan

def echantillons(debut, fin, n):
    return [debut + i * (fin - debut) / (n - 1) for i in range(n)]

def courbe(expr, borne=10):
    code = compiler(expr, ("x",))
    xs = echantillons(-borne, borne, 801)
    return xs, [evaluer(code, x=x) for x in xs]

def maillage(expr, n, borne=5):
    """Grille resserrée autour des points non définis, pour dessiner des fentes fines."""
    code = compiler(expr, ("x", "y"))
    # nombre impair de points : 0 en fait toujours partie (les axes sont testés)
    base = echantillons(-borne, borne, n | 1)
    zs = [[evaluer(code, x=x, y=y) for x in base] for y in base]

    def affiner(lignes):
        ts = set(base)
        for t, valeurs in zip(base, lignes):
            if any(math.isnan(v) for v in valeurs):
                ts.update(u for u in (t - 0.02, t + 0.02) if -borne <= u <= borne)
        return sorted(ts)

    xs = affiner(list(zip(*zs)))
    ys = affiner(zs)
    return xs, ys, [[evaluer(code, x=x, y=y) for x in xs] for y in ys]

def surface(expr, n, borne=8):
    return maillage(expr, n, borne)  # données du graphe principal
