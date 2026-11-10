// updateOrbit converts seconds using the model's actual mass (~2,014 solar masses),
// not the maximum mass in its settings range. Keep this small: at radius 3 the
// resulting angular speed is ~0.014 rad/s, or over seven minutes per revolution.
export const DISC_TIME_SCALE = 0.002

// Slow every idle camera/transform oscillation together. Scroll still responds
// at its original speed, and the existing size and resolution are unchanged.
export const IDLE_MOTION_RATE = 0.25
