# 🌌 Chaotic Triple Pendulum Simulation

A high-performance, physically accurate simulation of a triple pendulum system built with Vanilla JavaScript and HTML5 Canvas. This project demonstrates chaotic behavior through Lagrangian mechanics and stable numerical integration.

![Simulation Preview](https://via.placeholder.com/800x400.png?text=Triple+Pendulum+Simulation+Preview)

## 🚀 Features

-   **Lagrangian Physics Engine:** Uses the principle of least action to derive equations of motion for a three-body coupled system.
-   **RK4 Integration:** Implements the 4th-Order Runge-Kutta method for superior energy conservation and stability compared to simple Euler integration.
-   **Matrix Solver:** Utilizes a custom 3x3 matrix solver (Cramer's Rule) to solve the system $M(\theta)\ddot{\theta} = B(\theta, \dot{\theta})$ in real-time.
-   **Chaotic Visualization:** Features a fading "butterfly effect" trail that tracks the path of the third bob.
-   **Real-time Interaction:**
    -   Adjust **Gravity**, **Masses**, and **Lengths** on the fly.
    -   **Click and Drag** to manually perturb the system.
    -   Reset or clear the trail at any time.
-   **Sub-stepping:** Performs multiple physics calculations per visual frame to maintain stability during high-velocity chaos.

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
├── style.css           # Dark-themed styling
└── src/
    ├── math.js         # 3x3 Matrix & Determinant logic
    ├── physics.js      # Lagrangian formulas & RK4 integrator
    ├── renderer.js     # Coordinate conversion & Drawing
    └── main.js         # Animation loop & Event handling
```

## 🏃 How to Run

1.  Clone the repository or download the source code.
2.  Open `index.html` in any modern web browser.
3.  No build steps or dependencies required!

## 🧪 Interaction Guide

-   **Sliders:** Use the sidebar to change physical constants. Watch how decreasing gravity or increasing mass affects the momentum.
-   **Dragging:** Click and hold the mouse near the bobs to change the starting angle of the first rod.
-   **Chaos:** Try setting slightly different lengths and see how the path of the third bob completely diverges over time.

---
*Created as an exploration of chaos theory and numerical methods.*