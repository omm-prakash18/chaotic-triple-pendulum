/**
 * Canvas renderer. Physics works in metres; the renderer fits the full reach of the
 * pendulum into the canvas and draws crisp lines on high-DPI screens.
 */
const Renderer = {
    canvas: null,
    ctx: null,
    dpr: 1,
    width: 0,   // CSS pixels
    height: 0,  // CSS pixels
    trails: [], // one array of {x, y} (metres) per pendulum
    maxTrail: 400,
    showTrail: true,
    view: { cx: 0, cy: 0, scale: 100 },

    init(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.resize();
    },

    /** Match the backing store to CSS size × devicePixelRatio (fixes blurry lines on HiDPI). */
    resize() {
        const rect = this.canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 3);
        const w = Math.max(1, Math.round(rect.width));
        const h = Math.max(1, Math.round(rect.height));
        if (w === this.width && h === this.height && dpr === this.dpr) return;
        this.width = w;
        this.height = h;
        this.dpr = dpr;
        this.canvas.width = Math.round(w * dpr);
        this.canvas.height = Math.round(h * dpr);
    },

    /** Fit pivot ± total length into the canvas, leaving room for the HUD and transport bar. */
    computeView(params) {
        const total = params.l1 + params.l2 + params.l3;
        const narrow = this.width < 600;
        const padTop = narrow ? 24 : 30;
        const padBottom = narrow ? 64 : 76; // transport bar
        const usableH = Math.max(50, this.height - padTop - padBottom);
        const radius = Math.max(20, Math.min(this.width / 2 - 16, usableH / 2));
        this.view.scale = radius / (total * 1.04);
        this.view.cx = this.width / 2;
        this.view.cy = padTop + usableH / 2;
        return this.view;
    },

    toScreen(x, y) {
        return { x: this.view.cx + x * this.view.scale, y: this.view.cy + y * this.view.scale };
    },

    toWorld(px, py) {
        return { x: (px - this.view.cx) / this.view.scale, y: (py - this.view.cy) / this.view.scale };
    },

    bobRadius(m) {
        return Math.max(5, Math.min(20, 5 + 6 * Math.cbrt(m)));
    },

    syncTrails(count) {
        while (this.trails.length < count) this.trails.push([]);
        this.trails.length = count;
    },

    recordTrail(sim) {
        this.syncTrails(sim.pendulums.length);
        sim.pendulums.forEach((p, i) => {
            const pos = Physics.positions(p.state, sim.params);
            const t = this.trails[i];
            t.push({ x: pos.x3, y: pos.y3 });
            if (t.length > this.maxTrail) t.splice(0, t.length - this.maxTrail);
        });
    },

    clearTrail() {
        this.trails.forEach(t => (t.length = 0));
    },

    setMaxTrail(n) {
        this.maxTrail = n;
        this.trails.forEach(t => { if (t.length > n) t.splice(0, t.length - n); });
    },

    draw(sim, hover) {
        const ctx = this.ctx;
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.clearRect(0, 0, this.width, this.height);
        this.computeView(sim.params);

        const multi = sim.pendulums.length > 1;

        // Reach circle (subtle guide)
        const total = sim.params.l1 + sim.params.l2 + sim.params.l3;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.10)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.arc(this.view.cx, this.view.cy, total * this.view.scale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        if (this.showTrail) {
            sim.pendulums.forEach((p, i) => this.drawTrail(this.trails[i] || [], p.color));
        }

        // Draw back-to-front so pendulum 0 is on top
        for (let i = sim.pendulums.length - 1; i >= 0; i--) {
            this.drawPendulum(sim.pendulums[i], sim.params, multi, hover && hover.pendulum === i ? hover.bob : -1);
        }

        // Pivot
        ctx.fillStyle = '#e6e9ef';
        ctx.beginPath();
        ctx.arc(this.view.cx, this.view.cy, 4, 0, Math.PI * 2);
        ctx.fill();
    },

    /** Trail drawn in alpha buckets: ~16 strokes per frame instead of one per segment. */
    drawTrail(trail, color) {
        const n = trail.length;
        if (n < 2) return;
        const ctx = this.ctx;
        const buckets = 16;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = color;
        for (let b = 0; b < buckets; b++) {
            const start = Math.floor((b * (n - 1)) / buckets);
            const end = Math.floor(((b + 1) * (n - 1)) / buckets);
            if (end <= start) continue;
            ctx.globalAlpha = ((b + 1) / buckets) * 0.9;
            ctx.beginPath();
            let p = this.toScreen(trail[start].x, trail[start].y);
            ctx.moveTo(p.x, p.y);
            for (let i = start + 1; i <= end; i++) {
                p = this.toScreen(trail[i].x, trail[i].y);
                ctx.lineTo(p.x, p.y);
            }
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
    },

    drawPendulum(pend, params, multi, hoverBob) {
        const ctx = this.ctx;
        const pos = Physics.positions(pend.state, params);
        const pts = [
            { x: this.view.cx, y: this.view.cy },
            this.toScreen(pos.x1, pos.y1),
            this.toScreen(pos.x2, pos.y2),
            this.toScreen(pos.x3, pos.y3)
        ];

        ctx.strokeStyle = multi ? pend.color : '#94a3b8';
        ctx.globalAlpha = multi ? 0.75 : 1;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
        ctx.globalAlpha = 1;

        const bobColors = multi ? [pend.color, pend.color, pend.color] : ['#f472b6', '#facc15', '#38bdf8'];
        const masses = [params.m1, params.m2, params.m3];
        for (let i = 0; i < 3; i++) {
            const r = this.bobRadius(masses[i]);
            const pt = pts[i + 1];
            ctx.shadowBlur = 12;
            ctx.shadowColor = bobColors[i];
            ctx.fillStyle = bobColors[i];
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            if (hoverBob === i || pend.dragging) {
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, r + 4, 0, Math.PI * 2);
                ctx.stroke();
            }
        }
    },

    /** Returns {pendulum, bob} nearest to the pointer (CSS px) within a touch-friendly radius. */
    hitTest(sim, px, py, slop = 22) {
        let best = null;
        let bestD = Infinity;
        sim.pendulums.forEach((pend, pi) => {
            const pos = Physics.positions(pend.state, sim.params);
            const bobs = [[pos.x1, pos.y1, sim.params.m1], [pos.x2, pos.y2, sim.params.m2], [pos.x3, pos.y3, sim.params.m3]];
            bobs.forEach(([x, y, m], bi) => {
                const s = this.toScreen(x, y);
                const d = Math.hypot(s.x - px, s.y - py);
                if (d < this.bobRadius(m) + slop && d < bestD) {
                    bestD = d;
                    best = { pendulum: pi, bob: bi };
                }
            });
        });
        return best;
    }
};
