// updateOrbit converts seconds using the model's actual mass (~2,014 solar masses),
// not the maximum mass in its settings range. Keep this small: at radius 3 the
// resulting angular speed is ~0.014 rad/s, or over seven minutes per revolution.
export const DISC_TIME_SCALE = 0.002

// Slow every idle camera/transform oscillation together. Scroll still responds
// at its original speed, and the existing size and resolution are unchanged.
export const IDLE_MOTION_RATE = 0.25

/** Keep the render cadence aligned despite fractional rAF timestamps. */
export function createFrameGate(maxFps: number) {
  if (!Number.isFinite(maxFps) || maxFps <= 0) throw new RangeError('maxFps must be positive and finite')
  const interval = 1000 / maxFps
  let nextFrame = 0
  return (now: number) => {
    // rAF timestamps can round just below a frame boundary. Without this small
    // tolerance a 30 FPS limit on a 60 Hz display can unnecessarily drop to 20.
    const clock = now + 0.5
    if (clock < nextFrame) return false
    // Retain the fractional remainder, but skip missed slots after a pause.
    // Never replay a backlog of frames or alter the model's elapsed-time clock.
    nextFrame += (Math.floor((clock - nextFrame) / interval) + 1) * interval
    return true
  }
}
