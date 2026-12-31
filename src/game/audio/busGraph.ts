export interface BusGraph {
  master: GainNode;
  sfx: GainNode;
  weapons: GainNode;
  explosions: GainNode;
  ui: GainNode;
  player: GainNode;
  music: GainNode;
  ambience: GainNode;
  engine: GainNode;
  warning: GainNode;
}

/** Baut den Master-Bus mit Glue-Kompressor, Limiter und den Einzelbussen auf. */
export function buildBusGraph(ctx: AudioContext, muted: boolean): BusGraph {
  const master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.82;

  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -10;
  glue.knee.value = 14;
  glue.ratio.value = 2.0;
  glue.attack.value = 0.008;
  glue.release.value = 0.2;

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -1.8;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.1;

  master.connect(glue);
  glue.connect(limiter);
  limiter.connect(ctx.destination);

  const bus = (gain = 1): GainNode => {
    const g = ctx.createGain();
    g.gain.value = gain;
    g.connect(master);
    return g;
  };
  const sfx = bus(1.0);
  const weapons = ctx.createGain();
  weapons.gain.value = 0.85;
  weapons.connect(sfx);
  const explosions = ctx.createGain();
  explosions.gain.value = 0.95;
  explosions.connect(sfx);
  const ui = ctx.createGain();
  ui.gain.value = 0.9;
  ui.connect(sfx);
  const player = ctx.createGain();
  player.gain.value = 0.95;
  player.connect(sfx);

  return {
    master,
    sfx,
    weapons,
    explosions,
    ui,
    player,
    music: bus(1.0),
    ambience: bus(1.0),
    engine: bus(1.0),
    warning: bus(1.0),
  };
}
