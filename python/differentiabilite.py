# Différentiabilité en a = (x, y). Chargé après evaluateur.py et etude.py.
import math

def differentiabilite(expr, texte_x, texte_y, h1, h2, borne=0):
    code = compiler(expr, ("x", "y"))
    cx = compiler(texte_x, ("t",))
    cy = compiler(texte_y, ("t",))
    if "t" in cx.co_names + cy.co_names:
        return (False, "Choisissez des nombres pour x et y (pas t).")
    a, b = evaluer(cx), evaluer(cy)
    f = lambda x, y: evaluer(code, x=x, y=y)
    fa = f(a, b)
    if not math.isfinite(fa):
        return (False, "f n'est pas définie en a : la question de la différentiabilité ne se pose pas.")
    dx = derivee(lambda x: f(x, b), a)
    dy = derivee(lambda y: f(a, y), b)
    if not (math.isfinite(dx) and math.isfinite(dy)):
        return (False, "Une dérivée partielle n'existe pas en a : f n'est pas différentiable en a.")

    def reste(u, v):
        return f(a + u, b + v) - fa - dx * u - dy * v

    # max de |reste| / ||h|| sur 72 directions et sur des courbes h2 = ±h1^k (et symétriques),
    # pour ||h|| de plus en plus petit : les droites seules ne suffisent pas
    tableau, trou = [], False
    for r in (1e-1, 1e-2, 1e-3, 1e-4):
        hs = [(r * math.cos(k * math.pi / 36), r * math.sin(k * math.pi / 36)) for k in range(72)]
        for k in (2, 3):
            for s, t in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
                hs += [(s * r, t * r**k), (s * r**k, t * r)]
        q = [abs(reste(u, v)) / math.hypot(u, v) for u, v in hs]
        trou = trou or any(math.isnan(v) for v in q)
        tableau.append((r, max((v for v in q if math.isfinite(v)), default=math.nan)))
    debut, avant, fin = tableau[-3][1], tableau[-2][1], tableau[-1][1]
    seuil = 1e-2 * (1 + math.hypot(dx, dy))
    if trou:
        verdict = "f n'est pas définie tout autour de a : impossible de conclure."
    elif fin < 1e-6 or (fin < 0.5 * avant and avant < 0.5 * debut):
        verdict = "Le quotient tend vers 0 : f semble différentiable en a (test numérique)."
    elif fin > seuil and fin > 0.99 * avant and avant > 0.99 * debut:
        verdict = "Le quotient ne tend pas vers 0 : f ne semble pas différentiable en a."
    else:
        verdict = "Indécis : le test numérique ne permet pas de conclure."

    if borne:  # même échelle que le graphe principal : x et y de -borne à borne
        us = [x - a for x in echantillons(-borne, borne, 51)]
        vs = [y - b for y in echantillons(-borne, borne, 51)]
    else:      # zoom local, de demi-largeur proportionnelle à h
        w = 1.3 * max(abs(h1), abs(h2))
        us = vs = echantillons(-w, w, 31)
    ecarts = [[f(a + u, b + v) - fa for u in us] for v in vs]
    fah = f(a + h1, b + h2)
    return (True, a, b, fa, dx, dy, fah, tableau, verdict, us, vs, ecarts)
