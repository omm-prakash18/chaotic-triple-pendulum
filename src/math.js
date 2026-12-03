/**
 * Small linear-algebra helpers for the 3x3 system M(θ)·θ̈ = B(θ, θ̇).
 * Works as a classic browser script (global `MathUtils`) and as a CommonJS module (Node tests).
 */
(function (root) {
    const MathUtils = {
        /**
         * Determinant of a 3x3 matrix
         * | a b c |
         * | d e f |
         * | g h i |
         */
        det3x3(m) {
            return m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
                   m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
                   m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
        },

        /**
         * Solves A·x = B for a 3x3 matrix A and vector B (Cramer's rule).
         * Returns null when A is (numerically) singular so the caller can decide what to do,
         * instead of silently returning zeros and spamming the console every frame.
         */
        solve3x3(A, B) {
            const detA = this.det3x3(A);
            // Relative tolerance: the mass matrix scales with m·l², so an absolute 1e-10 is meaningless.
            const scale = Math.abs(A[0][0] * A[1][1] * A[2][2]) || 1;
            if (!Number.isFinite(detA) || Math.abs(detA) < 1e-12 * scale) {
                return null;
            }

            const x = [0, 0, 0];
            for (let i = 0; i < 3; i++) {
                const Ai = [A[0].slice(), A[1].slice(), A[2].slice()];
                for (let j = 0; j < 3; j++) {
                    Ai[j][i] = B[j];
                }
                x[i] = this.det3x3(Ai) / detA;
            }
            return x;
        }
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = MathUtils;
    } else {
        root.MathUtils = MathUtils;
    }
})(typeof globalThis !== 'undefined' ? globalThis : this);
