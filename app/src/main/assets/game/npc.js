// Ashfall Smart 5v5 Squad NPC AI — Cover, Flanking, Teamwork, Retreat, Pickup & Fair Accuracy
(function (global) {
  'use strict';

  const ALLY_NAMES = ['Sertu Arga', 'Kopda Bima', 'Praka Raka', 'Letda Soni'];
  const ENEMY_NAMES = ['Viper-01', 'Krag-04', 'Dusk-07', 'Sable-09', 'Raze-12'];
  const LOADOUT_POOL = ['m4', 'ak', 'bullpup', 'smg', 'sniper', 'pump', 'revolver', 'pistol'];

  function createNPC(index, team, spawn, scene, tex) {
    const weaponId = LOADOUT_POOL[(index + (team === 'enemy' ? 2 : 0)) % LOADOUT_POOL.length];
    const sideWeapon = index % 2 === 0 ? 'pistol' : 'revolver';
    const rig = global.AshfallSoldier.createSoldierRig(team, weaponId, tex);
    rig.root.position.set(spawn.x, 0, spawn.z);
    rig.root.rotation.y = team === 'ally' ? 0 : Math.PI;
    scene.add(rig.root);

    const wDef = global.AshfallWeapons.DEFS[weaponId];
    return {
      id: team + '_' + index,
      name: team === 'ally' ? ALLY_NAMES[index % ALLY_NAMES.length] : ENEMY_NAMES[index % ENEMY_NAMES.length],
      team,
      rig,
      x: spawn.x,
      y: 0,
      z: spawn.z,
      yaw: team === 'ally' ? 0 : Math.PI,
      hp: 100,
      maxHp: 100,
      alive: true,
      respawnTimer: 0,
      isCrouch: false,
      weaponId,
      sideWeapon,
      magAmmo: wDef.magSize,
      reserveAmmo: wDef.reserve,
      reloadTimer: 0,
      fireCooldown: 0.4,
      burstCount: 0,
      burstCooldown: 0,
      aiState: 'ADVANCE', // ADVANCE | ENGAGE | TAKE_COVER | FLANK | RETREAT | SEEK_WEAPON
      stateTimer: 1.5 + Math.random() * 2,
      goalX: spawn.x,
      goalZ: spawn.z,
      strafeDir: Math.random() < 0.5 ? 1 : -1,
      lastKnownEnemy: null,
      targetRef: null,
      reactionTimer: 0,
      spottedTimer: 0,
      speed: 0,
      kills: 0,
      deaths: 0
    };
  }

  function findBestCover(npc, enemyPos, map) {
    let best = null;
    let bestScore = Infinity;
    for (let i = 0; i < map.coverNodes.length; i++) {
      const n = map.coverNodes[i];
      const dxN = n.x - npc.x, dzN = n.z - npc.z;
      const distSelf = Math.sqrt(dxN * dxN + dzN * dzN);
      if (distSelf > 28 || distSelf < 1.2) continue;
      let score = distSelf;
      if (enemyPos) {
        const dxE = enemyPos.x - n.x, dzE = enemyPos.z - n.z;
        const distEnemy = Math.sqrt(dxE * dxE + dzE * dzE);
        if (distEnemy < 6) score += 20;
        // Prefer nodes blocked from enemy LOS (real cover!)
        const blocked = !map.hasLineOfSight(
          { x: n.x, y: 1.15, z: n.z },
          { x: enemyPos.x, y: 1.45, z: enemyPos.z }
        );
        if (blocked) score -= 12;
      }
      if (score < bestScore) {
        bestScore = score;
        best = n;
      }
    }
    return best;
  }

  function updateNPC(npc, dt, ctx) {
    const { map, enemies, allies, droppedWeapons, onShoot, onPickupWeapon, sound } = ctx;

    if (!npc.alive) {
      npc.rig.updateAnimation(dt, 0, false, false, false, 0);
      npc.respawnTimer -= dt;
      return;
    }

    npc.fireCooldown = Math.max(0, npc.fireCooldown - dt);
    npc.burstCooldown = Math.max(0, npc.burstCooldown - dt);
    npc.stateTimer -= dt;
    npc.spottedTimer = Math.max(0, npc.spottedTimer - dt);

    // Reloading
    if (npc.reloadTimer > 0) {
      npc.reloadTimer -= dt;
      const wDef = global.AshfallWeapons.DEFS[npc.weaponId];
      npc.rig.state.reloadProg = 1 - Math.max(0, npc.reloadTimer / wDef.reloadTime);
      if (npc.reloadTimer <= 0) {
        npc.rig.state.reloadProg = 0;
        const need = wDef.magSize - npc.magAmmo;
        const load = Math.min(need, npc.reserveAmmo);
        npc.magAmmo += load;
        npc.reserveAmmo -= load;
      }
    }

    // Health slow out-of-combat regen when retreating
    if (npc.aiState === 'RETREAT' && npc.hp < 65) {
      npc.hp = Math.min(100, npc.hp + dt * 5.5);
    }

    // Scan for closest visible alive enemy
    let closestVis = null;
    let closestDist = 999;
    const eyeSelf = { x: npc.x, y: npc.isCrouch ? 1.15 : 1.58, z: npc.z };
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive) continue;
      const dx = e.x - npc.x, dz = e.z - npc.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d > 68) continue;
      if (d < closestDist) {
        const eyeE = { x: e.x, y: e.isCrouch ? 1.05 : 1.48, z: e.z };
        if (map.hasLineOfSight(eyeSelf, eyeE)) {
          closestDist = d;
          closestVis = e;
        }
      }
    }

    if (closestVis) {
      if (!npc.targetRef || npc.targetRef.id !== closestVis.id) {
        npc.reactionTimer = 0.24 + Math.random() * 0.28; // Human-like reaction delay
      }
      npc.targetRef = closestVis;
      npc.lastKnownEnemy = { x: closestVis.x, z: closestVis.z };
      closestVis.spottedTimer = 2.0;

      // Share squad callout with nearby teammates
      for (let i = 0; i < allies.length; i++) {
        const a = allies[i];
        if (a !== npc && a.alive && !a.lastKnownEnemy) {
          const dSq = (a.x - npc.x) * (a.x - npc.x) + (a.z - npc.z) * (a.z - npc.z);
          if (dSq < 625) {
            a.lastKnownEnemy = { x: closestVis.x, z: closestVis.z };
          }
        }
      }
    } else {
      npc.targetRef = null;
    }

    // Switch to sidearm if completely empty on primary
    const curDef = global.AshfallWeapons.DEFS[npc.weaponId];
    if (npc.magAmmo <= 0 && npc.reserveAmmo <= 0 && npc.weaponId !== npc.sideWeapon && npc.weaponId !== 'knife') {
      npc.weaponId = npc.sideWeapon;
      const sDef = global.AshfallWeapons.DEFS[npc.weaponId];
      npc.magAmmo = sDef.magSize;
      npc.reserveAmmo = sDef.reserve;
      npc.rig.setWeapon(npc.weaponId);
    } else if (npc.magAmmo <= 0 && npc.reserveAmmo > 0 && npc.reloadTimer <= 0) {
      npc.reloadTimer = curDef.reloadTime;
    }

    // Check dropped weapon pickup opportunity if low on ammo or weak weapon
    let nearbyDrop = null;
    if (curDef.npcScore < 75 || (npc.magAmmo + npc.reserveAmmo < 12)) {
      for (let i = 0; i < droppedWeapons.length; i++) {
        const dw = droppedWeapons[i];
        if (dw.ammo + dw.reserve < 10) continue;
        const dDef = global.AshfallWeapons.DEFS[dw.weaponId];
        if (dDef.npcScore <= curDef.npcScore && (npc.magAmmo + npc.reserveAmmo > 10)) continue;
        const dSq = (dw.x - npc.x) * (dw.x - npc.x) + (dw.z - npc.z) * (dw.z - npc.z);
        if (dSq < 81) {
          nearbyDrop = dw;
          break;
        }
      }
    }

    // Tactical state machine decision
    if (npc.hp < 34 && npc.stateTimer <= 0) {
      npc.aiState = 'RETREAT';
      const cover = findBestCover(npc, npc.lastKnownEnemy, map);
      if (cover) { npc.goalX = cover.x; npc.goalZ = cover.z; }
      npc.stateTimer = 3.2;
    } else if (nearbyDrop && !closestVis) {
      npc.aiState = 'SEEK_WEAPON';
      npc.goalX = nearbyDrop.x;
      npc.goalZ = nearbyDrop.z;
      const dd = Math.hypot(nearbyDrop.x - npc.x, nearbyDrop.z - npc.z);
      if (dd < 1.65) {
        onPickupWeapon(npc, nearbyDrop);
      }
    } else if (closestVis) {
      if (npc.stateTimer <= 0) {
        const roll = Math.random();
        if (npc.hp < 55 || roll < 0.35) {
          npc.aiState = 'TAKE_COVER';
          const cov = findBestCover(npc, closestVis, map);
          if (cov) { npc.goalX = cov.x; npc.goalZ = cov.z; }
          npc.stateTimer = 2.4 + Math.random() * 1.4;
        } else if (roll < 0.72) {
          npc.aiState = 'FLANK';
          npc.strafeDir = Math.random() < 0.5 ? 1 : -1;
          npc.stateTimer = 1.8 + Math.random() * 1.5;
        } else {
          npc.aiState = 'ENGAGE';
          npc.stateTimer = 1.6 + Math.random() * 1.2;
        }
      }
    } else if (npc.stateTimer <= 0) {
      if (npc.lastKnownEnemy) {
        npc.aiState = 'ADVANCE';
        npc.goalX = npc.lastKnownEnemy.x + (Math.random() - 0.5) * 8;
        npc.goalZ = npc.lastKnownEnemy.z + (Math.random() - 0.5) * 8;
        npc.stateTimer = 3.2 + Math.random() * 1.8;
      } else {
        // Patrol toward center plaza or random cover
        npc.aiState = 'ADVANCE';
        const c = map.coverNodes[Math.floor(Math.random() * map.coverNodes.length)];
        npc.goalX = c ? c.x : (Math.random() - 0.5) * 32;
        npc.goalZ = c ? c.z : (Math.random() - 0.5) * 32;
        npc.stateTimer = 4.0 + Math.random() * 2.5;
      }
    }

    // Movement vector calculation
    let moveX = 0, moveZ = 0;
    let isSprint = false;
    npc.isCrouch = (npc.aiState === 'TAKE_COVER' && Math.hypot(npc.goalX - npc.x, npc.goalZ - npc.z) < 2.2) ||
                   (npc.aiState === 'RETREAT' && npc.reloadTimer > 0);

    if (closestVis && (npc.aiState === 'ENGAGE' || npc.aiState === 'FLANK')) {
      const dx = closestVis.x - npc.x;
      const dz = closestVis.z - npc.z;
      const dist = Math.max(0.01, Math.hypot(dx, dz));
      const nx = dx / dist, nz = dz / dist;
      // Lateral flank/strafe
      moveX += -nz * npc.strafeDir * 0.85;
      moveZ += nx * npc.strafeDir * 0.85;
      // Keep optimal engagement range per weapon class
      const ideal = npc.weaponId === 'pump' || npc.weaponId === 'sawedoff' ? 9 : (npc.weaponId === 'sniper' ? 32 : 18);
      if (dist > ideal + 4) { moveX += nx * 0.65; moveZ += nz * 0.65; }
      else if (dist < ideal - 4) { moveX -= nx * 0.55; moveZ -= nz * 0.55; }
    } else {
      const dx = npc.goalX - npc.x;
      const dz = npc.goalZ - npc.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 1.0) {
        moveX = dx / dist;
        moveZ = dz / dist;
        isSprint = (npc.aiState === 'RETREAT' || (!closestVis && dist > 12));
      }
    }

    // Soft separation from teammates so NPCs don't stack on top of each other
    for (let i = 0; i < allies.length; i++) {
      const a = allies[i];
      if (a === npc || !a.alive) continue;
      const sx = npc.x - a.x, sz = npc.z - a.z;
      const sd = Math.hypot(sx, sz);
      if (sd > 0.01 && sd < 2.2) {
        moveX += (sx / sd) * (2.2 - sd) * 0.45;
        moveZ += (sz / sd) * (2.2 - sd) * 0.45;
      }
    }

    const mLen = Math.hypot(moveX, moveZ);
    const moveSpeed = npc.isCrouch ? 2.5 : (isSprint ? 5.6 : 3.9);
    if (mLen > 0.05) {
      const prevX = npc.x, prevZ = npc.z;
      const resolved = map.resolveCircleXZ(
        npc.x + (moveX / mLen) * moveSpeed * dt,
        npc.z + (moveZ / mLen) * moveSpeed * dt,
        0, 0.42, npc.isCrouch ? 1.2 : 1.8
      );
      npc.x = resolved.x;
      npc.z = resolved.z;
      npc.speed = Math.hypot(npc.x - prevX, npc.z - prevZ) / Math.max(0.001, dt);
      // Stuck detection -> pick new cover node
      if (npc.speed < 0.4 && mLen > 0.2 && !closestVis) {
        npc.stateTimer = 0;
        npc.strafeDir *= -1;
      }
    } else {
      npc.speed = 0;
    }

    // Facing rotation (smooth turn toward visible enemy or travel vector)
    let targetYaw = npc.yaw;
    if (closestVis) {
      targetYaw = Math.atan2(-(closestVis.x - npc.x), -(closestVis.z - npc.z));
    } else if (mLen > 0.1) {
      targetYaw = Math.atan2(-moveX, -moveZ);
    }
    let dyaw = targetYaw - npc.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    npc.yaw += dyaw * Math.min(1, dt * 8.0);

    // Firing logic with fair human-like reaction time & spread
    if (closestVis && npc.reloadTimer <= 0 && npc.magAmmo > 0) {
      npc.reactionTimer -= dt;
      if (npc.reactionTimer <= 0 && npc.fireCooldown <= 0 && npc.burstCooldown <= 0 && Math.abs(dyaw) < 0.36) {
        const wDef = global.AshfallWeapons.DEFS[npc.weaponId];
        if (npc.weaponId === 'knife' && closestDist > 3.0) {
          // Move closer
        } else {
          npc.magAmmo--;
          npc.fireCooldown = wDef.fireRate * (wDef.auto ? 1.35 : 1.2);
          npc.burstCount++;
          if (npc.burstCount >= (wDef.auto ? 3 + Math.floor(Math.random() * 4) : 1)) {
            npc.burstCount = 0;
            npc.burstCooldown = 0.45 + Math.random() * 0.55;
          }
          npc.rig.playMuzzleFlash();
          onShoot(npc, closestVis, wDef);
        }
      }
    }

    npc.rig.root.position.set(npc.x, 0, npc.z);
    npc.rig.root.rotation.y = npc.yaw;
    npc.rig.updateAnimation(dt, npc.speed, npc.isCrouch, false, isSprint, 0);
  }

  global.AshfallNPC = { createNPC, updateNPC };
})(window);
