# 🌌 Chaotic Triple Pendulum Simulation

A high-performance, physically accurate simulation of a triple pendulum system built with Vanilla JavaScript and HTML5 Canvas. This project demonstrates chaotic behavior through Lagrangian mechanics and stable numerical integration.


## 🚀 Features

-   **Lagrangian Physics Engine:** Uses the principle of least action to derive equations of motion for a three-body coupled system.
-   **RK4 Integration:** Implements the 4th-Order Runge-Kutta method for superior energy conservation and stability compared to simple Euler integration.
-   **Matrix Solver:** Utilizes a custom 3x3 matrix solver (Cramer's Rule) to solve the system $M(\theta)\ddot{\theta} = B(\theta, \dot{\theta})$ in real-time.
-   **Chaotic Visualization:** Features a fading "butterfly effect" trail that tracks the path of the third bob.
-   **Real-time Interaction:**
    -   Play / pause / single-step / reset, simulation **speed** (0.25×–4×) and physics **timestep**.
    -   Edit **gravity, damping, masses, rod lengths and initial angles** with sliders or exact numbers.
    -   **Drag any bob** (mouse, touch or pen) to pose the pendulum; the pose becomes the new start.
    -   **Presets**: chaos demo, butterfly effect (three pendulums 0.001° apart), gentle swing, balanced on top, heavy tip, damped settle.
    -   Trail on/off and trail length.
    -   Live **energy readout** (kinetic, potential, total, drift) and divergence between near-identical pendulums.
-   **Fixed-timestep loop:** Physics runs with a fixed step (default 1 ms) using a time accumulator, so the motion runs at real-time speed on 60 Hz, 120 Hz and 144 Hz displays alike.
-   **Robustness:** NaN-safe integration with automatic sub-stepping at extreme speeds, wrapped angles for long runs, clamped parameters, high-DPI (Retina) canvas.
-   **Responsive & accessible:** works on phones, labelled controls, keyboard shortcuts, visible focus, high-contrast colours.

## ⌨️ Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play / pause |
| `S` / `→` | Step one frame |
| `R` | Reset |
| `[` / `]` | Slower / faster |
| `T` | Toggle trail |
| `C` | Clear trail |
| `1`–`6` | Presets |
| `H` | Hide / show the control panel |

## 🛠️ Tech Stack

-   **Frontend:** HTML5, CSS3 (Vanilla)
-   **Logic:** JavaScript (ES6+)
-   **Rendering:** HTML5 Canvas API

## 📐 The Physics

### Lagrangian Mechanics
Unlike Newtonian mechanics, which requires tracking individual tension forces, this simulation uses the Lagrangian ($L = T - V$):
-   **$T$ (Kinetic Energy):** Sum of the kinetic energies of all three point masses.
-   **$V$ (Potential Energy):** Sum of the gravitational potential energies.

The equations of motion are derived from:
$$\frac{d}{dt} \left( \frac{\partial L}{\partial \dot{\theta}_i} \right) - \frac{\partial L}{\partial \theta_i} = 0$$

### Numerical Integration (RK4)
To ensure the system doesn't "explode" (gain artificial energy), we use the RK4 algorithm:
1.  **$k_1$:** Slope at the beginning of the interval.
2.  **$k_2$:** Slope at the midpoint (using $k_1$).
3.  **$k_3$:** Slope at the midpoint (using $k_2$).
4.  **$k_4$:** Slope at the end (using $k_3$).

The final state is a weighted average of these four increments.

## 📂 Project Structure

```text
├── index.html          # UI Layout & Canvas
├── style.css           # Dark-themed, responsive styling
├── package.json        # Test script (no runtime dependencies)
├── src/
│   ├── math.js         # 3x3 Matrix & Determinant logic
│   ├── physics.js      # Lagrangian formulas, RK4 integrator, energy
│   ├── simulation.js   # Fixed-timestep loop, presets, multi-pendulum
│   ├── renderer.js     # HiDPI canvas, metres→pixels, drawing, hit-testing
│   └── main.js         # UI wiring, dragging, keyboard shortcuts
└── test/               # node:test suites for the physics core
```

Units are SI: lengths in metres, masses in kilograms, g in m/s².

## 🏃 How to Run

1.  Clone the repository or download the source code.
2.  Open `index.html` in any modern web browser (or serve the folder with any static server, e.g. `python -m http.server 5517`).
3.  No build steps or dependencies required!

## ✅ Tests

Requires Node.js 18+ (no packages to install):

```bash
npm test
```

The tests check energy conservation without damping, energy loss with damping, the small-angle period
against theory (simple pendulum and the slowest normal mode), stability at the default timestep,
no NaN after 120 s of chaos, extreme initial angles and velocities, frame-rate independence and the presets.

## 🧪 Interaction Guide

-   **Sliders:** Use the sidebar to change physical constants. Watch how decreasing gravity or increasing mass affects the momentum.
-   **Dragging:** Grab any bob and move it; release to start from that pose.
-   **Chaos:** Pick the *Butterfly effect* preset — three pendulums start 0.001° apart and end up on completely different paths within seconds.
-   **Accuracy:** Raise the timestep to 10–20 ms and watch the energy drift readout grow.

---
*Created as an exploration of chaos theory and numerical methods.*