// Ashfall Realistic-Proportioned Tactical Soldier Model & Directional Non-Ragdoll Death Animations
(function (global) {
  'use strict';

  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function easeInQuad(t) { return t * t; }
  function clamp01(t) { return t < 0 ? 0 : (t > 1 ? 1 : t); }

  function createSoldierRig(team, weaponId, tex) {
    const isAlly = team === 'ally';
    const matUniform = new THREE.MeshStandardMaterial({
      map: isAlly ? tex.allyCamo : tex.enemyCamo,
      roughness: 0.9,
      metalness: 0.04
    });
    const matGear = new THREE.MeshStandardMaterial({
      color: isAlly ? 0x3b4036 : 0x322b29,
      roughness: 0.82,
      metalness: 0.14
    });
    const matArmor = new THREE.MeshStandardMaterial({
      color: isAlly ? 0x454d3f : 0x38312f,
      roughness: 0.72,
      metalness: 0.22
    });
    const matHelmet = new THREE.MeshStandardMaterial({
      color: isAlly ? 0x3c4337 : 0x2d2927,
      roughness: 0.65,
      metalness: 0.25
    });
    const matBoot = new THREE.MeshStandardMaterial({
      color: 0x22201e, roughness: 0.88, metalness: 0.1
    });
    const matSkin = new THREE.MeshStandardMaterial({
      color: 0xb98e70, roughness: 0.75, metalness: 0.02
    });
    const matMask = new THREE.MeshStandardMaterial({
      color: 0x28292b, roughness: 0.9, metalness: 0.05
    });
    const matBand = new THREE.MeshStandardMaterial({
      color: isAlly ? 0x4e96c7 : 0xc14b3f,
      roughness: 0.6,
      emissive: isAlly ? 0x163144 : 0x381210,
      emissiveIntensity: 0.45
    });
    const matVisor = new THREE.MeshStandardMaterial({
      color: 0x171c20, roughness: 0.18, metalness: 0.85
    });

    // Root positioned on ground (y = 0)
    const root = new THREE.Group();
    const bodyPivot = new THREE.Group(); // Used for whole-body non-ragdoll death pitch/roll/drop
    bodyPivot.position.y = 0;
    root.add(bodyPivot);

    // Pelvis at anatomical ~0.94m height (total soldier height ~1.80m)
    const pelvis = new THREE.Group();
    pelvis.position.y = 0.94;
    bodyPivot.add(pelvis);

    const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.17, 0.21), matUniform);
    pelvis.add(pelvisMesh);
    // Tactical belt & side holster pouch
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.065, 0.23), matBoot);
    belt.position.y = 0.055;
    pelvis.add(belt);
    const hipPouchL = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.11, 0.13), matGear);
    hipPouchL.position.set(-0.19, 0.02, 0.0);
    pelvis.add(hipPouchL);

    // Torso / Spine pivot
    const torso = new THREE.Group();
    torso.position.y = 0.08;
    pelvis.add(torso);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.22), matUniform);
    chest.position.y = 0.24;
    chest.castShadow = true;
    chest.receiveShadow = true;
    torso.add(chest);

    // Plate carrier ballistic vest + front mag pouches
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.36, 0.27), matArmor);
    vest.position.y = 0.24;
    vest.castShadow = true;
    torso.add(vest);
    for (let i = -1; i <= 1; i++) {
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.06), matGear);
      pouch.position.set(i * 0.095, 0.16, -0.155);
      torso.add(pouch);
    }
    // Combat backpack on rear (+Z is back since weapon faces -Z!)
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.35, 0.16), matGear);
    pack.position.set(0, 0.25, 0.21);
    pack.castShadow = true;
    torso.add(pack);
    const packRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.26, 8), matArmor);
    packRoll.rotation.z = Math.PI / 2;
    packRoll.position.set(0, 0.45, 0.21);
    torso.add(packRoll);

    // Neck & Head + Ballistic Helmet + Goggles + Lower Face Mask
    const headPivot = new THREE.Group();
    headPivot.position.y = 0.48;
    torso.add(headPivot);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.1, 8), matSkin);
    neck.position.y = 0.04;
    headPivot.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 10), matSkin);
    head.scale.set(0.92, 1.08, 1.0);
    head.position.y = 0.165;
    head.castShadow = true;
    headPivot.add(head);

    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.105, 0.16), matMask);
    mask.position.set(0, 0.125, -0.045);
    headPivot.add(mask);

    // Ballistic helmet shell
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.132, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), matHelmet);
    helmet.position.set(0, 0.185, 0.005);
    helmet.scale.set(0.98, 1.02, 1.05);
    helmet.castShadow = true;
    headPivot.add(helmet);

    // Helmet goggles & NVG mount
    const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.055, 0.075), matVisor);
    goggles.position.set(0, 0.22, -0.105);
    headPivot.add(goggles);
    const nvgMount = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.052, 0.036), matBoot);
    nvgMount.position.set(0, 0.275, -0.115);
    headPivot.add(nvgMount);

    // Shoulders & Arms
    function makeArm(side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.24, 0.41, 0);
      torso.add(shoulder);

      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.14), matArmor);
      pad.position.set(0, -0.01, 0);
      shoulder.add(pad);

      // Faction armband on upper arm
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.062, 0.055, 8), matBand);
      band.position.y = -0.10;
      shoulder.add(band);

      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.052, 0.28, 8), matUniform);
      upper.position.y = -0.14;
      upper.castShadow = true;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.y = -0.28;
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.043, 0.26, 8), matUniform);
      forearm.position.y = -0.13;
      forearm.castShadow = true;
      elbow.add(forearm);

      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.082, 0.065), matBoot);
      hand.position.y = -0.27;
      elbow.add(hand);

      return { shoulder, elbow };
    }

    const armR = makeArm(1);
    const armL = makeArm(-1);

    // Legs (thigh, knee pad, calf, tactical boot)
    function makeLeg(side) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.11, -0.04, 0);
      pelvis.add(hip);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.072, 0.44, 8), matUniform);
      thigh.position.y = -0.22;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.44;
      hip.add(knee);

      const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.085), matBoot);
      kneePad.position.set(0, 0, -0.052);
      knee.add(kneePad);

      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.39, 8), matUniform);
      calf.position.y = -0.195;
      calf.castShadow = true;
      knee.add(calf);

      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.10, 0.24), matBoot);
      boot.position.set(0, -0.415, -0.045);
      boot.castShadow = true;
      knee.add(boot);

      return { hip, knee };
    }

    const legR = makeLeg(1);
    const legL = makeLeg(-1);

    // Held Weapon Anchor attached to torso right side facing -Z
    const weaponMount = new THREE.Group();
    weaponMount.position.set(0.16, 0.24, -0.24);
    torso.add(weaponMount);

    let weaponMesh = null;
    function setWeapon(id) {
      if (weaponMesh) {
        weaponMount.remove(weaponMesh);
        weaponMesh = null;
      }
      if (id && global.AshfallWeapons) {
        weaponMesh = global.AshfallWeapons.buildWeaponMesh(id, tex);
        weaponMesh.scale.set(0.95, 0.95, 0.95);
        weaponMount.add(weaponMesh);
      }
    }
    setWeapon(weaponId || 'm4');

    // Muzzle flash sprite on third-person weapon
    const flashMat = new THREE.SpriteMaterial({
      map: tex.muzzleFlash, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const flash = new THREE.Sprite(flashMat);
    flash.position.set(0.16, 0.27, -0.82);
    flash.scale.set(0.38, 0.38, 1);
    torso.add(flash);

    // Overhead tiny subtle diamond marker ONLY for allies
    let marker = null;
    if (isAlly) {
      marker = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        new THREE.MeshBasicMaterial({ color: 0x5ab0ea })
      );
      marker.position.y = 2.15;
      root.add(marker);
    }

    const state = {
      animTime: Math.random() * 10,
      flinch: 0,
      recoil: 0,
      reloadProg: 0,
      flashTimer: 0,
      dead: false,
      deathType: 'chest_back',
      deathProg: 0
    };

    function resetPose() {
      bodyPivot.position.set(0, 0, 0);
      bodyPivot.rotation.set(0, 0, 0);
      pelvis.position.set(0, 0.94, 0);
      pelvis.rotation.set(0, 0, 0);
      torso.rotation.set(0, 0, 0);
      headPivot.rotation.set(0, 0, 0);
      armR.shoulder.rotation.set(0, 0, 0);
      armR.elbow.rotation.set(0, 0, 0);
      armL.shoulder.rotation.set(0, 0, 0);
      armL.elbow.rotation.set(0, 0, 0);
      legR.hip.rotation.set(0, 0, 0);
      legR.knee.rotation.set(0, 0, 0);
      legL.hip.rotation.set(0, 0, 0);
      legL.knee.rotation.set(0, 0, 0);
    }

    function selectDeathType(hitZone, hitDirLocal) {
      // hitDirLocal points FROM shooter TO victim in victim's local space (-Z is front)
      // If bullet travels +Z (hitDir.z > 0), victim was hit in the FRONT -> fall BACKWARD!
      const absX = Math.abs(hitDirLocal.x);
      const absZ = Math.abs(hitDirLocal.z);
      if (hitZone === 'head') {
        return absX > absZ * 1.1
          ? (hitDirLocal.x > 0 ? 'head_side_right' : 'head_side_left')
          : (hitDirLocal.z >= 0 ? 'head_back' : 'head_front');
      }
      if (hitZone === 'legs') {
        return 'legs_kneel';
      }
      if (absX > absZ * 1.15) {
        return hitDirLocal.x > 0 ? 'side_right' : 'side_left';
      }
      return hitDirLocal.z >= 0 ? 'chest_back' : 'chest_front';
    }

    function triggerDeath(hitZone, hitDirLocal, usePhysicsRagdoll) {
      state.dead = true;
      state.deathProg = 0;
      state.deathType = selectDeathType(hitZone || 'chest', hitDirLocal || { x: 0, z: 1 });
      if (marker) marker.visible = false;
      if (weaponMesh) weaponMesh.visible = false;
      flashMat.opacity = 0;
      if (usePhysicsRagdoll) {
        root.visible = false;
      }
    }

    function revive(newWeaponId) {
      state.dead = false;
      state.deathProg = 0;
      state.flinch = 0;
      state.recoil = 0;
      state.reloadProg = 0;
      root.visible = true;
      resetPose();
      if (newWeaponId) setWeapon(newWeaponId);
      if (weaponMesh) weaponMesh.visible = true;
      if (marker) marker.visible = true;
    }

    function updateDeathAnimation(dt) {
      state.deathProg = Math.min(1, state.deathProg + dt * 1.25);
      const p = state.deathProg;
      const e = easeOutCubic(p);
      const fall = easeInQuad(clamp01((p - 0.12) / 0.72));
      const settle = easeOutCubic(clamp01((p - 0.75) / 0.25));
      const dtName = state.deathType;

      resetPose();

      if (dtName === 'head_back') {
        // Sharp head snap back, instant stiff crumple flat onto back
        headPivot.rotation.x = 0.75 * easeOutCubic(clamp01(p * 3.5));
        torso.rotation.x = 0.45 * e;
        bodyPivot.rotation.x = (Math.PI / 2) * fall;
        bodyPivot.position.y = 0.13 * fall;
        bodyPivot.position.z = 0.35 * fall;
        armR.shoulder.rotation.set(0.3 * fall, 0, -0.75 * fall);
        armL.shoulder.rotation.set(0.25 * fall, 0, 0.85 * fall);
        legR.knee.rotation.x = 0.22 * (1 - settle * 0.5);
        legL.knee.rotation.x = 0.35 * fall;
      } else if (dtName === 'head_front') {
        // Hit from behind in head: snap forward and drop flat face-down
        headPivot.rotation.x = -0.6 * easeOutCubic(clamp01(p * 3.5));
        bodyPivot.rotation.x = -(Math.PI / 2) * fall;
        bodyPivot.position.y = 0.13 * fall;
        bodyPivot.position.z = -0.35 * fall;
        armR.shoulder.rotation.set(-0.5 * fall, 0, -0.45 * fall);
        armL.shoulder.rotation.set(-0.4 * fall, 0, 0.55 * fall);
        legR.hip.rotation.x = 0.15 * fall;
      } else if (dtName === 'head_side_right' || dtName === 'side_right') {
        // Bullet traveling +X hits left side -> topple sideways right flat onto ground
        bodyPivot.rotation.z = -(Math.PI / 2) * fall;
        bodyPivot.rotation.y = -0.45 * e;
        bodyPivot.position.y = 0.14 * fall;
        bodyPivot.position.x = 0.28 * fall;
        torso.rotation.z = -0.2 * e;
        armR.shoulder.rotation.set(0.6 * fall, 0, -0.25 * fall);
        armL.shoulder.rotation.set(-0.2 * fall, 0, 0.7 * fall);
        legR.knee.rotation.x = 0.48 * fall;
        legL.hip.rotation.x = 0.2 * fall;
      } else if (dtName === 'head_side_left' || dtName === 'side_left') {
        bodyPivot.rotation.z = (Math.PI / 2) * fall;
        bodyPivot.rotation.y = 0.45 * e;
        bodyPivot.position.y = 0.14 * fall;
        bodyPivot.position.x = -0.28 * fall;
        torso.rotation.z = 0.2 * e;
        armL.shoulder.rotation.set(0.55 * fall, 0, 0.25 * fall);
        armR.shoulder.rotation.set(-0.25 * fall, 0, -0.68 * fall);
        legL.knee.rotation.x = 0.5 * fall;
      } else if (dtName === 'legs_kneel') {
        // Drop to knees first, then slump forward flat on chest
        const kneel = easeOutCubic(clamp01(p / 0.45));
        const slump = easeInQuad(clamp01((p - 0.35) / 0.55));
        pelvis.position.y = 0.94 - 0.42 * kneel;
        legR.hip.rotation.x = -1.1 * kneel;
        legR.knee.rotation.x = 1.65 * kneel;
        legL.hip.rotation.x = -1.0 * kneel;
        legL.knee.rotation.x = 1.6 * kneel;
        torso.rotation.x = -0.35 * kneel;
        bodyPivot.rotation.x = -(Math.PI / 2) * slump;
        bodyPivot.position.y = 0.13 * slump;
        armR.shoulder.rotation.set(-0.7 * slump, 0, -0.5 * slump);
        armL.shoulder.rotation.set(-0.6 * slump, 0, 0.6 * slump);
      } else if (dtName === 'chest_front') {
        // Hit from back: stagger forward arching chest, collapse flat face-down
        torso.rotation.x = -0.55 * easeOutCubic(clamp01(p * 2.5)) * (1 - slumpFactor(p));
        bodyPivot.rotation.x = -(Math.PI / 2) * fall;
        bodyPivot.position.y = 0.13 * fall;
        bodyPivot.position.z = -0.42 * fall;
        armR.shoulder.rotation.set(-0.85 * fall, 0, -0.5 * fall);
        armL.shoulder.rotation.set(-0.65 * fall, 0, 0.65 * fall);
        legR.knee.rotation.x = 0.25 * fall;
        legL.knee.rotation.x = 0.15 * fall;
      } else {
        // chest_back: stagger back clutching torso, fall flat onto back
        const reach = easeOutCubic(clamp01(p * 2.2));
        torso.rotation.x = 0.4 * reach;
        bodyPivot.rotation.x = (Math.PI / 2) * fall;
        bodyPivot.rotation.y = 0.18 * fall;
        bodyPivot.position.y = 0.13 * fall;
        bodyPivot.position.z = 0.4 * fall;
        armR.shoulder.rotation.set(0.55 * reach, -0.4 * reach, -0.6 * fall);
        armL.shoulder.rotation.set(0.65 * reach, 0.35 * reach, 0.72 * fall);
        legR.knee.rotation.x = 0.28 * fall;
        legL.knee.rotation.x = 0.14 * fall;
      }
    }

    function slumpFactor(p) { return easeOutCubic(clamp01((p - 0.5) / 0.5)); }

    function updateAnimation(dt, speed, isCrouch, isAirborne, isSprint, aimPitch) {
      if (state.dead) {
        updateDeathAnimation(dt);
        return;
      }
      state.animTime += dt * (speed > 0.2 ? (isSprint ? 12.5 : 8.5) : 2.1);
      state.flinch = Math.max(0, state.flinch - dt * 5.2);
      state.recoil = Math.max(0, state.recoil - dt * 8.5);
      if (state.flashTimer > 0) {
        state.flashTimer -= dt;
        flashMat.opacity = state.flashTimer > 0 ? 0.95 : 0;
        flash.material.rotation = Math.random() * Math.PI * 2;
      } else {
        flashMat.opacity = 0;
      }

      bodyPivot.position.set(0, 0, 0);
      bodyPivot.rotation.set(0, 0, 0);

      const moveBlend = clamp01(speed / 4.2);
      const t = state.animTime;
      const crouchY = isCrouch ? 0.64 : 0.94;
      pelvis.position.y += (crouchY - pelvis.position.y) * Math.min(1, dt * 11);

      if (isAirborne) {
        legR.hip.rotation.x = -0.38; legR.knee.rotation.x = 0.55;
        legL.hip.rotation.x = 0.25;  legL.knee.rotation.x = 0.35;
      } else if (moveBlend > 0.05) {
        const amp = (isSprint ? 0.72 : 0.48) * moveBlend;
        const swingR = Math.sin(t) * amp;
        const swingL = Math.sin(t + Math.PI) * amp;
        legR.hip.rotation.x = isCrouch ? swingR * 0.65 - 0.5 : swingR;
        legL.hip.rotation.x = isCrouch ? swingL * 0.65 - 0.5 : swingL;
        legR.knee.rotation.x = isCrouch ? 0.95 : Math.max(0, -swingR * 0.95);
        legL.knee.rotation.x = isCrouch ? 0.95 : Math.max(0, -swingL * 0.95);
        pelvis.position.y += Math.abs(Math.cos(t)) * 0.038 * moveBlend;
      } else {
        legR.hip.rotation.x = isCrouch ? -0.58 : 0.02;
        legL.hip.rotation.x = isCrouch ? -0.58 : -0.02;
        legR.knee.rotation.x = isCrouch ? 1.05 : 0.04;
        legL.knee.rotation.x = isCrouch ? 1.05 : 0.04;
      }

      // Subtle breathing & tactical torso lean
      const breathe = Math.sin(t * 0.9) * 0.018;
      const forwardLean = isSprint ? -0.22 : (isCrouch ? -0.18 : -0.04);
      torso.rotation.x = forwardLean + breathe + state.flinch * 0.28 + state.recoil * 0.08;
      torso.rotation.y = state.flinch * 0.14;
      headPivot.rotation.x = (aimPitch || 0) * 0.55 - forwardLean * 0.5;

      // Tactical rifle-ready arm pose
      const reloadTilt = state.reloadProg > 0 ? Math.sin(state.reloadProg * Math.PI) * 0.65 : 0;
      armR.shoulder.rotation.set(1.18 + state.recoil * 0.22 - reloadTilt * 0.4, -0.12, -0.08);
      armR.elbow.rotation.set(0.32, 0, 0);
      armL.shoulder.rotation.set(1.22 + reloadTilt * 0.5, 0.52, 0.12);
      armL.elbow.rotation.set(0.55 - reloadTilt * 0.3, 0, 0);

      weaponMount.position.set(0.16, 0.24 - reloadTilt * 0.07, -0.24 + state.recoil * 0.045);
      weaponMount.rotation.set(state.recoil * 0.14 - reloadTilt * 0.45, 0, reloadTilt * 0.3);
    }

    function playMuzzleFlash() {
      state.flashTimer = 0.065;
      state.recoil = 1.0;
    }

    function playFlinch() {
      state.flinch = 1.0;
    }

    return {
      root,
      bodyPivot,
      weaponMount,
      state,
      setWeapon,
      triggerDeath,
      revive,
      updateAnimation,
      playMuzzleFlash,
      playFlinch
    };
  }

  // Exact anatomical hit zone check against alive soldier cylinder + head sphere
  function hitTestSoldier(ox, oy, oz, dx, dy, dz, sx, sy, sz, isCrouch, maxDist) {
    const hTotal = isCrouch ? 1.25 : 1.82;
    const headY = isCrouch ? 1.08 : 1.62;
    const headR = 0.23;

    // 1. Check Head sphere first (crisp headshot feel!)
    const hcx = sx - ox, hcy = (sy + headY) - oy, hcz = sz - oz;
    const tProjH = hcx * dx + hcy * dy + hcz * dz;
    if (tProjH > 0 && tProjH < maxDist) {
      const dSq = (hcx * hcx + hcy * hcy + hcz * hcz) - tProjH * tProjH;
      if (dSq <= headR * headR) {
        const hitD = tProjH - Math.sqrt(Math.max(0, headR * headR - dSq));
        if (hitD > 0 && hitD < maxDist) {
          return { hit: true, zone: 'head', dist: hitD, point: { x: ox + dx * hitD, y: oy + dy * hitD, z: oz + dz * hitD } };
        }
      }
    }

    // 2. Check Body cylinder (radius 0.36m)
    const bcx = sx - ox, bcz = sz - oz;
    const horizLenSq = dx * dx + dz * dz;
    const bodyR = 0.36;
    if (horizLenSq > 0.00001) {
      const t = (bcx * dx + bcz * dz) / horizLenSq;
      if (t > 0 && t < maxDist) {
        const px = ox + dx * t;
        const py = oy + dy * t;
        const pz = oz + dz * t;
        const dSq = (px - sx) * (px - sx) + (pz - sz) * (pz - sz);
        if (dSq <= bodyR * bodyR && py >= sy && py <= sy + hTotal) {
          const zone = py < sy + (isCrouch ? 0.45 : 0.72) ? 'legs' : 'chest';
          return { hit: true, zone, dist: t, point: { x: px, y: py, z: pz } };
        }
      }
    }
    return { hit: false, dist: maxDist };
  }

  global.AshfallSoldier = {
    createSoldierRig,
    hitTestSoldier
  };
})(window);
