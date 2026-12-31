export class GraphPlotter {
    constructor(canvas, readoutEl = null) {
        this.canvas = canvas;
        this.ctx = canvas.getContext("2d");
        this.readoutEl = readoutEl;

        this.mode = "2d";
        this.data2d = null;
        this.data3d = null;

        this.view2d = { xMin: -10, xMax: 10, yMin: -6, yMax: 6 }; // For the moment a lock camera for don't have issue 
        this.view3d = { yaw: -0.7, pitch: 0.55, zoom: 1.0 };

        this.dragging = false;
        this.lastMouse = { x: 0, y: 0 };
        this.hoverPos = null;
        this.renderMode = "solid" // wireframe or solid
        this.zClampPercentile = 0.05;

        this._bindEvents();
    }

    // Méthod

    set2D(xs, ys, label = "f(x)") {
        this.mode = "2d";
        this.data2d = { xs, ys, label };

        const validYs = ys.filter((v) => Number.isFinite(v));
        if (xs.length >= 2 && validYs.length >= 2) {
            // près d'un pôle, on cadre sans les valeurs extrêmes
            const tri = [...validYs].sort((a, b) => a - b);
            const last = tri.length - 1, k = Math.floor(tri.length * 0.02);
            const spiky = tri[last] - tri[0] > 5 * (tri[last - k] - tri[k]);
            let yMin = spiky ? tri[k] : tri[0]
            let yMax = spiky ? tri[last - k] : tri[last]
            if (yMin == yMax) {
                yMin -= 1; yMax += 1;
            }
            const yPad = (yMax - yMin) * 0.1;
            this.view2d = {
                xMin: xs[0],
                xMax: xs[xs.length - 1],
                yMin: yMin - yPad,
                yMax: yMax + yPad,
            }
        }
        this.render();
    }

    set3D(xs, ys, zs, label = "f(x, y)") {
        this.mode = "3d";
        this.data3d = { xs, ys, zs, label };
        this.render();
    }

    resetView() {
        if (this.mode === "2d" && this.data2d) {
            this.set2D(this.data2d.xs, this.data2d.ys, this.data2d.label);
        } else {
            this.view3d = { yaw: -0.7, pitch: 0.55, zoom: 1.0 };
            this.render();
        }
    }

    setRenderMode(mode) {
        if (mode === "wireframe" || mode === "solid") {
            this.renderMode = mode;
            this.render();
        }
    }

    toggleRenderMode() {
        this.setRenderMode(this.renderMode === "wireframe" ? "solid" : "wireframe");
        return this.renderMode;
    }

    render() {
        if (this.mode === "2d") {
            this._render2D();
        } else {
            this._render3D();
        }
    }

    // Event for mouses

    _bindEvents() {
        this.canvas.style.cursor = "grab";

        this.canvas.addEventListener("mousedown", (e) => {
            this.dragging = true;
            this.lastMouse = { x: (e.offsetX * this.canvas.width / this.canvas.clientWidth), y: (e.offsetY * this.canvas.height / this.canvas.clientHeight) };
            this.canvas.style.cursor = "grabbing";
        });

        window.addEventListener("mouseup", () => {
            this.dragging = false;
            this.canvas.style.cursor = "grab";
        });

        // Make by IA beacause is not important logique math
        this.canvas.addEventListener("mousemove", (e) => {
            const dx = (e.offsetX * this.canvas.width / this.canvas.clientWidth) - this.lastMouse.x;
            const dy = (e.offsetY * this.canvas.height / this.canvas.clientHeight) - this.lastMouse.y;
            this.lastMouse = { x: (e.offsetX * this.canvas.width / this.canvas.clientWidth), y: (e.offsetY * this.canvas.height / this.canvas.clientHeight) };
            this.hoverPos = { x: (e.offsetX * this.canvas.width / this.canvas.clientWidth), y: (e.offsetY * this.canvas.height / this.canvas.clientHeight) };

            if (this.dragging) {
                if (this.mode === "2d") {
                    const { xMin, xMax, yMin, yMax } = this.view2d;
                    const worldDx = (dx / this.canvas.width) * (xMax - xMin);
                    const worldDy = (dy / this.canvas.height) * (yMax - yMin);
                    this.view2d.xMin -= worldDx;
                    this.view2d.xMax -= worldDx;
                    this.view2d.yMin += worldDy;
                    this.view2d.yMax += worldDy;
                } else {
                    this.view3d.yaw += dx * 0.01;
                    this.view3d.pitch = Math.max(-1.45, Math.min(1.45, this.view3d.pitch + dy * 0.01));
                }
            }
            this._updateReadout((e.offsetX * this.canvas.width / this.canvas.clientWidth), (e.offsetY * this.canvas.height / this.canvas.clientHeight));
            this.render();
        });

        this.canvas.addEventListener("mouseleave", () => {
            this.hoverPos = null;
            this.render();
        });

        // Make by IA beacause is not important logique math
        this.canvas.addEventListener(
            "wheel",
            (e) => {
              e.preventDefault();
              const factor = e.deltaY > 0 ? 1.12 : 0.89;
            
              if (this.mode === "2d") {
                const v = this.view2d;
                const mx = v.xMin + ((e.offsetX * this.canvas.width / this.canvas.clientWidth) / this.canvas.width) * (v.xMax - v.xMin);
                const my = v.yMax - ((e.offsetY * this.canvas.height / this.canvas.clientHeight) / this.canvas.height) * (v.yMax - v.yMin);
                v.xMin = mx + (v.xMin - mx) * factor;
                v.xMax = mx + (v.xMax - mx) * factor;
                v.yMin = my + (v.yMin - my) * factor;
                v.yMax = my + (v.yMax - my) * factor;
              } else {
                this.view3d.zoom = Math.max(0.35, Math.min(3.5, this.view3d.zoom / factor));
              }
          
              this.render();
            },
            { passive: false }
        );
    }

    // Make by IA beacause is not important logique math
    _updateReadout(px, py) {
        if (!this.readoutEl) return;

        if (this.mode === "2d") {
          const v = this.view2d;
          const x = v.xMin + (px / this.canvas.width) * (v.xMax - v.xMin);
          const y = v.yMax - (py / this.canvas.height) * (v.yMax - v.yMin);
          this.readoutEl.textContent = `x = ${x.toFixed(3)} | y = ${y.toFixed(3)}`;
        } else if (this.data3d) {
          this.readoutEl.textContent = `Mode 3D (glisser pour tourner, molette pour zoomer) — ${this.data3d.label}`;
        }
    }

    // Render 2D
    
    _render2D() {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;
        const v = this.view2d;

        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);

        const toX = (x) => ((x - v.xMin) / (v.xMax - v.xMin)) * w;
        const toY = (y) => h - ((y - v.yMin) / (v.yMax - v.yMin)) * h;

        const xStep = this._niceStep((v.xMax - v.xMin) / 10);
        const yStep = this._niceStep((v.yMax - v.yMin) / 8);

        ctx.strokeStyle = "#eceff3";
        ctx.lineWidth = 1;
        ctx.beginPath();

        for (let x = Math.ceil(v.xMin / xStep) * xStep; x <= v.xMax; x += xStep) {
            const px = toX(x);
            ctx.moveTo(px, 0);
            ctx.lineTo(px, h);
        }

        for (let y = Math.ceil(v.yMin / yStep) * yStep; y <= v.yMax; y += yStep) {
            const py = toY(y);
            ctx.moveTo(0, py);
            ctx.lineTo(w, py);
        }

        ctx.stroke();

        // Axes : X : 0 and Y : 0
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 1.5;
        ctx.beginPath();

        if (v.xMin <= 0 && 0 <= v.xMax) {
            const x0 = toX(0);
            ctx.moveTo(x0, 0);
            ctx.lineTo(x0, h);
        }

        if (v.yMin <= 0 && 0 <= v.yMax) {
            const y0 = toY(0);
            ctx.moveTo(0, y0);
            ctx.lineTo(w, y0);
        }
        ctx.stroke();

        ctx.fillStyle = "#475569";
        ctx.font = "11px system-ui, sans-serif";
        const xAxisY = Math.max(14, Math.min(h - 6, toY(0) + 14));
        const yAxisX = Math.max(6, Math.min(w - 40, toX(0) + 6));

        for (let x = Math.ceil(v.xMin / xStep) * xStep; x <= v.xMax; x += xStep) {
            if (Math.abs(x) < xStep * 1e-6) continue;
            ctx.fillText(this._fmt(x), toX(x) + 3, xAxisY);
        }

        for (let y = Math.ceil(v.yMin / yStep) * yStep; y <= v.yMax; y += yStep) {
            if (Math.abs(y) < yStep * 1e-6) continue;
            ctx.fillText(this._fmt(y), yAxisX, toY(y) - 3);
        }

        if (this.data2d) {
            const { xs, ys } = this.data2d;
            ctx.strokeStyle = "#2563eb";
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            let drawing = false;

            for (let i = 0; i < xs.length; i++) {
                const x = xs[i];
                const y = ys[i];

            // pas de trait à travers une asymptote ou un saut
            if (drawing && this._isJump((k) => ys[k], i - 1, ys.length)) drawing = false;

            if (!Number.isFinite(x) || !Number.isFinite(y)) {
                drawing = false;
                continue;
            }

            const px = toX(x);
            const py = toY(y);

            if (!drawing) {
                ctx.moveTo(px, py);
                drawing = true;
            } else {
                ctx.lineTo(px, py);
            }

        }
        ctx.stroke();
        }

        if (this.hoverPos && !this.dragging) {
            ctx.strokeStyle = "rgba(37, 99, 235, 0.35)";
            ctx.setLineDash([4, 4]);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(this.hoverPos.x, 0);
            ctx.lineTo(this.hoverPos.x, h);
            ctx.moveTo(0, this.hoverPos.y);
            ctx.lineTo(w, this.hoverPos.y);
            ctx.stroke();
            ctx.setLineDash([]);
        }
    }

    // Render 3D

    _normalize3(v) {
        const len = Math.hypot(v.x, v.y, v.z) || 1;
        return { x: v.x / len, y: v.y / len, z: v.z / len };
    }

    _render3D() {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(0, 0, w, h);

        if (!this.data3d) return;

        const { xs, ys, zs } = this.data3d;
        const nx = xs.length;
        const ny = ys.length;

        if (nx < 2 || ny < 2) return;

        const xMin = Math.min(...xs), xMax = Math.max(...xs);
        const yMin = Math.min(...ys), yMax = Math.max(...ys);

        const allZs = [];
        for (let i = 0; i < ny; i++) {
            for (let j = 0; j < nx; j++) {
                const z = zs[i][j];
                if (Number.isFinite(z)) allZs.push(z);
            }
        }
        if (allZs.length < 2) return;
        allZs.sort((a, b) => a - b);

        const isSolid = this.renderMode === "solid";
        const pct = this.zClampPercentile ?? 0.05;
        const k = Math.floor(allZs.length * pct);
        const last = allZs.length - 1;
        // On ne coupe que s'il y a de vrais pics
        const spiky = allZs[last] - allZs[0] > 3 * (allZs[last - k] - allZs[k]);
        let zMin = spiky ? allZs[k] : allZs[0];
        let zMax = spiky ? allZs[last - k] : allZs[last];
        if (!Number.isFinite(zMin) || !Number.isFinite(zMax) || zMin === zMax) {
            zMin = -1;
            zMax = 1;
        }

        const clampZ = (z) => Math.max(zMin, Math.min(zMax, z));
        const norm = (val, min, max) => ((val - min) / (max - min)) * 2 - 1;
        const { yaw, pitch, zoom } = this.view3d;
        const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
        const cosP = Math.cos(pitch), sinP = Math.sin(pitch);
        const scale = Math.min(w, h) * 0.29 * zoom;

        const project = (xn, yn, zn) => {
            const rx = xn * cosY - yn * sinY;
            const ry = xn * sinY + yn * cosY;
            const rz = zn * 0.6;

            const py = ry * cosP - rz * sinP;
            const pz = ry * sinP + rz * cosP;

            const dist = 3.8;
            const persp = dist / (dist + py);
            return {
                x: w / 2 + rx * scale * persp,
                y: h * 0.43 - pz * scale * persp,
            };
        };

        const drawAxis = (p0, p1, color, label) => {
            const a = project(...p0);
            const b = project(...p1);
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
            ctx.fillStyle = color;
            ctx.font = "12px system-ui, sans-serif";
            ctx.fillText(label, b.x + 4, b.y + 4);
        };
        drawAxis([-1, -1, -1], [1.15, -1, -1], "#f87171", `X [${xMin.toFixed(1)}, ${xMax.toFixed(1)}]`);
        drawAxis([-1, -1, -1], [-1, 1.15, -1], "#4ade80", `Y [${yMin.toFixed(1)}, ${yMax.toFixed(1)}]`);
        drawAxis([-1, -1, -1], [-1, -1, 1.15], "#60a5fa", `Z [${zMin.toFixed(1)}, ${zMax.toFixed(1)}]${spiky ? " (tronqué)" : ""}`);
        const jumpX = (i, j) => this._isJump((k) => zs[i][k], j, nx);
        const jumpY = (i, j) => this._isJump((k) => zs[k][j], i, ny);

        if (!isSolid) {
            ctx.lineWidth = 1;
            const drawSegment = (i1, j1, i2, j2) => {
                const z1 = clampZ(zs[i1][j1]), z2 = clampZ(zs[i2][j2]);
                if (!Number.isFinite(z1) || !Number.isFinite(z2)) return;
                const t = (norm((z1 + z2) / 2, zMin, zMax) + 1) / 2;
                const hue = 220 - t * 200;
                const p1 = project(norm(xs[j1], xMin, xMax), norm(ys[i1], yMin, yMax), norm(z1, zMin, zMax));
                const p2 = project(norm(xs[j2], xMin, xMax), norm(ys[i2], yMin, yMax), norm(z2, zMin, zMax));
                ctx.strokeStyle = `hsl(${hue}, 85%, 60%)`;
                ctx.beginPath();
                ctx.moveTo(p1.x, p1.y);
                ctx.lineTo(p2.x, p2.y);
                ctx.stroke();
            };

            for (let i = 0; i < ny; i++) {
                for (let j = 0; j < nx - 1; j++) {
                    if (!jumpX(i, j)) drawSegment(i, j, i, j + 1);
                }
            }
            for (let j = 0; j < nx; j++) {
                for (let i = 0; i < ny - 1; i++) {
                    if (!jumpY(i, j)) drawSegment(i, j, i + 1, j);
                }
            }
            return;
        }

        const lightDir = this._normalize3({ x: -0.45, y: -0.55, z: 0.7 });
        const quads = [];
        const rotDepth = (p) => {
            const rx = p.x * cosY - p.y * sinY;
            const ry = p.x * sinY + p.y * cosY;
            const py = ry * cosP - p.z * 0.6 * sinP;
            const dist = 3.8;
            return dist + py; // plus petit = plus proche de la caméra
        };

        for (let i = 0; i < ny - 1; i++) {
            for (let j = 0; j < nx - 1; j++) {
                const z00 = zs[i][j], z10 = zs[i][j + 1], z11 = zs[i + 1][j + 1], z01 = zs[i + 1][j];
                
                if (![z00, z10, z11, z01].every(Number.isFinite)) continue;
                if (jumpX(i, j) || jumpX(i + 1, j) || jumpY(i, j) || jumpY(i, j + 1)) continue;

                const p00 = { x: norm(xs[j], xMin, xMax), y: norm(ys[i], yMin, yMax), z: norm(clampZ(z00), zMin, zMax) };
                const p10 = { x: norm(xs[j + 1], xMin, xMax), y: norm(ys[i], yMin, yMax), z: norm(clampZ(z10), zMin, zMax) };
                const p11 = { x: norm(xs[j + 1], xMin, xMax), y: norm(ys[i + 1], yMin, yMax), z: norm(clampZ(z11), zMin, zMax) };
                const p01 = { x: norm(xs[j], xMin, xMax), y: norm(ys[i + 1], yMin, yMax), z: norm(clampZ(z01), zMin, zMax) };

                const u = { x: p10.x - p00.x, y: p10.y - p00.y, z: p10.z - p00.z };
                const vVec = { x: p01.x - p00.x, y: p01.y - p00.y, z: p01.z - p00.z };
                const n = this._normalize3({
                    x: u.y * vVec.z - u.z * vVec.y,
                    y: u.z * vVec.x - u.x * vVec.z,
                    z: u.x * vVec.y - u.y * vVec.x,
                });
                const diffuse = Math.max(0.25, Math.abs(n.x * lightDir.x + n.y * lightDir.y + n.z * lightDir.z));

                const rotY = (p) => p.x * sinY + p.y * cosY;
                const depth = (rotDepth(p00) + rotDepth(p10) + rotDepth(p11) + rotDepth(p01)) / 4;

                const proj = [p00, p10, p11, p01].map((p) => project(p.x, p.y, p.z));
                const zAvg = (p00.z + p10.z + p11.z + p01.z) / 4;
                const hue = 220 - ((zAvg + 1) / 2) * 200;
                const lightness = Math.round(28 + diffuse * 38);

                quads.push({ proj, depth, hue, lightness });
            }
        }

        quads.sort((a, b) => b.depth - a.depth);

        for (const q of quads) {
            ctx.beginPath();
            ctx.moveTo(q.proj[0].x, q.proj[0].y);
            for (let kIdx = 1; kIdx < 4; kIdx++) ctx.lineTo(q.proj[kIdx].x, q.proj[kIdx].y);
            ctx.closePath();

            const color = `hsl(${q.hue}, 78%, ${q.lightness}%)`;
            ctx.fillStyle = color;
            ctx.fill();
            ctx.strokeStyle = color;
            ctx.lineWidth = 0.6;
            ctx.stroke();
        }
    }

    // Utils 
    _niceStep(raw) {
        const exp = Math.floor(Math.log10(Math.abs(raw) || 1));
        const base = Math.pow(10, exp);
        const f = raw / base;
        if (f < 1.5) return 1 * base;
        if (f < 3.5) return 2 * base;
        if (f < 7.5) return 5 * base;
        return 10 * base;
    }

    _isJump(get, k, count) {
        if (k < 1 || k + 2 >= count) return false;
        const d = get(k + 1) - get(k);
        const before = get(k) - get(k - 1);
        const after = get(k + 2) - get(k + 1);
        return d * before < 0 && d * after < 0 &&
            Math.abs(d) > Math.abs(before) && Math.abs(d) > Math.abs(after);
    }

    _fmt(n) {
        return Math.abs(n) >= 1000 || (Math.abs(n) > 0 && Math.abs(n) < 0.01)
        ? n.toExponential(1)
        : Number(n.toFixed(2)).toString();
    }
}