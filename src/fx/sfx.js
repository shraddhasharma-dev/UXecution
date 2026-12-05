/**
 * Tiny WebAudio SFX layer.
 *
 * No audio files, no libraries, no autoplay: every sound is synthesized after
 * a user gesture. The mute toggle is exposed through HUD and the meltdown
 * recovery screen because rage should always have an off switch for sound.
 */

let context = null;
let muted = false;

function ensureContext() {
  if (muted || typeof window === "undefined") return null;
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  if (!context) context = new AudioCtor();
  if (context.state === "suspended") context.resume().catch(() => {});
  return context;
}

export function tone(freq = 440, duration = 0.07, type = "square", gain = 0.022) {
  const ctx = ensureContext();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // Audio is a bonus. Never let it take down the onboarding.
  }
}

export function noise(duration = 0.08, gain = 0.02) {
  const ctx = ensureContext();
  if (!ctx) return;
  try {
    const frames = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const source = ctx.createBufferSource();
    const amp = ctx.createGain();
    amp.gain.value = gain;
    source.buffer = buffer;
    source.connect(amp);
    amp.connect(ctx.destination);
    source.start();
  } catch {
    // Ignore.
  }
}

export function isMuted() {
  return muted;
}

export function setMuted(value) {
  muted = Boolean(value);
  if (!muted) tone(660, 0.05, "sine", 0.015);
  window.dispatchEvent(new CustomEvent("cw:sfx-mute", { detail: { muted } }));
  return muted;
}

export function toggleMuted() {
  return setMuted(!muted);
}
