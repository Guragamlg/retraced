const KEY = "retraced:instrument-audio";
let enabled = false;
let context: AudioContext | null = null;

export function getInstrumentAudioEnabled() { return enabled; }
export function setInstrumentAudioEnabled(value: boolean) {
  enabled = value;
  try { window.localStorage.setItem(KEY, value ? "on" : "off"); } catch { /* Audio still works for this session. */ }
  if (value) {
    const AudioContextClass = window.AudioContext;
    context ??= new AudioContextClass();
    void context.resume();
  }
}
export function restoreInstrumentAudioPreference() {
  try { enabled = window.localStorage.getItem(KEY) === "on"; } catch { enabled = false; }
}
function audio() {
  if (!enabled || typeof window === "undefined") return null;
  const AudioContextClass = window.AudioContext;
  context ??= new AudioContextClass();
  if (context.state === "suspended") void context.resume();
  return context;
}
export function microHaptic() {
  if (!enabled || typeof navigator === "undefined") return;
  try { navigator.vibrate?.(8); } catch { /* Unsupported devices stay quiet. */ }
}
export function playShutterClick() {
  const ctx = audio(); if (!ctx) return;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.022), ctx.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let index = 0; index < channel.length; index += 1) channel[index] = (Math.random() * 2 - 1) * (1 - index / channel.length);
  const source = ctx.createBufferSource(); source.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = "bandpass"; filter.frequency.value = 1450; filter.Q.value = 0.7;
  const gain = ctx.createGain(); gain.gain.setValueAtTime(0.018, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.022);
  source.connect(filter).connect(gain).connect(ctx.destination); source.start(); source.stop(ctx.currentTime + 0.024);
}
export function startOpticalHum() {
  const ctx = audio(); if (!ctx) return () => {};
  const oscillator = ctx.createOscillator(); oscillator.type = "sine"; oscillator.frequency.value = 74;
  const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 240;
  const gain = ctx.createGain(); gain.gain.setValueAtTime(0.0001, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.006, ctx.currentTime + 0.12);
  oscillator.connect(filter).connect(gain).connect(ctx.destination); oscillator.start();
  return () => { const now = ctx.currentTime; gain.gain.cancelScheduledValues(now); gain.gain.setTargetAtTime(0.0001, now, 0.045); window.setTimeout(() => { try { oscillator.stop(); } catch { /* Already stopped. */ } }, 240); };
}
function tone(frequency: number, delay: number, duration: number, volume: number) {
  const ctx = audio(); if (!ctx) return;
  const oscillator = ctx.createOscillator(); oscillator.type = "sine"; oscillator.frequency.value = frequency;
  const gain = ctx.createGain(); const start = ctx.currentTime + delay;
  gain.gain.setValueAtTime(0.0001, start); gain.gain.exponentialRampToValueAtTime(volume, start + 0.012); gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain).connect(ctx.destination); oscillator.start(start); oscillator.stop(start + duration + 0.02);
}
export function playMatchChime() { tone(587.33, 0, 0.16, 0.018); tone(783.99, 0.12, 0.22, 0.015); microHaptic(); }
export function playRejectThud() { tone(164.81, 0, 0.12, 0.012); microHaptic(); }
