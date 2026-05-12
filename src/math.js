/**
 * Simple 3x3 Matrix Solver using Cramer's Rule
 */
const MathUtils = {
    /**
     * Calculates the determinant of a 3x3 matrix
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
     * Solves Ax = B for a 3x3 matrix A and vector B
     * returns [x1, x2, x3]
     */
    solve3x3(A, B) {
        const detA = this.det3x3(A);
        if (Math.abs(detA) < 1e-10) {
            console.error("Singular matrix encountered in physics solver");
            return [0, 0, 0];
        }

        const x = [];
        for (let i = 0; i < 3; i++) {
            // Replace column i of A with B
            const Ai = A.map(row => [...row]);
            for (let j = 0; j < 3; j++) {
                Ai[j][i] = B[j];
            }
            x.push(this.det3x3(Ai) / detA);
        }
        return x;
    }
};