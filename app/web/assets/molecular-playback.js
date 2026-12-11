
export function createMolecularPlayback({ invalidate, onChange, duration = 1800 }) {
  let available = false, progress = 0, playing = false, suspended = false;
  let repeat = false, last = null, endpointHold = 0;
  const state = () => ({ available, progress, playing, suspended, repeat });
  const notify = () => onChange?.(state());
  const changed = () => { last = null; notify(); invalidate?.(); };
  return {
    get state() { return state(); },
    get active() { return available && playing && !suspended; },
    start() { available = true; progress = 0; endpointHold = 0; playing = true; changed(); },
    cancel() { available = false; progress = 0; endpointHold = 0; playing = false; changed(); },
    toggle() {
      if (!available) return false;
      if (!playing && progress >= 1) { progress = 0; endpointHold = 0; }
      playing = !playing; changed(); return true;
    },
    seek(value) {
      if (!available || !Number.isFinite(value)) return false;
      progress = Math.max(0, Math.min(1, value)); endpointHold = 0; playing = false; changed(); return true;
    },
    setRepeat(value) { repeat = !!value; notify(); },
    suspend(value) { suspended = !!value; changed(); },
    step(time) {
      if (!available || !playing || suspended) { last = null; return progress; }
      const dt = last === null ? 0 : Math.max(0, time - last); last = time;
      if (progress < 1) progress = Math.min(1, progress + dt / duration);
      else if (repeat) {
        endpointHold += dt;
        if (endpointHold >= 320) { progress = 0; endpointHold = 0; }
      } else playing = false;
      notify(); return progress;
    },
  };
}

export function isIdentityOperation(Q) {
  return Array.isArray(Q) && Q.length === 3 && Q.every((row, i) =>
    Array.isArray(row) && row.length === 3 && row.every((x, j) =>
      Number.isFinite(x) && Math.abs(x - (i === j ? 1 : 0)) < 1e-7));
}
