// Ashfall Real-Time Articulated Verlet Ragdoll Physics Engine (60-120 FPS Mobile Optimized)
(function (global) {
  'use strict';

  const GRAVITY = -19.5;
  const GROUND_FRICTION = 0.72;
  const AIR_DAMP = 0.992;
  const ITERATIONS = 7;

  // Bone rest lengths matching soldier.js anatomical proportions (~1.80m tall)
  const BONE_CONSTRAINTS = [
    ['pelvis', 'chest', 0.44],
    ['chest', 'head', 0.34],
    ['chest', 'shL', 0.24],
    ['chest', 'shR', 0.24],
    ['shL', 'shR', 0.44],
    ['shL', 'elL', 0.28],
    ['elL', 'haL', 0.27],
    ['shR', 'elR', 0.28],
    ['elR', 'haR', 0.27],
    ['pelvis', 'hiL', 0.13],
    ['pelvis', 'hiR', 0.13],
    ['hiL', 'hiR', 0.22],
    ['hiL', 'knL', 0.44],
    ['knL', 'foL', 0.42],
    ['hiR', 'knR', 0.44],
    ['knR', 'foR', 0.42],
    // Structural cross-braces for natural spine & torso rigidity (anti-collapse)
    ['pelvis', 'shL', 0.50],
    ['pelvis', 'shR', 0.50],
    ['pelvis', 'head', 0.76],
    ['shL', 'hiL', 0.46],
    ['shR', 'hiR', 0.46]
  ];

  // Visual limb pairs mapped to exact particle endpoints
  const LIMB_SPECS = [
    { a: 'pelvis', b: 'chest', r: 0.155, kind: 'torso' },
    { a: 'chest', b: 'head', r: 0.065, kind: 'neck' },
    { a: 'shL', b: 'elL', r: 0.056, kind: 'arm' },
    { a: 'elL', b: 'haL', r: 0.048, kind: 'forearm' },
    { a: 'shR', b: 'elR', r: 0.056, kind: 'arm' },
    { a: 'elR', b: 'haR', r: 0.048, kind: 'forearm' },
    { a: 'hiL', b: 'knL', r: 0.078, kind: 'leg' },
    { a: 'knL', b: 'foL', r: 0.062, kind: 'calf' },
    { a: 'hiR', b: 'knR', r: 0.078, kind: 'leg' },
    { a: 'knR', b: 'foR', r: 0.062, kind: 'calf' }
  ];

  const _up = new THREE.Vector3(0, 1, 0);
  const _dir = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _vA = new THREE.Vector3();
  const _vB = new THREE.Vector3();

  function makeParticle(x, y, z, radius, invMass) {
    return { x, y, z, px: x, py: y, pz: z, r: radius, im: invMass || 1.0 };
  }

  function worldPoint(ox, oz, cosY, sinY, lx, ly, lz) {
    // Soldier local -Z is front; rotate local (lx, lz) by soldier yaw around +Y
    return [
      ox + lx * cosY + lz * sinY,
      ly,
      oz - lx * sinY + lz * cosY
    ];
  }

  function createVisualRig(team, tex) {
    const isAlly = team === 'ally';
    const matUniform = new THREE.MeshStandardMaterial({
      map: isAlly ? tex.allyCamo : tex.enemyCamo, roughness: 0.9, metalness: 0.04
    });
    const matArmor = new THREE.MeshStandardMaterial({
      color: isAlly ? 0x454d3f : 0x38312f, roughness: 0.72, metalness: 0.22
    });
    const matGear = new THREE.MeshStandardMaterial({
      color: isAlly ? 0x3b4036 : 0x322b29, roughness: 0.82, metalness: 0.14
    });
    const matHelmet = new THREE.MeshStandardMaterial({
      color: isAlly ? 0x3c4337 : 0x2d2927, roughness: 0.65, metalness: 0.25
    });
    const matBoot = new THREE.MeshStandardMaterial({
      color: 0x22201e, roughness: 0.88, metalness: 0.1
    });
    const matSkin = new THREE.MeshStandardMaterial({
      color: 0xb98e70, roughness: 0.75, metalness: 0.02
    });
    const matBand = new THREE.MeshStandardMaterial({
      color: isAlly ? 0x4e96c7 : 0xc14b3f, roughness: 0.6
    });

    const group = new THREE.Group();
    const limbs = [];

    LIMB_SPECS.forEach((spec) => {
      let mesh;
      if (spec.kind === 'torso') {
        mesh = new THREE.Group();
        const core = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.25), matArmor);
        core.castShadow = true; core.receiveShadow = true;
        mesh.add(core);
        const pack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.15), matGear);
        pack.position.set(0, 0.02, 0.19);
        mesh.add(pack);
        const belt = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.07, 0.23), matBoot);
        belt.position.y = -0.21;
        mesh.add(belt);
      } else if (spec.kind === 'arm') {
        mesh = new THREE.Group();
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(spec.r, spec.r * 0.9, 1, 8), matUniform);
        cyl.castShadow = true;
        mesh.add(cyl);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(spec.r * 1.12, spec.r * 1.1, 0.2, 8), matBand);
        band.position.y = -0.15;
        mesh.add(band);
      } else if (spec.kind === 'calf') {
        mesh = new THREE.Group();
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(spec.r * 0.88, spec.r * 1.05, 1, 8), matUniform);
        cyl.castShadow = true;
        mesh.add(cyl);
        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.18, 0.22), matBoot);
        boot.position.set(0, 0.46, -0.05);
        mesh.add(boot);
      } else if (spec.kind === 'forearm') {
        mesh = new THREE.Group();
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(spec.r * 0.88, spec.r, 1, 8), matUniform);
        cyl.castShadow = true;
        mesh.add(cyl);
        const glove = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.18, 0.07), matBoot);
        glove.position.y = 0.46;
        mesh.add(glove);
      } else {
        mesh = new THREE.Mesh(
          new THREE.CylinderGeometry(spec.r * 0.9, spec.r, 1, 8),
          spec.kind === 'neck' ? matSkin : matUniform
        );
        mesh.castShadow = true;
      }
      group.add(mesh);
      limbs.push({ spec, mesh });
    });

    // Head + Ballistic Helmet
    const headMesh = new THREE.Group();
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.112, 10, 10), matSkin);
    skull.scale.set(0.92, 1.08, 1.0);
    skull.castShadow = true;
    headMesh.add(skull);
    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(0.132, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
      matHelmet
    );
    helm.position.set(0, 0.02, 0);
    helm.castShadow = true;
    headMesh.add(helm);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.055, 0.075), matBoot);
    visor.position.set(0, 0.05, -0.10);
    headMesh.add(visor);
    group.add(headMesh);

    return { group, limbs, headMesh };
  }

  class RagdollSystem {
    constructor(scene, tex, map) {
      this.scene = scene;
      this.tex = tex;
      this.map = map;
      this.bodies = [];
      this.maxBodies = 10;
    }

    spawn(x, z, yaw, isCrouch, team, hitZone, hitDirWorld, weaponId, onGroundImpact) {
      if (this.bodies.length >= this.maxBodies) {
        const oldest = this.bodies.shift();
        this.scene.remove(oldest.visual.group);
      }

      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const cy = isCrouch ? -0.26 : 0;

      const P = {
        pelvis: makeParticle(...worldPoint(x, z, cosY, sinY, 0, 0.94 + cy, 0), 0.13, 0.72),
        chest:  makeParticle(...worldPoint(x, z, cosY, sinY, 0, 1.38 + cy, -0.02), 0.16, 0.62),
        head:   makeParticle(...worldPoint(x, z, cosY, sinY, 0, 1.69 + cy, -0.03), 0.12, 1.15),
        shL:    makeParticle(...worldPoint(x, z, cosY, sinY, -0.22, 1.40 + cy, 0), 0.08, 0.95),
        shR:    makeParticle(...worldPoint(x, z, cosY, sinY, 0.22, 1.40 + cy, 0), 0.08, 0.95),
        elL:    makeParticle(...worldPoint(x, z, cosY, sinY, -0.26, 1.24 + cy, -0.18), 0.06, 1.25),
        elR:    makeParticle(...worldPoint(x, z, cosY, sinY, 0.26, 1.24 + cy, -0.18), 0.06, 1.25),
        haL:    makeParticle(...worldPoint(x, z, cosY, sinY, -0.14, 1.28 + cy, -0.40), 0.06, 1.65),
        haR:    makeParticle(...worldPoint(x, z, cosY, sinY, 0.16, 1.26 + cy, -0.34), 0.06, 1.65),
        hiL:    makeParticle(...worldPoint(x, z, cosY, sinY, -0.11, 0.90 + cy, 0), 0.09, 0.85),
        hiR:    makeParticle(...worldPoint(x, z, cosY, sinY, 0.11, 0.90 + cy, 0), 0.09, 0.85),
        knL:    makeParticle(...worldPoint(x, z, cosY, sinY, -0.12, 0.48 + cy * 0.4, -0.04), 0.07, 1.0),
        knR:    makeParticle(...worldPoint(x, z, cosY, sinY, 0.12, 0.48 + cy * 0.4, 0.02), 0.07, 1.0),
        foL:    makeParticle(...worldPoint(x, z, cosY, sinY, -0.13, 0.08, 0.04), 0.08, 1.1),
        foR:    makeParticle(...worldPoint(x, z, cosY, sinY, 0.13, 0.08, -0.04), 0.08, 1.1)
      };

      // Weapon-scaled realistic ballistic impulse
      let power = 0.125;
      if (weaponId === 'sniper') power = 0.24;
      else if (weaponId === 'sawedoff' || weaponId === 'pump') power = 0.27;
      else if (weaponId === 'revolver' || weaponId === 'ak') power = 0.17;
      else if (weaponId === 'smg' || weaponId === 'pistol') power = 0.105;

      const dx = hitDirWorld ? hitDirWorld.x : 0;
      const dy = hitDirWorld ? Math.max(-0.25, Math.min(0.45, hitDirWorld.y || 0.08)) : 0.08;
      const dz = hitDirWorld ? hitDirWorld.z : 1;

      // Apply impulse directly to struck anatomical region for unmistakable realistic physics!
      const applyImpulse = (node, scale, upLift) => {
        node.px -= dx * power * scale;
        node.py -= (dy * power * scale) + (upLift || 0);
        node.pz -= dz * power * scale;
      };

      if (hitZone === 'head') {
        applyImpulse(P.head, 1.85, 0.03);
        applyImpulse(P.chest, 0.85, 0.01);
        applyImpulse(P.shL, 0.55, 0);
        applyImpulse(P.shR, 0.55, 0);
      } else if (hitZone === 'legs') {
        applyImpulse(P.knL, 1.5, 0.04);
        applyImpulse(P.knR, 1.3, 0.03);
        applyImpulse(P.pelvis, 0.9, -0.01);
        applyImpulse(P.chest, 0.35, -0.02);
      } else {
        applyImpulse(P.chest, 1.35, 0.02);
        applyImpulse(P.pelvis, 0.72, 0.0);
        applyImpulse(P.head, 0.95, 0.01);
        applyImpulse(P.shL, 0.9, 0);
        applyImpulse(P.shR, 0.75, 0);
      }

      // Slight random natural asymmetry so no two falls look identical
      const jitter = (Math.random() - 0.5) * 0.05;
      P.shL.px += jitter;
      P.shR.pz -= jitter;
      P.elL.px -= (Math.random() * 0.04);
      P.elR.px += (Math.random() * 0.04);

      const visual = createVisualRig(team, this.tex);
      this.scene.add(visual.group);

      const body = {
        P,
        keys: Object.keys(P),
        visual,
        age: 0,
        sleeping: false,
        thudded: false,
        onGroundImpact
      };
      this.syncVisual(body);
      this.bodies.push(body);
      return body;
    }

    step(dt) {
      const subDt = Math.min(0.025, dt);
      const dtSq = subDt * subDt;
      const colliders = this.map.colliders;

      for (let b = this.bodies.length - 1; b >= 0; b--) {
        const body = this.bodies[b];
        body.age += dt;
        if (body.age > 24) {
          this.scene.remove(body.visual.group);
          this.bodies.splice(b, 1);
          continue;
        }
        if (body.sleeping) continue;

        const P = body.P;
        const keys = body.keys;
        let maxSpeedSq = 0;

        // 1. Verlet integration
        for (let i = 0; i < keys.length; i++) {
          const pt = P[keys[i]];
          let vx = (pt.x - pt.px) * AIR_DAMP;
          let vy = (pt.y - pt.py) * AIR_DAMP;
          let vz = (pt.z - pt.pz) * AIR_DAMP;

          // Clamp insane velocities for stability
          const sSq = vx * vx + vy * vy + vz * vz;
          if (sSq > 0.25) {
            const sc = 0.5 / Math.sqrt(sSq);
            vx *= sc; vy *= sc; vz *= sc;
          }
          if (sSq > maxSpeedSq) maxSpeedSq = sSq;

          pt.px = pt.x; pt.py = pt.y; pt.pz = pt.z;
          pt.x += vx;
          pt.y += vy + GRAVITY * dtSq;
          pt.z += vz;
        }

        // 2. Iterative bone constraint relaxation + wall/ground collisions
        for (let iter = 0; iter < ITERATIONS; iter++) {
          for (let c = 0; c < BONE_CONSTRAINTS.length; c++) {
            const [ka, kb, rest] = BONE_CONSTRAINTS[c];
            const a = P[ka];
            const bPt = P[kb];
            const dx = bPt.x - a.x;
            const dy = bPt.y - a.y;
            const dz = bPt.z - a.z;
            const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.0001;
            const diff = (d - rest) / d;
            const wSum = a.im + bPt.im;
            const wa = a.im / wSum;
            const wb = bPt.im / wSum;
            a.x += dx * diff * wa;
            a.y += dy * diff * wa;
            a.z += dz * diff * wa;
            bPt.x -= dx * diff * wb;
            bPt.y -= dy * diff * wb;
            bPt.z -= dz * diff * wb;
          }

          // Ground & wall AABB collisions
          for (let i = 0; i < keys.length; i++) {
            const pt = P[keys[i]];
            // Floor plane contact with friction
            if (pt.y < pt.r) {
              if (!body.thudded && keys[i] === 'chest' && (pt.py - pt.y) > 0.03) {
                body.thudded = true;
                if (body.onGroundImpact) body.onGroundImpact(pt.x, pt.z);
              }
              pt.y = pt.r;
              const vx = pt.x - pt.px;
              const vz = pt.z - pt.pz;
              pt.px = pt.x - vx * GROUND_FRICTION;
              pt.pz = pt.z - vz * GROUND_FRICTION;
              pt.py = pt.y + (pt.y - pt.py) * 0.12;
            }

            // World wall / barrier AABBs (only final iteration for performance)
            if (iter === ITERATIONS - 1) {
              for (let w = 0; w < colliders.length; w++) {
                const col = colliders[w];
                if (pt.y - pt.r > col.maxY || pt.y + pt.r < col.minY) continue;
                const cx = Math.max(col.minX, Math.min(pt.x, col.maxX));
                const cz = Math.max(col.minZ, Math.min(pt.z, col.maxZ));
                const dx = pt.x - cx;
                const dz = pt.z - cz;
                const dSq = dx * dx + dz * dz;
                if (dSq < pt.r * pt.r) {
                  if (dSq > 0.00001) {
                    const dist = Math.sqrt(dSq);
                    const push = pt.r - dist;
                    pt.x += (dx / dist) * push;
                    pt.z += (dz / dist) * push;
                  } else if (pt.y < col.maxY + 0.15) {
                    pt.y = Math.max(pt.y, col.maxY + pt.r);
                  }
                }
              }
            }
          }
        }

        // Sleep ragdoll once settled completely flat on the ground for peak FPS
        if (body.age > 2.2 && maxSpeedSq < 0.00003) {
          body.sleeping = true;
        }
        this.syncVisual(body);
      }
    }

    syncVisual(body) {
      const P = body.P;
      const limbs = body.visual.limbs;
      for (let i = 0; i < limbs.length; i++) {
        const { spec, mesh } = limbs[i];
        const a = P[spec.a];
        const b = P[spec.b];
        _vA.set(a.x, a.y, a.z);
        _vB.set(b.x, b.y, b.z);
        mesh.position.copy(_vA).add(_vB).multiplyScalar(0.5);
        _dir.subVectors(_vB, _vA);
        const len = _dir.length() || 0.001;
        _dir.divideScalar(len);
        _quat.setFromUnitVectors(_up, _dir);
        mesh.quaternion.copy(_quat);
        if (spec.kind === 'torso') {
          // Align chest armor flat facing away from backpack using orthonormal shoulder basis
          const sL = P.shL, sR = P.shR;
          const up = _dir.clone();
          const rawRight = new THREE.Vector3(sR.x - sL.x, sR.y - sL.y, sR.z - sL.z);
          const forward = new THREE.Vector3().crossVectors(rawRight, up).normalize();
          const right = new THREE.Vector3().crossVectors(up, forward).normalize();
          const mat = new THREE.Matrix4().makeBasis(right, up, forward);
          mesh.quaternion.setFromRotationMatrix(mat);
        } else {
          mesh.scale.set(1, len, 1);
        }
      }
      // Orient head naturally along neck axis
      const h = P.head, c = P.chest;
      body.visual.headMesh.position.set(h.x, h.y, h.z);
      _dir.set(h.x - c.x, h.y - c.y, h.z - c.z).normalize();
      _quat.setFromUnitVectors(_up, _dir);
      body.visual.headMesh.quaternion.copy(_quat);
    }

    clear() {
      for (let i = 0; i < this.bodies.length; i++) {
        this.scene.remove(this.bodies[i].visual.group);
      }
      this.bodies = [];
    }
  }

  global.AshfallRagdoll = { RagdollSystem };
})(window);
