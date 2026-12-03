/**
 * Triple-pendulum physics (point masses on massless rigid rods), Lagrangian form:
 *
 *   M(θ)·θ̈ = B(θ, θ̇)
 *
 * Units are SI: lengths in metres, masses in kg, g in m/s², time in seconds.
 * (The renderer converts metres to pixels; the original code fed pixel lengths
 *  straight into the equations, which made g = 9.8 behave like ~0.1 m/s².)
 *
 * Works as a classic browser script (global `Physics`) and as a CommonJS module.
 */
(function (root) {
    const MathUtils = (typeof module !== 'undefined' && module.exports)
        ? require('./math.js')
        : root.MathUtils;

    const PARAM_LIMITS = {
        m: [0.01, 1000],
        l: [0.01, 100],
        g: [0, 1000],
        damping: [0, 100]
    };

    function clamp(v, lo, hi) {
        return Math.min(hi, Math.max(lo, v));
    }

    function finiteOr(v, fallback) {
        return Number.isFinite(v) ? v : fallback;
    }

    const Physics = {
        PARAM_LIMITS,

        /**
         * Returns a copy of params with every value finite and inside a physically sane range.
         * Zero/negative masses or lengths make M singular (→ NaN), so they are clamped.
         */
        sanitizeParams(p) {
            return {
                m1: clamp(finiteOr(p.m1, 1), ...PARAM_LIMITS.m),
                m2: clamp(finiteOr(p.m2, 1), ...PARAM_LIMITS.m),
                m3: clamp(finiteOr(p.m3, 1), ...PARAM_LIMITS.m),
                l1: clamp(finiteOr(p.l1, 1), ...PARAM_LIMITS.l),
                l2: clamp(finiteOr(p.l2, 1), ...PARAM_LIMITS.l),
                l3: clamp(finiteOr(p.l3, 1), ...PARAM_LIMITS.l),
                g: clamp(finiteOr(p.g, 9.81), ...PARAM_LIMITS.g),
                damping: clamp(finiteOr(p.damping, 0), ...PARAM_LIMITS.damping)
            };
        },

        /**
         * Angular accelerations [α1, α2, α3] for angles y[0..2] and angular velocities y[3..5].
         * Angles are measured from the downward vertical.
         * Returns null if the mass matrix is singular (cannot happen for positive masses/lengths).
         */
        accelerations(y, p) {
            const [t1, t2, t3, w1, w2, w3] = y;
            const { m1, m2, m3, l1, l2, l3, g, damping } = p;

            const m123 = m1 + m2 + m3;
            const m23 = m2 + m3;

            const c12 = Math.cos(t1 - t2), s12 = Math.sin(t1 - t2);
            const c13 = Math.cos(t1 - t3), s13 = Math.sin(t1 - t3);
            const c23 = Math.cos(t2 - t3), s23 = Math.sin(t2 - t3);

            // Mass matrix (symmetric, positive definite)
            const M11 = m123 * l1 * l1;
            const M12 = m23 * l1 * l2 * c12;
            const M13 = m3 * l1 * l3 * c13;
            const M22 = m23 * l2 * l2;
            const M23 = m3 * l2 * l3 * c23;
            const M33 = m3 * l3 * l3;

            const M = [
                [M11, M12, M13],
                [M12, M22, M23],
                [M13, M23, M33]
            ];

            // Velocity-dependent (centripetal) + gravity terms
            let B1 = -m23 * l1 * l2 * w2 * w2 * s12
                     - m3 * l1 * l3 * w3 * w3 * s13
                     - m123 * g * l1 * Math.sin(t1);
            let B2 = m23 * l1 * l2 * w1 * w1 * s12
                     - m3 * l2 * l3 * w3 * w3 * s23
                     - m23 * g * l2 * Math.sin(t2);
            let B3 = m3 * l1 * l3 * w1 * w1 * s13
                     + m3 * l2 * l3 * w2 * w2 * s23
                     - m3 * g * l3 * Math.sin(t3);

            // Optional linear damping (Rayleigh dissipation on absolute angular velocities).
            // `damping` is a rate in 1/s, scaled by each diagonal inertia so it feels the same
            // regardless of masses/lengths. damping = 0 → conservative system.
            if (damping > 0) {
                B1 -= damping * M11 * w1;
                B2 -= damping * M22 * w2;
                B3 -= damping * M33 * w3;
            }

            return MathUtils.solve3x3(M, [B1, B2, B3]);
        },

        derivatives(y, p) {
            const a = this.accelerations(y, p);
            if (!a) return null;
            return [y[3], y[4], y[5], a[0], a[1], a[2]];
        },

        /**
         * One classic RK4 step of size dt. Returns the new state vector, or null if any
         * intermediate value became non-finite.
         */
        rk4(y, p, dt) {
            const k1 = this.derivatives(y, p);
            if (!k1) return null;
            const y2 = new Array(6), y3 = new Array(6), y4 = new Array(6), out = new Array(6);
            for (let i = 0; i < 6; i++) y2[i] = y[i] + k1[i] * dt / 2;
            const k2 = this.derivatives(y2, p);
            if (!k2) return null;
            for (let i = 0; i < 6; i++) y3[i] = y[i] + k2[i] * dt / 2;
            const k3 = this.derivatives(y3, p);
            if (!k3) return null;
            for (let i = 0; i < 6; i++) y4[i] = y[i] + k3[i] * dt;
            const k4 = this.derivatives(y4, p);
            if (!k4) return null;
            for (let i = 0; i < 6; i++) {
                out[i] = y[i] + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
                if (!Number.isFinite(out[i])) return null;
            }
            return out;
        },

        /**
         * Advances a pendulum state object {theta1..3, omega1..3} in place by dt.
         * If a step produces NaN/Infinity (extreme speeds), it retries with smaller
         * sub-steps (up to 1/64 of dt). If that still fails, the state is left untouched
         * and false is returned so the caller can react instead of rendering NaN.
         */
        step(state, params, dt) {
            const y = [state.theta1, state.theta2, state.theta3, state.omega1, state.omega2, state.omega3];
            const next = this._stepAdaptive(y, params, dt, 0);
            if (!next) return false;
            // Keep angles bounded so precision doesn't degrade over very long runs.
            state.theta1 = this.wrapAngle(next[0]);
            state.theta2 = this.wrapAngle(next[1]);
            state.theta3 = this.wrapAngle(next[2]);
            state.omega1 = next[3];
            state.omega2 = next[4];
            state.omega3 = next[5];
            return true;
        },

        _stepAdaptive(y, p, dt, depth) {
            const out = this.rk4(y, p, dt);
            if (out) return out;
            if (depth >= 6) return null;
            const half = this._stepAdaptive(y, p, dt / 2, depth + 1);
            if (!half) return null;
            return this._stepAdaptive(half, p, dt / 2, depth + 1);
        },

        /** Wraps an angle into (-π, π]. */
        wrapAngle(a) {
            if (a > -Math.PI && a <= Math.PI) return a;
            const twoPi = 2 * Math.PI;
            let r = (a + Math.PI) % twoPi;
            if (r <= 0) r += twoPi;
            return r - Math.PI;
        },

        /** Cartesian bob positions in metres, origin at the pivot, y pointing DOWN. */
        positions(s, p) {
            const x1 = p.l1 * Math.sin(s.theta1);
            const y1 = p.l1 * Math.cos(s.theta1);
            const x2 = x1 + p.l2 * Math.sin(s.theta2);
            const y2 = y1 + p.l2 * Math.cos(s.theta2);
            const x3 = x2 + p.l3 * Math.sin(s.theta3);
            const y3 = y2 + p.l3 * Math.cos(s.theta3);
            return { x1, y1, x2, y2, x3, y3 };
        },

        /** Kinetic, potential and total energy (J). Potential is zero at the pivot height. */
        energy(s, p) {
            const { theta1: t1, theta2: t2, theta3: t3, omega1: w1, omega2: w2, omega3: w3 } = s;
            const { m1, m2, m3, l1, l2, l3, g } = p;

            const vx1 = l1 * w1 * Math.cos(t1);
            const vy1 = -l1 * w1 * Math.sin(t1);
            const vx2 = vx1 + l2 * w2 * Math.cos(t2);
            const vy2 = vy1 - l2 * w2 * Math.sin(t2);
            const vx3 = vx2 + l3 * w3 * Math.cos(t3);
            const vy3 = vy2 - l3 * w3 * Math.sin(t3);

            const kinetic = 0.5 * (m1 * (vx1 * vx1 + vy1 * vy1) +
                                   m2 * (vx2 * vx2 + vy2 * vy2) +
                                   m3 * (vx3 * vx3 + vy3 * vy3));

            const pos = this.positions(s, p);
            // Height is -y (y points down)
            const potential = -g * (m1 * pos.y1 + m2 * pos.y2 + m3 * pos.y3);

            return { kinetic, potential, total: kinetic + potential };
        },

        isFiniteState(s) {
            return [s.theta1, s.theta2, s.theta3, s.omega1, s.omega2, s.omega3].every(Number.isFinite);
        }
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Physics;
    } else {
        root.Physics = Physics;
    }
})(typeof globalThis !== 'undefined' ? globalThis : this);
