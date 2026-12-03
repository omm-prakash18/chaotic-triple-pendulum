(function () {
    'use strict';

    const { Sim, PRESETS, DEG } = Simulation;
    const $ = (id) => document.getElementById(id);

    const canvas = $('canvas');
    const sim = new Sim();
    sim.applyPreset('chaos');
    Renderer.init(canvas);

    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ui = {
        running: !reducedMotion,
        dragging: null,      // { pendulum, bob, pointerId }
        hover: null,
        lastTime: null,
        rafId: 0,
        activePreset: 'chaos',
        readoutTimer: 0
    };

    // ------------------------------------------------------------------ loop
    function frame(now) {
        ui.rafId = requestAnimationFrame(frame);
        const dtReal = ui.lastTime === null ? 0 : (now - ui.lastTime) / 1000;
        ui.lastTime = now;

        if (ui.running && !ui.dragging) {
            sim.advance(dtReal);
            Renderer.recordTrail(sim);
        }
        Renderer.draw(sim, ui.hover);

        // Text readouts don't need 60 Hz; ~10 Hz keeps them readable and cheap.
        ui.readoutTimer += dtReal;
        if (ui.readoutTimer > 0.1 || !ui.running) {
            ui.readoutTimer = 0;
            updateReadout();
        }
    }

    function start() {
        if (!ui.rafId) {
            ui.lastTime = null;
            ui.rafId = requestAnimationFrame(frame);
        }
    }

    // Stop the loop entirely while the tab is hidden (no work in the background,
    // and no giant catch-up step when it becomes visible again).
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            cancelAnimationFrame(ui.rafId);
            ui.rafId = 0;
        } else {
            start();
        }
    });

    // ------------------------------------------------------------------ readout
    const fmt = (v, d = 2) => (Math.abs(v) < 1e-12 ? 0 : v).toFixed(d);

    function updateReadout() {
        const e = sim.energy(0);
        $('r-time').textContent = `${fmt(sim.time)} s`;
        $('r-ke').textContent = `${fmt(e.kinetic)} J`;
        $('r-pe').textContent = `${fmt(e.potential)} J`;
        $('r-total').textContent = `${fmt(e.total)} J`;

        const driftEl = $('r-drift');
        const pct = e.drift * 100;
        if (sim.params.damping > 0) {
            driftEl.textContent = `${fmt(pct, 2)}% (damped)`;
            driftEl.className = '';
        } else {
            driftEl.textContent = `${pct >= 0 ? '+' : ''}${fmt(pct, 4)}%`;
            const a = Math.abs(pct);
            driftEl.className = a < 0.01 ? 'drift-good' : a < 1 ? 'drift-warn' : 'drift-bad';
        }

        const multi = sim.pendulums.length > 1;
        $('r-div-row').hidden = !multi;
        if (multi) $('r-div').textContent = `${fmt(sim.divergence() / DEG, sim.divergence() < 0.01 ? 4 : 1)}°`;

        $('warning').hidden = !sim.unstable;
    }

    // ------------------------------------------------------------------ playback
    function setRunning(run) {
        ui.running = run;
        const btn = $('play-btn');
        btn.querySelector('.icon').textContent = run ? '❚❚' : '▶';
        btn.querySelector('.label').textContent = run ? 'Pause' : 'Play';
        btn.setAttribute('aria-label', run ? 'Pause' : 'Play');
        const status = $('status');
        status.textContent = run ? 'Running' : 'Paused';
        status.classList.toggle('paused', !run);
        updateReadout();
    }

    function stepFrame() {
        setRunning(false);
        // One display frame's worth of simulated time at the current speed (at least one physics step).
        const steps = Math.max(1, Math.round((sim.speed / 60) / sim.dt));
        for (let i = 0; i < steps; i++) sim.stepOnce();
        Renderer.recordTrail(sim);
        updateReadout();
    }

    function resetSim() {
        sim.reset();
        Renderer.clearTrail();
        updateReadout();
    }

    $('play-btn').addEventListener('click', () => setRunning(!ui.running));
    $('step-btn').addEventListener('click', stepFrame);
    $('reset-btn').addEventListener('click', resetSim);
    $('panel-btn').addEventListener('click', togglePanel);

    function togglePanel() {
        const app = document.querySelector('.app');
        const hidden = app.classList.toggle('panel-hidden');
        $('panel-btn').setAttribute('aria-expanded', String(!hidden));
        requestAnimationFrame(() => Renderer.resize());
    }

    // ------------------------------------------------------------------ speed & timestep
    const speedInput = $('speed');
    function applySpeedFromSlider() {
        sim.speed = Math.pow(2, parseFloat(speedInput.value));
        $('speed-out').textContent = `${sim.speed.toFixed(2)}×`;
    }
    speedInput.addEventListener('input', applySpeedFromSlider);
    function nudgeSpeed(delta) {
        const v = Math.min(2, Math.max(-2, parseFloat(speedInput.value) + delta));
        speedInput.value = String(v);
        applySpeedFromSlider();
    }

    $('dt').addEventListener('change', (e) => {
        sim.dt = parseFloat(e.target.value);
        sim.accumulator = 0;
        sim.unstable = false;
    });

    // ------------------------------------------------------------------ editable fields
    /**
     * Creates a range + number pair bound to one numeric value.
     * The number box accepts precise values (outside the slider range too, within hard limits).
     */
    function makePair(container, { id, label, unit, min, max, step, hardMin, hardMax, get, set }) {
        const wrap = document.createElement('div');
        wrap.className = 'field';
        wrap.innerHTML = `
            <label for="${id}-num">${label}${unit ? ` <small>(${unit})</small>` : ''}</label>
            <div class="pair">
                <input type="range" id="${id}-range" min="${min}" max="${max}" step="${step}" aria-label="${label} slider">
                <input type="number" id="${id}-num" min="${hardMin}" max="${hardMax}" step="any" inputmode="decimal">
            </div>`;
        container.appendChild(wrap);
        const range = wrap.querySelector('input[type=range]');
        const num = wrap.querySelector('input[type=number]');

        function refresh() {
            const v = get();
            range.value = String(v);
            if (document.activeElement !== num) num.value = String(+v.toFixed(4));
        }
        range.addEventListener('input', () => {
            set(parseFloat(range.value));
            num.value = range.value;
        });
        num.addEventListener('input', () => {
            const v = parseFloat(num.value);
            if (!Number.isFinite(v) || v < hardMin || v > hardMax) return; // :invalid styling shows the problem
            set(v);
            range.value = String(v);
        });
        num.addEventListener('change', refresh); // normalise/clamp on blur or Enter
        refresh();
        return { refresh };
    }

    const fields = [];

    // Initial angles
    const angleBox = $('angle-fields');
    ['θ₁', 'θ₂', 'θ₃'].forEach((name, i) => {
        const div = document.createElement('div');
        div.innerHTML = `<label for="angle-${i}">${name}</label>
            <input type="number" id="angle-${i}" min="-720" max="720" step="any" inputmode="decimal">`;
        angleBox.appendChild(div);
        const input = div.querySelector('input');
        input.value = String(sim.anglesDeg[i]);
        input.addEventListener('change', () => {
            const v = parseFloat(input.value);
            if (!Number.isFinite(v)) { input.value = String(sim.anglesDeg[i]); return; }
            sim.anglesDeg[i] = Math.max(-720, Math.min(720, v));
            input.value = String(+sim.anglesDeg[i].toFixed(3));
            clearPresetHighlight();
            resetSim();
        });
        fields.push({ refresh: () => { if (document.activeElement !== input) input.value = String(+sim.anglesDeg[i].toFixed(3)); } });
    });

    // Physics parameters
    const physBox = $('physics-fields');
    const L = Physics.PARAM_LIMITS;
    function physField(key, label, unit, min, max, step, limits) {
        fields.push(makePair(physBox, {
            id: `p-${key}`, label, unit, min, max, step,
            hardMin: limits[0], hardMax: limits[1],
            get: () => sim.params[key],
            set: (v) => { sim.setParams({ [key]: v }); clearPresetHighlight(); }
        }));
    }
    physField('g', 'Gravity g', 'm/s²', 0, 30, 0.01, L.g);
    physField('damping', 'Damping', '1/s', 0, 2, 0.01, L.damping);
    const t1 = document.createElement('p'); t1.className = 'group-title'; t1.textContent = 'Masses (kg)'; physBox.appendChild(t1);
    physField('m1', 'm₁', '', 0.1, 10, 0.1, L.m);
    physField('m2', 'm₂', '', 0.1, 10, 0.1, L.m);
    physField('m3', 'm₃', '', 0.1, 10, 0.1, L.m);
    const t2 = document.createElement('p'); t2.className = 'group-title'; t2.textContent = 'Rod lengths (m)'; physBox.appendChild(t2);
    physField('l1', 'L₁', '', 0.1, 3, 0.01, L.l);
    physField('l2', 'L₂', '', 0.1, 3, 0.01, L.l);
    physField('l3', 'L₃', '', 0.1, 3, 0.01, L.l);

    function refreshFields() { fields.forEach(f => f.refresh()); }

    // ------------------------------------------------------------------ presets
    const presetBox = $('presets');
    const presetKeys = Object.keys(PRESETS);
    presetKeys.forEach((key, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.preset = key;
        btn.setAttribute('aria-pressed', 'false');
        btn.title = PRESETS[key].description;
        btn.innerHTML = `${PRESETS[key].name} <kbd>${i + 1}</kbd>`;
        btn.addEventListener('click', () => applyPreset(key));
        presetBox.appendChild(btn);
    });

    function applyPreset(key) {
        sim.applyPreset(key);
        ui.activePreset = key;
        Renderer.clearTrail();
        refreshFields();
        presetBox.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.preset === key)));
        $('preset-desc').textContent = PRESETS[key].description;
        updateReadout();
    }

    function clearPresetHighlight() {
        if (!ui.activePreset) return;
        ui.activePreset = null;
        presetBox.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', 'false'));
        $('preset-desc').textContent = 'Custom settings.';
    }

    // ------------------------------------------------------------------ display
    $('trail-on').addEventListener('change', (e) => { Renderer.showTrail = e.target.checked; });
    $('trail-len').addEventListener('input', (e) => {
        const n = parseInt(e.target.value, 10);
        Renderer.setMaxTrail(n);
        $('trail-len-out').textContent = String(n);
    });
    $('clear-trail-btn').addEventListener('click', () => Renderer.clearTrail());

    // ------------------------------------------------------------------ dragging (mouse + touch + pen)
    function canvasPoint(e) {
        const r = canvas.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    canvas.addEventListener('pointerdown', (e) => {
        const p = canvasPoint(e);
        const hit = Renderer.hitTest(sim, p.x, p.y, e.pointerType === 'mouse' ? 12 : 26);
        if (!hit) return;
        e.preventDefault();
        canvas.setPointerCapture(e.pointerId);
        ui.dragging = { ...hit, pointerId: e.pointerId };
        sim.pendulums[hit.pendulum].dragging = true;
        canvas.classList.add('grabbing');
        $('drag-hint').hidden = true;
    });

    canvas.addEventListener('pointermove', (e) => {
        const p = canvasPoint(e);
        if (!ui.dragging) {
            if (e.pointerType === 'mouse') {
                ui.hover = Renderer.hitTest(sim, p.x, p.y, 12);
                canvas.classList.toggle('can-grab', !!ui.hover);
            }
            return;
        }
        if (e.pointerId !== ui.dragging.pointerId) return;
        const pend = sim.pendulums[ui.dragging.pendulum];
        const w = Renderer.toWorld(p.x, p.y);
        const pos = Physics.positions(pend.state, sim.params);
        const joints = [{ x: 0, y: 0 }, { x: pos.x1, y: pos.y1 }, { x: pos.x2, y: pos.y2 }];
        const j = joints[ui.dragging.bob];
        const angle = Math.atan2(w.x - j.x, w.y - j.y);
        const s = pend.state;
        s[`theta${ui.dragging.bob + 1}`] = angle;
        s.omega1 = s.omega2 = s.omega3 = 0;
    });

    function endDrag(e) {
        if (!ui.dragging || (e && e.pointerId !== ui.dragging.pointerId)) return;
        const pend = sim.pendulums[ui.dragging.pendulum];
        pend.dragging = false;
        // The dragged pose becomes the new starting position for every pendulum,
        // so presets like "Butterfly effect" restart from where you placed it.
        sim.anglesDeg = [pend.state.theta1, pend.state.theta2, pend.state.theta3].map(a => +(a / DEG).toFixed(2));
        ui.dragging = null;
        canvas.classList.remove('grabbing');
        clearPresetHighlight();
        resetSim();
        refreshFields();
    }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('pointerleave', () => { if (!ui.dragging) { ui.hover = null; canvas.classList.remove('can-grab'); } });

    // ------------------------------------------------------------------ keyboard
    window.addEventListener('keydown', (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const tag = (e.target && e.target.tagName) || '';
        const typing = tag === 'INPUT' && e.target.type !== 'range' && e.target.type !== 'checkbox' || tag === 'SELECT' || tag === 'TEXTAREA';
        if (typing) {
            if (e.key === 'Escape') e.target.blur();
            return;
        }
        // Let Space/Enter activate a focused button normally.
        if (tag === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;

        switch (e.key) {
            case ' ': e.preventDefault(); setRunning(!ui.running); break;
            case 's': case 'S': stepFrame(); break;
            case 'ArrowRight': if (tag !== 'INPUT') { e.preventDefault(); stepFrame(); } break;
            case 'r': case 'R': resetSim(); break;
            case 't': case 'T': {
                const cb = $('trail-on');
                cb.checked = !cb.checked;
                Renderer.showTrail = cb.checked;
                break;
            }
            case 'c': case 'C': Renderer.clearTrail(); break;
            case '[': nudgeSpeed(-0.25); break;
            case ']': nudgeSpeed(0.25); break;
            case 'h': case 'H': togglePanel(); break;
            default:
                if (/^[1-9]$/.test(e.key)) {
                    const key = presetKeys[parseInt(e.key, 10) - 1];
                    if (key) applyPreset(key);
                }
        }
    });

    // ------------------------------------------------------------------ resize
    const ro = new ResizeObserver(() => Renderer.resize());
    ro.observe(canvas);
    window.addEventListener('resize', () => Renderer.resize()); // devicePixelRatio changes (zoom, monitor move)

    // ------------------------------------------------------------------ boot
    applyPreset('chaos');
    applySpeedFromSlider();
    setRunning(ui.running);
    start();

    // Exposed for debugging in the console.
    window.pendulumApp = { sim, Renderer, ui };
})();
