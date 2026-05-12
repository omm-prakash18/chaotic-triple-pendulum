const Physics = {
    /**
     * Calculates angular accelerations for the given state.
     * @param {Object} s - State object {theta1, theta2, theta3, omega1, omega2, omega3, m1, m2, m3, l1, l2, l3, g}
     * @returns {Array} [alpha1, alpha2, alpha3]
     */
    getAccelerations(s) {
        const { theta1, theta2, theta3, omega1, omega2, omega3, m1, m2, m3, l1, l2, l3, g } = s;

        // Mass Matrix M
        const M11 = (m1 + m2 + m3) * l1 * l1;
        const M12 = (m2 + m3) * l1 * l2 * Math.cos(theta1 - theta2);
        const M13 = m3 * l1 * l3 * Math.cos(theta1 - theta3);

        const M21 = M12;
        const M22 = (m2 + m3) * l2 * l2;
        const M23 = m3 * l2 * l3 * Math.cos(theta2 - theta3);

        const M31 = M13;
        const M32 = M23;
        const M33 = m3 * l3 * l3;

        const M = [
            [M11, M12, M13],
            [M21, M22, M23],
            [M31, M32, M33]
        ];

        // Right Hand Side vector B (Gravity + Coriolis)
        const B1 = -(m2 + m3) * l1 * l2 * omega2 * omega2 * Math.sin(theta1 - theta2) 
                   - m3 * l1 * l3 * omega3 * omega3 * Math.sin(theta1 - theta3) 
                   - (m1 + m2 + m3) * g * l1 * Math.sin(theta1);

        const B2 = (m2 + m3) * l1 * l2 * omega1 * omega1 * Math.sin(theta1 - theta2) 
                   - m3 * l2 * l3 * omega3 * omega3 * Math.sin(theta2 - theta3) 
                   - (m2 + m3) * g * l2 * Math.sin(theta2);

        const B3 = m3 * l1 * l3 * omega1 * omega1 * Math.sin(theta1 - theta3) 
                   + m3 * l2 * l3 * omega2 * omega2 * Math.sin(theta2 - theta3) 
                   - m3 * g * l3 * Math.sin(theta3);

        const B = [B1, B2, B3];

        return MathUtils.solve3x3(M, B);
    },

    /**
     * Steps the simulation forward using RK4 integration.
     * @param {Object} state - Current state
     * @param {number} dt - Timestep
     */
    stepRK4(state, dt) {
        // State is [t1, t2, t3, w1, w2, w3]
        const y = [state.theta1, state.theta2, state.theta3, state.omega1, state.omega2, state.omega3];

        const getDerivatives = (currY) => {
            const tempState = { ...state, 
                theta1: currY[0], theta2: currY[1], theta3: currY[2],
                omega1: currY[3], omega2: currY[4], omega3: currY[5]
            };
            const alphas = this.getAccelerations(tempState);
            return [currY[3], currY[4], currY[5], alphas[0], alphas[1], alphas[2]];
        };

        const k1 = getDerivatives(y);
        
        const y2 = y.map((val, i) => val + k1[i] * dt / 2);
        const k2 = getDerivatives(y2);

        const y3 = y.map((val, i) => val + k2[i] * dt / 2);
        const k3 = getDerivatives(y3);

        const y4 = y.map((val, i) => val + k3[i] * dt);
        const k4 = getDerivatives(y4);

        // Update state
        state.theta1 += (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
        state.theta2 += (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
        state.theta3 += (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);
        state.omega1 += (dt / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]);
        state.omega2 += (dt / 6) * (k1[4] + 2 * k2[4] + 2 * k3[4] + k4[4]);
        state.omega3 += (dt / 6) * (k1[5] + 2 * k2[5] + 2 * k3[5] + k4[5]);
    }
};