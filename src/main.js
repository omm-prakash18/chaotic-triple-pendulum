const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

let state = {
    theta1: Math.PI / 2,
    theta2: Math.PI / 2,
    theta3: Math.PI / 2,
    omega1: 0,
    omega2: 0,
    omega3: 0,
    m1: 10,
    m2: 10,
    m3: 10,
    l1: 100,
    l2: 100,
    l3: 100,
    g: 9.8
};

function init() {
    window.addEventListener('resize', resize);
    resize();

    // UI Listeners
    setupUI();

    // Start Loop
    requestAnimationFrame(loop);
}

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}

function setupUI() {
    const gSlider = document.getElementById('g-slider');
    const gVal = document.getElementById('g-val');
    gSlider.addEventListener('input', (e) => {
        state.g = parseFloat(e.target.value);
        gVal.innerText = state.g;
    });

    ['l1', 'l2', 'l3', 'm1', 'm2', 'm3'].forEach(id => {
        const slider = document.getElementById(`${id}-slider`);
        slider.addEventListener('input', (e) => {
            state[id] = parseFloat(e.target.value);
        });
    });

    document.getElementById('reset-btn').addEventListener('click', () => {
        state.theta1 = Math.PI / 2;
        state.theta2 = Math.PI / 2;
        state.theta3 = Math.PI / 2;
        state.omega1 = 0;
        state.omega2 = 0;
        state.omega3 = 0;
        Renderer.clearTrail();
    });

    document.getElementById('clear-trail-btn').addEventListener('click', () => {
        Renderer.clearTrail();
    });

    // Interaction
    let isDragging = false;
    canvas.addEventListener('mousedown', () => isDragging = true);
    window.addEventListener('mouseup', () => isDragging = false);
    window.addEventListener('mousemove', (e) => {
        if (isDragging) {
            const centerX = canvas.width / 2;
            const centerY = canvas.height / 3;
            const dx = e.clientX - centerX;
            const dy = e.clientY - centerY;
            state.theta1 = Math.atan2(dx, dy);
            state.omega1 = 0;
            state.omega2 = 0;
            state.omega3 = 0;
            // Simplistic: just reset others to follow or stay
        }
    });
}

function loop() {
    // Run physics steps
    // To maintain stability, we run multiple smaller steps per frame
    const subSteps = 5;
    const dt = (1/60) / subSteps;
    
    for(let i = 0; i < subSteps; i++) {
        Physics.stepRK4(state, dt);
    }

    // Draw
    Renderer.draw(ctx, state, canvas.width, canvas.height);

    requestAnimationFrame(loop);
}

init();