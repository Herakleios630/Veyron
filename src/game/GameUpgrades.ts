import { HDR } from './constants';
import { type Pickup } from './PickupSystem';
import { rollUpgradeChoices, type UpgradeChoice } from './weapons';
import { GameFlak } from './GameFlak';

export abstract class GameUpgrades extends GameFlak {
  protected abstract syncHud(): void;

  protected addPickupScore(points: number, pickup: Pickup, variant: 'power' | 'repair', label: string): void {
    this.score += points;
    if (this.score > this.highscore) this.highscore = this.score;
    this.popupWorld(label, pickup.x, pickup.y + 0.8, pickup.z, variant, false);
  }

  protected applyPickup(pickup: Pickup): void {
    this.pickups.collect(pickup);
    switch (pickup.kind) {
      case 'upgrade':
        this.effects.pickupBurst(pickup.x, pickup.y, pickup.z, HDR.amber);
        this.hud.flashPickup();
        this.openUpgradeChoice();
        return;
      case 'repair': {
        if (this.player.hull < this.player.maxHull) {
          const healed = this.player.heal(40);
          this.popupWorld(`+${healed} HÜLLE`, pickup.x, pickup.y + 0.8, pickup.z, 'repair', true);
        } else {
          this.addPickupScore(300, pickup, 'repair', '+300');
        }
        this.audio.repair();
        this.effects.pickupBurst(pickup.x, pickup.y, pickup.z, HDR.green);
        this.hud.flashPickup();
        break;
      }
      case 'life': {
        if (this.player.grantLife()) {
          this.popupWorld('+1 LEBEN', pickup.x, pickup.y + 0.8, pickup.z, 'power', true);
          this.audio.powerup();
        } else {
          this.addPickupScore(500, pickup, 'power', '+500');
        }
        this.effects.pickupBurst(pickup.x, pickup.y, pickup.z, [2.2, 0.6, 1.0]);
        this.hud.flashPickup();
        break;
      }
      case 'shield': {
        if (this.player.grantShieldCharge()) {
          this.popupWorld('+1 SCHILD', pickup.x, pickup.y + 0.8, pickup.z, 'power', true);
          this.audio.shieldRestore();
        } else {
          this.addPickupScore(400, pickup, 'power', '+400');
          this.audio.click();
        }
        this.effects.pickupBurst(pickup.x, pickup.y, pickup.z, HDR.ice);
        this.hud.flashPickup();
        break;
      }
      case 'credits': {
        const gain = 15 + Math.floor(Math.random() * 11);
        this.credits += gain;
        this.saveCredits();
        this.addPickupScore(150, pickup, 'power', `+${gain} CR`);
        this.audio.click();
        this.effects.pickupBurst(pickup.x, pickup.y, pickup.z, HDR.gold);
        this.hud.flashPickup();
        this.hud.setCredits(this.credits);
        break;
      }
    }
    this.syncHud();
  }

  protected openUpgradeChoice(): void {
    if (this.state !== 'playing') return;
    this.swapTargetChoice = null;
    this.upgradeChoices = rollUpgradeChoices(this.player.getBuildSnapshot(), Math.random, {
      primary: this.runBaselinePrimary,
      secondary: this.runBaselineSecondary,
    });
    if (this.waves.worldIndex === 0 && this.waves.levelIndex <= 3 && !this.onboardUpgradeShown) {
      this.onboardUpgradeShown = true;
      this.hud.announce('UPGRADE-KAPSEL', 'MODUL WÄHLEN', 'Tippe 1–3 · R = Reroll · freie Slots direkt belegbar', 'normal', 1.6);
    }
    this.state = 'upgrade';
    this.input.clearHeld();
    this.hud.showUpgrade(this.upgradeChoices);
    this.hud.setReroll(this.upgradeRerolls);
    this.hud.setMode('upgrade');
    this.audio.upgradeOpen();
  }

  /** Ein Reroll-Token pro Level: zieht alle drei Karten neu (nicht identisch zum vorherigen Angebot). */
  protected rerollUpgrade(): void {
    if (this.state !== 'upgrade' || this.swapTargetChoice || this.upgradeRerolls <= 0) return;
    this.upgradeRerolls--;
    const prevKey = this.upgradeChoices.map((c) => c.title).sort().join('|');
    let next = this.upgradeChoices;
    for (let attempt = 0; attempt < 8; attempt++) {
      next = rollUpgradeChoices(this.player.getBuildSnapshot(), Math.random, {
        primary: this.runBaselinePrimary,
        secondary: this.runBaselineSecondary,
      });
      if (next.map((c) => c.title).sort().join('|') !== prevKey) break;
    }
    this.upgradeChoices = next;
    this.hud.showUpgrade(next);
    this.hud.setReroll(this.upgradeRerolls);
    this.audio.click();
  }

  protected chooseUpgrade(index: number): void {
    if (this.state !== 'upgrade' || this.swapTargetChoice) return;
    const choice = this.upgradeChoices[index];
    if (!choice) return;

    const isWeaponChoice = choice.kind === 'primary' || choice.kind === 'secondary';
    if (isWeaponChoice && choice.acquire) {
      const count = choice.kind === 'primary' ? this.player.primaryCount : this.player.secondaryCount;
      if (count >= 3) {
        // Bei 3/3 wird die neue Waffe zum Waffentausch: erst Ziel-Slot wählen lassen.
        this.swapTargetChoice = choice;
        this.hud.showSwapTarget(
          choice,
          this.player.primarySlots,
          this.player.weaponLevels,
          this.player.secondarySlots,
          this.player.secondaryLevels,
        );
        this.audio.click();
        return;
      }
    }
    this.applyUpgrade(choice);
    this.finishUpgrade(choice);
  }

  protected chooseSwapTarget(slot: number): void {
    if (this.state !== 'upgrade' || !this.swapTargetChoice) return;
    const index = Math.floor(slot);
    if (index < 0 || index > 2) return;
    const choice = this.swapTargetChoice;
    if (choice.kind === 'primary' && !this.player.primarySlots[index]) return;
    if (choice.kind === 'secondary' && !this.player.secondarySlots[index]) return;
    if (choice.kind !== 'primary' && choice.kind !== 'secondary') return;
    this.swapTargetChoice = null;
    this.applyUpgrade(choice, index);
    this.finishUpgrade(choice);
  }

  protected cancelSwapTarget(): void {
    if (!this.swapTargetChoice) return;
    this.swapTargetChoice = null;
    this.hud.showUpgrade(this.upgradeChoices);
    this.audio.click();
  }

  protected finishUpgrade(choice: UpgradeChoice): void {
    this.upgradeChoices = [];
    this.swapTargetChoice = null;
    this.state = 'playing';
    this.input.clearHeld();
    this.hud.hideUpgrade();
    this.hud.setReroll(this.upgradeRerolls);
    this.hud.setMode('playing');
    this.audio.powerup();
    this.effects.pickupBurst(this.player.x, this.player.y, this.player.z - 0.5, HDR.amber);
    this.popupWorld(choice.title, this.player.x, this.player.y + 1.5, this.player.z - 1.0, 'power', true);
    this.syncHud();
  }

  protected applyUpgrade(choice: UpgradeChoice, targetSlot?: number): void {
    switch (choice.kind) {
      case 'primary':
        if (choice.primaryId) {
          if (choice.acquire) {
            this.player.acquirePrimary(choice.primaryId, choice.level, targetSlot);
          } else {
            this.player.setWeaponLevel(choice.primaryId, choice.level);
          }
        }
        break;
      case 'secondary':
        if (choice.secondaryId) {
          if (choice.acquire) {
            this.player.acquireSecondary(choice.secondaryId, choice.level, targetSlot);
          } else {
            this.player.setSecondaryLevel(choice.secondaryId, choice.level);
          }
        }
        break;
      case 'overdrive':
        this.player.setOverdriveLevel(choice.level);
        break;
      case 'armor':
        this.player.applyArmorUpgrade();
        break;
      case 'repair':
        this.player.heal(30);
        break;
      case 'bonus':
        this.score += 500;
        if (this.score > this.highscore) this.highscore = this.score;
        break;
    }
    this.updateDockUi();
  }
}
