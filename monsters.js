import * as THREE from 'three';

export class MonsterManager {
  constructor(scene, audio) {
    this.scene = scene;
    this.audio = audio;
    this.monsters = [];
  }

  clear() {
    this.monsters.forEach(m => this.scene.remove(m.mesh));
    this.monsters = [];
  }

  spawnMonsters() {
    this.clear();

    // 1. Barnaby Blue - Giant Blue Furry Monster (Production Hall & Escape)
    this.monsters.push(this.createMonster({
      id: 'barnaby',
      name: 'Barnaby Blue',
      type: 'barnaby',
      speedPatrol: 2.2,
      speedChase: 4.9,
      detectRange: 14,
      waypoints: [
        new THREE.Vector3(-4, 0, -24),
        new THREE.Vector3(6, 0, -24),
        new THREE.Vector3(6, 0, -34),
        new THREE.Vector3(-4, 0, -34)
      ],
      active: false
    }));

    // 2. Skitter-Jax - Fast-Moving Toy Creature (Offices & Storage)
    this.monsters.push(this.createMonster({
      id: 'skitter',
      name: 'Skitter-Jax',
      type: 'skitter',
      speedPatrol: 3.4,
      speedChase: 6.2,
      detectRange: 11,
      waypoints: [
        new THREE.Vector3(16, 0, -22),
        new THREE.Vector3(24, 0, -22),
        new THREE.Vector3(24, 0, -34),
        new THREE.Vector3(16, 0, -34)
      ],
      active: true
    }));

    // 3. Subject-09 - Mysterious Experimental Creature (Secret Laboratory)
    this.monsters.push(this.createMonster({
      id: 'subject09',
      name: 'Subject-09',
      type: 'experiment',
      speedPatrol: 2.5,
      speedChase: 5.3,
      detectRange: 13,
      waypoints: [
        new THREE.Vector3(-6, 0, -48),
        new THREE.Vector3(6, 0, -48),
        new THREE.Vector3(6, 0, -58),
        new THREE.Vector3(-6, 0, -58)
      ],
      active: true
    }));
  }

  createMonster(cfg) {
    const group = new THREE.Group();
    const parts = {};

    if (cfg.type === 'barnaby') {
      const furMat = new THREE.MeshStandardMaterial({ color: 0x0b5ed7, roughness: 0.9 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.45, 1.8, 12), furMat);
      body.position.y = 1.9;
      group.add(body);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.52, 14, 14), furMat);
      head.position.y = 3.1;
      // Creepy wide grin
      const mouth = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.18, 0.2),
        new THREE.MeshBasicMaterial({ color: 0x880011 })
      );
      mouth.position.set(0, -0.1, 0.44);
      head.add(mouth);

      [-0.18, 0.18].forEach(ex => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), new THREE.MeshBasicMaterial({ color: 0x000000 }));
        pupil.position.z = 0.08;
        eye.add(pupil);
        eye.position.set(ex, 0.15, 0.43);
        head.add(eye);
      });
      group.add(head);

      parts.leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 1.7, 8), furMat);
      parts.leftArm.position.set(-0.72, 1.8, 0);
      parts.rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 1.7, 8), furMat);
      parts.rightArm.position.set(0.72, 1.8, 0);
      group.add(parts.leftArm, parts.rightArm);

      parts.leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 1.2, 8), furMat);
      parts.leftLeg.position.set(-0.25, 0.6, 0);
      parts.rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 1.2, 8), furMat);
      parts.rightLeg.position.set(0.25, 0.6, 0);
      group.add(parts.leftLeg, parts.rightLeg);
    } else if (cfg.type === 'skitter') {
      const toyMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.4 });
      const core = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.7), toyMat);
      core.position.y = 0.7;
      group.add(core);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
      head.position.set(0, 1.25, 0.2);
      [-0.12, 0.12].forEach(ex => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07), new THREE.MeshBasicMaterial({ color: 0xff0000 }));
        eye.position.set(ex, 0.05, 0.28);
        head.add(eye);
      });
      group.add(head);

      parts.legs = [];
      for (let i = 0; i < 4; i++) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.1), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
        const side = i % 2 === 0 ? -0.45 : 0.45;
        const zOff = i < 2 ? 0.3 : -0.3;
        leg.position.set(side, 0.4, zOff);
        group.add(leg);
        parts.legs.push(leg);
      }
    } else {
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x1f242d, metalness: 0.7, roughness: 0.3 });
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.22, 1.6, 8), darkMat);
      torso.position.y = 1.6;
      const glowCore = new THREE.Mesh(new THREE.SphereGeometry(0.18), new THREE.MeshBasicMaterial({ color: 0xff1133 }));
      glowCore.position.set(0, 1.7, 0.25);
      group.add(torso, glowCore);

      const head = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 6), darkMat);
      head.rotation.x = Math.PI;
      head.position.y = 2.65;
      group.add(head);

      parts.leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.4, 0.1), darkMat);
      parts.leftArm.position.set(-0.45, 1.6, 0.2);
      parts.rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.4, 0.1), darkMat);
      parts.rightArm.position.set(0.45, 1.6, 0.2);
      group.add(parts.leftArm, parts.rightArm);
    }

    group.position.copy(cfg.waypoints[0]);
    group.visible = cfg.active;
    this.scene.add(group);

    return {
      ...cfg,
      mesh: group,
      parts,
      wpIndex: 1,
      state: 'PATROL', // PATROL | SEARCH | CHASE
      searchTimer: 0,
      lastKnownPos: new THREE.Vector3(),
      soundCooldown: 0,
      animTime: Math.random() * 10
    };
  }

  activateMonster(id, spawnPos = null) {
    const m = this.monsters.find(x => x.id === id);
    if (!m) return;
    m.active = true;
    m.mesh.visible = true;
    if (spawnPos) m.mesh.position.copy(spawnPos);
  }

  triggerEscapeChase(playerPos) {
    const barnaby = this.monsters.find(x => x.id === 'barnaby');
    if (barnaby) {
      barnaby.active = true;
      barnaby.mesh.visible = true;
      barnaby.state = 'CHASE';
      barnaby.detectRange = 45;
      barnaby.speedChase = 5.4;
      barnaby.mesh.position.set(playerPos.x, 0, playerPos.z - 12);
    }
  }

  update(dt, playerPos, isCrouching, onCaught) {
    let closestDanger = 0;

    for (const m of this.monsters) {
      if (!m.active) continue;

      const dist = m.mesh.position.distanceTo(playerPos);
      const effectiveDetect = isCrouching ? m.detectRange * 0.58 : m.detectRange;

      // Detection
      if (dist < effectiveDetect) {
        if (m.state !== 'CHASE') {
          m.state = 'CHASE';
          this.audio.playMonsterSound(m.type);
        }
        m.lastKnownPos.copy(playerPos);
        m.searchTimer = 4.0;
      } else if (m.state === 'CHASE') {
        m.state = 'SEARCH';
      }

      if (dist < 16) {
        closestDanger = Math.max(closestDanger, 1 - dist / 16);
      }

      // Catch check
      if (dist < 1.55) {
        onCaught(m.name);
        return closestDanger;
      }

      // Movement target
      let target = m.waypoints[m.wpIndex];
      let speed = m.speedPatrol;

      if (m.state === 'CHASE') {
        target = playerPos;
        speed = m.speedChase;
      } else if (m.state === 'SEARCH') {
        target = m.lastKnownPos;
        speed = m.speedPatrol * 1.25;
        m.searchTimer -= dt;
        if (m.searchTimer <= 0 || m.mesh.position.distanceTo(target) < 1.2) {
          m.state = 'PATROL';
        }
      } else {
        if (m.mesh.position.distanceTo(target) < 1.0) {
          m.wpIndex = (m.wpIndex + 1) % m.waypoints.length;
          target = m.waypoints[m.wpIndex];
        }
      }

      const dir = new THREE.Vector3().subVectors(target, m.mesh.position);
      dir.y = 0;
      if (dir.lengthSq() > 0.01) {
        dir.normalize();
        m.mesh.position.addScaledVector(dir, speed * dt);
        m.mesh.lookAt(m.mesh.position.x + dir.x, m.mesh.position.y, m.mesh.position.z + dir.z);
      }

      // Procedural animation
      m.animTime += dt * speed * 2.2;
      if (m.parts.leftArm) {
        m.parts.leftArm.rotation.x = Math.sin(m.animTime) * 0.6;
        m.parts.rightArm.rotation.x = -Math.sin(m.animTime) * 0.6;
      }
      if (m.parts.leftLeg) {
        m.parts.leftLeg.rotation.x = -Math.sin(m.animTime) * 0.5;
        m.parts.rightLeg.rotation.x = Math.sin(m.animTime) * 0.5;
      }
      if (m.parts.legs) {
        m.parts.legs.forEach((leg, idx) => {
          leg.rotation.x = Math.sin(m.animTime + idx * 1.5) * 0.6;
        });
      }

      m.soundCooldown -= dt;
      if (m.soundCooldown <= 0 && dist < 14) {
        this.audio.playMonsterSound(m.type);
        m.soundCooldown = 4 + Math.random() * 4;
      }
    }

    return closestDanger;
  }
}