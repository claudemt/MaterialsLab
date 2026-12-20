
export const VDW_RADII = Object.freeze({H:1.20,C:1.70,O:1.52,N:1.55,F:1.47,Cl:1.75,Br:1.85,I:1.98,S:1.80,P:1.80,Fe:1.80,B:1.92,Xe:2.16});
export const SVG_COLORS = Object.freeze({H:'#f6f7fa',C:'#45566b',O:'#e86965',N:'#5486d6',S:'#e7c75b',F:'#7dbd86',Cl:'#62b778',Br:'#aa6e50',I:'#9165b5',Fe:'#bb8a58',Xe:'#74b8cd',B:'#d9a08d',P:'#cc9b61'});

export function bindPlaybackSuspension(playback,{ onSuspend, onResume } = {}) {
  let studioSuspended = false;
  const suspended = () => studioSuspended || document.hidden;
  const sync = () => {
    const off = suspended();
    playback.suspend(off);
    if (off) onSuspend?.(); else onResume?.();
  };
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('ml:pause', () => { studioSuspended = true; sync(); });
  window.addEventListener('ml:resume', () => { studioSuspended = false; sync(); });
  window.addEventListener('pagehide', () => { studioSuspended = true; sync(); });
  window.addEventListener('pageshow', () => { studioSuspended = false; sync(); });
  return { get suspended() { return suspended(); } };
}

export function createMolecularPlayback({ invalidate, onChange, duration = 1800 }) {  let available = false, progress = 0, playing = false, suspended = false;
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
