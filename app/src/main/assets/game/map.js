// Ashfall War-Torn Urban City Map Generator — Ruined & Intact Buildings, Rubble, Wrecks, Dead Trees, Mud, Puddles, Strict Colliders & Cover Nodes
(function (global) {
  'use strict';

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createBattlefield(scene, tex, quality) {
    const MAP_HALF = 56; // 112m x 112m war-torn city district
    const rng = mulberry32(202612);
    const colliders = [];     // Axis-aligned {minX,maxX,minY,maxY,minZ,maxZ,blocksBullets,isLow}
    const coverNodes = [];    // Tactical cover positions for smart NPCs
    const puddleMeshes = [];  // Updated when raining for wet sheen
    const wetMaterials = [];
    const group = new THREE.Group();
    scene.add(group);

    // PBR Materials (muted, dusty, weathered — never clean/smooth)
    const matGround = new THREE.MeshStandardMaterial({
      map: tex.ground.map,
      roughnessMap: tex.ground.roughnessMap,
      bumpMap: tex.ground.bumpMap,
      bumpScale: 0.25,
      roughness: 0.92,
      metalness: 0.04
    });
    const matRoad = new THREE.MeshStandardMaterial({
      map: tex.road.map,
      roughnessMap: tex.road.roughnessMap,
      roughness: 0.88,
      metalness: 0.06
    });
    const matConcreteDust = new THREE.MeshStandardMaterial({
      map: tex.concreteDust.map,
      bumpMap: tex.concreteDust.bumpMap,
      bumpScale: 0.14,
      roughnessMap: tex.concreteDust.roughnessMap,
      roughness: 0.93,
      metalness: 0.03
    });
    const matConcreteDark = new THREE.MeshStandardMaterial({
      map: tex.concreteDark.map,
      bumpMap: tex.concreteDark.bumpMap,
      bumpScale: 0.18,
      roughnessMap: tex.concreteDark.roughnessMap,
      roughness: 0.94,
      metalness: 0.04
    });
    const matRubble = new THREE.MeshStandardMaterial({
      map: tex.concreteRubble.map,
      roughness: 0.95,
      metalness: 0.02
    });
    const matFacadeIntactA = new THREE.MeshStandardMaterial({
      map: tex.facadeIntactA.map, bumpMap: tex.facadeIntactA.bumpMap, bumpScale: 0.22,
      roughnessMap: tex.facadeIntactA.roughnessMap, roughness: 0.86, metalness: 0.08
    });
    const matFacadeRuinedA = new THREE.MeshStandardMaterial({
      map: tex.facadeRuinedA.map, bumpMap: tex.facadeRuinedA.bumpMap, bumpScale: 0.26,
      roughnessMap: tex.facadeRuinedA.roughnessMap, roughness: 0.92, metalness: 0.05
    });
    const matFacadeRuinedB = new THREE.MeshStandardMaterial({
      map: tex.facadeRuinedB.map, bumpMap: tex.facadeRuinedB.bumpMap, bumpScale: 0.26,
      roughnessMap: tex.facadeRuinedB.roughnessMap, roughness: 0.93, metalness: 0.05
    });
    const matFacadeIntactB = new THREE.MeshStandardMaterial({
      map: tex.facadeIntactB.map, bumpMap: tex.facadeIntactB.bumpMap, bumpScale: 0.22,
      roughnessMap: tex.facadeIntactB.roughnessMap, roughness: 0.88, metalness: 0.07
    });
    const matRust = new THREE.MeshStandardMaterial({
      map: tex.rust, roughness: 0.82, metalness: 0.55
    });
    const matSandbag = new THREE.MeshStandardMaterial({
      map: tex.sandbag, roughness: 0.95, metalness: 0.02
    });
    const matWood = new THREE.MeshStandardMaterial({
      map: tex.woodDark, roughness: 0.9, metalness: 0.02
    });
    const matRebar = new THREE.MeshStandardMaterial({
      color: 0x3b2c25, roughness: 0.85, metalness: 0.6
    });
    const matPuddle = new THREE.MeshStandardMaterial({
      color: 0x242a2e, roughness: 0.09, metalness: 0.68,
      transparent: true, opacity: 0.72
    });
    wetMaterials.push(matGround, matRoad, matConcreteDust, matConcreteDark, matRubble);

    function registerBoxCollider(x, yCenter, z, w, h, d, isLow) {
      colliders.push({
        minX: x - w * 0.5, maxX: x + w * 0.5,
        minY: yCenter - h * 0.5, maxY: yCenter + h * 0.5,
        minZ: z - d * 0.5, maxZ: z + d * 0.5,
        blocksBullets: true,
        isLow: !!isLow
      });
    }

    function addCoverAround(x, z, w, d, pad) {
      const p = pad || 1.15;
      coverNodes.push(
        { x: x - w * 0.5 - p, z: z },
        { x: x + w * 0.5 + p, z: z },
        { x: x, z: z - d * 0.5 - p },
        { x: x, z: z + d * 0.5 + p }
      );
    }

    // Ground plane
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), matGround);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    group.add(ground);

    // Main cross war-torn asphalt roads
    const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(14, 114), matRoad);
    roadNS.rotation.x = -Math.PI / 2;
    roadNS.position.set(0, 0.025, 0);
    roadNS.receiveShadow = true;
    group.add(roadNS);

    const roadEWMat = matRoad.clone();
    const roadEWTex = tex.road.map.clone();
    roadEWTex.center.set(0.5, 0.5);
    roadEWTex.rotation = Math.PI / 2;
    roadEWTex.repeat.set(10, 1);
    roadEWTex.needsUpdate = true;
    roadEWMat.map = roadEWTex;
    wetMaterials.push(roadEWMat);
    const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(114, 12), roadEWMat);
    roadEW.rotation.x = -Math.PI / 2;
    roadEW.position.set(0, 0.03, 0);
    roadEW.receiveShadow = true;
    group.add(roadEW);

    // Reflective mud puddles scattered in craters and roadside
    const puddleCoords = [
      [-4, 8, 2.8, 1.9], [5, -6, 3.1, 2.2], [-18, -14, 3.6, 2.4],
      [21, 16, 4.0, 2.6], [-26, 22, 3.2, 2.1], [14, -28, 3.8, 2.5],
      [2, 26, 2.9, 1.8], [-32, -2, 3.5, 2.1], [34, -10, 2.7, 2.0],
      [-9, -32, 3.3, 2.2], [28, 32, 3.6, 2.3], [0, 0, 2.4, 2.2]
    ];
    puddleCoords.forEach(([px, pz, rx, rz], idx) => {
      const pm = new THREE.Mesh(new THREE.CircleGeometry(1, 16), matPuddle.clone());
      pm.scale.set(rx, rz, 1);
      pm.rotation.x = -Math.PI / 2;
      pm.rotation.z = idx * 0.7;
      pm.position.set(px, 0.045, pz);
      group.add(pm);
      puddleMeshes.push(pm);
    });

    // Helper: Build intact multi-story weathered building
    function addIntactBuilding(x, z, w, h, d, facadeMat) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMat);
      b.position.set(x, h * 0.5, z);
      b.castShadow = true;
      b.receiveShadow = true;
      group.add(b);

      // Rooftop parapet lip
      const lip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.85, d + 0.5), matConcreteDark);
      lip.position.set(x, h + 0.3, z);
      lip.castShadow = true;
      lip.receiveShadow = true;
      group.add(lip);

      // AC / stairwell box on roof
      const box = new THREE.Mesh(new THREE.BoxGeometry(w * 0.3, 1.8, d * 0.3), matConcreteDust);
      box.position.set(x + (rng() - 0.5) * w * 0.25, h + 1.1, z + (rng() - 0.5) * d * 0.25);
      group.add(box);

      registerBoxCollider(x, h * 0.5, z, w, h, d, false);
      addCoverAround(x, z, w, d, 1.4);
    }

    // Helper: Build bombed-out ruined building matching ref photos (broken slabs, jagged corners, rebar)
    function addRuinedBuilding(x, z, w, h, d, facadeMat, rotY) {
      const bGroup = new THREE.Group();
      bGroup.position.set(x, 0, z);
      if (rotY) bGroup.rotation.y = rotY;
      group.add(bGroup);

      // Lower sturdy core
      const baseH = h * 0.52;
      const base = new THREE.Mesh(new THREE.BoxGeometry(w, baseH, d), facadeMat);
      base.position.set(0, baseH * 0.5, 0);
      base.castShadow = true;
      base.receiveShadow = true;
      bGroup.add(base);

      // Jagged remaining upper wall wing A
      const wingA = new THREE.Mesh(new THREE.BoxGeometry(w * 0.55, h * 0.48, d * 0.32), facadeMat);
      wingA.position.set(-w * 0.22, baseH + h * 0.22, -d * 0.34);
      wingA.castShadow = true;
      wingA.receiveShadow = true;
      bGroup.add(wingA);

      // Broken upper corner pillar wing B
      const wingB = new THREE.Mesh(new THREE.BoxGeometry(w * 0.32, h * 0.36, d * 0.55), matConcreteDark);
      wingB.position.set(w * 0.34, baseH + h * 0.16, d * 0.22);
      wingB.castShadow = true;
      bGroup.add(wingB);

      // Slumped concrete floor slab hanging diagonally like bombed apartment
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.42, d * 0.6), matConcreteDust);
      slab.position.set(w * 0.08, baseH + 0.5, 0);
      slab.rotation.z = -0.22;
      slab.rotation.x = 0.08;
      slab.castShadow = true;
      bGroup.add(slab);

      // Exposed rusted rebar & timber beams poking out of top
      for (let i = 0; i < 6; i++) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 2.2 + rng() * 1.4), matRebar);
        beam.position.set((rng() - 0.5) * w * 0.7, baseH + h * 0.35 + (rng() * 0.8), (rng() - 0.5) * d * 0.5);
        beam.rotation.set(0.35 - rng() * 0.7, rng() * 0.8, 0.4 - rng() * 0.8);
        bGroup.add(beam);
      }

      // Rubble apron mound at street base
      for (let i = 0; i < 4; i++) {
        const rm = new THREE.Mesh(
          new THREE.DodecahedronGeometry(1.1 + rng() * 0.8, 0),
          matRubble
        );
        rm.scale.set(1.4, 0.6, 1.3);
        const side = i % 2 === 0 ? 1 : -1;
        rm.position.set((rng() - 0.5) * w * 0.9, 0.38, side * (d * 0.5 + 0.6));
        rm.receiveShadow = true;
        bGroup.add(rm);
      }

      // Use axis-aligned bounds matching rotation (only 0 / 90deg multiples used)
      const isRotated90 = Math.abs(Math.sin(rotY || 0)) > 0.5;
      const cw = isRotated90 ? d : w;
      const cd = isRotated90 ? w : d;
      registerBoxCollider(x, baseH * 0.5, z, cw, h, cd, false);
      addCoverAround(x, z, cw, cd, 1.5);
    }

    // Place inner war-torn urban city blocks (creating 3 tactical lanes + cross-street plaza)
    addRuinedBuilding(-22, -22, 16, 14, 13, matFacadeRuinedA, 0);
    addIntactBuilding(-40, -24, 14, 18, 16, matFacadeIntactA);
    addRuinedBuilding(23, -23, 15, 16, 14, matFacadeRuinedB, Math.PI / 2);
    addIntactBuilding(41, -22, 13, 15, 17, matFacadeIntactB);

    addRuinedBuilding(-23, 24, 15, 13, 14, matFacadeRuinedB, Math.PI);
    addIntactBuilding(-42, 23, 13, 19, 15, matFacadeIntactB);
    addRuinedBuilding(22, 23, 16, 15, 13, matFacadeRuinedA, -Math.PI / 2);
    addIntactBuilding(41, 24, 14, 17, 15, matFacadeIntactA);

    // Mid-lane smaller ruined storefronts / walls for CQB firefights
    addRuinedBuilding(-19, 1, 8, 8.5, 6, matFacadeRuinedA, 0);
    addRuinedBuilding(20, -1, 8.5, 9, 6, matFacadeRuinedB, Math.PI);
    addIntactBuilding(0, -40, 18, 14, 10, matFacadeIntactA);
    addIntactBuilding(0, 41, 18, 14, 10, matFacadeIntactB);

    // Wrecked rusted cars / armored hulls along roads (like ref images__12__56d041df.jpeg)
    function addWreckedVehicle(x, z, rotY, colorHex) {
      const vg = new THREE.Group();
      vg.position.set(x, 0, z);
      vg.rotation.y = rotY;
      const bodyMat = new THREE.MeshStandardMaterial({
        color: colorHex, map: tex.rust, roughness: 0.85, metalness: 0.45
      });
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.92, 4.4), bodyMat);
      chassis.position.set(0, 0.65, 0);
      chassis.rotation.z = (rng() - 0.5) * 0.08;
      chassis.castShadow = true;
      chassis.receiveShadow = true;
      vg.add(chassis);
      // Crushed roof cabin
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.68, 2.2), bodyMat);
      cab.position.set(0, 1.38, -0.2);
      cab.rotation.x = 0.09;
      cab.castShadow = true;
      vg.add(cab);
      // Wheels (one crooked/missing)
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.95 });
      [[-1.02, 1.3], [1.02, 1.3], [-1.02, -1.3], [1.02, -1.3]].forEach(([wx, wz], idx) => {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 10), wheelMat);
        w.rotation.z = Math.PI / 2 + (idx === 2 ? 0.25 : 0);
        w.position.set(wx, 0.36, wz);
        vg.add(w);
      });
      group.add(vg);
      const isRot = Math.abs(Math.sin(rotY)) > 0.5;
      const cw = isRot ? 4.4 : 2.1;
      const cd = isRot ? 2.1 : 4.4;
      registerBoxCollider(x, 0.9, z, cw, 1.8, cd, true);
      addCoverAround(x, z, cw, cd, 0.95);
    }

    addWreckedVehicle(-4.5, -13, 0.14, 0x6c6e68);
    addWreckedVehicle(4.2, 11.5, -0.22, 0x5c524a);
    addWreckedVehicle(-14.5, -6.2, Math.PI / 2 + 0.12, 0x6a635b);
    addWreckedVehicle(15.5, 5.2, Math.PI / 2 - 0.16, 0x55585c);
    addWreckedVehicle(32.5, 1.2, 0.35, 0x6d5848);
    addWreckedVehicle(-32.0, -3.5, -0.18, 0x5f6260);

    // Jersey barriers & sandbag walls for tactical chest-high cover
    function addJerseyBarrier(x, z, rotY) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.15, 0.72), matConcreteDust);
      m.position.set(x, 0.575, z);
      m.rotation.y = rotY;
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      const isRot = Math.abs(Math.sin(rotY)) > 0.5;
      registerBoxCollider(x, 0.58, z, isRot ? 0.75 : 3.4, 1.16, isRot ? 3.4 : 0.75, true);
      addCoverAround(x, z, isRot ? 0.75 : 3.4, isRot ? 3.4 : 0.75, 0.95);
    }

    function addSandbagWall(x, z, rotY) {
      const sg = new THREE.Group();
      sg.position.set(x, 0, z);
      sg.rotation.y = rotY;
      for (let row = 0; row < 3; row++) {
        for (let col = -1; col <= 1; col++) {
          const bag = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 0.58), matSandbag);
          bag.position.set(col * 0.96 + (row % 2) * 0.22 - 0.1, 0.18 + row * 0.32, (rng() - 0.5) * 0.08);
          bag.castShadow = true;
          bag.receiveShadow = true;
          sg.add(bag);
        }
      }
      group.add(sg);
      const isRot = Math.abs(Math.sin(rotY)) > 0.5;
      registerBoxCollider(x, 0.55, z, isRot ? 0.65 : 3.0, 1.1, isRot ? 3.0 : 0.65, true);
      addCoverAround(x, z, isRot ? 0.65 : 3.0, isRot ? 3.0 : 0.65, 0.9);
    }

    addJerseyBarrier(-3.5, 2.5, 0.08);
    addJerseyBarrier(4.0, -3.0, -0.1);
    addJerseyBarrier(0, 19.5, 0);
    addJerseyBarrier(0, -19.5, 0);
    addSandbagWall(-10.5, 11.5, Math.PI / 2);
    addSandbagWall(10.5, -11.5, Math.PI / 2);
    addSandbagWall(-11.0, -18.5, 0);
    addSandbagWall(11.0, 18.5, 0);
    addSandbagWall(-28, 12, 0.3);
    addSandbagWall(28, -12, -0.3);

    // Dead splintered trees & bare stumps inspired by images__9__356ee643.jpeg
    function addDeadTree(x, z, height, bare) {
      const tg = new THREE.Group();
      tg.position.set(x, 0, z);
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.32, height, 7),
        matWood
      );
      trunk.position.y = height * 0.5;
      trunk.rotation.z = (rng() - 0.5) * 0.12;
      trunk.castShadow = true;
      tg.add(trunk);

      const branchCount = bare ? 3 : 6;
      for (let i = 0; i < branchCount; i++) {
        const bLen = 1.1 + rng() * 2.1;
        const br = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.09, bLen, 5), matWood);
        const by = height * (0.42 + rng() * 0.48);
        br.position.set(0, by, 0);
        br.rotation.set((rng() - 0.5) * 1.1, rng() * Math.PI * 2, 0.6 + rng() * 0.6);
        br.translateY(bLen * 0.4);
        br.castShadow = true;
        tg.add(br);
      }
      group.add(tg);
      registerBoxCollider(x, height * 0.4, z, 0.65, height * 0.8, 0.65, false);
    }

    const treeCoords = [
      [-12, 32, 6.2, false], [13, 33, 5.4, true], [-34, 9, 4.8, true],
      [33, -27, 6.8, false], [-31, -35, 7.2, false], [29, 9, 4.5, true],
      [-7, -27, 5.2, true], [9, -34, 6.4, false], [-44, -8, 6.8, false],
      [44, 9, 5.9, true], [-43, 36, 7.5, false], [43, -37, 6.5, false],
      [15, 16, 3.6, true], [-15, -18, 3.4, true]
    ];
    treeCoords.forEach(([tx, tz, th, bare]) => addDeadTree(tx, tz, th, bare));

    // Perimeter containment walls so player/NPC never escape the war-torn city
    const wallH = 7.5;
    const pWalls = [
      [0, -MAP_HALF, MAP_HALF * 2, 2.2],
      [0, MAP_HALF, MAP_HALF * 2, 2.2],
      [-MAP_HALF, 0, 2.2, MAP_HALF * 2],
      [MAP_HALF, 0, 2.2, MAP_HALF * 2]
    ];
    pWalls.forEach(([wx, wz, ww, wd]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, wallH, wd), matConcreteDark);
      m.position.set(wx, wallH * 0.5, wz);
      m.receiveShadow = true;
      group.add(m);
      registerBoxCollider(wx, wallH * 0.5, wz, ww, wallH, wd, false);
    });

    // Distant city silhouette skyline beyond perimeter for grand battlefield depth
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      const dist = 74 + rng() * 26;
      const bw = 12 + rng() * 16;
      const bh = 18 + rng() * 34;
      const bd = 12 + rng() * 14;
      const skyB = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, bd),
        i % 2 === 0 ? matFacadeRuinedA : matFacadeRuinedB
      );
      skyB.position.set(Math.cos(angle) * dist, bh * 0.5, Math.sin(angle) * dist);
      skyB.rotation.y = rng() * Math.PI;
      group.add(skyB);
    }

    // Instanced scattered rubble chunks & debris (ultra-fast draw call = 1!)
    const rubbleCount = quality === 'low' ? 140 : 280;
    const rubbleGeo = new THREE.DodecahedronGeometry(0.32, 0);
    const rubbleInst = new THREE.InstancedMesh(rubbleGeo, matRubble, rubbleCount);
    rubbleInst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < rubbleCount; i++) {
      const rx = (rng() - 0.5) * (MAP_HALF * 1.9);
      const rz = (rng() - 0.5) * (MAP_HALF * 1.9);
      dummy.position.set(rx, 0.1 + rng() * 0.12, rz);
      dummy.rotation.set(rng() * 3, rng() * 3, rng() * 3);
      const s = 0.5 + rng() * 1.5;
      dummy.scale.set(s * 1.25, s * 0.55, s);
      dummy.updateMatrix();
      rubbleInst.setMatrixAt(i, dummy.matrix);
    }
    rubbleInst.instanceMatrix.needsUpdate = true;
    group.add(rubbleInst);

    // Instanced drifting dust/ash cloud billboards high in the sky
    const cloudGroup = new THREE.Group();
    scene.add(cloudGroup);
    const cloudMat = new THREE.MeshBasicMaterial({
      map: tex.cloud, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide
    });
    const clouds = [];
    for (let i = 0; i < 16; i++) {
      const cm = new THREE.Mesh(new THREE.PlaneGeometry(52 + rng() * 44, 24 + rng() * 18), cloudMat);
      const ang = (i / 16) * Math.PI * 2 + rng() * 0.3;
      const dist = 55 + rng() * 85;
      cm.position.set(Math.cos(ang) * dist, 42 + rng() * 26, Math.sin(ang) * dist);
      cm.rotation.x = Math.PI * 0.38;
      cm.rotation.z = rng() * Math.PI;
      cloudGroup.add(cm);
      clouds.push({ mesh: cm, speed: 0.6 + rng() * 1.1 });
    }

    // Sun disk in the sky
    const sunMesh = new THREE.Mesh(
      new THREE.CircleGeometry(9, 24),
      new THREE.MeshBasicMaterial({ color: 0xffe4ad, fog: false })
    );
    sunMesh.position.set(78, 68, -90);
    sunMesh.lookAt(0, 0, 0);
    scene.add(sunMesh);

    // Spawn points for both teams (safe open lanes)
    const allySpawns = [
      { x: 0, z: 32 }, { x: -7, z: 33 }, { x: 7, z: 33 }, { x: -12, z: 29 }, { x: 12, z: 29 }
    ];
    const enemySpawns = [
      { x: 0, z: -32 }, { x: -7, z: -33 }, { x: 7, z: -33 }, { x: -12, z: -29 }, { x: 12, z: -29 }
    ];

    // Strict horizontal circle-vs-AABB collision resolver (zero wall pass-through!)
    function resolveCircleXZ(x, z, y, radius, height) {
      let nx = Math.max(-MAP_HALF + 1.6, Math.min(MAP_HALF - 1.6, x));
      let nz = Math.max(-MAP_HALF + 1.6, Math.min(MAP_HALF - 1.6, z));
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        if (y >= c.maxY - 0.1 || y + height <= c.minY + 0.1) continue;
        const closestX = Math.max(c.minX, Math.min(nx, c.maxX));
        const closestZ = Math.max(c.minZ, Math.min(nz, c.maxZ));
        const dx = nx - closestX;
        const dz = nz - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const push = radius - dist;
            nx += (dx / dist) * push;
            nz += (dz / dist) * push;
          } else {
            // Inside box — push out nearest edge
            const dl = Math.abs(nx - c.minX);
            const dr = Math.abs(c.maxX - nx);
            const dt = Math.abs(nz - c.minZ);
            const db = Math.abs(c.maxZ - nz);
            const m = Math.min(dl, dr, dt, db);
            if (m === dl) nx = c.minX - radius;
            else if (m === dr) nx = c.maxX + radius;
            else if (m === dt) nz = c.minZ - radius;
            else nz = c.maxZ + radius;
          }
        }
      }
      return { x: nx, z: nz };
    }

    // Ray vs AABB slab test for exact bullet & LOS wall blocking
    function raycastWalls(ox, oy, oz, dx, dy, dz, maxDist) {
      let closest = maxDist;
      let hit = false;
      let hitPoint = null;
      let hitNormal = null;
      const invX = dx !== 0 ? 1 / dx : 1e9;
      const invY = dy !== 0 ? 1 / dy : 1e9;
      const invZ = dz !== 0 ? 1 / dz : 1e9;

      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        const tx1 = (c.minX - ox) * invX;
        const tx2 = (c.maxX - ox) * invX;
        let tmin = Math.min(tx1, tx2);
        let tmax = Math.max(tx1, tx2);
        let nx = tx1 < tx2 ? -1 : 1, ny = 0, nz = 0;

        const ty1 = (c.minY - oy) * invY;
        const ty2 = (c.maxY - oy) * invY;
        const tymin = Math.min(ty1, ty2);
        const tymax = Math.max(ty1, ty2);
        if (tmin > tymax || tymin > tmax) continue;
        if (tymin > tmin) { tmin = tymin; nx = 0; ny = ty1 < ty2 ? -1 : 1; nz = 0; }
        tmax = Math.min(tmax, tymax);

        const tz1 = (c.minZ - oz) * invZ;
        const tz2 = (c.maxZ - oz) * invZ;
        const tzmin = Math.min(tz1, tz2);
        const tzmax = Math.max(tz1, tz2);
        if (tmin > tzmax || tzmin > tmax) continue;
        if (tzmin > tmin) { tmin = tzmin; nx = 0; ny = 0; nz = tz1 < tz2 ? -1 : 1; }
        tmax = Math.min(tmax, tzmax);

        if (tmax >= 0 && tmin >= 0 && tmin < closest) {
          closest = tmin;
          hit = true;
          hitPoint = { x: ox + dx * tmin, y: oy + dy * tmin, z: oz + dz * tmin };
          hitNormal = { x: nx, y: ny, z: nz };
        }
      }
      // Floor intersection
      if (dy < -0.0001) {
        const tf = -oy / dy;
        if (tf >= 0 && tf < closest) {
          closest = tf;
          hit = true;
          hitPoint = { x: ox + dx * tf, y: 0.02, z: oz + dz * tf };
          hitNormal = { x: 0, y: 1, z: 0 };
        }
      }
      return { hit, dist: closest, point: hitPoint, normal: hitNormal };
    }

    function hasLineOfSight(a, b) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dz = b.z - a.z;
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (len < 0.01) return true;
      const r = raycastWalls(a.x, a.y, a.z, dx / len, dy / len, dz / len, len - 0.15);
      return !r.hit;
    }

    function isNearPuddle(x, z) {
      for (let i = 0; i < puddleCoords.length; i++) {
        const p = puddleCoords[i];
        const dx = (x - p[0]) / p[2];
        const dz = (z - p[1]) / p[3];
        if (dx * dx + dz * dz < 1.15) return true;
      }
      return false;
    }

    return {
      MAP_HALF,
      colliders,
      coverNodes,
      allySpawns,
      enemySpawns,
      clouds,
      cloudMat,
      sunMesh,
      puddleMeshes,
      wetMaterials,
      resolveCircleXZ,
      raycastWalls,
      hasLineOfSight,
      isNearPuddle
    };
  }

  global.AshfallMap = { createBattlefield };
})(window);
