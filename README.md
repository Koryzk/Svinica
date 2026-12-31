# Svinica — exploring multivariable functions

A website to **explore** multivariable differential and integral calculus: type a function
`f(x, y)` and the graphs and computations update. The interface is available in French and English.

![Screenshot of the website](docs/apercu.png)

## About

I am a student and this is a personal project. It is not necessarily finished and it may contain
mistakes, both in the computations and in the explanations, so read it critically. If you want to
take it further, feel free to use it as a starting point, within the terms of the
[license](LICENSE).

## What you can see

- graph of f, domain, partial derivatives;
- differentiability, gradient, tangent plane, Jacobian;
- Schwarz's theorem, Hessian, Taylor–Young, convexity;
- chain rule, implicit functions, local inversion;
- critical points, constrained extrema (Lagrange), extrema on a square;
- double and triple integrals.

## Running the website

You need a small local server (double-clicking `index.html` is not enough):

```sh
python -m http.server
```

Then open <http://localhost:8000>. The Python computations run in the browser thanks to Pyodide.
Pyodide, KaTeX and the fonts are downloaded, so an internet connection is required.

## Writing a formula

The syntax is Python's, and `^` is also accepted for powers.

| Element | Notation |
|---|---|
| Operations | `+  -  *  /  **  ^  %  //` |
| Functions | `sin cos tan asin acos atan exp log log10 sqrt abs fabs` |
| Constants | `pi`, `e` |
| Piecewise definition | `x*y/(x**2+y**2) if x or y else 0` |

Multiplication must always be written: `2*x`, not `2x`. Any other notation is rejected.

## Editing the help texts

The "Why it matters" and "How to read the graph" buttons read:

- `textes/a_quoi_ca_sert.json`
- `textes/comment_lire.json`

Each entry has a French (`fr`) and an English (`en`) text. The English texts are currently shorter
than the French ones.

LaTeX is supported: `$ … $` inside a sentence, `$$ … $$` centred on its own line. Inside a formula,
the website accepts both `\frac` and `\\frac`.

## Project layout

```
index.html      page
style.css       appearance
javascript/     interface and graphs
python/         computations
textes/         help texts
tests/          tests
```

## Tests

```sh
python -m unittest discover tests    # computations and formula input
node --test tests/test_latex.mjs     # help texts (Node 22 or later)
```

## Limitations

Everything is computed **numerically**: the verdicts are clues, not proofs. Check borderline cases
by hand.

- Differentiability is tested along directions and a few curves; cases such as `abs(x*y)**0.51`
  remain "undecided".
- A barely differentiable function, such as `abs(x)**1.1` at 0, may be reported as not
  differentiable.
- Critical points are searched for in [-3, 3]² only.
- Constrained extrema at points where the function is not differentiable are not detected.
- On a square, a pole without a sign change, such as `1/(x-0.005)**2`, may go unnoticed.

## Use of AI

An artificial intelligence (Claude, by Anthropic and Gemini, by Google) was used to help develop this project, in
particular for the interface redesign, checking and fixing the computations, the help texts, the
tests and this README.

## License

This project is distributed under the [GNU GPL version 3](LICENSE).
