import { CAMERA, WORLD, clamp, damp, easeInOutQuad } from './constants';
import { GameEnvironment } from './GameEnvironment';

export abstract class GameRuntime extends GameEnvironment {
  protected abstract updateRun(dt: number, rawDt: number): void;
  protected abstract handleGlobalKeys(): void;

  start(): void {
    if (this.running) return;
    this.running = true;

    const unlock = (): void => this.audio.ensure();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);

    window.addEventListener('resize', () => this.resize());
    window.addEventListener('blur', () => {
      if (this.state === 'playing') this.pause();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing') this.pause();
    });

    this.resize();
    this.enterTitle();
    this.lastFrame = performance.now();

    const frame = (now: number): void => {
      if (!this.running) return;
      const rawDt = Math.min(0.05, Math.max(0.0001, (now - this.lastFrame) / 1000));
      this.lastFrame = now;
      this.smoothedFps = this.smoothedFps * 0.92 + (1 / rawDt) * 0.08;
      try {
        this.tick(rawDt);
        this.render(rawDt);
        this.updateAdaptiveQuality(rawDt);
        if (!this.bootHidden) {
          this.bootHidden = true;
          this.hud.hideBoot();
        }
      } catch (error) {
        console.error('[VEYRON] Frame-Fehler:', error);
      }
      this.frameHandle = window.requestAnimationFrame(frame);
    };
    this.frameHandle = window.requestAnimationFrame(frame);
  }

  stop(): void {
    this.running = false;
    window.cancelAnimationFrame(this.frameHandle);
  }

  // -------------------------------------------------------------------------
  // Native Host (Android WebView)
  // -------------------------------------------------------------------------

  handleHostBack(): 'handled' | 'exit' {
    switch (this.state) {
      case 'title':
        return 'exit';
      case 'playing':
        this.pause();
        return 'handled';
      case 'paused':
      case 'gameover':
        this.enterTitle();
        return 'handled';
      case 'upgrade':
        return 'handled';
    }
  }

  handleHostBackground(): void {
    if (this.state === 'playing') this.pause();
    this.audio.suspendContext();
  }

  handleHostForeground(): void {
    this.audio.resumeContext();
  }

  // -------------------------------------------------------------------------
  // Modussteuerung
  // -------------------------------------------------------------------------

  protected tick(rawDt: number): void {
    this.handleGlobalKeys();

    if (this.state === 'paused' || this.state === 'upgrade') {
      this.audio.update('paused', false);
      this.input.endFrame();
      return;
    }

    let dtScale = 1;
    if (this.slowmoTimer > 0) {
      this.slowmoTimer = Math.max(0, this.slowmoTimer - rawDt);
      const progress = 1 - this.slowmoTimer / Math.max(0.001, this.slowmoDuration);
      dtScale = this.slowmoMin + (1 - this.slowmoMin) * easeInOutQuad(progress);
    }
    const dt = rawDt * dtScale;
    this.visualTime += dt;

    if (this.state === 'title') this.updateAttract(dt);
    else if (this.state === 'playing') this.updateRun(dt, rawDt);
    else this.updateAmbient(dt, 7.5);

    this.updateCamera(dt);
    this.audio.update(this.state, this.state === 'playing' && this.enemies.boss !== null && this.player.alive);
    this.input.endFrame();
  }

  protected updateAttract(dt: number): void {
    const speed = 8.6;
    const scrollDelta = speed * dt;
    this.scroll += scrollDelta;
    this.scenery.update(dt, this.visualTime, scrollDelta);
    if (this.motes.mesh.visible) this.motes.update(this.visualTime, this.scroll);

    const attractTarget = this.attractControl.pointerTarget as { x: number; z: number };
    attractTarget.x = clamp(this.fieldHalfWidth * 0.53 + Math.sin(this.visualTime * 0.42) * 1.9, -this.fieldHalfWidth + 1.4, this.fieldHalfWidth - 1.4);
    attractTarget.z = 2.2 + Math.cos(this.visualTime * 0.36) * 1.25;
    this.player.update(dt, this.visualTime, this.attractControl);
    this.projectiles.update(dt, this.visualTime);
    this.effects.update(dt);
    this.damageFlash = 0;
  }

  protected updateAmbient(dt: number, speed: number): void {
    const scrollDelta = speed * dt;
    this.scroll += scrollDelta;
    this.scenery.update(dt, this.visualTime, scrollDelta);
    if (this.motes.mesh.visible) this.motes.update(this.visualTime, this.scroll);
    this.effects.update(dt);
    this.projectiles.update(dt, this.visualTime);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.5);
  }

  protected updateCamera(dt: number): void {
    let targetX = 0;
    if (this.state === 'title' || this.state === 'playing' || this.state === 'paused' || this.state === 'upgrade') {
      targetX = this.player.x * CAMERA.parallaxX;
    }

    this.camX = damp(this.camX, targetX, 2.8, dt);
    const shake = this.effects.shake;
    const sx = (Math.random() - 0.5) * shake * 1.15;
    const sy = (Math.random() - 0.5) * shake * 0.85;
    const sz = (Math.random() - 0.5) * shake * 0.6;

    this.camera.position.set(this.camX + sx, this.camHeight + sy, this.camDistance + sz);
    this.camera.lookAt(
      this.camX * (this.portrait ? 0.7 : 1.67) + sx * 0.55,
      CAMERA.lookY + Math.abs(sy) * 0.25,
      this.camLookZ,
    );
    this.camera.updateMatrixWorld();
  }

  protected render(rawDt: number): void {
    const orbital = this.scatterSources[0];
    const bossSource = this.scatterSources[1];
    orbital.position.set(this.camX * 0.4, 48, -70);
    orbital.strength = 0.75;
    orbital.ambient = 0.016;

    const boss = this.enemies.boss;
    if (boss && boss.boss) {
      bossSource.position.set(boss.x, boss.y + 0.4, boss.z + 1.8);
      if (boss.state === 'dying') {
        bossSource.strength = 0.65;
      } else if (boss.boss.entering) {
        bossSource.strength = 0.16;
      } else {
        bossSource.strength = 0.3 + boss.boss.phase * 0.06;
      }
      bossSource.ambient = 0.007;
    } else {
      bossSource.strength = 0;
    }

    const lowHull = this.state === 'playing' && this.player.alive && this.player.hull / this.player.maxHull < 0.35;
    const pulse = lowHull ? 0.06 + 0.045 * Math.sin(this.visualTime * 5.2) : 0;
    const damage = clamp(this.damageFlash * 0.85 + pulse, 0, 1);

    if (this.water.mesh.visible) this.water.update(this.visualTime, this.scroll);
    if (this.citySurface.mesh.visible) this.citySurface.update(this.visualTime, this.scroll);
    this.pipeline.render(
      this.scene,
      this.camera,
      { time: this.visualTime, damage, scatterSources: this.scatterSources },
      rawDt,
    );
  }

  // -------------------------------------------------------------------------
  // Gameplay-Helfer
  // -------------------------------------------------------------------------

  protected getPointerTarget(): { x: number; z: number } | null {
    if (!this.input.pointerDown) return null;
    this.tmpNdc.set(this.input.pointerNdcX, this.input.pointerNdcY);
    this.raycaster.setFromCamera(this.tmpNdc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.pointerPlane, this.tmpHit);
    if (!hit) return null;
    this.pointerTargetScratch.x = clamp(hit.x, -this.fieldHalfWidth, this.fieldHalfWidth);
    this.pointerTargetScratch.z = clamp(hit.z, WORLD.playerMinZ, WORLD.playerMaxZ);
    return this.pointerTargetScratch;
  }
}
