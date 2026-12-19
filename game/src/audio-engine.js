// ASHLINE sound: a radial engine, wind over the wires, water on the floats
// and small honest chimes, all synthesised with WebAudio — no audio files,
// nothing loaded. Starts on the first user gesture, M mutes.

export function createAudio() {
  let ctx = null;
  let engineOsc = null, engineGain = null, windGain = null, master = null;
  let muted = false;

  function ensureStarted() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return false;
      ctx = new AudioCtor();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.8;
      master.connect(ctx.destination);

      // Radial engine: two detuned saws through a lowpass, puttering.
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 52;
      const engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      engineOsc2.frequency.value = 26;
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter);
      engineOsc2.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);
      engineOsc.start();
      engineOsc2.start();
      engineOsc._partner = engineOsc2;
      engineOsc._filter = engineFilter;

      // Wind and water: filtered noise.
      const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 700;
      windFilter.Q.value = 0.6;
      windGain = ctx.createGain();
      windGain.gain.value = 0;
      noise.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      noise.start();
      windGain._filter = windFilter;
      return true;
    } catch {
      return false;
    }
  }

  function setFlight(throttle, speed, spray, buffet) {
    if (!ctx || !engineOsc) return;
    const t = ctx.currentTime;
    const rpm = 46 + throttle * 74;
    engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    engineOsc._partner.frequency.setTargetAtTime(rpm / 2, t, 0.08);
    engineOsc._filter.frequency.setTargetAtTime(320 + throttle * 900, t, 0.1);
    engineGain.gain.setTargetAtTime(0.015 + throttle * 0.075, t, 0.1);
    windGain.gain.setTargetAtTime(Math.min(0.16, speed * 0.0016 + spray * 0.07 + buffet * 0.05), t, 0.12);
    windGain._filter.frequency.setTargetAtTime(480 + speed * 9, t, 0.15);
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.12, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(g); g.connect(master);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  }

  return {
    ensureStarted,
    setFlight,
    ringChime() { tone(880, 0.28, 'sine', 0.14); tone(1318, 0.4, 'sine', 0.10); },
    touchdownThud(hard) { tone(hard ? 64 : 92, 0.32, 'sine', hard ? 0.3 : 0.16, 40); },
    splash() { tone(300, 0.5, 'triangle', 0.05, 120); },
    stallHorn() { tone(392, 0.16, 'square', 0.045); },
    featFanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.34, 'triangle', 0.12), i * 95)); },
    click() { tone(660, 0.06, 'triangle', 0.06); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.8;
      return muted;
    },
    silence() {
      if (!ctx) return;
      const t = ctx.currentTime;
      if (engineGain) engineGain.gain.setTargetAtTime(0, t, 0.15);
      if (windGain) windGain.gain.setTargetAtTime(0, t, 0.15);
    },
  };
}
