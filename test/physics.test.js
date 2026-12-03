const test = require('node:test');
const assert = require('node:assert/strict');
const Physics = require('../src/physics.js');
const MathUtils = require('../src/math.js');

const DEFAULT_PARAMS = { m1: 1, m2: 1, m3: 1, l1: 1, l2: 1, l3: 1, g: 9.81, damping: 0 };
const DEFAULT_DT = 1 / 1000; // default physics timestep used by the app

function makeState(t1, t2, t3, w1 = 0, w2 = 0, w3 = 0) {
    return { theta1: t1, theta2: t2, theta3: t3, omega1: w1, omega2: w2, omega3: w3 };
}

function run(state, params, dt, seconds) {
    const n = Math.round(seconds / dt);
    for (let i = 0; i < n; i++) {
        assert.ok(Physics.step(state, params, dt), `step ${i} failed`);
    }
    return state;
}

test('solve3x3 solves a known system and reports singular matrices', () => {
    const A = [[2, 1, -1], [-3, -1, 2], [-2, 1, 2]];
    const x = MathUtils.solve3x3(A, [8, -11, -3]);
    [2, 3, -1].forEach((v, i) => assert.ok(Math.abs(x[i] - v) < 1e-9));
    assert.equal(MathUtils.solve3x3([[1, 2, 3], [2, 4, 6], [1, 1, 1]], [1, 2, 3]), null);
});

test('resting straight down is an equilibrium', () => {
    const s = run(makeState(0, 0, 0), DEFAULT_PARAMS, DEFAULT_DT, 2);
    for (const k of Object.keys(s)) assert.ok(Math.abs(s[k]) < 1e-12, `${k}=${s[k]}`);
});

test('energy is conserved (no damping) during a chaotic 10 s run at the default timestep', () => {
    const s = makeState(Math.PI / 2, Math.PI / 2, Math.PI / 2);
    const e0 = Physics.energy(s, DEFAULT_PARAMS).total;
    let maxDrift = 0;
    const scale = DEFAULT_PARAMS.g * 6; // characteristic energy m·g·l·(1+2+3)
    for (let i = 0; i < 10 / DEFAULT_DT; i++) {
        assert.ok(Physics.step(s, DEFAULT_PARAMS, DEFAULT_DT));
        if (i % 50 === 0) {
            maxDrift = Math.max(maxDrift, Math.abs(Physics.energy(s, DEFAULT_PARAMS).total - e0) / scale);
        }
    }
    assert.ok(maxDrift < 1e-4, `relative energy drift ${maxDrift}`);
});

test('energy is conserved with unequal masses and lengths', () => {
    const p = { m1: 3, m2: 0.5, m3: 2, l1: 1.4, l2: 0.6, l3: 1.1, g: 9.81, damping: 0 };
    const s = makeState(2.0, -1.0, 0.5, 1, -2, 3);
    const e0 = Physics.energy(s, p).total;
    run(s, p, DEFAULT_DT, 5);
    const drift = Math.abs(Physics.energy(s, p).total - e0) / (9.81 * 10);
    assert.ok(drift < 1e-4, `relative drift ${drift}`);
});

test('damping strictly removes energy', () => {
    const p = { ...DEFAULT_PARAMS, damping: 0.5 };
    const s = makeState(1, 0.5, -0.5);
    let prev = Physics.energy(s, p).total;
    for (let k = 0; k < 20; k++) {
        run(s, p, DEFAULT_DT, 0.25);
        const e = Physics.energy(s, p).total;
        assert.ok(e < prev + 1e-9, `energy rose from ${prev} to ${e}`);
        prev = e;
    }
});

test('first bob of a pendulum with negligible lower masses swings like a simple pendulum', () => {
    // m2, m3 → 0: bob 1 decouples and should have period 2π√(l/g) for small angles.
    const p = { m1: 1, m2: 1e-6, m3: 1e-6, l1: 1, l2: 1, l3: 1, g: 9.81, damping: 0 };
    const s = makeState(0.01, 0.01, 0.01);
    const dt = DEFAULT_DT;
    let t = 0, prevW = s.omega1, crossings = [];
    while (crossings.length < 3 && t < 10) {
        Physics.step(s, p, dt);
        t += dt;
        // omega1 changes sign at each turning point
        if (prevW < 0 && s.omega1 >= 0) crossings.push(t);
        prevW = s.omega1;
    }
    const period = crossings[2] - crossings[1];
    const expected = 2 * Math.PI * Math.sqrt(1 / 9.81);
    assert.ok(Math.abs(period - expected) / expected < 0.01, `period ${period} vs ${expected}`);
});

test('linearised normal-mode frequency matches theory (equal masses/lengths)', () => {
    // Lowest eigenvalue of the linearised equal-mass triple pendulum: ω² ≈ 0.415775 g/l
    const p = DEFAULT_PARAMS;
    // Mode shape for the slowest mode (computed from the generalised eigenproblem)
    const eps = 1e-3;
    const s = makeState(eps * 1, eps * 1.292113, eps * 1.631223); // eigenvector of K − ω²M
    let t = 0, prev = s.theta1, upCross = [];
    while (upCross.length < 3 && t < 30) {
        Physics.step(s, p, DEFAULT_DT);
        t += DEFAULT_DT;
        if (prev < 0 && s.theta1 >= 0) upCross.push(t);
        prev = s.theta1;
    }
    const period = upCross[2] - upCross[1];
    const expected = 2 * Math.PI / Math.sqrt(0.415775 * 9.81);
    assert.ok(Math.abs(period - expected) / expected < 0.01, `period ${period} vs ${expected}`);
});

test('no NaN after a long (120 s simulated) chaotic run', () => {
    const s = makeState(Math.PI * 0.9, -Math.PI * 0.8, Math.PI * 0.7, 5, -5, 5);
    run(s, DEFAULT_PARAMS, DEFAULT_DT, 120);
    assert.ok(Physics.isFiniteState(s));
    for (const k of ['theta1', 'theta2', 'theta3']) {
        assert.ok(s[k] > -Math.PI - 1e-9 && s[k] <= Math.PI + 1e-9, `${k} not wrapped: ${s[k]}`);
    }
});

test('extreme initial angles are handled (inverted, huge multiples of 2π)', () => {
    const inverted = makeState(Math.PI, Math.PI, Math.PI);
    run(inverted, DEFAULT_PARAMS, DEFAULT_DT, 1);
    assert.ok(Physics.isFiniteState(inverted));

    const huge = makeState(1e6, -1e6, 12345.678);
    const ref = makeState(
        Physics.wrapAngle(1e6), Physics.wrapAngle(-1e6), Physics.wrapAngle(12345.678));
    const e1 = Physics.energy(huge, DEFAULT_PARAMS).total;
    const e2 = Physics.energy(ref, DEFAULT_PARAMS).total;
    assert.ok(Math.abs(e1 - e2) < 1e-6);
    run(huge, DEFAULT_PARAMS, DEFAULT_DT, 2);
    assert.ok(Physics.isFiniteState(huge));
});

test('very high angular velocities do not explode (adaptive retry)', () => {
    const s = makeState(0.3, -0.2, 0.1, 200, -300, 400);
    const e0 = Physics.energy(s, DEFAULT_PARAMS).total;
    run(s, DEFAULT_PARAMS, 1 / 240, 1); // deliberately coarse timestep
    assert.ok(Physics.isFiniteState(s));
    const e1 = Physics.energy(s, DEFAULT_PARAMS).total;
    assert.ok(Number.isFinite(e1) && e1 < e0 * 10, `energy blew up: ${e0} → ${e1}`);
});

test('step leaves state untouched and returns false when it cannot integrate', () => {
    const s = makeState(NaN, 0, 0);
    const before = { ...s };
    assert.equal(Physics.step(s, DEFAULT_PARAMS, DEFAULT_DT), false);
    assert.ok(Number.isNaN(s.theta1));
    assert.equal(s.theta2, before.theta2);
});

test('sanitizeParams clamps invalid/zero values that would make the mass matrix singular', () => {
    const p = Physics.sanitizeParams({ m1: 0, m2: -5, m3: NaN, l1: 0, l2: 1, l3: Infinity, g: -3, damping: -1 });
    assert.ok(p.m1 > 0 && p.m2 > 0 && p.m3 > 0 && p.l1 > 0 && p.l3 < Infinity);
    assert.equal(p.g, 0);
    assert.equal(p.damping, 0);
    const s = makeState(1, 2, 3);
    run(s, p, DEFAULT_DT, 0.5);
    assert.ok(Physics.isFiniteState(s));
});

test('wrapAngle maps into (-π, π]', () => {
    for (const a of [0, Math.PI, -Math.PI, 3 * Math.PI, -3 * Math.PI, 7, -7, 1e9]) {
        const w = Physics.wrapAngle(a);
        assert.ok(w > -Math.PI - 1e-12 && w <= Math.PI + 1e-12, `${a} → ${w}`);
        assert.ok(Math.abs(Math.sin(w) - Math.sin(a)) < 1e-6 && Math.abs(Math.cos(w) - Math.cos(a)) < 1e-6);
    }
});
