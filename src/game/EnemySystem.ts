import * as THREE from 'three';
import { clamp, HDR, WORLD, type PlayerMode, type Rgb } from './constants';
import { hdrColor, type MaterialLibrary } from '../graphics/materials';
import { BALANCE_TUNING, computeEnemyArmor, damageMitigation } from './combatMath';
import { getWorld, type WorldDef } from './campaign';
import {
  createAsteroidModel,
  createBossModel,
  createLancerModel,
  createMantaModel,
  createMortarModel,
  createSaucerModel,
  createStraferModel,
  createSupportModel,
  createTankModel,
  createTurretModel,
  createWaspModel,
  type BossRefs,
  type BossVariant,
} from '../graphics/models';
import {
  BOSS_WORLD_MODS,
  DEFAULTS,
  DEATH_SCALE,
  ELITE_COLORS,
  normalizeRgb,
  type EliteAffix,
  type Enemy,
  type EnemyDomain,
  type EnemyEvents,
  type EnemyKind,
  type SpawnOptions,
} from './enemies/types';
import {
  updateAsteroid,
  updateLancer,
  updateManta,
  updateMortar,
  updateSaucer,
  updateStrafer,
  updateSupport,
  updateTank,
  updateTurret,
  updateWasp,
  type RegularBehaviorContext,
} from './enemies/behaviors';
export type { Enemy, EnemyDomain, EnemyEvents, EnemyKind, SpawnOptions } from './enemies/types';
import {
  startBossDying,
  triggerBossPhase,
  updateBoss,
  type BossContext,
} from './enemies/boss';
import type { ProjectileSystem } from './ProjectileSystem';
import type { Effects } from './Effects';
import type { AudioSystem } from './AudioSystem';
import type { Player } from './Player';

export class EnemySystem {
  readonly enemies: Enemy[] = [];
  events: EnemyEvents;
  /** Horizontaler Spielbereich (im Hochformat schmaler als im Querformat). */
  fieldHalfWidth: number = WORLD.halfWidth;

  private readonly root = new THREE.Group();
  private readonly markerMesh: THREE.InstancedMesh;
  private readonly shadowMesh: THREE.InstancedMesh;
  private readonly markerDummy = new THREE.Object3D();
  private readonly markerColor = new THREE.Color();
  private readonly eliteMaterials: Record<EliteAffix, THREE.MeshBasicMaterial>;
  private readonly pools: Record<EnemyKind, THREE.Group[]> = {
    wasp: [],
    lancer: [],
    manta: [],
    saucer: [],
    asteroid: [],
    turret: [],
    tank: [],
    mortar: [],
    strafer: [],
    support: [],
    boss: [],
  };
  private readonly bossPools: Record<BossVariant, THREE.Group[]> = {
    bastion: [],
    raptor: [],
    hive: [],
    leviathan: [],
  };
  private activeBoss: Enemy | null = null;
  private nextUid = 1;
  private readonly bossLight: THREE.PointLight;
  private readonly baseColors: Record<string, THREE.Color>;
  /** Aktueller Ruestungs-Multiplikator (Welt/Level/Ausruestungs-Vorsprung), vom Game gesetzt. */
  armorScale = 1;
  /** Ruestungsdurchdringung des Spielers, vom Game gesetzt. */
  playerArmorPen = 0;
  private readonly bossCtx: BossContext;
  private readonly regularCtx: RegularBehaviorContext;

  constructor(
    scene: THREE.Scene,
    private readonly lib: MaterialLibrary,
    private readonly projectiles: ProjectileSystem,
    private readonly effects: Effects,
    private readonly audio: AudioSystem,
    events: EnemyEvents,
  ) {
    this.root.name = 'Enemies';
    scene.add(this.root);
    this.events = events;
    // Dauerhaftes Boss-Licht (Intensität 0 außerhalb des Bosskampfs) –
    // verhindert Light-Count-Änderungen und damit Shader-Recompiles beim Spawn.
    this.bossLight = new THREE.PointLight(0xff6ab4, 0, 34, 2);
    this.bossLight.position.set(0, 8, -8);
    scene.add(this.bossLight);
    this.baseColors = {
      gold: this.lib.classicGold.color.clone(),
      orange: this.lib.classicOrange.color.clone(),
      steel: this.lib.classicSteel.color.clone(),
      accent: this.lib.enemyAccent.color.clone(),
      xeno: this.lib.enemyXeno.color.clone(),
      hull: this.lib.enemyHull.color.clone(),
      bossHull: this.lib.bossHull.color.clone(),
      bossCore: this.lib.bossCore.color.clone(),
      ring: this.lib.ringMetal.color.clone(),
    };
    // Dezente Boden-Domain-Outline statt greller additiver Ringe (1.7.0); darunter ein weicher Schatten.
    const markerGeo = new THREE.RingGeometry(0.84, 1.0, 26);
    markerGeo.rotateX(-Math.PI / 2);
    const markerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: true,
      fog: false,
    });
    this.markerMesh = new THREE.InstancedMesh(markerGeo, markerMat, 72);
    this.markerMesh.name = 'EnemyDomainOutline';
    this.markerMesh.frustumCulled = false;
    this.markerMesh.renderOrder = 8;
    this.markerMesh.count = 0;
    scene.add(this.markerMesh);
    this.markerColor.setRGB(0, 0, 0);
    for (let i = 0; i < 72; i++) this.markerMesh.setColorAt(i, this.markerColor);
    if (this.markerMesh.instanceColor) this.markerMesh.instanceColor.needsUpdate = true;

    const shadowGeo = new THREE.CircleGeometry(1.0, 20);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x02040a,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    });
    this.shadowMesh = new THREE.InstancedMesh(shadowGeo, shadowMat, 72);
    this.shadowMesh.name = 'EnemyGroundShadows';
    this.shadowMesh.frustumCulled = false;
    this.shadowMesh.renderOrder = 6;
    this.shadowMesh.count = 0;
    scene.add(this.shadowMesh);

    const eliteMats = {} as Record<EliteAffix, THREE.MeshBasicMaterial>;
    for (const affix of Object.keys(ELITE_COLORS) as EliteAffix[]) {
      const [r, g, b] = ELITE_COLORS[affix];
      eliteMats[affix] = new THREE.MeshBasicMaterial({
        color: new THREE.Color().setRGB(Math.min(1, r * 0.35), Math.min(1, g * 0.35), Math.min(1, b * 0.35)),
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        toneMapped: false,
        fog: false,
      });
    }
    this.eliteMaterials = eliteMats;

    const self = this;
    this.regularCtx = {
      projectiles: this.projectiles,
      effects: this.effects,
      audio: this.audio,
      enemies: this.enemies,
      get fieldHalfWidth() {
        return self.fieldHalfWidth;
      },
    };
    this.bossCtx = {
      projectiles: this.projectiles,
      effects: this.effects,
      audio: this.audio,
      lib: this.lib,
      events: this.events,
      enemies: this.enemies,
      get fieldHalfWidth() {
        return self.fieldHalfWidth;
      },
      spawn: (options) => this.spawn(options),
      release: (e) => this.release(e),
    };
    this.prewarm();
  }

  /** FÃ¤rbt Gegner- und Boss-Grundmaterialien pro Welt (World-Familien-Palette). */
  applyWorldTheme(world: WorldDef): void {
    const base = this.baseColors;
    if (world.index === 0) {
      this.lib.classicGold.color.copy(base.gold);
      this.lib.classicOrange.color.copy(base.orange);
      this.lib.classicSteel.color.copy(base.steel);
      this.lib.enemyAccent.color.copy(base.accent);
      this.lib.enemyXeno.color.copy(base.xeno);
      this.lib.enemyHull.color.copy(base.hull);
      this.lib.bossHull.color.copy(base.bossHull);
      this.lib.bossCore.color.copy(base.bossCore);
      this.lib.ringMetal.color.copy(base.ring);
      return;
    }
    const p = normalizeRgb(world.neonPalette[0]);
    const s = normalizeRgb(world.neonPalette[1]);
    const tint = (baseColor: THREE.Color, target: [number, number, number], amount: number): THREE.Color =>
      baseColor.clone().lerp(new THREE.Color(target[0], target[1], target[2]), amount);
    this.lib.classicGold.color.copy(tint(base.gold, p, 0.58));
    this.lib.classicOrange.color.copy(tint(base.orange, s, 0.58));
    this.lib.classicSteel.color.copy(tint(base.steel, p, 0.24));
    this.lib.enemyAccent.color.copy(tint(base.accent, s, 0.58));
    this.lib.enemyXeno.color.copy(tint(base.xeno, p, 0.48));
    this.lib.enemyHull.color.copy(tint(base.hull, p, 0.38));
    this.lib.bossHull.color.copy(tint(base.bossHull, p, 0.36));
    this.lib.bossCore.color.copy(tint(base.bossCore, p, 0.42));
    this.lib.ringMetal.color.copy(tint(base.ring, s, 0.36));
  }

  private applyBossPalette(refs: BossRefs, cycle: number): void {
    const world = getWorld(cycle);
    const p = world.neonPalette[0] ?? [1.2, 0.3, 0.8];
    const s = world.neonPalette[1] ?? [0.2, 1.0, 1.4];
    const eye = world.searchlightColors[0] ?? p;
    const tintables = refs.tintables;
    if (!tintables) return;
    tintables.glowA.color.copy(hdrColor([p[0] * 0.8, p[1] * 0.8, p[2] * 0.8]));
    tintables.glowB.color.copy(hdrColor([s[0] * 0.85, s[1] * 0.85, s[2] * 0.85]));
    tintables.eye.color.copy(hdrColor([eye[0] * 0.95, eye[1] * 0.95, eye[2] * 0.95]));
    tintables.extra?.forEach((m) => m.color.copy(hdrColor([s[0] * 0.9, s[1] * 0.9, s[2] * 0.9])));
    refs.weakMaterial?.color.copy(hdrColor([Math.max(2.6, eye[0] * 0.9 + 1.4), Math.max(2.0, eye[1] * 0.9 + 1.2), 0.75]));
  }

  /** Erzeugt alle Gegnermodelle (inkl. Boss) im Voraus, damit im Kampf keine
   *  Geometrie-/Material-Erzeugung und kein Shader-Upload mehr stattfindet. */
  private prewarm(): void {
    const counts: Record<EnemyKind, number> = { wasp: 18, lancer: 5, manta: 4, saucer: 4, asteroid: 10, turret: 4, tank: 3, mortar: 3, strafer: 4, support: 2, boss: 0 };
    for (const kind of Object.keys(counts) as EnemyKind[]) {
      for (let i = 0; i < counts[kind]; i++) {
        const group = this.acquire(kind);
        group.visible = false;
        // Im Szenengraphen belassen (unsichtbar), damit renderer.compile()
        // die Shader aller Gegnermaterialien bereits beim Boot vorwaermt.
        this.pools[kind].push(group);
      }
    }
    for (const variant of Object.keys(this.bossPools) as BossVariant[]) {
      const group = this.acquire('boss', variant);
      group.visible = false;
      this.bossPools[variant].push(group);
    }
  }

  get aliveCount(): number {
    let count = 0;
    for (const e of this.enemies) if (e.state === 'active') count++;
    return count;
  }

  get boss(): Enemy | null {
    return this.activeBoss && this.activeBoss.state !== 'dead' ? this.activeBoss : null;
  }

  clear(): void {
    for (const e of this.enemies) {
      if (e.state !== 'dead') this.release(e);
      e.state = 'dead';
    }
    this.enemies.length = 0;
    this.activeBoss = null;
    this.bossLight.intensity = 0;
  }

  spawn(options: SpawnOptions): Enemy | null {
    const kind = options.kind;
    if (kind === 'boss' && this.activeBoss) return null;

    const def = DEFAULTS[kind];
    const bossVariant: BossVariant = kind === 'boss' ? options.bossVariant ?? 'bastion' : 'bastion';
    const group = this.acquire(kind, bossVariant);
    const hpMul = options.hpMul ?? 1;
    const scoreMul = options.scoreMul ?? 1;
    const cycle = options.cycle ?? 0;
    const scaleMul = options.scaleMul ?? 1;
    const miniBoss = kind === 'boss' && options.mini === true;
    const bossScaleMul = miniBoss ? 0.72 : 1;
    const baseScale = def.scale * scaleMul * (kind === 'boss' ? bossScaleMul : 1) * (options.elite ? 1.12 : 1);
    const sizeMul = kind === 'asteroid' ? scaleMul : 1;
    const elite: EliteAffix | null = kind === 'boss' ? null : options.elite ?? null;
    const eliteHpMul = elite ? BALANCE_TUNING.eliteHpScale : 1;

    const x = clamp(options.x, -(this.fieldHalfWidth + 0.9), this.fieldHalfWidth + 0.9);
    const y = options.y ?? def.y;
    const z = options.z ?? WORLD.spawnZ;

    group.position.set(x, y, z);
    group.rotation.set(0, 0, 0);
    group.scale.setScalar(baseScale);
    group.visible = true;
    const oldAura = group.children.find((c) => c.userData.eliteAura === true);
    if (oldAura) group.remove(oldAura);
    if (elite) {
      const aura = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), this.eliteMaterials[elite]);
      aura.name = 'EliteAura';
      aura.userData.eliteAura = true;
      aura.position.set(0, 2.15, 0);
      aura.renderOrder = 20;
      group.add(aura);
    }

    const enemy: Enemy = {
      uid: this.nextUid++,
      kind,
      group,
      x,
      z,
      y,
      baseX: x,
      baseY: y,
      hp: def.hp * hpMul * sizeMul * eliteHpMul,
      maxHp: def.hp * hpMul * sizeMul * eliteHpMul,
      radius: def.radius * sizeMul * (kind === 'boss' ? bossScaleMul : 1),
      scoreValue: Math.round(def.score * scoreMul * sizeMul),
      state: 'active',
      hittable: true,
      age: 0,
      phase: options.phase ?? Math.random() * Math.PI * 2,
      amplitude: options.amplitude ?? 0.9 + Math.random() * 0.9,
      freq: options.freq ?? 2.1 + Math.random() * 1.2,
      ownVz: def.vz + (kind === 'wasp' || kind === 'manta' ? cycle * 0.35 : kind === 'asteroid' ? Math.min(2.2, cycle * 0.18) : 0),
      hoverZ: options.hoverZ ?? -13.5 + Math.random() * 4.0,
      hoverTime: options.hoverTime ?? 4.0 + Math.random() * 2.0,
      strafeAmp: options.strafeAmp ?? 2.8 + Math.random() * 1.5,
      strafeFreq: options.strafeFreq ?? 1.0 + Math.random() * 0.4,
      substate: 'enter',
      stateTimer: 0,
      fireTimer: 0.9 + Math.random() * 0.4,
      burstLeft: 0,
      burstTimer: 0,
      burstIndex: 0,
      hitFlash: 0,
      drop: options.drop ?? null,
      bulletSpeedMul: options.bulletSpeedMul ?? 1,
      baseScale,
      cycle,
      domain: options.domain ?? (kind === 'turret' || kind === 'tank' || kind === 'mortar' || kind === 'strafer' ? 'surface' : 'air'),
      armor: computeEnemyArmor(kind, this.armorScale * (elite === 'armored' ? 1.5 : 1), options.armor),
      markTimer: 0,
      slowTimer: 0,
      slowFactor: 1,
      aimTelegraph: false,
      boss: null,
      elite,
      eliteShield: elite === 'shielded' ? 70 * Math.max(1, hpMul) : 0,
      linked: false,
      supportTimer: 0,
    };

    if (kind === 'boss') {
      const refs = group.userData.refs as BossRefs;
      refs.ringA.rotation.set(0, 0, 0);
      refs.ringB.rotation.set(1.12, 0, 0.34);
      refs.eye.scale.set(1, 0.68, 0.56);
      refs.light.intensity = 55;
      enemy.hittable = false;
      enemy.phase = 0;
      enemy.baseY = y;
      enemy.baseX = 0;
      enemy.boss = {
        refs,
        time: 0,
        phase: 1,
        entering: true,
        fanTimer: 1.3,
        aimedTimer: 1.6,
        spiralTimer: 1.8,
        escortTimer: 3.2,
        spiralAngle: Math.random() * Math.PI * 2,
        fanIndex: 0,
        dying: false,
        dyingTimer: 0,
        explosionTimer: 0,
        explosions: 0,
        targetZ: miniBoss ? -10.0 : -7.2,
        maxPhases: miniBoss ? 2 : 3,
        name: options.bossName ?? 'VEYRON-KERN',
        mini: miniBoss,
        variant: bossVariant,
        phaseGrace: 1.1,
        wallTimer: 2.6,
        sporeTimer: 2.8,
        wallIndex: 0,
        weakFlash: 0,
        // Phasen-Domänen: Phase I nur Bodenmodus, Phase II nur Flugmodus, Phase III (Weltboss) beide.
        weakDomains: miniBoss ? ['surface', 'air'] : ['surface', 'air', 'any'],
        protocol: miniBoss ? options.bossProtocol ?? 'standard' : 'standard',
        weakOffsetX: 0,
        specialTimer: 4.4,
        specialIndex: 0,
        dashTimer: 0,
        worldMod: BOSS_WORLD_MODS[Math.max(0, Math.min(BOSS_WORLD_MODS.length - 1, cycle))].name,
      };
      this.applyBossPalette(refs, cycle);
      enemy.x = 0;
      enemy.z = -46;
      this.activeBoss = enemy;
    }

    this.enemies.push(enemy);
    return enemy;
  }

  effectiveDomain(enemy: Enemy): EnemyDomain {
    if (enemy.kind === 'boss' && enemy.boss) {
      return enemy.boss.weakDomains[Math.max(0, Math.min(enemy.boss.weakDomains.length - 1, enemy.boss.phase - 1))] ?? 'any';
    }
    return enemy.domain;
  }

  requiredMode(enemy: Enemy): 'flight' | 'ground' | 'any' {
    const domain = this.effectiveDomain(enemy);
    return domain === 'air' ? 'flight' : domain === 'surface' ? 'ground' : 'any';
  }

  /** Schadensmultiplikator je Modus/Domäne: passend 1, Luftziele im Boden 0,35, Oberfläche/Boss falsch = immun. */
  modeDamageMultiplier(enemy: Enemy, mode: PlayerMode): number {
    const required = this.requiredMode(enemy);
    if (required === 'any' || required === mode) return 1;
    if (enemy.kind === 'boss' || this.effectiveDomain(enemy) === 'surface') return 0;
    return 0.35;
  }

  canDamage(enemy: Enemy, mode: PlayerMode): boolean {
    return this.modeDamageMultiplier(enemy, mode) > 0;
  }

  hitEnemy(
    enemy: Enemy,
    damage: number,
    hitX: number,
    hitY: number,
    hitZ: number,
    mode?: PlayerMode,
    armorPen = this.playerArmorPen,
  ): 'ignored' | 'hit' | 'killed' | 'immune' {
    if (enemy.state !== 'active' || !enemy.hittable) return 'ignored';
    if (mode) {
      const modeMul = this.modeDamageMultiplier(enemy, mode);
      if (modeMul <= 0) {
        this.effects.hitSpark(hitX, hitY, hitZ, [1.9, 1.35, 0.45], 0.55);
        return 'immune';
      }
      damage *= modeMul;
    }
    // Elite: Phasenversatz (Quantum) laesst Angriffe gelegentlich durchgleiten.
    if (enemy.elite === 'phased' && enemy.markTimer <= 0 && Math.random() < 0.2) {
      this.effects.hitSpark(hitX, hitY, hitZ, ELITE_COLORS.phased, 0.7);
      return 'ignored';
    }
    // Boss-Schwachstelle: leuchtender Frontkern (1.7.0 auf die sichtbare Kernflaeche begrenzt), 2x Schaden & ignoriert Ruestung.
    let weakHit = false;
    if (enemy.kind === 'boss' && enemy.boss && !enemy.boss.dying) {
      const dxWeak = hitX - (enemy.x + enemy.boss.weakOffsetX);
      const dzWeak = hitZ - enemy.z;
      if (Math.abs(dxWeak) <= 1.15 && dzWeak >= enemy.radius * 0.15 && dzWeak <= enemy.radius + 1.5) {
        weakHit = true;
        damage *= 2.0;
        enemy.boss.weakFlash = 0.24;
        this.effects.hitSpark(hitX, hitY, hitZ, [3.4, 2.5, 0.8], 1.6);
        this.events.onWeakHit?.(enemy, hitX, hitY, hitZ);
      }
    }
    // Markierung: +20 % Schaden aus allen Quellen, solange der Timer läuft.
    let finalDamage = enemy.markTimer > 0 ? damage * 1.2 : damage;
    // Elite-Faehigkeiten und Support-Link reduzieren eingehenden Schaden.
    if (enemy.elite === 'shielded' && enemy.eliteShield > 0) {
      finalDamage *= 0.55;
      enemy.eliteShield = Math.max(0, enemy.eliteShield - finalDamage);
      if (enemy.eliteShield <= 0) this.effects.hitSpark(enemy.x, enemy.y + 0.6, enemy.z, ELITE_COLORS.shielded, 1.2);
    } else if (enemy.elite === 'cryo') {
      finalDamage *= 0.78;
    }
    if (enemy.linked) finalDamage *= BALANCE_TUNING.supportLinkFactor;
    // Ruestung: hyperbolische Schadensreduktion DR = armor / (armor + K), Schwachstelle ignoriert Ruestung.
    if (!weakHit && enemy.armor > 0) {
      finalDamage *= 1 - damageMitigation(enemy.armor, armorPen);
    }
    enemy.hp -= finalDamage;
    enemy.hitFlash = 0.12;

    if (enemy.kind === 'boss') {
      this.effects.hitSpark(hitX, hitY, hitZ, HDR.magenta, 0.65);
      const boss = enemy.boss;
      if (!boss || boss.dying) return 'ignored';
      if (enemy.hp <= 0) {
        enemy.hp = 0;
        startBossDying(this.bossCtx, enemy, boss);
        return 'killed';
      }
      const ratio = enemy.hp / enemy.maxHp;
      const phase = boss.maxPhases <= 2 ? (ratio > 0.5 ? 1 : 2) : ratio > 0.66 ? 1 : ratio > 0.33 ? 2 : 3;
      // Nie mehr als eine Phase pro Treffer überspringen (sonst gingen Phasen-Ansagen/Timer verloren)
      const nextPhase = Math.min(phase, boss.phase + 1);
      if (nextPhase > boss.phase) {
        boss.phase = nextPhase;
        triggerBossPhase(this.bossCtx, enemy, boss);
      }
      return 'hit';
    }

    this.effects.hitSpark(hitX, hitY, hitZ, HDR.amber, 0.6);
    if (enemy.hp <= 0) {
      this.killRegular(enemy);
      return 'killed';
    }
    return 'hit';
  }

  update(dt: number, time: number, scrollDelta: number, player: Player): void {
    let write = 0;
    // Support-Links werden pro Frame komplett neu aufgebaut (vor den Verhaltens-Updates).
    for (let i = 0; i < this.enemies.length; i++) this.enemies[i].linked = false;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.state === 'dead') continue;
      if (e.markTimer > 0) e.markTimer = Math.max(0, e.markTimer - dt);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      const isBoss = e.kind === 'boss';
      const slowImmune = e.elite === 'cryo';
      const slow = !isBoss && !slowImmune && e.slowTimer > 0 ? clamp(e.slowFactor, 0.15, 1) : 1;
      const edt = dt * slow;
      const escroll = scrollDelta * slow;
      e.age += edt;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.elite === 'regenerator' && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.012 * dt);

      if (isBoss) {
        updateBoss(this.bossCtx, e, dt, time, player);
      } else {
        if (e.kind === 'wasp') updateWasp(this.regularCtx, e, edt, time, escroll);
        else if (e.kind === 'lancer') updateLancer(this.regularCtx, e, edt, time, escroll, player);
        else if (e.kind === 'manta') updateManta(this.regularCtx, e, edt, time, escroll, player);
        else if (e.kind === 'saucer') updateSaucer(this.regularCtx, e, edt, time, escroll, player);
        else if (e.kind === 'turret') updateTurret(this.regularCtx, e, edt, time, escroll, player);
        else if (e.kind === 'tank') updateTank(this.regularCtx, e, edt, time, escroll, player);
        else if (e.kind === 'mortar') updateMortar(this.regularCtx, e, edt, time, escroll, player);
        else if (e.kind === 'strafer') updateStrafer(this.regularCtx, e, edt, time, escroll, player);
        else if (e.kind === 'support') updateSupport(this.regularCtx, e, edt, time, escroll);
        else updateAsteroid(this.regularCtx, e, edt, time, escroll);

        const flash = 1 + e.hitFlash * 0.22;
        e.group.scale.setScalar(e.baseScale * flash);

        if (e.z > WORLD.despawnZ) {
          this.release(e);
          e.state = 'dead';
        }
      }

      if (e.state !== 'dead') this.enemies[write++] = e;
    }
    this.enemies.length = write;
    this.renderMarkerRings(time);
  }

  private renderMarkerRings(time: number): void {
    let count = 0;
    for (let i = 0; i < this.enemies.length && count < 72; i++) {
      const e = this.enemies[i];
      if (e.state !== 'active' || !e.hittable || e.kind === 'boss') continue;
      const surface = e.domain === 'surface';
      const pulse = 1 + 0.03 * Math.sin(time * 3.4 + e.uid * 1.7);
      // Weicher Bodenschatten (NormalBlending) statt additivem Leuchtring.
      this.markerDummy.position.set(e.x + 0.18, surface ? 3.12 : 3.06, e.z - 0.12);
      this.markerDummy.rotation.set(0, 0, 0);
      this.markerDummy.scale.set(e.radius * 1.12 * pulse, 1, e.radius * 0.82 * pulse);
      this.markerDummy.updateMatrix();
      this.shadowMesh.setMatrixAt(count, this.markerDummy.matrix);
      // Dezente, nicht-additive Domain-Outline direkt auf dem Boden.
      this.markerDummy.position.set(e.x, surface ? 3.2 : 3.14, e.z);
      this.markerDummy.rotation.set(0, time * (surface ? 0.16 : -0.12) + e.uid, 0);
      this.markerDummy.scale.setScalar(e.radius * 1.04);
      this.markerDummy.updateMatrix();
      this.markerMesh.setMatrixAt(count, this.markerDummy.matrix);
      if (surface) this.markerColor.setRGB(0.78, 0.44, 0.16);
      else this.markerColor.setRGB(0.26, 0.52, 0.74);
      this.markerMesh.setColorAt(count, this.markerColor);
      count++;
    }
    this.markerMesh.count = count;
    this.shadowMesh.count = count;
    if (count > 0) {
      this.markerMesh.instanceMatrix.needsUpdate = true;
      this.shadowMesh.instanceMatrix.needsUpdate = true;
      if (this.markerMesh.instanceColor) this.markerMesh.instanceColor.needsUpdate = true;
    }
  }

  // -------------------------------------------------------------------------
  // Pooling / Lebenszyklus
  // -------------------------------------------------------------------------

  private killRegular(e: Enemy): void {
    const scale = DEATH_SCALE[e.kind];
    let palette: Rgb[];
    let ringColor: Rgb = HDR.amber;
    if (e.kind === 'wasp') {
      palette = [HDR.gold, HDR.amber, [3.2, 1.85, 0.55], HDR.ice];
      ringColor = HDR.amber;
    } else if (e.kind === 'lancer') {
      palette = [HDR.amber, HDR.gold, [3.4, 1.05, 0.28], HDR.ice, [0.7, 0.75, 0.85]];
    } else if (e.kind === 'saucer') {
      palette = [HDR.amber, HDR.magenta, HDR.rose, HDR.ice, [3.2, 1.2, 0.35]];
      ringColor = HDR.rose;
    } else if (e.kind === 'asteroid') {
      palette = [HDR.amber, [2.0, 1.25, 0.62], HDR.ice, [2.4, 0.72, 0.28], [0.55, 0.5, 0.58]];
      ringColor = HDR.amber;
    } else {
      palette = [HDR.amber, HDR.gold, HDR.rose, HDR.ice, [3.3, 0.9, 0.22]];
    }
    this.effects.explosion(e.x, e.y, e.z, { scale, palette, ringColor });
    if (e.kind === 'asteroid') this.audio.asteroidBreak(scale, e.x / 14);
    else this.audio.explosion(scale, e.x / 14);
    if (e.kind === 'support') {
      for (const o of this.enemies) if (o.uid !== e.uid) o.linked = false;
      this.effects.hitSpark(e.x, e.y, e.z, HDR.cyan, 1.5);
    }

    const evt = e;
    e.state = 'dead';
    this.release(e);
    this.events.onEnemyKilled(evt);
  }

  private acquire(kind: EnemyKind, bossVariant: BossVariant = 'bastion'): THREE.Group {
    if (kind === 'boss') {
      const bossPool = this.bossPools[bossVariant];
      const pooledBoss = bossPool.pop();
      if (pooledBoss) {
        this.root.add(pooledBoss);
        return pooledBoss;
      }
      const boss = createBossModel(this.lib, this.bossLight, bossVariant);
      boss.group.userData.refs = boss.refs;
      boss.group.userData.bossVariant = bossVariant;
      this.root.add(boss.group);
      return boss.group;
    }
    const pool = this.pools[kind];
    const pooled = pool.pop();
    if (pooled) {
      this.root.add(pooled);
      return pooled;
    }
    let group: THREE.Group;
    if (kind === 'wasp') group = createWaspModel(this.lib);
    else if (kind === 'lancer') group = createLancerModel(this.lib);
    else if (kind === 'manta') group = createMantaModel(this.lib);
    else if (kind === 'saucer') group = createSaucerModel(this.lib);
    else if (kind === 'asteroid') group = createAsteroidModel(this.lib);
    else if (kind === 'turret') group = createTurretModel(this.lib);
    else if (kind === 'tank') group = createTankModel(this.lib);
    else if (kind === 'mortar') group = createMortarModel(this.lib);
    else if (kind === 'strafer') group = createStraferModel(this.lib);
    else group = createSupportModel(this.lib);
    this.root.add(group);
    return group;
  }

  private release(e: Enemy): void {
    e.group.visible = false;
    const aura = e.group.children.find((c) => c.userData.eliteAura === true);
    if (aura) e.group.remove(aura);
    if (e.group.parent !== this.root && e.group.parent) e.group.parent.remove(e.group);
    if (!e.group.parent) this.root.add(e.group);
    if (e.kind === 'boss') {
      const variant = (e.boss?.variant ?? e.group.userData.bossVariant ?? 'bastion') as BossVariant;
      this.bossPools[variant].push(e.group);
      this.bossLight.intensity = 0;
      if (this.activeBoss === e) this.activeBoss = null;
    } else {
      this.pools[e.kind].push(e.group);
    }
  }
}
