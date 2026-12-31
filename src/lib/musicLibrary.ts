/**
 * Built-in royalty-free background music engine powered by the Web Audio API.
 * All curated tracks synthesize smoothly in the browser with zero external CDN
 * requests, zero copyright restrictions, and zero CORS/404 failures.
 * Custom free audio URLs (MP3/M4A/WAV/OGG) are also supported via HTMLAudioElement.
 */

export interface FreeMusicTrack {
  id: string;
  title: string;
  artist: string;
  mood: string;
  durationLabel: string;
  bpm: number;
  chords: number[][]; // Frequencies in Hz per chord bar
  melody: number[]; // Gentle arpeggio/melody notes
  waveform: OscillatorType;
  accentColor: string;
}

export const FREE_MUSIC_TRACKS: FreeMusicTrack[] = [
  {
    id: 'highland-sunrise',
    title: 'Highland Sunrise',
    artist: 'Esise Sound Library',
    mood: 'Uplifting',
    durationLabel: 'Loop · Warm Keys',
    bpm: 76,
    chords: [
      [261.63, 329.63, 392.0], // C
      [220.0, 261.63, 329.63], // Am
      [174.61, 220.0, 261.63], // F
      [196.0, 246.94, 293.66], // G
    ],
    melody: [523.25, 659.25, 587.33, 493.88, 523.25, 440.0, 392.0, 440.0],
    waveform: 'triangle',
    accentColor: '#F59E0B',
  },
  {
    id: 'warm-acoustic-breeze',
    title: 'Warm Acoustic Breeze',
    artist: 'Esise Sound Library',
    mood: 'Peaceful',
    durationLabel: 'Loop · Soft Pluck',
    bpm: 84,
    chords: [
      [293.66, 369.99, 440.0], // D
      [246.94, 293.66, 369.99], // Bm
      [196.0, 246.94, 293.66], // G
      [220.0, 277.18, 329.63], // A
    ],
    melody: [587.33, 554.37, 493.88, 440.0, 392.0, 440.0, 493.88, 554.37],
    waveform: 'sine',
    accentColor: '#10B981',
  },
  {
    id: 'community-anthem',
    title: 'Community Anthem',
    artist: 'Esise Sound Library',
    mood: 'Inspiring',
    durationLabel: 'Loop · Bright Pulse',
    bpm: 96,
    chords: [
      [196.0, 246.94, 293.66], // G
      [293.66, 369.99, 440.0], // D
      [164.81, 196.0, 246.94], // Em
      [261.63, 329.63, 392.0], // C
    ],
    melody: [392.0, 493.88, 587.33, 659.25, 587.33, 493.88, 523.25, 587.33],
    waveform: 'triangle',
    accentColor: '#8B5CF6',
  },
  {
    id: 'calm-reflection',
    title: 'Calm Reflection',
    artist: 'Esise Sound Library',
    mood: 'Ambient',
    durationLabel: 'Loop · Deep Pad',
    bpm: 64,
    chords: [
      [220.0, 261.63, 329.63], // Am
      [174.61, 220.0, 261.63], // F
      [261.63, 329.63, 392.0], // C
      [196.0, 246.94, 293.66], // G
    ],
    melody: [440.0, 392.0, 329.63, 392.0, 349.23, 329.63, 293.66, 329.63],
    waveform: 'sine',
    accentColor: '#3156A6',
  },
  {
    id: 'nyansiongo-sunset',
    title: 'Nyansiongo Sunset',
    artist: 'Esise Sound Library',
    mood: 'Warm',
    durationLabel: 'Loop · Golden Glow',
    bpm: 78,
    chords: [
      [174.61, 220.0, 261.63], // F
      [261.63, 329.63, 392.0], // C
      [293.66, 349.23, 440.0], // Dm
      [233.08, 293.66, 349.23], // Bb
    ],
    melody: [523.25, 440.0, 392.0, 349.23, 440.0, 523.25, 587.33, 523.25],
    waveform: 'triangle',
    accentColor: '#F4726B',
  },
  {
    id: 'hope-and-progress',
    title: 'Hope & Progress',
    artist: 'Esise Sound Library',
    mood: 'Hopeful',
    durationLabel: 'Loop · Uplifting Chime',
    bpm: 92,
    chords: [
      [261.63, 329.63, 392.0], // C
      [196.0, 246.94, 293.66], // G
      [220.0, 261.63, 329.63], // Am
      [174.61, 220.0, 261.63], // F
    ],
    melody: [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 659.25],
    waveform: 'triangle',
    accentColor: '#0284C7',
  },
  {
    id: 'soft-piano-horizon',
    title: 'Soft Piano Horizon',
    artist: 'Esise Sound Library',
    mood: 'Gentle',
    durationLabel: 'Loop · Soft Keys',
    bpm: 70,
    chords: [
      [233.08, 293.66, 349.23], // Bb
      [174.61, 220.0, 261.63], // F
      [196.0, 233.08, 293.66], // Gm
      [155.56, 196.0, 233.08], // Eb
    ],
    melody: [466.16, 523.25, 587.33, 466.16, 392.0, 466.16, 523.25, 440.0],
    waveform: 'sine',
    accentColor: '#6366F1',
  },
  {
    id: 'evening-serenity',
    title: 'Evening Serenity',
    artist: 'Esise Sound Library',
    mood: 'Relaxed',
    durationLabel: 'Loop · Calm Drone',
    bpm: 60,
    chords: [
      [164.81, 196.0, 246.94], // Em
      [261.63, 329.63, 392.0], // C
      [196.0, 246.94, 293.66], // G
      [293.66, 369.99, 440.0], // D
    ],
    melody: [329.63, 392.0, 493.88, 392.0, 440.0, 392.0, 329.63, 293.66],
    waveform: 'sine',
    accentColor: '#0EA5E9',
  },
];

export function getFreeMusicTrack(trackId?: string): FreeMusicTrack | undefined {
  if (!trackId) return undefined;
  return FREE_MUSIC_TRACKS.find((t) => t.id === trackId);
}

class AmbientMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private intervalId: number | null = null;
  private htmlAudio: HTMLAudioElement | null = null;
  private currentKey: string | null = null;
  private step = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.16;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Autoplay policy may wait for user gesture
      });
    }
    return this.ctx;
  }

  public stop(): void {
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.htmlAudio) {
      this.htmlAudio.pause();
      this.htmlAudio.currentTime = 0;
      this.htmlAudio = null;
    }
    this.currentKey = null;
    this.step = 0;
  }

  public isPlaying(key?: string): boolean {
    if (!key) return Boolean(this.currentKey);
    return this.currentKey === key;
  }

  public getCurrentKey(): string | null {
    return this.currentKey;
  }

  public playSynthTrack(track: FreeMusicTrack, volume = 0.16): boolean {
    this.stop();
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;

    this.masterGain.gain.setTargetAtTime(Math.max(0.02, Math.min(0.45, volume)), ctx.currentTime, 0.08);
    this.currentKey = track.id;
    this.step = 0;

    const beatMs = Math.round((60 / track.bpm) * 1000);

    const scheduleStep = () => {
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const chordIdx = Math.floor(this.step / 2) % track.chords.length;
      const chord = track.chords[chordIdx];

      // Warm sustained chord pad every 2 beats
      if (this.step % 2 === 0 && chord) {
        const padDur = (beatMs * 2.15) / 1000;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 920;
        filter.connect(this.masterGain);

        for (const freq of chord) {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(0.14 / chord.length, now + 0.18);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + padDur);
          osc.connect(gain);
          gain.connect(filter);
          osc.start(now);
          osc.stop(now + padDur + 0.05);
        }
      }

      // Gentle melodic pluck note
      const noteFreq = track.melody[this.step % track.melody.length];
      if (noteFreq) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const noteDur = (beatMs * 0.95) / 1000;
        osc.type = track.waveform;
        osc.frequency.setValueAtTime(noteFreq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.22, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + noteDur);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + noteDur + 0.04);
      }

      this.step += 1;
    };

    scheduleStep();
    this.intervalId = window.setInterval(scheduleStep, beatMs);
    return true;
  }

  public async playAudioUrl(url: string, key: string, volume = 0.45): Promise<boolean> {
    this.stop();
    if (typeof window === 'undefined' || !url) return false;
    try {
      const audio = new Audio(url);
      audio.loop = true;
      audio.volume = Math.max(0.05, Math.min(1, volume));
      audio.crossOrigin = 'anonymous';
      this.htmlAudio = audio;
      this.currentKey = key;
      await audio.play();
      return true;
    } catch {
      this.stop();
      return false;
    }
  }
}

export const musicEngine = new AmbientMusicEngine();
