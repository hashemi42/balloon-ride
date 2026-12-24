/** Wind and burner, synthesised in the browser so there are no audio files. */
class FlightSound {
  private ctx?: AudioContext;
  private master?: GainNode;
  private wind?: GainNode;
  private burner?: GainNode;
  private volume = 0.6;
  private windOn = true;
  private burnerOn = true;
  private flying = false;
  private burning = false;

  /** Must first be called from a click, or browsers keep it silent. */
  start() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = this.volume;
    master.connect(ctx.destination);

    const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    const layer = (type: BiquadFilterType, frequency: number, q: number) => {
      const source = ctx.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = frequency;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(master);
      source.start();
      return { gain, filter };
    };

    const wind = layer("lowpass", 420, 0.6);
    const gust = ctx.createOscillator();
    const gustDepth = ctx.createGain();
    gust.frequency.value = 0.09;
    gustDepth.gain.value = 170;
    gust.connect(gustDepth).connect(wind.filter.frequency);
    gust.start();

    this.ctx = ctx;
    this.master = master;
    this.wind = wind.gain;
    this.burner = layer("bandpass", 780, 0.4).gain;
  }

  private ramp(node: GainNode | undefined, value: number, seconds: number) {
    if (!node || !this.ctx) return;
    node.gain.setTargetAtTime(value, this.ctx.currentTime, seconds);
  }

  setVolume(value: number) {
    this.volume = value;
    this.ramp(this.master, value, 0.05);
  }

  /** Call when the state changes, not on every frame. */
  update(flying: boolean, burning: boolean) {
    this.flying = flying;
    this.burning = burning;
    this.ramp(this.wind, flying && this.windOn ? 0.35 : 0, 0.8);
    this.ramp(this.burner, flying && burning && this.burnerOn ? 0.55 : 0, burning ? 0.06 : 0.18);
  }

  /** Turns the wind or the burner roar on or off; the flame still shows. */
  enable(wind: boolean, burner: boolean) {
    this.windOn = wind;
    this.burnerOn = burner;
    this.update(this.flying, this.burning);
  }
}

export const sound = new FlightSound();
