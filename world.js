import * as THREE from 'three';

export function buildFactoryWorld(scene, textures) {
  const colliders = [];
  const interactables = [];
  const powerNodes = [];
  const doors = {};
  const flickeringLights = [];

  const wallMat = new THREE.MeshStandardMaterial({ map: textures.wallConcrete, roughness: 0.85 });
  const floorMat = new THREE.MeshStandardMaterial({ map: textures.floorTile, roughness: 0.75 });
  const metalMat = new THREE.MeshStandardMaterial({ map: textures.rustedMetal, roughness: 0.5, metalness: 0.6 });
  const crateMat = new THREE.MeshStandardMaterial({ map: textures.crateWood, roughness: 0.8 });
  const hazardMat = new THREE.MeshStandardMaterial({ map: textures.hazard, roughness: 0.6 });

  function addBox(x, y, z, w, h, d, mat, solid = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    if (solid) {
      colliders.push(new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x, y, z), new THREE.Vector3(w, h, d)));
    }
    return mesh;
  }

  function addLight(x, y, z, color = 0xdbeafe, intensity = 1.4, dist = 16, flicker = false) {
    const l = new THREE.PointLight(color, intensity, dist, 1.6);
    l.position.set(x, y, z);
    l.castShadow = true;
    scene.add(l);
    if (flicker) flickeringLights.push({ light: l, base: intensity });
    return l;
  }

  function addDoor(id, x, y, z, w, h, d, color = 0x334155) {
    const mat = new THREE.MeshStandardMaterial({ color, metalness: 0.7, roughness: 0.4 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    const box = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x, y, z), new THREE.Vector3(w, h, d));
    colliders.push(box);
    doors[id] = { mesh, box, open: false, openY: y + h - 0.3 };
  }

  function addDocument(id, title, body, x, y, z) {
    const doc = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.03, 0.5),
      new THREE.MeshStandardMaterial({ color: 0xe2d5a7 })
    );
    doc.position.set(x, y, z);
    doc.rotation.y = Math.random() * 0.5;
    doc.userData = { type: 'document', id, title, body, prompt: `[E] Read "${title}"` };
    scene.add(doc);
    interactables.push(doc);
  }

  function addBattery(x, y, z) {
    const bat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.3, 10),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x443300 })
    );
    bat.position.set(x, y, z);
    bat.userData = { type: 'battery', prompt: '[E] Collect Flashlight Battery' };
    scene.add(bat);
    interactables.push(bat);
  }

  function addPowerNode(id, type, colorHex, x, y, z) {
    const node = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.6, 0.3),
      new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.45 })
    );
    node.position.set(x, y, z);
    node.userData = { type, id, prompt: type === 'power_source' ? 'Shoot with GrabPack to Charge' : 'Shoot with Charged Hand' };
    scene.add(node);
    powerNodes.push(node);
    return node;
  }

  // Main Floor & Ceiling
  addBox(4, -0.25, -30, 52, 0.5, 80, floorMat, false);
  addBox(4, 5.25, -30, 52, 0.5, 80, wallMat, false);

  // Outer Perimeter Walls
  addBox(-14, 2.5, -30, 1, 5, 80, wallMat);
  addBox(28, 2.5, -30, 1, 5, 80, wallMat);
  addBox(7, 2.5, 8, 44, 5, 1, wallMat);
  addBox(7, 2.5, -66, 44, 5, 1, wallMat);

  // === ZONE 1: LOBBY (z: 8 to -10) ===
  addLight(0, 4.4, 2, 0xe0f2fe, 1.5, 18, true);
  addLight(-6, 4.4, -4, 0xbae6fd, 1.2, 14, false);

  // PlayCo Sign
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshBasicMaterial({ map: textures.signPlayco }));
  sign.position.set(0, 3.6, -9.4);
  scene.add(sign);

  // Reception Desk
  addBox(-4, 0.6, -2, 3.5, 1.2, 1.2, crateMat);
  addDocument('doc1', 'MEMO: NIGHT SHIFT',
    'To all Sector 4 staff:\n\nIf the main shutters lock down, use the GrabPack from the Equipment Room to route power from the Blue Generator.\n\nDo NOT enter the Lab without clearance.',
    -4, 1.25, -2);

  // Equipment Room Wall & GrabPack Pedestal
  addBox(-9, 2.5, -4, 1, 5, 10, wallMat);
  addBox(-11.5, 0.6, -6, 1, 1.2, 1, metalMat);
  const grabPackPickup = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.35, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x004488 })
  );
  grabPackPickup.position.set(-11.5, 1.4, -6);
  grabPackPickup.userData = { type: 'grabpack_pickup', prompt: '[E] Pick Up GrabPack' };
  scene.add(grabPackPickup);
  interactables.push(grabPackPickup);

  // Lobby Divider & Door 1 (to Production Hall)
  addBox(-7, 2.5, -10, 12, 5, 1, wallMat);
  addBox(7, 2.5, -10, 10, 5, 1, wallMat);
  addBox(0, 4.2, -10, 4, 1.6, 1, wallMat);
  addDoor('door_lobby', 0, 1.7, -10, 3.8, 3.4, 0.5, 0x1e3a5f);
  addPowerNode('lobby_src', 'power_source', 0x00aaff, -6, 2.0, -9.3);
  addPowerNode('lobby_rec', 'power_receiver', 0x0055aa, 3.2, 2.2, -9.3);

  // === ZONE 2: TOY PRODUCTION HALL (z: -10 to -38, x: -14 to 10) ===
  addLight(0, 4.5, -18, 0xfef08a, 1.6, 22, true);
  addLight(-4, 4.5, -30, 0xfca5a5, 1.2, 18, true);

  // Conveyor Belts & Toy Presses
  addBox(-6, 0.5, -20, 2.2, 1, 12, metalMat);
  addBox(4, 0.5, -26, 2.2, 1, 10, metalMat);
  addBox(-2, 1.0, -28, 2, 2, 2, crateMat);
  addBox(7, 1.0, -16, 2, 2, 2, crateMat);
  addBattery(-6, 1.15, -16);

  // Production Power Puzzle (Unlocks Door to Lab Hallway or Offices)
  addPowerNode('prod_src', 'power_source', 0xff2244, -13.2, 2.2, -26);
  addPowerNode('prod_rec', 'power_receiver', 0x881122, 9.2, 2.2, -28);

  // Dividing Wall between Production & Offices (x = 10)
  addBox(10, 2.5, -18, 1, 5, 16, wallMat);
  addBox(10, 2.5, -34, 1, 5, 8, wallMat);
  addDoor('door_offices', 10, 1.7, -28, 0.5, 3.4, 3.8, 0x7f1d1d);

  // === ZONE 3: ABANDONED OFFICES & STORAGE (x: 10 to 28, z: -10 to -38) ===
  addLight(18, 4.3, -18, 0xdbeafe, 1.3, 18, false);
  addLight(20, 4.3, -32, 0xfde68a, 1.1, 16, true);

  addBox(18, 0.55, -16, 3, 1.1, 1.4, crateMat);
  addBox(22, 1.2, -32, 2.2, 2.4, 2.2, crateMat);
  addBattery(22, 2.55, -32);

  // Keycard Pickup
  const keycard = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.04, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x116622 })
  );
  keycard.position.set(18, 1.15, -16);
  keycard.userData = { type: 'keycard', id: 'lab_key', prompt: '[E] Pick Up Lab Security Keycard' };
  scene.add(keycard);
  interactables.push(keycard);

  addDocument('doc2', 'EXPERIMENT 1006 LOG',
    'Subject-09 and Barnaby Blue are showing unexpected aggression.\n\nIf you need to bypass the main corridor, crouch through the maintenance vent in the rear of Storage.',
    18.8, 1.15, -16.2);

  // === ZONE 4: VENTILATION TUNNEL (Crouchable! x: 18, z: -38 to -46) ===
  // Wall at z = -38 with vent opening at x = 16..20, height 0..1.45
  addBox(-1, 2.5, -38, 28, 5, 1, wallMat); // x: -15 to 13
  addBox(14.5, 2.5, -38, 3, 5, 1, wallMat);
  addBox(24, 2.5, -38, 8, 5, 1, wallMat);
  addBox(18, 3.2, -38, 4, 3.6, 1, wallMat); // Above vent (leaves 1.4m crouch clearance!)
  addBox(18, 0.1, -38, 4, 0.2, 1.2, hazardMat, false);

  // === ZONE 5: SECRET LABORATORY (z: -38 to -60) ===
  addLight(0, 4.4, -48, 0x34d399, 1.5, 22, false);
  addLight(12, 4.4, -46, 0xf87171, 1.3, 18, true);

  // Glowing Containment Vats
  [-8, 8].forEach(vx => {
    const vat = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 3.8, 16),
      new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, transparent: true, opacity: 0.6 })
    );
    vat.position.set(vx, 1.9, -50);
    scene.add(vat);
    colliders.push(new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(vx, 1.9, -50), new THREE.Vector3(2.2, 3.8, 2.2)));
  });

  addDocument('doc3', 'FINAL REPORT: SECTOR 4',
    'They were never just toys. The factory floor is compromised.\n\nHit the Emergency Escape Override on the north wall and run for the Blast Door!',
    0, 1.25, -52);
  addBox(0, 0.6, -52, 2.4, 1.2, 1.2, metalMat);

  // Emergency Escape Override Switch
  const escapeBtn = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.6, 0.3),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b })
  );
  escapeBtn.position.set(0, 1.8, -59.2);
  escapeBtn.userData = { type: 'escape_switch', prompt: '[E] ACTIVATE EMERGENCY ESCAPE OVERRIDE' };
  scene.add(escapeBtn);
  interactables.push(escapeBtn);

  // === ZONE 6: FINAL SAFE ROOM (x: -10, z: -60 to -66) ===
  addBox(-1, 2.5, -60, 14, 5, 1, wallMat);
  addBox(16, 2.5, -60, 22, 5, 1, wallMat);
  addDoor('door_final', -10, 1.7, -60, 4, 3.4, 0.5, 0x065f46);

  const safeTrigger = new THREE.Mesh(
    new THREE.BoxGeometry(4, 2, 2),
    new THREE.MeshBasicMaterial({ color: 0x10b981, wireframe: true, visible: false })
  );
  safeTrigger.position.set(-10, 1, -63);
  safeTrigger.userData = { type: 'victory_zone' };
  scene.add(safeTrigger);

  // Floating Dust Particles
  const pCount = 350;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 40 + 6;
    pPos[i * 3 + 1] = Math.random() * 4.5 + 0.3;
    pPos[i * 3 + 2] = -Math.random() * 68 + 6;
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const particles = new THREE.Points(
    pGeo,
    new THREE.PointsMaterial({ color: 0x94a3b8, size: 0.06, transparent: true, opacity: 0.45 })
  );
  scene.add(particles);

  return { colliders, interactables, powerNodes, doors, flickeringLights, particles, safeTrigger };
}