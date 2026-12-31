import * as THREE from 'three';
import { clamp, HDR, type PlayerMode } from '../constants';
import type { PlayerModel } from '../../graphics/models';
import type { Effects } from '../Effects';
import type { ShipSkin } from '../cosmetics';
import type { PlayerControl } from './loadout';

export interface PlayerPoseState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  bank: number;
  pitch: number;
}

/** Modell-Rig des Spielers: Flug-/Bodenmodell, Skin-Farben, Flammen, Schild und Triebwerksspur. */
export class PlayerRig {
  private readonly flightParts: THREE.Object3D[] = [];
  private trailAccumulator = 0;
  private trailIndex = 0;
  private readonly tmpA = new THREE.Vector3();

  constructor(
    readonly model: PlayerModel,
    private readonly effects: Effects,
  ) {
    this.flightParts = model.group.children.filter(
      (child) => child !== model.groundGroup && child !== model.shield && child !== model.engineLight,
    );
    this.applyModeVisual('flight');
  }

  applySkin(skin: ShipSkin): void {
    const m = this.model;
    m.hullMaterial.color.setHex(skin.hull);
    m.wingMaterial.color.setHex(skin.wing);
    m.glowMaterial.color.setRGB(skin.glow[0], skin.glow[1], skin.glow[2]);
    m.glowSolidMaterial.color.setRGB(skin.glowSolid[0], skin.glowSolid[1], skin.glowSolid[2]);
    m.flameMaterial.color.setRGB(skin.flame[0], skin.flame[1], skin.flame[2]);
    m.haloMaterial.color.setRGB(skin.glow[0] * 0.5, skin.glow[1] * 0.55, skin.glow[2] * 0.58);
    m.engineLight.color.setHex(skin.light);
  }

  applyModeVisual(mode: PlayerMode): void {
    for (const part of this.flightParts) part.visible = mode === 'flight';
    this.model.groundGroup.visible = mode === 'ground';
  }

  resetTrail(): void {
    this.trailAccumulator = 0;
  }

  setVisible(visible: boolean): void {
    this.model.group.visible = visible;
  }

  applyPose(state: PlayerPoseState, time: number): void {
    const bob = Math.sin(time * 2.2) * 0.07;
    const m = this.model;
    const isGround = m.groundGroup.visible;
    const y = isGround ? state.y - 0.18 + Math.sin(time * 2.2) * 0.025 : state.y + bob;
    m.group.position.set(state.x, y, state.z);
    if (isGround) {
      m.group.rotation.set(Math.sin(time * 1.8) * 0.012, state.yaw * 0.4, state.bank * 0.28);
    } else {
      m.group.rotation.set(state.pitch + Math.sin(time * 1.3) * 0.018, state.yaw, state.bank);
    }
  }

  syncTransform(state: PlayerPoseState, time: number, mode: PlayerMode, alive: boolean, invulnerable: number): void {
    this.applyPose(state, time);
    this.animateModel(time, { moveX: 0, moveZ: 0, pointerTarget: null, fire: false, focus: false }, mode, alive, invulnerable);
  }

  animateModel(time: number, control: PlayerControl, mode: PlayerMode, alive: boolean, invulnerable: number): void {
    const m = this.model;
    for (let i = 0; i < m.thrusters.length; i++) {
      const flame = m.thrusters[i];
      const flicker = 0.84 + 0.16 * Math.sin(time * (31 + i * 5.3) + i * 2.2) + 0.06 * Math.sin(time * 57 + i);
      const focusScale = control.focus ? 0.68 : 1;
      const fireBoost = control.fire ? 1.1 : 1.0;
      flame.scale.set(
        (0.84 + 0.1 * flicker) * focusScale,
        (0.84 + 0.1 * flicker) * focusScale,
        (0.72 + 0.3 * flicker) * focusScale * fireBoost,
      );
    }
    m.flameMaterial.opacity = 0.58 + 0.16 * Math.sin(time * 27);
    m.engineLight.intensity = 30 + 8 * Math.sin(time * 29) + (control.fire ? 6 : 0);

    m.haloGroup.rotation.y = time * 0.5;
    m.haloMaterial.opacity = 0.32 + 0.1 * Math.sin(time * 2.8);

    const shieldOn = alive && invulnerable > 0;
    m.shield.position.y = mode === 'ground' ? -0.55 : 0.05;
    m.shield.visible = shieldOn;
    if (shieldOn) {
      m.shieldMaterial.uniforms.uTime.value = time;
      const fadeIn = clamp((3.2 - invulnerable) / 0.25, 0, 1);
      const fadeOut = clamp(invulnerable / 0.45, 0, 1);
      (m.shieldMaterial.uniforms.uOpacity as THREE.IUniform<number>).value = Math.min(fadeIn, fadeOut) * 0.78;
    }
    if (!alive) m.shield.visible = false;
  }

  emitTrail(dt: number, focus: boolean, mode: PlayerMode, x: number, z: number): void {
    this.trailAccumulator += dt * (focus ? 0.72 : 1.25);
    const step = 0.021;
    if (mode === 'ground') {
      while (this.trailAccumulator > step * 2.2) {
        this.trailAccumulator -= step * 2.2;
        const side = this.trailIndex % 2 === 0 ? -0.48 : 0.48;
        this.trailIndex++;
        this.effects.engineTrail(x + side, 3.68, z + 1.22, HDR.amber, 0.7, 0.24);
      }
      return;
    }
    while (this.trailAccumulator > step) {
      this.trailAccumulator -= step;
      const anchor = this.model.engineAnchors[this.trailIndex % this.model.engineAnchors.length];
      this.trailIndex++;
      anchor.getWorldPosition(this.tmpA);
      this.effects.engineTrail(this.tmpA.x, this.tmpA.y, this.tmpA.z, HDR.cyan, 0.95, focus ? 0.24 : 0.32);
    }
  }
}
