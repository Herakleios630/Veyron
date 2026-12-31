export async function runCombat(ctx) {
  const { page, state, waitState, isHidden, resetArena, activeDockText, readOffers, chooseCard, chooseFiller, spawnUpgradePickup, handlePickUntil, resolveUpgradesAndAdvance, check, outDir } = ctx;
  let s = null;

  console.log('5) Upgrade-Karten: Ausbau, neue Waffen & Waffentausch bei 3/3');
  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = true;
    g.waves.state = 'idle';
    g.enemies.clear();
    g.projectiles.clearEnemyBullets();
    g.debugSetLoadout(['pulse'], ['missile']);
    g.debugSelectPrimary(0);
    g.player.setWeaponLevel('pulse', 1);
    g.player.setSecondaryLevel('missile', 1);
    g.player.invulnerable = 0;
    g.syncHud();
  });
  await page.waitForTimeout(160);
  await spawnUpgradePickup();
  let offers1 = await readOffers();
  check('Upgrade-Overlay zeigt genau 3 Karten', !(await isHidden('#overlay-upgrade')) && offers1.length === 3, JSON.stringify(offers1));
  check('Jede Kapsel bietet Primär- & Sekundärwahl', offers1.some((o) => o.kind === 'primary' && o.id.length > 0) && offers1.some((o) => o.kind === 'secondary' && o.id.length > 0), JSON.stringify(offers1));
  const weaponOffers = offers1.filter((o) => o.kind === 'primary' || o.kind === 'secondary');
  check('Karten sind Ausbau (Stufe+1) oder neue Waffe (freier Slot)', weaponOffers.length > 0 && weaponOffers.every((o) => (o.acquire ? o.cat.includes('NEUE') || o.cat.includes('ZUR') : o.level >= 2)), JSON.stringify(weaponOffers));
  await page.waitForTimeout(420);
  await page.screenshot({ path: `${outDir}/02-upgrade.png` });

  const rerollBefore = await page.evaluate(() => ({ count: window.__veyron.debugState().upgradeRerolls, disabled: document.getElementById('btn-reroll').disabled, text: document.getElementById('btn-reroll').textContent ?? '' }));
  const offersBeforeReroll = offers1.map((o) => o.title).sort().join('|');
  await page.click('#btn-reroll');
  await page.waitForTimeout(200);
  offers1 = await readOffers();
  const rerollAfter = await page.evaluate(() => ({ count: window.__veyron.debugState().upgradeRerolls, disabled: document.getElementById('btn-reroll').disabled }));
  const offersAfterReroll = offers1.map((o) => o.title).sort().join('|');
  check('Reroll-Token pro Level zieht 3 neue Karten', rerollBefore.count === 1 && !rerollBefore.disabled && rerollBefore.text.includes('REROLL (1)') && rerollAfter.count === 0 && rerollAfter.disabled && offers1.length === 3 && offersAfterReroll !== offersBeforeReroll, JSON.stringify({ before: offersBeforeReroll, after: offersAfterReroll, rerollBefore, rerollAfter }));

  let fillCard = null;
  let fillBefore = null;
  let fillAfter = null;
  const fillTested = await handlePickUntil(offers1, (o) => o.acquire, async (target) => {
    fillBefore = await state();
    fillCard = target;
    await chooseCard(target.index);
    fillAfter = await state();
  });
  const fillOk = fillTested && fillCard && fillBefore && fillAfter && (fillCard.kind === 'primary'
    ? fillAfter.primaryCount === fillBefore.primaryCount + 1 && fillAfter.primarySlots.includes(fillCard.id)
    : fillAfter.secondaryCount === fillBefore.secondaryCount + 1 && fillAfter.secondarySlots.includes(fillCard.id));
  check('Neue Waffe füllt freien Slot direkt auf (kein Tauschdialog)', fillOk, JSON.stringify({ card: fillCard, before: fillBefore ? [fillBefore.primaryCount, fillBefore.secondaryCount] : null, after: fillAfter ? [fillAfter.primaryCount, fillAfter.secondaryCount, fillAfter.primarySlots, fillAfter.secondarySlots] : null }));

  await spawnUpgradePickup();
  const offersU = await readOffers();
  let upgradeCard = null;
  let upBefore = null;
  let upAfter = null;
  let upDockBefore = '';
  let upDockAfter = '';
  let upgradeCardText = '';
  const upgradeTested = await handlePickUntil(offersU, (o) => !o.acquire && (o.kind === 'primary' || o.kind === 'secondary'), async (target) => {
    upBefore = await state();
    upDockBefore = await activeDockText();
    upgradeCard = target;
    upgradeCardText = await page.evaluate((idx) => document.querySelector(`.upgrade-card[data-index="${idx}"]`)?.textContent ?? '', target.index);
    await chooseCard(target.index);
    await page.waitForTimeout(140);
    upAfter = await state();
    upDockAfter = await activeDockText();
  });
  check('Upgrade-Karte zeigt Vergleich (alte → neue Stufe)', upgradeTested && upgradeCardText.includes('Vergleich'), upgradeCardText.slice(0, 160));
  const upLevelOk = upgradeTested && upgradeCard && upBefore && upAfter && (upgradeCard.kind === 'primary'
    ? upAfter.weaponLevels[upgradeCard.id] === upBefore.weaponLevels[upgradeCard.id] + 1
    : upAfter.secondaryLevels[upgradeCard.id] === upBefore.secondaryLevels[upgradeCard.id] + 1);
  check('Ausbau-Karte erhöht die Waffenstufe um 1', upLevelOk, JSON.stringify({ card: upgradeCard, before: upgradeCard ? (upgradeCard.kind === 'primary' ? upBefore?.weaponLevels[upgradeCard.id] : upBefore?.secondaryLevels[upgradeCard.id]) : null, after: upgradeCard ? (upgradeCard.kind === 'primary' ? upAfter?.weaponLevels[upgradeCard.id] : upAfter?.secondaryLevels[upgradeCard.id]) : null }));
  const dockActiveOk = !(upgradeCard?.kind === 'primary' && upBefore && upAfter && upgradeCard.id === upBefore.weapon)
    || (upDockAfter !== upDockBefore && upDockAfter.length > 2);
  check('Dock-Anzeige nach Ausbau konsistent (aktive Waffe)', dockActiveOk, `${upDockBefore} -> ${upDockAfter}`);

  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = true;
    g.waves.state = 'idle';
    g.enemies.clear();
    g.projectiles.clearEnemyBullets();
    g.pickups.clear();
    g.debugSetLoadout(['pulse', 'scatter', 'arc'], ['missile', 'drone', 'shield']);
    g.player.setWeaponLevel('pulse', 2);
    g.player.setWeaponLevel('scatter', 5);
    g.player.setWeaponLevel('arc', 3);
    g.player.setSecondaryLevel('missile', 2);
    g.player.setSecondaryLevel('drone', 2);
    g.player.setSecondaryLevel('shield', 2);
    g.debugSelectPrimary(0);
    g.player.invulnerable = 0;
    g.syncHud();
  });
  await page.waitForTimeout(160);
  await spawnUpgradePickup();
  let swapCard = null;
  let pickerBefore = null;
  let pickerUI = null;
  let cancelUI = null;
  let swapAfter = null;
  for (let attempt = 0; attempt < 12 && !swapCard; attempt++) {
    const offers = await readOffers();
    const target = offers.find((o) => o.kind === 'primary' && o.acquire);
    if (target) {
      pickerBefore = await state();
      await page.click(`.upgrade-card[data-index="${target.index}"]`);
      await page.waitForTimeout(220);
      pickerUI = await page.evaluate(() => ({
        mode: window.__veyron.debugState().mode,
        pickerHidden: document.getElementById('swap-picker').hidden,
        cardsHidden: document.getElementById('upgrade-cards').hidden,
        heading: document.getElementById('upgrade-heading').textContent ?? '',
        kicker: document.getElementById('upgrade-kicker-text').textContent ?? '',
        hint: document.getElementById('swap-picker-hint').textContent ?? '',
        targets: [...document.querySelectorAll('.swap-target')].map((b) => ({ slot: Number(b.dataset.slot), text: b.textContent ?? '', aria: b.getAttribute('aria-label') ?? '' })),
      }));
      await page.screenshot({ path: `${outDir}/02b-swap-picker.png` });
      await page.click('#btn-swap-cancel');
      await page.waitForTimeout(190);
      cancelUI = await page.evaluate(() => ({
        mode: window.__veyron.debugState().mode,
        pickerHidden: document.getElementById('swap-picker').hidden,
        cardsHidden: document.getElementById('upgrade-cards').hidden,
        cards: document.querySelectorAll('.upgrade-card').length,
        heading: document.getElementById('upgrade-heading').textContent ?? '',
      }));
      await page.click(`.upgrade-card[data-index="${target.index}"]`);
      await page.waitForTimeout(200);
      await page.click('.swap-target[data-slot="1"]');
      await page.waitForTimeout(200);
      swapAfter = await state();
      swapCard = target;
      break;
    }
    const filler = offers.find((o) => !o.acquire && (o.kind === 'primary' || o.kind === 'secondary'))
      ?? offers.find((o) => ['overdrive', 'armor', 'repair', 'bonus'].includes(o.kind));
    if (filler) {
      await chooseCard(filler.index);
    } else {
      await page.click(`.upgrade-card[data-index="${offers[0].index}"]`);
      await page.waitForTimeout(150);
      await page.click('.swap-target[data-slot="0"]');
      await page.waitForTimeout(160);
      await waitState(() => window.__veyron.debugState().mode === 'playing', 3000);
    }
    await page.waitForTimeout(150);
    await spawnUpgradePickup();
  }
  check('Bei 3/3 öffnet neue Primärwaffe den Tauschdialog (Zielauswahl)', Boolean(swapCard) && pickerUI?.mode === 'upgrade' && !pickerUI.pickerHidden && pickerUI.cardsHidden && pickerUI.heading === 'WAFFENTAUSCH' && pickerUI.kicker.includes('WAFFENTAUSCH') && pickerUI.targets.length === 3 && [0, 1, 2].every((slot) => pickerUI.targets.some((t) => t.slot === slot)), JSON.stringify({ card: swapCard, picker: pickerUI }));
  check('Waffentausch-Dialog listet alle 3 alten Waffen mit Stufe, neuer Stufe & Rückhol-Hinweis', Boolean(pickerUI) && pickerUI.targets.every((t) => t.text.length > 5 && t.text.includes('→') && t.text.includes('Stufe')) && pickerUI.hint.includes('tauscht') && pickerUI.hint.includes('zurückholbar'), JSON.stringify(pickerUI?.targets));
  check('Tausch abbrechen führt zurück zu den 3 Karten', cancelUI?.mode === 'upgrade' && cancelUI.pickerHidden && !cancelUI.cardsHidden && cancelUI.cards === 3 && cancelUI.heading === 'UPGRADE WÄHLEN', JSON.stringify(cancelUI));
  const swapOk = Boolean(swapCard && pickerBefore && swapAfter) && swapAfter.mode === 'playing'
    && swapAfter.primaryCount === 3 && swapAfter.primarySlots.filter((id) => id !== null).length === 3
    && swapAfter.primarySlots[0] === pickerBefore.primarySlots[0]
    && swapAfter.primarySlots[1] === swapCard.id
    && swapAfter.primarySlots[2] === pickerBefore.primarySlots[2]
    && swapAfter.activeSlot === 1 && swapAfter.weapon === swapCard.id
    && swapAfter.weaponLevels[pickerBefore.primarySlots[1]] === pickerBefore.weaponLevels[pickerBefore.primarySlots[1]]
    && (await activeDockText()).length > 2;
  check('Gewählter Slot (2) wird getauscht, andere Slots & alte Stufe bleiben', swapOk, JSON.stringify({ card: swapCard, before: pickerBefore?.primarySlots, after: swapAfter?.primarySlots, active: swapAfter?.activeSlot, weapon: swapAfter?.weapon, oldLvl: pickerBefore && swapAfter ? swapAfter.weaponLevels[pickerBefore.primarySlots[1]] : null }));

  await spawnUpgradePickup();
  let secSwapCard = null;
  let secBefore = null;
  let secAfter = null;
  for (let attempt = 0; attempt < 12 && !secSwapCard; attempt++) {
    const offers = await readOffers();
    const target = offers.find((o) => o.kind === 'secondary' && o.acquire);
    if (target) {
      secBefore = await state();
      await page.click(`.upgrade-card[data-index="${target.index}"]`);
      await page.waitForTimeout(220);
      await page.keyboard.press('Digit3');
      await waitState(() => window.__veyron.debugState().mode === 'playing', 3000);
      await page.waitForTimeout(160);
      secAfter = await state();
      secSwapCard = target;
      break;
    }
    const filler = offers.find((o) => !o.acquire && (o.kind === 'primary' || o.kind === 'secondary'))
      ?? offers.find((o) => ['overdrive', 'armor', 'repair', 'bonus'].includes(o.kind));
    if (filler) {
      await chooseCard(filler.index);
    } else {
      await page.click(`.upgrade-card[data-index="${offers[0].index}"]`);
      await page.waitForTimeout(150);
      await page.click('.swap-target[data-slot="0"]');
      await page.waitForTimeout(160);
      await waitState(() => window.__veyron.debugState().mode === 'playing', 3000);
    }
    await page.waitForTimeout(150);
    await spawnUpgradePickup();
  }
  const secSwapOk = Boolean(secSwapCard && secBefore && secAfter) && secAfter.mode === 'playing' && secAfter.secondaryCount === 3
    && secAfter.secondarySlots[2] === secSwapCard.id
    && secAfter.secondarySlots[0] === secBefore.secondarySlots[0]
    && secAfter.secondarySlots[1] === secBefore.secondarySlots[1];
  check('Sekundär-Waffentausch: Taste 3 ersetzt gezielt Slot 3', secSwapOk, JSON.stringify({ card: secSwapCard, before: secBefore?.secondarySlots, after: secAfter?.secondarySlots, mode: secAfter?.mode }));

  await page.evaluate(() => { const g = window.__veyron; g.debugGod = true; g.debugSetLoadout(['pulse', 'scatter', 'arc'], ['missile', 'drone', 'shield']); g.debugSetWeapon('pulse', 99); g.debugSelectPrimary(0); g.syncHud(); });
  s = await state();
  check('Primärwaffen sind bei MK X gedeckelt', s.weapon === 'pulse' && s.weaponLevel === 10 && (await activeDockText()).includes('X'), JSON.stringify({ lvl: s.weaponLevel, dock: await activeDockText() }));
  await spawnUpgradePickup();
  const offersMax = await readOffers();
  check('Maxed Primärwaffe wird nicht mehr angeboten', !offersMax.some((t) => t.title.startsWith('PULS-KANONE XI')), JSON.stringify(offersMax));
  await chooseFiller(offersMax[0]);
  const persistent = await page.evaluate(() => ({ loadout: localStorage.getItem('veyron-loadout-v1'), build: localStorage.getItem('veyron-build-v1') }));
  check('Kein persistenter Build/Loadout (jeder Run bleibt frisch)', persistent.loadout === null && persistent.build === null, JSON.stringify(persistent));

  console.log('6) Neue Sekundärwaffen: Flak, EMP & Nano-Reparatur');
  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugSetLoadout(['pulse', 'scatter', 'arc'], ['flak', 'emp', 'nano']);
    g.debugSetFlak(2); g.debugSetEmp(2); g.debugSetNano(3);
    g.waves.state = 'idle'; g.enemies.clear(); g.projectiles.clear(); g.pickups.clear();
    g.player.hull = 60; g.player.x = 0; g.player.z = 2; g.player.alive = true; g.player.invulnerable = 0;
    g.flakTimer = 0.05; g.flakBurstActive = false; g.flakBurstRemaining = 0; g.flakAimValid = false; g.empTimer = 0.2;
    g.enemies.spawn({ kind: 'wasp', x: 0, z: -7.5, hpMul: 0.5, amplitude: 0, cycle: 1 });
    g.enemies.spawn({ kind: 'wasp', x: 2.2, z: -8.2, hpMul: 0.5, amplitude: 0, cycle: 1 });
    for (let i = 0; i < 6; i++) g.projectiles.spawnEnemy(0, 5.3, 0, 0, 0, 0.25, 0.3, [2.5, 0.8, 0.2]);
  });
  await page.waitForTimeout(2900);
  s = await state();
  check('Flak-Geschütz zerstört Gegner automatisch', s.kills >= 2, JSON.stringify({ kills: s.kills, flak: s.flak }));
  check('EMP-Impuls löscht feindliche Projektile', s.bullets.enemy === 0, JSON.stringify(s.bullets));
  check('Nano-Reparatur heilt die Hülle', s.hull > 60.3, String(s.hull));
  const dockSec = await page.evaluate(() => [...document.querySelectorAll('.secondary-chip')].map((b) => b.textContent ?? ''));
  check('HUD-Dock zeigt FLAK, EMP und NANO', dockSec.some((t) => t.includes('FLAK')) && dockSec.some((t) => t.includes('EMP')) && dockSec.some((t) => t.includes('NANO')), JSON.stringify(dockSec));
  const chipStates = await page.evaluate(() => [...document.querySelectorAll('.secondary-chip')].map((c) => ({ state: c.querySelector('.slot-state')?.textContent ?? '', bar: Boolean(c.querySelector('.slot-bar b')) })));
  check('Sekundär-Chips zeigen Bereitschaft (BEREIT/LÄDT) mit Balken', chipStates.some((c) => c.state === 'BEREIT' || c.state === 'LÄDT') && chipStates.every((c) => c.bar), JSON.stringify(chipStates));

  console.log('6b) Flak-Abfangschirm, kleine Pickups, Credits & Waffen-Drops');
  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = true;
    g.debugSetLoadout(['pulse', 'scatter', 'arc'], ['missile', 'flak', 'shield']);
    g.debugSetWeapon('pulse', 1);
    g.player.setSecondaryLevel('flak', 4);
    g.player.setSecondaryLevel('shield', 0);
    g.waves.state = 'idle'; g.enemies.clear(); g.projectiles.clear(); g.pickups.clear();
    g.player.x = 0; g.player.z = 2; g.player.hull = g.player.maxHull; g.player.invulnerable = 0;
    g.player.shieldCharges = 0;
    g.flakTimer = 0.05; g.flakBurstActive = false; g.flakBurstRemaining = 0; g.flakAimValid = false;
    g.syncHud();
    for (let i = 0; i < 8; i++) {
      g.projectiles.spawnEnemy(g.player.x - 0.9 + i * 0.26, 5.3, g.player.z - 8 - i * 0.12, 0, 0, 14, 0.34, [2.5, 0.8, 0.2]);
    }
  });
  await page.waitForTimeout(1800);
  s = await state();
  check('Flak CIWS fängt gegnerische Projektile ab (Schild bleibt unberührt)', s.flakIntercepted >= 4 && s.bullets.enemy === 0 && s.hull === s.hullMax, JSON.stringify({ intercepted: s.flakIntercepted, bullets: s.bullets, hull: s.hull }));

  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = true;
    g.debugSetLoadout(['pulse'], ['shield']);
    g.player.setSecondaryLevel('shield', 1);
    g.player.shieldCharges = 0;
    g.waves.state = 'idle'; g.enemies.clear(); g.projectiles.clear(); g.pickups.clear();
    g.player.hull = 40; g.player.lives = 3; g.player.invulnerable = 0;
    g.score = 0; g.syncHud();
  });
  const pickBefore = await state();
  await page.evaluate(() => window.__veyron.debugSpawnPickup('repair', window.__veyron.player.x));
  await waitState(() => window.__veyron.debugState().hull >= 80, 3500);
  await page.evaluate(() => window.__veyron.debugSpawnPickup('life', window.__veyron.player.x));
  await waitState(() => window.__veyron.debugState().lives === 4, 3500);
  await page.evaluate(() => window.__veyron.debugSpawnPickup('shield', window.__veyron.player.x));
  await waitState(() => window.__veyron.debugState().shieldCharges === 1, 3500);
  await page.evaluate(() => window.__veyron.debugSpawnPickup('credits', window.__veyron.player.x));
  await waitState((creditsBase) => { const st = window.__veyron.debugState(); return st.credits > creditsBase && st.score > 0; }, 3500, pickBefore.credits);
  s = await state();
  check('Kleine Pickups wirken: Reparatur, +1 Leben, +1 Schild, Credits+Score', s.hull === 80 && s.lives === 4 && s.shieldCharges === 1 && s.credits > pickBefore.credits && s.credits <= pickBefore.credits + 25 && s.score >= 150, JSON.stringify({ hull: s.hull, lives: s.lives, shield: s.shieldCharges, credits: s.credits, score: s.score, beforeCredits: pickBefore.credits }));

  await page.evaluate(() => {
    const g = window.__veyron;
    g.player.z = 5.2;
    g.pickups.clear();
    g.pickups.spawn('upgrade', -4.5, 5.2, -5);
    g.pickups.spawn('credits', -2.2, 5.2, -5);
    g.pickups.spawn('repair', 0, 5.2, -5);
    g.pickups.spawn('shield', 2.2, 5.2, -5);
    g.pickups.spawn('life', 4.5, 5.2, -5);
  });
  await page.waitForTimeout(180);
  const pickupVisuals = await page.evaluate(() => window.__veyron.pickups.pickups.map((p) => ({
    kind: p.kind,
    hasBeam: Boolean(p.beam),
    hasRingB: Boolean(p.ringB),
    parts: p.body.children.length,
    types: p.body.children.map((c) => c.geometry?.type ?? ''),
    labelScale: Math.round((p.group.children.find((c) => c.isSprite)?.scale.x ?? 0) * 100) / 100,
  })));
  const byKind = Object.fromEntries(pickupVisuals.map((v) => [v.kind, v]));
  const sig = (k) => pickupVisuals.find((v) => v.kind === k)?.types.join('+') ?? '';
  check('Pickups klar unterscheidbar (Waffenkiste/Münze/Kreuz/Hex-Schild/Herz + Label)', pickupVisuals.length === 5 && byKind.upgrade.hasBeam && byKind.upgrade.hasRingB && byKind.upgrade.parts === 4 && byKind.credits.parts === 3 && sig('credits').includes('Cylinder') && byKind.repair.parts === 3 && sig('repair') === 'BoxGeometry+BoxGeometry+BoxGeometry' && byKind.shield.hasBeam && byKind.shield.hasRingB && byKind.life.parts === 4 && sig('life').includes('ConeGeometry') && new Set(['upgrade', 'credits', 'repair', 'shield', 'life'].map(sig)).size === 5 && pickupVisuals.every((v) => v.labelScale >= 2.2), JSON.stringify(pickupVisuals));
  await page.evaluate(() => window.__veyron.pickups.clear());

  await resetArena();
  await page.evaluate(() => { const g = window.__veyron; g.debugGod = true; g.debugJumpToStage(0, 1); });
  await page.waitForTimeout(220);
  const dropBefore = await state();
  await page.evaluate(() => window.__veyron.debugSkipToBoss());
  await page.waitForFunction(() => Boolean(window.__veyron.enemies.boss && window.__veyron.enemies.boss.hittable), null, { timeout: 9000, polling: 80 });
  await page.evaluate(() => window.__veyron.debugSetBossHpFraction(0));
  await page.waitForFunction(() => { const st = window.__veyron.debugState(); return st.levelUpgradeDrops === st.levelUpgradeTarget && st.levelUpgradeTarget >= 2; }, null, { timeout: 8000, polling: 80 });
  s = await state();
  check('Jedes Level liefert 2–3 Waffen-Drops (Boss füllt auf)', dropBefore.levelUpgradeTarget >= 2 && dropBefore.levelUpgradeTarget <= 3 && s.levelUpgradeTarget === dropBefore.levelUpgradeTarget && s.levelUpgradeDrops === s.levelUpgradeTarget, JSON.stringify({ target: s.levelUpgradeTarget, drops: s.levelUpgradeDrops }));
  check('Levelabschluss zahlt Credits', s.credits >= dropBefore.credits + 40, `${dropBefore.credits} -> ${s.credits}`);
  await resolveUpgradesAndAdvance(0, 2, 7000);
  check('Nach Boss mit Kapseln geht es in Level 2 weiter', (await state()).levelIndex === 2);

  await resetArena();
  const perkChecks = await page.evaluate(() => {
    const g = window.__veyron;
    const read = () => g.debugState().activePerks;
    g.debugSetLoadout(['pulse', 'scatter', 'arc'], ['missile', 'flak', 'shield']);
    g.debugSetWeapon('pulse', 5); const pulse = read();
    g.debugSetWeapon('scatter', 7); const scatter = read();
    g.debugSetWeapon('arc', 5); const arc = read();
    g.debugSetLoadout(['nova', 'rail', 'lance'], ['missile', 'flak', 'shield']);
    g.debugSetWeapon('nova', 4); const nova = read();
    g.debugSetWeapon('rail', 5); const rail = read();
    g.debugSetWeapon('lance', 4); const lance = read();
    return { pulse, scatter, arc, nova, rail, lance };
  });
  check('Primärwaffen-Levelups bringen Perks statt nur Schaden', (perkChecks.pulse.mark ?? 0) > 0 && (perkChecks.pulse.crit ?? 0) > 0 && (perkChecks.scatter.closeBonus ?? 0) > 0 && (perkChecks.scatter.killRush ?? 0) > 0 && (perkChecks.arc.slow ?? 0) > 0 && (perkChecks.arc.chainFalloff ?? 0) > 0 && (perkChecks.nova.slow ?? 0) > 0 && (perkChecks.nova.bulletClear ?? 0) > 0 && (perkChecks.rail.bossBonus ?? 0) > 0 && (perkChecks.rail.execute ?? 0) > 0 && (perkChecks.lance.pierceGain ?? 0) > 0 && (perkChecks.lance.mark ?? 0) > 0, JSON.stringify(perkChecks));

  console.log('7) Schild, Drohnen & Respawn-Downgrade');
  await resetArena();
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugSetLoadout(['pulse', 'scatter', 'arc'], ['missile', 'drone', 'shield']);
    g.debugSetWeapon('pulse', 2); g.debugSetWings(2); g.debugSetShield(2);
    g.player.setOverdriveLevel(2); g.player.invulnerable = 0; g.player.shieldCharges = 2;
    g.enemies.clear(); g.projectiles.clear(); g.input.clearHeld(); g.syncHud();
  });
  await page.waitForTimeout(700);
  s = await state();
  const secChips6 = await page.evaluate(() => [...document.querySelectorAll('.secondary-chip')].map((b) => b.textContent ?? ''));
  check('Begleitdrohnen feuern autonom', s.bullets.player > 0 && s.wings === 2 && secChips6.some((t) => t.includes('DRN') && t.includes('II')), JSON.stringify({ bullets: s.bullets, wings: s.wings, chips: secChips6 }));
  check('HUD zeigt Schildladungen & Overdrive', (await page.textContent('#shield-value')) === '◆◆' && s.overdrive === 2, JSON.stringify({ shield: await page.textContent('#shield-value'), overdrive: s.overdrive }));
  await page.evaluate(() => {
    const g = window.__veyron;
    g.debugGod = false; g.player.invulnerable = 0;
    g.projectiles.spawnEnemy(g.player.x, g.player.y, g.player.z - 1.2, 0, 0, 28, 0.36, [2.2, 0.3, 1.2]);
    g.projectiles.spawnEnemy(g.player.x + 1.5, g.player.y, g.player.z - 1.2, 0, 0, 0, 0.36, [2.2, 0.3, 1.2]);
  });
  await waitState(() => window.__veyron.debugState().shieldCharges === 1, 2500);
  s = await state();
  check('Phasenschild absorbiert Treffer', s.hull === s.hullMax && s.shieldCharges === 1 && (await page.textContent('#shield-value')) === '◆◇', JSON.stringify({ hull: s.hull, charges: s.shieldCharges }));
  check('Schild MK II Konterimpuls löscht Projektile im Umkreis', s.bullets.enemy === 0, JSON.stringify({ enemyBullets: s.bullets.enemy, shield: s.shield }));
  await page.evaluate(() => { const g = window.__veyron; g.waves.state = 'idle'; g.player.invulnerable = 0; g.player.shieldCharges = 1; g.enemies.clear(); g.enemies.spawn({ kind: 'manta', x: g.player.x, z: g.player.z, hpMul: 1, amplitude: 0, strafeAmp: 0, cycle: 1 }); });
  await page.waitForTimeout(240);
  s = await state();
  check('Schild-Ram zerstört Gegner nicht sofort', s.shieldCharges === 0 && s.enemies >= 1, JSON.stringify({ charges: s.shieldCharges, enemies: s.enemies }));
  await page.evaluate(() => { const g = window.__veyron; g.debugGod = true; g.projectiles.clearEnemyBullets(); g.player.invulnerable = 0; g.player.lives = 3; g.player.hull = g.player.maxHull; });
  await page.waitForTimeout(150);
  await page.evaluate(() => { const g = window.__veyron; g.player.takeDamage(500); g.player.lives = Math.max(1, g.player.lives); g.player.respawn(); g.player.invulnerable = 0; });
  await page.waitForTimeout(120);
  s = await state();
  check('Respawn reduziert aktive Waffenstufe um 1', s.weapon === 'pulse' && s.weaponLevel === 1, JSON.stringify({ weapon: s.weapon, lvl: s.weaponLevel }));

  console.log('8) Qualitätsstufen');
  await resetArena();
  await page.evaluate(() => window.__veyron.debugSetQuality('high'));
  await page.waitForTimeout(200);
  const qHigh = await state();
  check('Qualität HOCH: Bloom, Reflexion, Scatter, MSAA', qHigh.quality === 'high' && !qHigh.qualityProfile.direct && qHigh.qualityProfile.reflection && qHigh.qualityProfile.bloom && qHigh.qualityProfile.scatter && qHigh.qualityProfile.msaa === 4, JSON.stringify(qHigh.qualityProfile));
  await page.evaluate(() => window.__veyron.debugSetQuality('medium'));
  await page.waitForTimeout(200);
  const qMedium = await state();
  check('Qualität MITTEL: Bloom ohne Scatter/MSAA/Reflexion', qMedium.quality === 'medium' && !qMedium.qualityProfile.scatter && qMedium.qualityProfile.bloom && !qMedium.qualityProfile.reflection && qMedium.qualityProfile.msaa === 0 && qMedium.qualityProfile.pixelRatioCap < qHigh.qualityProfile.pixelRatioCap, JSON.stringify(qMedium.qualityProfile));
  await page.evaluate(() => window.__veyron.debugSetQuality('low'));
  await page.waitForTimeout(220);
  const qLow = await state();
  check('Qualität NIEDRIG: Direct-Render ohne Postprocessing', qLow.quality === 'low' && qLow.qualityProfile.direct && !qLow.qualityProfile.reflection && !qLow.qualityProfile.bloom && !qLow.qualityProfile.scatter && !qLow.qualityProfile.motes && qLow.dpr <= 0.81, JSON.stringify({ dpr: qLow.dpr }));
  await page.click('#btn-pause');
  await waitState(() => window.__veyron.debugState().mode === 'paused', 2000);
  check('Grafik-Button zeigt NIEDRIG', (await page.textContent('#btn-pause-quality')) === 'GRAFIK: NIEDRIG');
  check('Pause zeigt Build-Version 1.7.0', (await page.textContent('#build-version')) === 'VERSION 1.7.0', String(await page.textContent('#build-version')));
  const pauseBuildText = await page.textContent('#pause-build');
  check('Pause zeigt Build-Übersicht (Primär, Sekundär, System, Weltgefahr)', pauseBuildText.includes('PRIMÄR') && pauseBuildText.includes('SEKUNDÄR') && pauseBuildText.includes('SYSTEM') && pauseBuildText.includes('WELTGEFAHR'), pauseBuildText);
  await page.click('#btn-pause-quality');
  await page.waitForTimeout(150);
  check('Grafik-Button wechselt auf AUTO', (await state()).qualityPreference === 'auto');
  await page.click('#btn-resume');
  await waitState(() => window.__veyron.debugState().mode === 'playing', 2000);

  console.log('9) Audio-Engine (gebackene OGG-Assets)');
  await page.evaluate(() => { window.__veyron.audio.ensure(); window.__veyron.audio.setMuted(false); });
  await page.waitForFunction(() => { const i = window.__veyron.audio.debugInfo(); return i.ready && i.sfxBanks >= 42 && i.loops >= 14; }, null, { timeout: 20000, polling: 100 });
  const audioInfo = await page.evaluate(() => {
    const a = window.__veyron.audio;
    a.shoot('pulse', 2); a.shoot('scatter', 2); a.shoot('lance', 2); a.shoot('nova', 2); a.shoot('arc', 2); a.shoot('rail', 2);
    a.enemyShoot(0.3); a.saucerShoot(-0.3); a.bossShoot(0.1); a.hit(0.2); a.missile();
    a.explosion(0.8, -0.2); a.explosion(1.5, 0.2); a.explosion(2.4, 0);
    a.asteroidBreak(1, 0.1); a.playerHit(); a.shieldImpact(false); a.shieldImpact(true); a.shieldRestore();
    a.flak(); a.empPulse(); a.powerup(); a.upgradeOpen(); a.repair(); a.alarm(); a.bossPhase(); a.gameOver(); a.click(); a.playerDeath();
    return a.debugInfo();
  });
  check('Audio-Engine: gebackene OGG-Assets geladen', audioInfo.engine === 'baked-ogg' && audioInfo.ready === true && audioInfo.state === 'running', JSON.stringify({ engine: audioInfo.engine, state: audioInfo.state, failed: audioInfo.failed }));
  check('Soundbank vollständig (42 Banken, 117 Clips)', audioInfo.sfxBanks >= 42 && audioInfo.totalClips >= 117, JSON.stringify({ banks: audioInfo.sfxBanks, clips: audioInfo.totalClips }));
  check('14 Loops (7 Musik-Tracks, 3 Ambience, 3 Engine, Warnung)', audioInfo.loops === 14 && audioInfo.voices === 14 && ['music_menu', 'music_level_1', 'music_level_2', 'music_level_3', 'music_level_4', 'music_boss_1', 'music_boss_2'].every((n) => audioInfo.loopNames.includes(n)) && audioInfo.loopNames.includes('engine_thrust') && audioInfo.loopNames.includes('hull_warning'), JSON.stringify({ loops: audioInfo.loops, voices: audioInfo.voices, names: audioInfo.loopNames }));
  check('Keine fehlgeschlagenen Audio-Assets', audioInfo.failed === 0, String(audioInfo.failed));
  await page.waitForTimeout(350);
  const audioAfter = await page.evaluate(() => window.__veyron.audio.debugInfo());
  check('Ducking nach großen Sounds aktiv', audioAfter.ducking === true, JSON.stringify({ ducking: audioAfter.ducking }));
  check('Musik- & Ambience-Loop aktiv', audioAfter.musicGain > 0 && audioAfter.ambienceGain > 0 && audioAfter.musicLoop.startsWith('music_') && audioAfter.ambienceLoop.startsWith('amb_'), JSON.stringify({ music: audioAfter.musicGain, amb: audioAfter.ambienceGain, musicLoop: audioAfter.musicLoop }));
  await page.keyboard.down('KeyD'); await page.waitForTimeout(380);
  const audioEngine = await page.evaluate(() => window.__veyron.audio.debugInfo());
  await page.keyboard.up('KeyD');
  check('Engine-Layer reagiert auf Bewegung', audioEngine.engineActive === true && audioEngine.engineSpeed > 0.2, JSON.stringify({ active: audioEngine.engineActive, speed: audioEngine.engineSpeed }));
  await page.waitForTimeout(400);
}
