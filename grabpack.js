import * as THREE from 'three';

export class GrabPack {
  constructor(scene, camera, audio) {
    this.scene = scene;
    this.camera = camera;
    this.audio = audio;
    this.unlocked = false;

    this.chargedColor = null; // 'blue' | 'red' | null
    this.chargeTimer = 0;

    this.viewGroup = new THREE.Group();
    this.camera.add(this.viewGroup);

    this.hands = {
      blue: this.createHandState('blue', -0.28, 0x0099ff),
      red: this.createHandState('red', 0.28, 0xff2244)
    };

    this.viewGroup.visible = false;
  }

  createHandState(name, xOffset, colorHex) {
    const restPos = new THREE.Vector3(xOffset, -0.22, -0.42);
    const wristMesh = new THREE.Group();
    wristMesh.position.copy(restPos);

    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.055, 0.14, 12),
      new THREE.MeshStandardMaterial({ color: 0x222730, roughness: 0.4, metalness: 0.7 })
    );
    cuff.rotation.x = Math.PI / 2;
    wristMesh.add(cuff);

    const handMesh = new THREE.Group();
    const palm = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.07),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35 })
    );
    handMesh.add(palm);

    // Articulated fingers
    for (let i = -1; i <= 1; i++) {
      const finger = new THREE.Mesh(
        new THREE.BoxGeometry(0.018, 0.055, 0.02),
        new THREE.MeshStandardMaterial({ color: colorHex })
      );
      finger.position.set(i * 0.024, 0.05, -0.02);
      finger.rotation.x = -0.35;
      handMesh.add(finger);
    }

    handMesh.position.set(0, 0, -0.08);
    wristMesh.add(handMesh);
    this.viewGroup.add(wristMesh);

    // World-space flying hand + cable
    const worldHand = handMesh.clone();
    worldHand.visible = false;
    this.scene.add(worldHand);

    const cableMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
    const cableMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 6), cableMat);
    cableMesh.visible = false;
    this.scene.add(cableMesh);

    return {
      name,
      colorHex,
      wristMesh,
      handMesh,
      worldHand,
      cableMesh,
      cableMat,
      state: 'idle', // 'idle' | 'extending' | 'retracting'
      progress: 0,
      targetPoint: new THREE.Vector3(),
      onHitCallback: null
    };
  }

  unlock() {
    this.unlocked = true;
    this.viewGroup.visible = true;
  }

  fire(handName, raycaster, interactables, powerNodes, onPuzzleTrigger) {
    if (!this.unlocked) return;
    const h = this.hands[handName];
    if (h.state !== 'idle') return;

    this.audio.playGrabFire(handName === 'blue');
    raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);

    const maxRange = 16;
    const hits = raycaster.intersectObjects([...interactables, ...powerNodes], true);
    let hitObj = null;
    let dist = maxRange;

    if (hits.length > 0 && hits[0].distance <= maxRange) {
      dist = hits[0].distance;
      hitObj = hits[0].object;
      while (hitObj && !hitObj.userData.type && hitObj.parent) {
        hitObj = hitObj.parent;
      }
      h.targetPoint.copy(hits[0].point);
    } else {
      h.targetPoint.copy(raycaster.ray.origin).addScaledVector(raycaster.ray.direction, maxRange);
    }

    h.state = 'extending';
    h.progress = 0;
    h.handMesh.visible = false;
    h.worldHand.visible = true;
    h.cableMesh.visible = true;

    h.onHitCallback = () => {
      if (!hitObj || !hitObj.userData) return;
      const t = hitObj.userData.type;
      if (t === 'power_source') {
        this.chargedColor = handName;
        this.chargeTimer = 10.0;
        this.audio.playElectricZap();
        onPuzzleTrigger('charged', hitObj);
      } else if (t === 'power_receiver') {
        if (this.chargedColor === handName || this.chargeTimer > 0) {
          this.audio.playElectricZap();
          onPuzzleTrigger('activated', hitObj);
        } else {
          onPuzzleTrigger('need_power', hitObj);
        }
      } else if (t === 'grab_switch' || t === 'battery' || t === 'keycard') {
        onPuzzleTrigger('grab_item', hitObj);
      }
    };
  }

  update(dt) {
    if (!this.unlocked) return;

    if (this.chargeTimer > 0) {
      this.chargeTimer -= dt;
      if (this.chargeTimer <= 0) this.chargedColor = null;
    }

    ['blue', 'red'].forEach(key => {
      const h = this.hands[key];
      const isCharged = this.chargedColor === key && this.chargeTimer > 0;
      h.cableMat.color.setHex(isCharged ? h.colorHex : 0x22262e);

      if (h.state === 'idle') return;

      const wristWorld = new THREE.Vector3();
      h.wristMesh.getWorldPosition(wristWorld);

      if (h.state === 'extending') {
        h.progress += dt * 4.5;
        if (h.progress >= 1) {
          h.progress = 1;
          if (h.onHitCallback) h.onHitCallback();
          h.state = 'retracting';
        }
      } else if (h.state === 'retracting') {
        h.progress -= dt * 4.0;
        if (h.progress <= 0) {
          h.progress = 0;
          h.state = 'idle';
          h.handMesh.visible = true;
          h.worldHand.visible = false;
          h.cableMesh.visible = false;
          return;
        }
      }

      const curPos = new THREE.Vector3().lerpVectors(wristWorld, h.targetPoint, h.progress);
      h.worldHand.position.copy(curPos);
      h.worldHand.lookAt(h.targetPoint);

      const cableVec = new THREE.Vector3().subVectors(curPos, wristWorld);
      const len = Math.max(0.01, cableVec.length());
      h.cableMesh.scale.set(1, len, 1);
      h.cableMesh.position.copy(wristWorld).addScaledVector(cableVec, 0.5);
      h.cableMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), cableVec.normalize());
    });
  }
}