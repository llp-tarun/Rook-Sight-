// Lightweight synthesized chess sounds using the Web Audio API.
let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return null;
    audioCtx = new AudioContextCtor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(freq: number, endFreq: number, duration: number, gainPeak: number, type: OscillatorType = 'triangle', delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.01);
}

export function playChessSound(
  kind: 'move' | 'capture' | 'castle' | 'check' | 'checkmate' | 'brilliant' | 'error' | 'correct',
  muted: boolean
): void {
  if (muted) return;
  try {
    switch (kind) {
      case 'move':
        playTone(230, 115, 0.075, 0.14, 'triangle');
        break;
      case 'capture':
        playTone(300, 95, 0.095, 0.2, 'sawtooth');
        playTone(140, 70, 0.08, 0.12, 'triangle', 0.015);
        break;
      case 'castle':
        playTone(220, 120, 0.06, 0.12, 'triangle', 0);
        playTone(260, 130, 0.07, 0.12, 'triangle', 0.085);
        break;
      case 'check':
        playTone(540, 380, 0.11, 0.14, 'sine');
        playTone(240, 110, 0.08, 0.12, 'triangle', 0.02);
        break;
      case 'checkmate':
        playTone(392, 392, 0.16, 0.14, 'triangle', 0);
        playTone(523.25, 523.25, 0.22, 0.15, 'triangle', 0.11);
        playTone(659.25, 659.25, 0.34, 0.16, 'sine', 0.22);
        break;
      case 'brilliant':
        playTone(523.25, 523.25, 0.18, 0.12, 'sine', 0);
        playTone(659.25, 659.25, 0.22, 0.12, 'sine', 0.07);
        playTone(783.99, 783.99, 0.32, 0.14, 'sine', 0.14);
        break;
      case 'correct':
        playTone(440, 440, 0.1, 0.12, 'sine', 0);
        playTone(659.25, 659.25, 0.18, 0.14, 'sine', 0.08);
        break;
      case 'error':
        playTone(190, 130, 0.14, 0.14, 'sawtooth', 0);
        playTone(145, 95, 0.18, 0.12, 'triangle', 0.08);
        break;
    }
  } catch {
    // Ignore Web Audio errors when autoplay is blocked
  }
}
