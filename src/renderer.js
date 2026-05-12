const Renderer = {
    trail: [],
    maxTrailSize: 200,

    /**
     * Converts state angles to Cartesian coordinates
     */
    getPositions(state, centerX, centerY) {
        const x1 = centerX + state.l1 * Math.sin(state.theta1);
        const y1 = centerY + state.l1 * Math.cos(state.theta1);

        const x2 = x1 + state.l2 * Math.sin(state.theta2);
        const y2 = y1 + state.l2 * Math.cos(state.theta2);

        const x3 = x2 + state.l3 * Math.sin(state.theta3);
        const y3 = y2 + state.l3 * Math.cos(state.theta3);

        return { x1, y1, x2, y2, x3, y3 };
    },

    /**
     * Draws the pendulum and its trail
     */
    draw(ctx, state, width, height) {
        const centerX = width / 2;
        const centerY = height / 3; // Shift up slightly
        const pos = this.getPositions(state, centerX, centerY);

        // Update Trail
        this.trail.push({ x: pos.x3, y: pos.y3 });
        if (this.trail.length > this.maxTrailSize) {
            this.trail.shift();
        }

        // Clear Canvas
        ctx.clearRect(0, 0, width, height);

        // Draw Trail
        if (this.trail.length > 1) {
            ctx.beginPath();
            ctx.lineWidth = 2;
            for (let i = 0; i < this.trail.length - 1; i++) {
                const p1 = this.trail[i];
                const p2 = this.trail[i + 1];
                const alpha = i / this.trail.length;
                ctx.strokeStyle = `rgba(0, 212, 255, ${alpha})`;
                ctx.beginPath();
                ctx.moveTo(p1.x, p1.y);
                ctx.lineTo(p2.x, p2.y);
                ctx.stroke();
            }
        }

        // Draw Rods
        ctx.strokeStyle = "#555";
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(pos.x1, pos.y1);
        ctx.lineTo(pos.x2, pos.y2);
        ctx.lineTo(pos.x3, pos.y3);
        ctx.stroke();

        // Draw Bobs
        this.drawBob(ctx, centerX, centerY, 4, "#fff"); // Pivot
        this.drawBob(ctx, pos.x1, pos.y1, state.m1 / 2 + 5, "#ff4b2b");
        this.drawBob(ctx, pos.x2, pos.y2, state.m2 / 2 + 5, "#ffb400");
        this.drawBob(ctx, pos.x3, pos.y3, state.m3 / 2 + 5, "#00d4ff");
    },

    drawBob(ctx, x, y, radius, color) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        
        // Add a small glow
        ctx.shadowBlur = 10;
        ctx.shadowColor = color;
        ctx.stroke();
        ctx.shadowBlur = 0;
    },

    clearTrail() {
        this.trail = [];
    }
};