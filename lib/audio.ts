// Web Audio API Retro Sound Synthesizer (No external MP3 files needed)

class SoundEngine {
  private ctx: AudioContext | null = null;

  private init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        this.ctx = new AudioContextClass();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  // Retro mechanical switch / tape click
  playClick() {
    try {
      this.init();
      if (!this.ctx) return;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(800, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(80, this.ctx.currentTime + 0.05);

      gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.05);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.06);
    } catch (e) {
      console.warn('Audio click failed', e);
    }
  }

  // Hover tone
  playHover() {
    try {
      this.init();
      if (!this.ctx) return;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(554.37, this.ctx.currentTime + 0.04);

      gain.gain.setValueAtTime(0.05, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.06);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.06);
    } catch (e) {}
  }

  // Dreamy 90s FM Synth Chime (when opening vibe/letter)
  playChime(notes = [523.25, 659.25, 783.99, 1046.5]) {
    try {
      this.init();
      if (!this.ctx) return;

      notes.forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime + idx * 0.06);

        gain.gain.setValueAtTime(0.001, this.ctx.currentTime);
        gain.gain.setValueAtTime(0.12, this.ctx.currentTime + idx * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + idx * 0.06 + 0.6);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(this.ctx.currentTime + idx * 0.06);
        osc.stop(this.ctx.currentTime + idx * 0.06 + 0.7);
      });
    } catch (e) {}
  }

  // CRT Glitch / Static burst
  playGlitch() {
    try {
      this.init();
      if (!this.ctx) return;

      const bufferSize = this.ctx.sampleRate * 0.1;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.15;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1200;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.1);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      noise.start();
      noise.stop(this.ctx.currentTime + 0.1);
    } catch (e) {}
  }
  // Generate natural pink-spectrum noise buffer (warmer & more paper-like than harsh white noise)
  private createPinkNoiseBuffer(durationSec: number): AudioBuffer | null {
    if (!this.ctx) return null;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;

    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
      b6 = white * 0.115926;
    }

    return buffer;
  }

  // Soft cotton-paper turn whoosh (when 3D envelope flips 180deg)
  playEnvelopeFlip() {
    try {
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const dur = 0.36;
      const noiseBuf = this.createPinkNoiseBuffer(dur);
      if (!noiseBuf) return;

      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuf;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(1.35, now);
      bp.frequency.setValueAtTime(320, now);
      bp.frequency.exponentialRampToValueAtTime(980, now + 0.16);
      bp.frequency.exponentialRampToValueAtTime(420, now + dur);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.11);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

      noise.connect(bp);
      bp.connect(gain);
      gain.connect(this.ctx.destination);

      noise.start(now);
      noise.stop(now + dur);

      // Subtle low paper-body flex
      const thump = this.ctx.createOscillator();
      const thumpGain = this.ctx.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(145, now);
      thump.frequency.exponentialRampToValueAtTime(68, now + 0.09);
      thumpGain.gain.setValueAtTime(0.0001, now);
      thumpGain.gain.linearRampToValueAtTime(0.055, now + 0.018);
      thumpGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);

      thump.connect(thumpGain);
      thumpGain.connect(this.ctx.destination);
      thump.start(now);
      thump.stop(now + 0.12);
    } catch (e) {}
  }

  // Crisp holographic vinyl sticker & cotton-paper tear foley
  playStickerRip() {
    try {
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const sampleRate = this.ctx.sampleRate;
      const dur = 0.38;
      const length = Math.floor(sampleRate * dur);

      // Synthesize irregular fibrous paper/vinyl tear micro-impulses
      const ripBuffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = ripBuffer.getChannelData(0);
      let env = 0;
      let grainHold = 0;
      let grainTarget = 0;

      for (let i = 0; i < length; i++) {
        const t = i / length;
        // Organic tear contour: quick adhesive catch -> vigorous center rip -> crisp release tail
        const macro =
          t < 0.08
            ? t / 0.08
            : t < 0.72
              ? 0.78 + 0.22 * Math.sin((t - 0.08) * 26)
              : Math.pow(1 - (t - 0.72) / 0.28, 1.5);

        if (grainHold <= 0) {
          grainHold = Math.floor(18 + Math.random() * 95);
          grainTarget = Math.pow(Math.random(), 1.9);
        }
        grainHold--;
        env += (grainTarget - env) * 0.18;

        const white = Math.random() * 2 - 1;
        // Occasional sharp vinyl fiber snap
        const snap = Math.random() < 0.014 ? (Math.random() * 2 - 1) * 1.45 : 0;
        data[i] = (white * (0.28 + env * 0.95) + snap * 0.55) * macro * 0.42;
      }

      const src = this.ctx.createBufferSource();
      src.buffer = ripBuffer;

      // Upper fibrous tear band (rising pitch as sticker pulls apart)
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(950, now);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(1.55, now);
      bp.frequency.setValueAtTime(2100, now);
      bp.frequency.exponentialRampToValueAtTime(4300, now + dur * 0.85);

      const highGain = this.ctx.createGain();
      highGain.gain.setValueAtTime(0.55, now);
      highGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(hp);
      hp.connect(bp);
      bp.connect(highGain);
      highGain.connect(this.ctx.destination);

      // Warm paper body rustle underneath so it feels thick & tactile
      const bodyBp = this.ctx.createBiquadFilter();
      bodyBp.type = 'bandpass';
      bodyBp.Q.setValueAtTime(0.95, now);
      bodyBp.frequency.setValueAtTime(820, now);
      bodyBp.frequency.linearRampToValueAtTime(1150, now + dur);

      const bodyGain = this.ctx.createGain();
      bodyGain.gain.setValueAtTime(0.24, now);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(bodyBp);
      bodyBp.connect(bodyGain);
      bodyGain.connect(this.ctx.destination);

      src.start(now);
      src.stop(now + dur + 0.02);
    } catch (e) {}
  }

  // Gentle paper crease unfold (when triangular top flap swings open)
  playFlapOpen() {
    try {
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const dur = 0.28;
      const noiseBuf = this.createPinkNoiseBuffer(dur);
      if (!noiseBuf) return;

      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuf;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(1.5, now);
      bp.frequency.setValueAtTime(620, now);
      bp.frequency.exponentialRampToValueAtTime(1750, now + 0.14);
      bp.frequency.exponentialRampToValueAtTime(880, now + dur);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.055);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

      noise.connect(bp);
      bp.connect(gain);
      gain.connect(this.ctx.destination);

      noise.start(now);
      noise.stop(now + dur);
    } catch (e) {}
  }

  // Smooth cardstock sliding out of envelope pocket + warm celesta Major-9th bloom
  playCardSlideAndChime() {
    try {
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;

      // 1. Silky cardstock-on-cotton friction slide (0..540ms)
      const slideDur = 0.54;
      const slideBuf = this.createPinkNoiseBuffer(slideDur);
      if (slideBuf) {
        const slide = this.ctx.createBufferSource();
        slide.buffer = slideBuf;

        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.setValueAtTime(1.25, now);
        bp.frequency.setValueAtTime(1050, now);
        bp.frequency.exponentialRampToValueAtTime(2150, now + 0.24);
        bp.frequency.exponentialRampToValueAtTime(1350, now + slideDur);

        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(3800, now);

        const slideGain = this.ctx.createGain();
        slideGain.gain.setValueAtTime(0.0001, now);
        slideGain.gain.linearRampToValueAtTime(0.19, now + 0.11);
        slideGain.gain.exponentialRampToValueAtTime(0.0008, now + slideDur);

        slide.connect(bp);
        bp.connect(lp);
        lp.connect(slideGain);
        slideGain.connect(this.ctx.destination);

        slide.start(now);
        slide.stop(now + slideDur);
      }

      // 2. Warm dreamy celesta / music-box Cmaj9 bloom (starts gently as card emerges)
      const masterLp = this.ctx.createBiquadFilter();
      masterLp.type = 'lowpass';
      masterLp.frequency.setValueAtTime(3600, now);
      masterLp.connect(this.ctx.destination);

      const chord = [523.25, 659.25, 783.99, 987.77, 1174.66]; // C5, E5, G5, B5, D6
      chord.forEach((freq, idx) => {
        if (!this.ctx) return;
        const start = now + 0.08 + idx * 0.082;

        // Warm sine fundamental
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.085, start + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0006, start + 1.15);

        osc.connect(gain);
        gain.connect(masterLp);
        osc.start(start);
        osc.stop(start + 1.2);

        // Delicate celesta octave overtone shimmer (decays quickly)
        const bell = this.ctx.createOscillator();
        const bellGain = this.ctx.createGain();
        bell.type = 'triangle';
        bell.frequency.setValueAtTime(freq * 2, start);

        bellGain.gain.setValueAtTime(0.0001, start);
        bellGain.gain.linearRampToValueAtTime(0.016, start + 0.01);
        bellGain.gain.exponentialRampToValueAtTime(0.0004, start + 0.36);

        bell.connect(bellGain);
        bellGain.connect(masterLp);
        bell.start(start);
        bell.stop(start + 0.4);
      });
    } catch (e) {}
  }

  // Soft delicate music-box / kalimba pluck when tapping a floating flower around the envelope
  playFlowerSpin(index = 0) {
    try {
      this.init();
      if (!this.ctx) return;

      const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
      const freq = scale[Math.abs(index) % scale.length];
      const now = this.ctx.currentTime;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2800, now);
      lp.connect(this.ctx.destination);

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.006, now + 0.08);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.065, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.44);

      osc.connect(gain);
      gain.connect(lp);
      osc.start(now);
      osc.stop(now + 0.46);
    } catch (e) {}
  }
}

export const sound = new SoundEngine();
