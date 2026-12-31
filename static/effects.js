// Short synthesized sound effects. No samples, background playback or network requests.
let audio, noise;
export function effect(name) {
  try {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    const c = (audio ??= new Context());
    if (c.state === "suspended") c.resume().catch(() => {});
    const now = c.currentTime;
    function envelope(source, out, length, volume) {
      const gain = c.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
      out.connect(gain);
      gain.connect(c.destination);
      source.start(now);
      source.stop(now + length + 0.01);
    }
    function ping(hz, length, volume, end = hz) {
      const o = c.createOscillator();
      o.frequency.setValueAtTime(hz, now);
      o.frequency.exponentialRampToValueAtTime(end, now + length);
      envelope(o, o, length, volume);
    }
    function rustle(hz, length, volume) {
      if (!noise) {
        noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
        const pcm = noise.getChannelData(0);
        for (let i = 0; i < pcm.length; i++) pcm[i] = Math.random() * 2 - 1;
      }
      const n = c.createBufferSource(),
        f = c.createBiquadFilter();
      n.buffer = noise;
      f.type = "bandpass";
      f.frequency.value = hz;
      f.Q.value = 0.7;
      n.connect(f);
      envelope(n, f, length, volume);
    }
    switch (name) {
      case "answer":
      case "right":
      case "chord":
        // One bell strike with inharmonic partials.
        [242, 491, 628, 1109, 1392, 2028].forEach((f, i) =>
          ping(f, 2.4 / (i * 0.6 + 1), 0.064 / (i + 1)),
        );
        rustle(390, 0.14, 0.12);
        break;
      case "parry":
      case "forge":
        ping(1064, 0.54, 0.035);
        ping(1806, 0.42, 0.023);
        rustle(2210, 0.17, 0.23);
        break;
      case "attack":
      case "heavy":
        rustle(810, 0.34, 0.32);
        ping(160, 0.22, 0.11, 56);
        break;
      case "parts":
      case "listen":
      case "wire":
      case "lamp":
        rustle(1880, 0.43, 0.105);
        ping(600, 0.095, 0.021, 560);
        break;
      case "shot":
        rustle(420, 0.43, 0.35);
        ping(125, 0.37, 0.09, 36);
        break;
      case "step":
        rustle(710, 0.18, 0.1);
        ping(242, 0.07, 0.02, 132);
        break;
      case "done":
        ping(920, 0.55, 0.033);
        ping(1847, 0.25, 0.016);
        break;
      default:
        ping(510, 0.095, 0.028, 306);
    }
  } catch {
    /* Audio may be unavailable in the embedded browser. */
  }
}
