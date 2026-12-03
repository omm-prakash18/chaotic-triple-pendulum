const test = require('node:test');
const assert = require('node:assert/strict');
const { Sim, PRESETS } = require('../src/simulation.js');
const Physics = require('../src/physics.js');

test('advance is frame-rate independent (60 Hz vs 144 Hz give the same simulated time)', () => {
    const a = new Sim();
    const b = new Sim();
    for (let i = 0; i < 60; i++) a.advance(1 / 60);
    for (let i = 0; i < 144; i++) b.advance(1 / 144);
    assert.ok(Math.abs(a.time - 1) < 2 * a.dt, `60Hz time ${a.time}`);
    assert.ok(Math.abs(b.time - 1) < 2 * b.dt, `144Hz time ${b.time}`);
    assert.ok(Math.abs(a.pendulums[0].state.theta1 - b.pendulums[0].state.theta1) < 0.02);
});

test('speed multiplier scales simulated time', () => {
    const s = new Sim({ speed: 0.25 });
    for (let i = 0; i < 60; i++) s.advance(1 / 60);
    assert.ok(Math.abs(s.time - 0.25) < 2 * s.dt);
});

test('a huge frame gap (e.g. background tab) is clamped instead of freezing the page', () => {
    const s = new Sim();
    const steps = s.advance(30); // 30 s gap
    assert.ok(steps <= s.maxStepsPerFrame);
    assert.ok(s.time <= s.maxFrameTime + s.dt);
});

test('every preset runs 20 s without NaN', () => {
    for (const key of Object.keys(PRESETS)) {
        const s = new Sim();
        s.applyPreset(key);
        assert.equal(s.pendulums.length, PRESETS[key].copies || 1);
        for (let i = 0; i < 20 * 60; i++) s.advance(1 / 60);
        for (const p of s.pendulums) assert.ok(Physics.isFiniteState(p.state), `${key} produced NaN`);
        assert.equal(s.unstable, false, `${key} flagged unstable`);
    }
});

test('butterfly preset: near-identical starts diverge (sensitivity to initial conditions)', () => {
    const s = new Sim();
    s.applyPreset('butterfly');
    assert.ok(s.divergence() < 1e-4);
    for (let i = 0; i < 30 * 60; i++) s.advance(1 / 60);
    assert.ok(s.divergence() > 0.5, `divergence only ${s.divergence()} rad`);
});

test('energy drift stays tiny for the chaos preset at default settings', () => {
    const s = new Sim();
    s.applyPreset('chaos');
    for (let i = 0; i < 10 * 60; i++) s.advance(1 / 60);
    assert.ok(Math.abs(s.energy().drift) < 1e-4, `drift ${s.energy().drift}`);
});

test('dragged pendulums are frozen while held', () => {
    const s = new Sim();
    s.pendulums[0].dragging = true;
    const before = { ...s.pendulums[0].state };
    s.advance(1 / 60);
    assert.deepEqual(s.pendulums[0].state, before);
});

test('stepOnce advances exactly one timestep', () => {
    const s = new Sim({ dt: 0.002 });
    s.stepOnce();
    assert.ok(Math.abs(s.time - 0.002) < 1e-12);
});

test('reset restores initial angles and time', () => {
    const s = new Sim({ anglesDeg: [10, 20, 30] });
    for (let i = 0; i < 100; i++) s.advance(1 / 60);
    s.reset();
    assert.equal(s.time, 0);
    assert.ok(Math.abs(s.pendulums[0].state.theta2 - 20 * Math.PI / 180) < 1e-12);
});
