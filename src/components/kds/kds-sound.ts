'use client';

import type { KdsAudioContextState } from '@/modules/kds/client-policy';

let sharedAudioContext: AudioContext | null = null;

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ||
    null
  );
}

function getOrCreateAudioContext(createIfMissing: boolean): AudioContext | null {
  if (sharedAudioContext && sharedAudioContext.state !== 'closed') {
    return sharedAudioContext;
  }
  if (!createIfMissing) return null;
  const Ctor = getAudioContextCtor();
  if (!Ctor) return null;
  try {
    sharedAudioContext = new Ctor();
    return sharedAudioContext;
  } catch {
    return null;
  }
}

export function getKdsAudioContextState(): KdsAudioContextState {
  if (!getAudioContextCtor()) return 'unavailable';
  if (!sharedAudioContext) return 'suspended';
  return sharedAudioContext.state;
}

/**
 * Attempts to unlock/resume Web Audio and reports the REAL resulting AudioContext state
 * (BUG-063: never claims audio is active if browser autoplay policy kept it suspended).
 */
export async function tryUnlockKdsAudio(): Promise<KdsAudioContextState> {
  const ctx = getOrCreateAudioContext(true);
  if (!ctx) return 'unavailable';
  if (ctx.state === 'running') return 'running';
  try {
    await Promise.race([
      ctx.resume(),
      new Promise<void>((resolve) => {
        window.setTimeout(resolve, 250);
      }),
    ]);
  } catch {
    // Autoplay blocked or resume rejected
  }
  return ctx.state;
}

function scheduleToneSequence(
  notes: readonly { freq: number; offsetSec: number; durationSec: number; gain: number }[],
  waveType: OscillatorType,
): boolean {
  try {
    const ctx = getOrCreateAudioContext(true);
    if (!ctx) return false;
    if (ctx.state !== 'running') {
      void ctx.resume().catch(() => undefined);
      return false;
    }

    const now = ctx.currentTime;
    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + note.offsetSec;
      osc.type = waveType;
      osc.frequency.setValueAtTime(note.freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(note.gain, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + note.durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + note.durationSec + 0.02);
    }
    return true;
  } catch {
    // Audio playback is best-effort and must never break KDS operations.
    return false;
  }
}

/**
 * Gentle two-tone ascending sine chime (E5 -> A5) for incoming KDS tickets.
 */
export function playKdsNewTicketChime(): boolean {
  return scheduleToneSequence(
    [
      { freq: 659.25, offsetSec: 0, durationSec: 0.24, gain: 0.12 },
      { freq: 880, offsetSec: 0.12, durationSec: 0.24, gain: 0.12 },
    ],
    'sine',
  );
}

/**
 * Urgent three-tone descending triangle alert (A5 -> D#5 -> A4) for voided KDS items (BUG-062).
 * Clearly distinct from the gentle ascending new-ticket chime.
 */
export function playKdsVoidAlertSound(): boolean {
  return scheduleToneSequence(
    [
      { freq: 880, offsetSec: 0, durationSec: 0.14, gain: 0.18 },
      { freq: 622.25, offsetSec: 0.16, durationSec: 0.14, gain: 0.18 },
      { freq: 440, offsetSec: 0.32, durationSec: 0.24, gain: 0.2 },
    ],
    'triangle',
  );
}
