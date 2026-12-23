// Ashfall 10 Weapons Database & Detailed 3D Procedural Models (Matching Reference Silhouettes)
(function (global) {
  'use strict';

  const WEAPON_LIST = [
    'm4', 'ak', 'bullpup', 'smg', 'sniper',
    'pump', 'sawedoff', 'revolver', 'pistol', 'knife'
  ];

  const WEAPON_DEFS = {
    m4: {
      id: 'm4', name: 'Kestrel M4', cat: 'Karabin', damage: 28, headMult: 2.1,
      fireRate: 0.095, magSize: 30, reserve: 150, reloadTime: 1.9,
      recoilPitch: 0.022, recoilYaw: 0.011, spreadHip: 0.026, spreadAds: 0.005,
      range: 140, pellets: 1, auto: true, adsFov: 44, scopeOverlay: false,
      muzzleZ: -0.66, ejectPos: [0.035, 0.025, -0.10], shellColor: 0xd4b24e,
      hipPos: [0.22, -0.21, -0.36], adsPos: [0.0, -0.145, -0.26], speedMult: 1.0,
      npcScore: 95
    },
    ak: {
      id: 'ak', name: 'Volga 47', cat: 'Senapan', damage: 36, headMult: 2.2,
      fireRate: 0.118, magSize: 30, reserve: 120, reloadTime: 2.15,
      recoilPitch: 0.034, recoilYaw: 0.018, spreadHip: 0.032, spreadAds: 0.007,
      range: 140, pellets: 1, auto: true, adsFov: 46, scopeOverlay: false,
      muzzleZ: -0.68, ejectPos: [0.036, 0.032, -0.08], shellColor: 0xc2983f,
      hipPos: [0.22, -0.22, -0.36], adsPos: [0.0, -0.15, -0.25], speedMult: 0.96,
      npcScore: 92
    },
    bullpup: {
      id: 'bullpup', name: 'Vektor BP-9', cat: 'Bullpup', damage: 26, headMult: 2.0,
      fireRate: 0.082, magSize: 30, reserve: 150, reloadTime: 2.05,
      recoilPitch: 0.019, recoilYaw: 0.010, spreadHip: 0.021, spreadAds: 0.0055,
      range: 130, pellets: 1, auto: true, adsFov: 42, scopeOverlay: false,
      muzzleZ: -0.52, ejectPos: [0.032, 0.03, 0.14], shellColor: 0xd9b859,
      hipPos: [0.21, -0.21, -0.34], adsPos: [0.0, -0.155, -0.22], speedMult: 1.03,
      npcScore: 90
    },
    smg: {
      id: 'smg', name: 'Kobra S-9', cat: 'SMG', damage: 20, headMult: 1.9,
      fireRate: 0.068, magSize: 32, reserve: 160, reloadTime: 1.6,
      recoilPitch: 0.016, recoilYaw: 0.014, spreadHip: 0.028, spreadAds: 0.011,
      range: 85, pellets: 1, auto: true, adsFov: 50, scopeOverlay: false,
      muzzleZ: -0.44, ejectPos: [0.032, 0.024, -0.06], shellColor: 0xd2b05a,
      hipPos: [0.20, -0.20, -0.32], adsPos: [0.0, -0.148, -0.22], speedMult: 1.08,
      npcScore: 80
    },
    sniper: {
      id: 'sniper', name: 'Mantis .338', cat: 'Sniper', damage: 95, headMult: 2.8,
      fireRate: 1.15, magSize: 5, reserve: 30, reloadTime: 2.55,
      recoilPitch: 0.075, recoilYaw: 0.02, spreadHip: 0.085, spreadAds: 0.0007,
      range: 220, pellets: 1, auto: false, adsFov: 17, scopeOverlay: true,
      muzzleZ: -0.84, ejectPos: [0.035, 0.03, -0.06], shellColor: 0xd8b24c,
      hipPos: [0.22, -0.21, -0.38], adsPos: [0.0, -0.16, -0.24], speedMult: 0.9,
      npcScore: 88
    },
    pump: {
      id: 'pump', name: 'Breacher 870', cat: 'Shotgun', damage: 17, headMult: 1.6,
      fireRate: 0.78, magSize: 8, reserve: 40, reloadTime: 2.2,
      recoilPitch: 0.068, recoilYaw: 0.022, spreadHip: 0.075, spreadAds: 0.052,
      range: 42, pellets: 7, auto: false, adsFov: 54, scopeOverlay: false,
      muzzleZ: -0.70, ejectPos: [0.036, 0.025, -0.06], shellColor: 0xb53226,
      hipPos: [0.22, -0.22, -0.35], adsPos: [0.0, -0.145, -0.24], speedMult: 0.95,
      npcScore: 76
    },
    sawedoff: {
      id: 'sawedoff', name: 'Viper SxS', cat: 'Laras Ganda', damage: 22, headMult: 1.65,
      fireRate: 0.36, magSize: 2, reserve: 36, reloadTime: 1.65,
      recoilPitch: 0.088, recoilYaw: 0.032, spreadHip: 0.11, spreadAds: 0.085,
      range: 28, pellets: 8, auto: false, adsFov: 56, scopeOverlay: false,
      muzzleZ: -0.45, ejectPos: [0.02, 0.03, 0.04], shellColor: 0x9b2820,
      hipPos: [0.21, -0.21, -0.32], adsPos: [0.0, -0.14, -0.22], speedMult: 1.04,
      npcScore: 68
    },
    revolver: {
      id: 'revolver', name: 'Judge .44', cat: 'Revolver', damage: 58, headMult: 2.25,
      fireRate: 0.44, magSize: 6, reserve: 48, reloadTime: 2.1,
      recoilPitch: 0.062, recoilYaw: 0.015, spreadHip: 0.028, spreadAds: 0.006,
      range: 105, pellets: 1, auto: false, adsFov: 50, scopeOverlay: false,
      muzzleZ: -0.36, ejectPos: [0.025, 0.02, -0.02], shellColor: 0xcfaa50,
      hipPos: [0.19, -0.19, -0.34], adsPos: [0.0, -0.12, -0.24], speedMult: 1.08,
      npcScore: 70
    },
    pistol: {
      id: 'pistol', name: 'Specter 9', cat: 'Pistol', damage: 27, headMult: 2.1,
      fireRate: 0.16, magSize: 15, reserve: 90, reloadTime: 1.35,
      recoilPitch: 0.026, recoilYaw: 0.010, spreadHip: 0.026, spreadAds: 0.009,
      range: 75, pellets: 1, auto: false, adsFov: 54, scopeOverlay: false,
      muzzleZ: -0.28, ejectPos: [0.028, 0.035, -0.03], shellColor: 0xd9b95a,
      hipPos: [0.19, -0.19, -0.33], adsPos: [0.0, -0.125, -0.24], speedMult: 1.12,
      npcScore: 55
    },
    knife: {
      id: 'knife', name: 'Talon Knife', cat: 'Pisau', damage: 72, headMult: 1.8,
      fireRate: 0.42, magSize: 1, reserve: 0, reloadTime: 0,
      recoilPitch: 0.02, recoilYaw: 0.01, spreadHip: 0, spreadAds: 0,
      range: 3.1, pellets: 1, auto: false, adsFov: 68, scopeOverlay: false,
      muzzleZ: -0.34, ejectPos: [0, 0, 0], shellColor: 0x0,
      hipPos: [0.22, -0.22, -0.34], adsPos: [0.14, -0.18, -0.28], speedMult: 1.18,
      npcScore: 20
    }
  };

  function makeMats(tex) {
    return {
      darkPoly: new THREE.MeshStandardMaterial({ color: 0x222629, roughness: 0.72, metalness: 0.25 }),
      matteBlack: new THREE.MeshStandardMaterial({ color: 0x1a1d20, map: tex.gunMetal, roughness: 0.52, metalness: 0.65 }),
      gunSteel: new THREE.MeshStandardMaterial({ color: 0x626970, map: tex.gunSteel, roughness: 0.34, metalness: 0.85 }),
      lightSteel: new THREE.MeshStandardMaterial({ color: 0x8e959c, roughness: 0.28, metalness: 0.92 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x8a5b3c, map: tex.wood, roughness: 0.72, metalness: 0.05 }),
      woodDark: new THREE.MeshStandardMaterial({ color: 0x6c4830, map: tex.woodDark, roughness: 0.76, metalness: 0.05 }),
      bakelite: new THREE.MeshStandardMaterial({ color: 0x83462c, roughness: 0.55, metalness: 0.1 }),
      olive: new THREE.MeshStandardMaterial({ color: 0x5c6652, roughness: 0.68, metalness: 0.1 }),
      rubber: new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: 0.92, metalness: 0.05 }),
      glove: new THREE.MeshStandardMaterial({ color: 0x2d302c, roughness: 0.85, metalness: 0.08 }),
      sleeve: new THREE.MeshStandardMaterial({ map: tex.allyCamo, roughness: 0.88, metalness: 0.04 }),
      lens: new THREE.MeshStandardMaterial({ color: 0x1f3644, roughness: 0.1, metalness: 0.9 })
    };
  }

  function addBox(parent, w, h, d, x, y, z, mat, rx, ry, rz) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    parent.add(m);
    return m;
  }

  function addCyl(parent, rTop, rBot, len, x, y, z, mat, rx, ry, rz, segs) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, segs || 10), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx === undefined ? Math.PI / 2 : rx, ry || 0, rz || 0);
    parent.add(m);
    return m;
  }

  function addRail(parent, startZ, endZ, y, w, h, mat) {
    const len = Math.abs(endZ - startZ);
    const midZ = (startZ + endZ) * 0.5;
    addBox(parent, w, h * 0.6, len, 0, y, midZ, mat);
    const count = Math.floor(len / 0.022);
    for (let i = 0; i < count; i++) {
      const rz = Math.max(startZ, endZ) - i * 0.022 - 0.01;
      addBox(parent, w * 1.08, h * 0.7, 0.011, 0, y + h * 0.45, rz, mat);
    }
  }

  function addTriggerGuard(parent, y, z, mat) {
    addBox(parent, 0.012, 0.008, 0.068, 0, y - 0.036, z, mat);
    addBox(parent, 0.012, 0.036, 0.008, 0, y - 0.018, z - 0.032, mat);
    addBox(parent, 0.012, 0.034, 0.008, 0, y - 0.018, z + 0.032, mat, 0.25);
    addBox(parent, 0.007, 0.026, 0.007, 0, y - 0.014, z + 0.005, mat, -0.22);
  }

  // Build weapon model facing -Z (downrange), centered around receiver/grip
  function buildWeaponMesh(id, tex) {
    const M = makeMats(tex);
    const g = new THREE.Group();
    g.name = 'weapon_' + id;
    let magMesh = null;
    let boltMesh = null;
    let pumpMesh = null;

    if (id === 'm4') {
      // M4-style carbine matching ref 9a0e478c
      addBox(g, 0.044, 0.072, 0.22, 0, 0.012, -0.02, M.matteBlack); // receiver
      addBox(g, 0.046, 0.032, 0.20, 0, 0.048, -0.02, M.darkPoly);   // upper rail body
      addRail(g, 0.08, -0.11, 0.066, 0.028, 0.012, M.matteBlack);
      addBox(g, 0.036, 0.028, 0.045, 0, 0.078, 0.065, M.darkPoly);  // rear sight housing
      // Telescoping stock
      addCyl(g, 0.016, 0.016, 0.16, 0, 0.022, 0.16, M.matteBlack);
      addBox(g, 0.036, 0.11, 0.11, 0, -0.005, 0.26, M.darkPoly);
      addBox(g, 0.038, 0.125, 0.026, 0, -0.008, 0.315, M.rubber);
      // Angled grip & trigger guard
      addBox(g, 0.032, 0.11, 0.042, 0, -0.07, 0.048, M.darkPoly, 0.36);
      addTriggerGuard(g, -0.016, -0.015, M.matteBlack);
      // Curved black magazine
      const mag = new THREE.Group();
      addBox(mag, 0.028, 0.095, 0.064, 0, -0.06, -0.075, M.darkPoly, -0.08);
      addBox(mag, 0.027, 0.095, 0.062, 0, -0.142, -0.095, M.darkPoly, -0.28);
      g.add(mag); magMesh = mag;
      // Cylindrical ribbed handguard
      addCyl(g, 0.029, 0.029, 0.23, 0, 0.024, -0.24, M.darkPoly, Math.PI / 2, 0, 0, 12);
      for (let i = 0; i < 7; i++) {
        addCyl(g, 0.033, 0.033, 0.012, 0, 0.024, -0.15 - i * 0.028, M.matteBlack, Math.PI / 2, 0, 0, 12);
      }
      // Iconic A-frame triangular front sight tower
      addBox(g, 0.018, 0.075, 0.02, 0, 0.062, -0.375, M.matteBlack, 0.25);
      addBox(g, 0.016, 0.078, 0.018, 0, 0.064, -0.40, M.matteBlack, -0.18);
      addBox(g, 0.022, 0.016, 0.045, 0, 0.03, -0.388, M.matteBlack);
      // Barrel & birdcage flash hider
      addCyl(g, 0.012, 0.013, 0.28, 0, 0.026, -0.48, M.matteBlack);
      addCyl(g, 0.016, 0.015, 0.055, 0, 0.026, -0.625, M.darkPoly);
      boltMesh = addBox(g, 0.012, 0.018, 0.055, 0.026, 0.032, -0.04, M.lightSteel);
    } else if (id === 'ak') {
      // AK-style rifle matching ref e5607345
      addBox(g, 0.042, 0.068, 0.27, 0, 0.016, -0.03, M.matteBlack);
      addBox(g, 0.044, 0.026, 0.25, 0, 0.052, -0.02, M.darkPoly); // dust cover
      // Wooden buttstock angled down
      addBox(g, 0.036, 0.078, 0.24, 0, -0.012, 0.21, M.wood, -0.17);
      addBox(g, 0.038, 0.095, 0.016, 0, -0.032, 0.33, M.rubber, -0.17);
      // Angled black pistol grip
      addBox(g, 0.03, 0.105, 0.04, 0, -0.065, 0.065, M.darkPoly, 0.28);
      addTriggerGuard(g, -0.015, 0.01, M.matteBlack);
      // Silver charging handle
      boltMesh = addBox(g, 0.026, 0.014, 0.068, 0.028, 0.038, -0.08, M.lightSteel);
      // Iconic curved brown bakelite magazine
      const mag = new THREE.Group();
      addBox(mag, 0.028, 0.105, 0.062, 0, -0.065, -0.085, M.bakelite, -0.22);
      addBox(mag, 0.027, 0.105, 0.06, 0, -0.148, -0.125, M.bakelite, -0.48);
      g.add(mag); magMesh = mag;
      // Front handguard + gas tube + thin barrel + triangular front sight
      addBox(g, 0.044, 0.048, 0.16, 0, 0.012, -0.24, M.darkPoly);
      addCyl(g, 0.014, 0.014, 0.17, 0, 0.048, -0.24, M.matteBlack);
      addCyl(g, 0.011, 0.011, 0.34, 0, 0.022, -0.48, M.matteBlack);
      addCyl(g, 0.006, 0.006, 0.28, 0, 0.004, -0.45, M.gunSteel); // cleaning rod
      addBox(g, 0.018, 0.056, 0.024, 0, 0.055, -0.60, M.matteBlack); // front sight post
      addBox(g, 0.02, 0.018, 0.035, 0, 0.042, -0.41, M.matteBlack, 0.4); // gas block
    } else if (id === 'bullpup') {
      // Bullpup rifle matching ref 44e99086
      addBox(g, 0.048, 0.105, 0.62, 0, 0.024, 0.0, M.darkPoly);
      addBox(g, 0.052, 0.118, 0.022, 0, 0.02, 0.32, M.rubber); // rear buttpad
      addRail(g, 0.09, -0.31, 0.082, 0.028, 0.014, M.matteBlack);
      // Angled magazine BEHIND grip
      const mag = new THREE.Group();
      addBox(mag, 0.028, 0.14, 0.052, 0, -0.09, 0.165, M.matteBlack, 0.2);
      g.add(mag); magMesh = mag;
      // Contoured pistol grip & trigger guard
      addBox(g, 0.034, 0.115, 0.046, 0, -0.08, -0.01, M.darkPoly, 0.24);
      addTriggerGuard(g, -0.028, -0.065, M.matteBlack);
      // Vertical ribbed foregrip
      addCyl(g, 0.02, 0.022, 0.11, 0, -0.075, -0.23, M.rubber, 0, 0, 0, 10);
      for (let i = 0; i < 5; i++) {
        addCyl(g, 0.023, 0.023, 0.008, 0, -0.04 - i * 0.019, -0.23, M.darkPoly, 0, 0, 0, 10);
      }
      // Barrel tip
      addCyl(g, 0.013, 0.013, 0.16, 0, 0.042, -0.38, M.matteBlack);
      addCyl(g, 0.016, 0.016, 0.042, 0, 0.042, -0.47, M.darkPoly);
      boltMesh = addBox(g, 0.012, 0.016, 0.045, 0.026, 0.045, 0.14, M.lightSteel);
    } else if (id === 'smg') {
      // SMG skeleton stock matching ref fb8ae707
      addBox(g, 0.044, 0.068, 0.30, 0, 0.024, -0.08, M.matteBlack);
      addBox(g, 0.042, 0.042, 0.22, 0, -0.018, -0.06, M.darkPoly);
      addRail(g, 0.06, -0.21, 0.064, 0.028, 0.013, M.matteBlack);
      // Hooded front sight
      addBox(g, 0.026, 0.026, 0.028, 0, 0.075, -0.20, M.darkPoly);
      // Hollow triangular folding skeleton stock
      addBox(g, 0.024, 0.045, 0.055, 0, 0.02, 0.085, M.darkPoly);
      addBox(g, 0.016, 0.018, 0.22, 0, 0.028, 0.20, M.darkPoly);
      addBox(g, 0.016, 0.018, 0.22, 0, -0.028, 0.195, M.darkPoly, -0.24);
      addBox(g, 0.022, 0.105, 0.022, 0, -0.015, 0.30, M.rubber);
      addBox(g, 0.016, 0.075, 0.014, 0, -0.005, 0.21, M.darkPoly);
      // Grip & long straight magazine
      addBox(g, 0.03, 0.105, 0.04, 0, -0.075, 0.045, M.darkPoly, 0.28);
      addTriggerGuard(g, -0.03, -0.02, M.matteBlack);
      const mag = new THREE.Group();
      addBox(mag, 0.024, 0.185, 0.038, 0, -0.115, -0.105, M.matteBlack, -0.04);
      g.add(mag); magMesh = mag;
      // Short threaded barrel
      addCyl(g, 0.012, 0.012, 0.09, 0, 0.024, -0.27, M.matteBlack);
      boltMesh = addBox(g, 0.012, 0.014, 0.04, 0.026, 0.036, -0.06, M.lightSteel);
    } else if (id === 'sniper') {
      // Olive-drab scoped bolt-action sniper matching ref f03e21b7
      addBox(g, 0.038, 0.056, 0.44, 0, -0.008, -0.08, M.olive);
      addBox(g, 0.038, 0.082, 0.24, 0, -0.012, 0.20, M.olive, -0.1);
      addBox(g, 0.04, 0.108, 0.038, 0, -0.022, 0.325, M.rubber, -0.1);
      addBox(g, 0.034, 0.062, 0.048, 0, -0.045, 0.085, M.olive, 0.25);
      addTriggerGuard(g, -0.024, 0.025, M.matteBlack);
      // Dark bolt receiver + side bolt handle
      addCyl(g, 0.02, 0.02, 0.20, 0, 0.032, -0.04, M.matteBlack);
      boltMesh = new THREE.Group();
      addBox(boltMesh, 0.046, 0.01, 0.01, 0.022, 0.032, 0.02, M.gunSteel);
      addCyl(boltMesh, 0.012, 0.012, 0.02, 0.045, 0.025, 0.02, M.lightSteel, 0, 0, 0, 8);
      g.add(boltMesh);
      // Long floating barrel + front sight
      addCyl(g, 0.011, 0.014, 0.66, 0, 0.032, -0.47, M.matteBlack);
      addBox(g, 0.012, 0.024, 0.022, 0, 0.048, -0.78, M.matteBlack);
      // Raised Picatinny rail + large variable optic scope
      addRail(g, 0.03, -0.15, 0.056, 0.022, 0.01, M.matteBlack);
      addBox(g, 0.028, 0.034, 0.022, 0, 0.075, 0.0, M.matteBlack);
      addBox(g, 0.028, 0.034, 0.022, 0, 0.075, -0.11, M.matteBlack);
      addCyl(g, 0.018, 0.018, 0.28, 0, 0.092, -0.055, M.darkPoly, Math.PI / 2, 0, 0, 12);
      addCyl(g, 0.028, 0.018, 0.075, 0, 0.092, -0.22, M.darkPoly, Math.PI / 2, 0, 0, 12); // objective bell
      addCyl(g, 0.019, 0.025, 0.065, 0, 0.092, 0.11, M.darkPoly, Math.PI / 2, 0, 0, 12);  // ocular bell
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.024, 12), M.lens);
      lens.position.set(0, 0.092, -0.258);
      lens.rotation.y = Math.PI;
      g.add(lens);
      magMesh = addBox(g, 0.024, 0.03, 0.068, 0, -0.028, -0.08, M.matteBlack);
    } else if (id === 'pump') {
      // Pump shotgun matching ref f71d6771
      addBox(g, 0.044, 0.072, 0.20, 0, 0.018, -0.02, M.matteBlack); // receiver
      addBox(g, 0.036, 0.082, 0.26, 0, -0.036, 0.19, M.wood, -0.22); // angled wood stock
      addBox(g, 0.038, 0.108, 0.024, 0, -0.064, 0.315, M.rubber, -0.22);
      addTriggerGuard(g, -0.015, 0.035, M.matteBlack);
      addBox(g, 0.016, 0.018, 0.012, 0, 0.056, 0.065, M.gunSteel, -0.4); // hammer
      // Long upper barrel + lower tube magazine
      addCyl(g, 0.015, 0.016, 0.56, 0, 0.034, -0.39, M.matteBlack);
      addCyl(g, 0.014, 0.014, 0.48, 0, 0.002, -0.35, M.gunSteel);
      addBox(g, 0.032, 0.048, 0.02, 0, 0.018, -0.56, M.matteBlack); // clamp
      addBox(g, 0.01, 0.016, 0.018, 0, 0.052, -0.60, M.matteBlack); // bead sight
      // Sliding ribbed brown wood pump forend
      pumpMesh = new THREE.Group();
      addCyl(pumpMesh, 0.026, 0.026, 0.17, 0, -0.002, -0.31, M.wood, Math.PI / 2, 0, 0, 10);
      for (let i = 0; i < 6; i++) {
        addCyl(pumpMesh, 0.029, 0.029, 0.012, 0, -0.002, -0.24 - i * 0.026, M.woodDark, Math.PI / 2, 0, 0, 10);
      }
      g.add(pumpMesh);
    } else if (id === 'sawedoff') {
      // Short double-barrel shotgun matching ref 9a6ee0ee
      addBox(g, 0.054, 0.058, 0.14, 0, 0.008, -0.03, M.matteBlack);
      // Curved cut-down wood grip
      addBox(g, 0.036, 0.068, 0.11, 0, -0.026, 0.08, M.wood, -0.45);
      addBox(g, 0.034, 0.085, 0.056, 0, -0.085, 0.13, M.wood, 0.45);
      // Exposed curved hammer
      addBox(g, 0.014, 0.024, 0.018, 0, 0.046, 0.03, M.matteBlack, -0.5);
      addTriggerGuard(g, -0.016, 0.02, M.matteBlack);
      // Side-by-side short matte dark barrels
      addCyl(g, 0.016, 0.017, 0.36, -0.017, 0.026, -0.26, M.matteBlack);
      addCyl(g, 0.016, 0.017, 0.36, 0.017, 0.026, -0.26, M.matteBlack);
      addBox(g, 0.016, 0.012, 0.36, 0, 0.041, -0.26, M.gunSteel); // center rib
      // Tapered wood forend underneath
      addBox(g, 0.044, 0.026, 0.24, 0, -0.002, -0.21, M.wood, -0.06);
    } else if (id === 'revolver') {
      // Classic heavy revolver matching ref 27246319
      addBox(g, 0.032, 0.062, 0.14, 0, 0.018, -0.02, M.gunSteel);
      addBox(g, 0.028, 0.04, 0.095, 0, 0.045, -0.02, M.gunSteel); // top strap
      // Fluted dark revolving cylinder
      boltMesh = new THREE.Group();
      addCyl(boltMesh, 0.026, 0.026, 0.065, 0, 0.018, -0.02, M.matteBlack, Math.PI / 2, 0, 0, 12);
      g.add(boltMesh);
      // Long heavy ribbed barrel + under-lug ejector rod + blade front sight
      addCyl(g, 0.012, 0.014, 0.24, 0, 0.036, -0.20, M.gunSteel, Math.PI / 2, 0, 0, 10);
      addBox(g, 0.018, 0.022, 0.23, 0, 0.02, -0.195, M.gunSteel);
      addCyl(g, 0.009, 0.009, 0.15, 0, 0.006, -0.155, M.matteBlack);
      addBox(g, 0.01, 0.02, 0.024, 0, 0.056, -0.295, M.gunSteel, 0.35);
      // Hammer + rounded wood grip + trigger guard
      addBox(g, 0.012, 0.028, 0.018, 0, 0.046, 0.058, M.lightSteel, -0.5);
      addBox(g, 0.03, 0.098, 0.052, 0, -0.048, 0.075, M.wood, 0.36);
      addBox(g, 0.031, 0.042, 0.054, 0, -0.095, 0.105, M.wood, 0.1);
      addTriggerGuard(g, -0.014, -0.005, M.gunSteel);
    } else if (id === 'pistol') {
      // Semi-auto pistol matching ref f5a88c73
      // Polymer lower frame
      addBox(g, 0.03, 0.028, 0.18, 0, 0.012, -0.05, M.darkPoly);
      addBox(g, 0.028, 0.105, 0.048, 0, -0.048, 0.03, M.darkPoly, 0.24);
      // Grip panels
      for (let i = 0; i < 4; i++) {
        addBox(g, 0.032, 0.012, 0.03, 0, -0.026 - i * 0.022, 0.028 + i * 0.005, M.rubber, 0.24);
      }
      addTriggerGuard(g, -0.004, -0.03, M.darkPoly);
      // Grey metallic slide with rear serrations
      boltMesh = new THREE.Group();
      addBox(boltMesh, 0.032, 0.036, 0.20, 0, 0.044, -0.055, M.gunSteel);
      addBox(boltMesh, 0.014, 0.014, 0.016, 0, 0.068, -0.138, M.matteBlack); // front sight
      addBox(boltMesh, 0.026, 0.014, 0.014, 0, 0.068, 0.025, M.matteBlack);  // rear sight
      for (let i = 0; i < 4; i++) {
        addBox(boltMesh, 0.035, 0.024, 0.006, 0, 0.044, 0.015 - i * 0.012, M.matteBlack, 0.22);
      }
      g.add(boltMesh);
      addCyl(g, 0.009, 0.009, 0.04, 0, 0.042, -0.165, M.matteBlack);
    } else if (id === 'knife') {
      // Tactical combat knife matching ref e1d818e1
      const k = new THREE.Group();
      k.rotation.set(0.35, -0.25, 0.15);
      addCyl(k, 0.018, 0.021, 0.13, 0, 0, 0.06, M.darkPoly, Math.PI / 2, 0, 0, 8); // handle
      addBox(k, 0.036, 0.05, 0.028, 0, -0.008, 0.13, M.rubber); // flared pommel
      addBox(k, 0.03, 0.072, 0.016, 0, 0, -0.008, M.matteBlack); // guard
      // Broad steel blade tapering to sharp point
      addBox(k, 0.007, 0.042, 0.16, 0, 0, -0.095, M.lightSteel);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.07, 4), M.lightSteel);
      tip.rotation.x = -Math.PI / 2;
      tip.rotation.z = Math.PI / 4;
      tip.scale.set(0.28, 1.0, 1.2);
      tip.position.set(0, 0, -0.205);
      k.add(tip);
      g.add(k);
    }

    g.userData = { id, magMesh, boltMesh, pumpMesh };
    return g;
  }

  // First-person gloved tactical hands gripping the active weapon
  function buildViewmodel(id, tex) {
    const M = makeMats(tex);
    const root = new THREE.Group();
    const gun = buildWeaponMesh(id, tex);
    root.add(gun);

    // Right arm & gloved hand holding pistol grip
    const rArm = new THREE.Group();
    addBox(rArm, 0.068, 0.062, 0.34, 0.09, -0.17, 0.25, M.sleeve, -0.35, -0.3, 0);
    addBox(rArm, 0.052, 0.055, 0.08, 0.01, -0.075, 0.065, M.glove, 0.25, 0, 0);
    root.add(rArm);

    // Left support arm & gloved hand (tucked forward for long guns, low for pistol/knife)
    const lArm = new THREE.Group();
    if (id === 'knife') {
      addBox(lArm, 0.064, 0.06, 0.26, -0.26, -0.22, 0.16, M.sleeve, -0.2, 0.35, 0);
      addBox(lArm, 0.05, 0.05, 0.07, -0.2, -0.18, 0.04, M.glove);
    } else if (id === 'pistol' || id === 'revolver' || id === 'sawedoff') {
      addBox(lArm, 0.06, 0.056, 0.30, -0.11, -0.16, 0.20, M.sleeve, -0.28, 0.42, 0);
      addBox(lArm, 0.048, 0.052, 0.07, -0.018, -0.068, 0.025, M.glove);
    } else {
      const fz = id === 'bullpup' ? -0.23 : (id === 'smg' ? -0.16 : -0.26);
      const fy = id === 'bullpup' ? -0.075 : -0.01;
      addBox(lArm, 0.062, 0.058, 0.40, -0.14, -0.14, fz + 0.26, M.sleeve, -0.26, 0.45, 0);
      addBox(lArm, 0.052, 0.052, 0.085, -0.018, fy - 0.01, fz, M.glove, 0, 0.2, 0);
    }
    root.add(lArm);

    // Muzzle flash sprite anchor
    const flashMat = new THREE.SpriteMaterial({
      map: tex.muzzleFlash,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const flash = new THREE.Sprite(flashMat);
    flash.position.set(0, 0.03, WEAPON_DEFS[id].muzzleZ);
    const fs = id === 'sawedoff' || id === 'pump' ? 0.42 : (id === 'sniper' ? 0.38 : 0.26);
    flash.scale.set(fs, fs, 1);
    root.add(flash);

    root.userData = { gun, flash, flashMat, rArm, lArm, def: WEAPON_DEFS[id] };
    return root;
  }

  global.AshfallWeapons = {
    LIST: WEAPON_LIST,
    DEFS: WEAPON_DEFS,
    buildWeaponMesh,
    buildViewmodel
  };
})(window);
