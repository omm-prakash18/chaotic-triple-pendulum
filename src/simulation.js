/**
 * Simulation container: shared physical parameters, one or more pendulums
 * (several pendulums with near-identical starts show sensitivity to initial
 * conditions), and a fixed-timestep accumulator so the motion runs at the same
 * real-time speed on 60 Hz, 120 Hz or throttled displays.
 *
 * Works as a classic browser script (global `Simulation`) and as a CommonJS module.
 */
(function (root) {
    const Physics = (typeof module !== 'undefined' && module.exports)
        ? require('./physics.js')
        : root.Physics;

    const DEG = Math.PI / 180;

    // Colour-blind-friendly, high-contrast on a dark background.
    const COLORS = ['#38bdf8', '#f472b6', '#facc15', '#4ade80', '#fb923c'];

    const DEFAULT_PARAMS = { m1: 1, m2: 1, m3: 1, l1: 1, l2: 1, l3: 1, g: 9.81, damping: 0 };

    /**
     * Presets. Angles are in degrees (measured from straight down).
     * `copies` + `offset` create extra pendulums whose angles differ by `offset` degrees.
     */
    const PRESETS = {
        chaos: {
            name: 'Chaos demo',
            description: 'All rods horizontal — classic chaotic motion.',
            angles: [90, 90, 90],
            params: {},
            copies: 1
        },
        butterfly: {
            name: 'Butterfly effect',
            description: 'Three pendulums started 0.001° apart. Watch them diverge.',
            angles: [120, 120, 120],
            params: {},
            copies: 3,
            offset: 0.001
        },
        gentle: {
            name: 'Gentle swing',
            description: 'Small angles — nearly periodic, not chaotic.',
            angles: [12, 18, 24],
            params: {},
            copies: 1
        },
        inverted: {
            name: 'Balanced on top',
            description: 'Starts almost perfectly upright, then falls.',
            angles: [179, 180, 181],
            params: {},
            copies: 1
        },
        heavyTip: {
            name: 'Heavy tip',
            description: 'A heavy last bob on a short rod drives the motion.',
            angles: [60, -30, 150],
            params: { m1: 0.5, m2: 0.5, m3: 4, l3: 0.6 },
            copies: 1
        },
        damped: {
            name: 'Damped settle',
            description: 'With friction the pendulum loses energy and comes to rest.',
            angles: [150, 90, 30],
            params: { damping: 0.25 },
            copies: 1
        }
    };

    function makeState(anglesDeg, offsetDeg = 0) {
        return {
            theta1: (anglesDeg[0] + offsetDeg) * DEG,
            theta2: (anglesDeg[1] + offsetDeg) * DEG,
            theta3: (anglesDeg[2] + offsetDeg) * DEG,
            omega1: 0,
            omega2: 0,
            omega3: 0
        };
    }

    class Sim {
        constructor(opts = {}) {
            this.params = Physics.sanitizeParams({ ...DEFAULT_PARAMS, ...(opts.params || {}) });
            this.anglesDeg = (opts.anglesDeg || [90, 90, 90]).slice();
            this.copies = opts.copies || 1;
            this.offsetDeg = opts.offsetDeg ?? 0.001;
            this.dt = opts.dt || 1 / 1000;        // physics timestep (s)
            this.speed = opts.speed ?? 1;         // simulated seconds per real second
            this.maxFrameTime = 0.1;              // clamp long frames (tab switch, breakpoint)
            this.maxStepsPerFrame = 5000;         // safety valve against spiral-of-death
            this.reset();
        }

        reset() {
            this.time = 0;
            this.accumulator = 0;
            this.unstable = false;
            this.pendulums = [];
            for (let i = 0; i < this.copies; i++) {
                const state = makeState(this.anglesDeg, i * this.offsetDeg);
                this.pendulums.push({ state, color: COLORS[i % COLORS.length], dragging: false });
            }
            this.resetEnergyBaseline();
        }

        resetEnergyBaseline() {
            this.initialEnergy = this.pendulums.map(p => Physics.energy(p.state, this.params).total);
        }

        setParams(partial) {
            this.params = Physics.sanitizeParams({ ...this.params, ...partial });
            // Changing m, l or g changes the energy reference; damping does not.
            this.resetEnergyBaseline();
        }

        applyPreset(key) {
            const preset = PRESETS[key];
            if (!preset) throw new Error(`Unknown preset: ${key}`);
            this.params = Physics.sanitizeParams({ ...DEFAULT_PARAMS, ...preset.params });
            this.anglesDeg = preset.angles.slice();
            this.copies = preset.copies || 1;
            if (preset.offset !== undefined) this.offsetDeg = preset.offset;
            this.reset();
        }

        /** Advance exactly one physics step (dt), regardless of speed. */
        stepOnce() {
            return this._integrate(1);
        }

        /**
         * Advance by a real-time frame duration (seconds). Returns number of physics steps taken.
         */
        advance(frameSeconds) {
            if (!(frameSeconds > 0)) return 0;
            const frame = Math.min(frameSeconds, this.maxFrameTime);
            this.accumulator += frame * this.speed;
            let steps = Math.floor(this.accumulator / this.dt + 1e-9);
            if (steps > this.maxStepsPerFrame) {
                steps = this.maxStepsPerFrame;
                this.accumulator = 0; // drop the backlog rather than freezing the tab
            } else {
                this.accumulator -= steps * this.dt;
                if (this.accumulator < 0) this.accumulator = 0;
            }
            this._integrate(steps);
            return steps;
        }

        _integrate(steps) {
            const p = this.params;
            for (const pend of this.pendulums) {
                if (pend.dragging) continue;
                for (let i = 0; i < steps; i++) {
                    if (!Physics.step(pend.state, p, this.dt)) {
                        // Could not integrate even with sub-stepping: stop this pendulum
                        // rather than propagating NaN to the screen.
                        pend.state.omega1 = pend.state.omega2 = pend.state.omega3 = 0;
                        if (!Physics.isFiniteState(pend.state)) {
                            Object.assign(pend.state, makeState(this.anglesDeg));
                        }
                        this.unstable = true;
                        break;
                    }
                }
            }
            this.time += steps * this.dt;
            return steps;
        }

        energy(index = 0) {
            const pend = this.pendulums[index];
            const e = Physics.energy(pend.state, this.params);
            const e0 = this.initialEnergy[index];
            // Normalise drift by a characteristic energy so it is meaningful even when E ≈ 0.
            const p = this.params;
            const scale = p.g * (p.m1 * p.l1 + p.m2 * (p.l1 + p.l2) + p.m3 * (p.l1 + p.l2 + p.l3)) || 1;
            return { ...e, initial: e0, drift: (e.total - e0) / scale };
        }

        /**
         * Largest angular separation (radians, wrapped) between pendulum 0 and the others.
         * Used to visualise how quickly near-identical starts diverge.
         */
        divergence() {
            if (this.pendulums.length < 2) return 0;
            const a = this.pendulums[0].state;
            let max = 0;
            for (let i = 1; i < this.pendulums.length; i++) {
                const b = this.pendulums[i].state;
                for (const k of ['theta1', 'theta2', 'theta3']) {
                    max = Math.max(max, Math.abs(Physics.wrapAngle(a[k] - b[k])));
                }
            }
            return max;
        }
    }

    const Simulation = { Sim, PRESETS, DEFAULT_PARAMS, COLORS, DEG, makeState };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Simulation;
    } else {
        root.Simulation = Simulation;
    }
})(typeof globalThis !== 'undefined' ? globalThis : this);
