import * as THREE from 'three';
import { SoundEngine } from './audio.js';
import { createTextures } from './textures.js';
import { GrabPack } from './grabpack.js';
import { MonsterManager } from './monsters.js';
import { buildFactoryWorld } from './world.js';

const audio = new SoundEngine();
let scene, camera, renderer, world, grabPack, monsters;
let flashlight, flashlightOn = true, battery = 100;
let stamina = 100;
let isPlaying = false, isPaused = false, inCutscene = false;
let hasKeycard = false, docsFound = 0, escapeActive = false;

// Player Physics
const player = {
  pos: new THREE.Vector3(0, 1.65, 4),
  vel: new THREE.Vector3(),
  yaw: 0,
  pitch: 0,
  onGround: true,
  crouching: false,
  checkpoint: new THREE.Vector3(0, 1.65, 4),
  stepTimer: 0
};

// Settings
const settings = {
  graphics: 'medium',
  sensitivity: 1.0,
  mobile: 'auto'
};

// Input State
const keys = {};
const mobileInput = { moveX: 0, moveY: 0, sprint: false };
const raycaster = new THREE.Raycaster();

// DOM Elements
const canvas = document.getElementById('game-canvas');
const hud = document.getElementById('hud');
const objectiveText = document.getElementById('objective-text');
const interactPrompt = document.getElementById('interact-prompt');
const toastBox = document.getElementById('toast-box');

function showOverlay(id) {
  document.querySelectorAll('.overlay').forEach(el => el.classList.remove('active'));
  if (id) document.getElementById(id).classList.add('active');
}

function showToast(msg) {
  toastBox.textContent = msg;
  toastBox.classList.remove('hidden');
  setTimeout(() => toastBox.classList.add('hidden'), 3200);
}

function setObjective(text) {
  objectiveText.textContent = text;
}

function initThree() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x040508);
  scene.fog = new THREE.FogExp2(0x040508, 0.048);

  camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 80);
  scene.add(camera);

  scene.add(new THREE.AmbientLight(0x1e293b, 0.45));

  flashlight = new THREE.SpotLight(0xfffbeb, 2.6, 26, Math.PI / 5.5, 0.45, 1.5);
  flashlight.position.set(0, 0, 0);
  flashlight.target.position.set(0, 0, -1);
  camera.add(flashlight);
  camera.add(flashlight.target);

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  applyGraphicsSettings();

  const textures = createTextures();
  world = buildFactoryWorld(scene, textures);
  grabPack = new GrabPack(scene, camera, audio);
  monsters = new MonsterManager(scene, audio);
  monsters.spawnMonsters();

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

function applyGraphicsSettings() {
  if (!renderer) return;
  if (settings.graphics === 'low') {
    renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = false;
  } else if (settings.graphics === 'medium') {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true;
  } else {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
  }
}

function checkMobileUI() {
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const show = settings.mobile === 'on' || (settings.mobile === 'auto' && isTouch);
  document.getElementById('mobile-controls').classList.toggle('hidden', !show);
}

// === CUTSCENE SYSTEM ===
let cutsceneResolve = null;
function playCutscene(steps) {
  inCutscene = true;
  if (document.pointerLockElement) document.exitPointerLock();
  const ui = document.getElementById('cutscene-ui');
  const sub = document.getElementById('subtitle-box');
  ui.classList.remove('hidden');
  hud.classList.add('hidden');

  let idx = 0;
  let timer = 0;

  return new Promise(resolve => {
    cutsceneResolve = () => {
      inCutscene = false;
      ui.classList.add('hidden');
      hud.classList.remove('hidden');
      cutsceneResolve = null;
      resolve();
    };

    const runStep = () => {
      if (!inCutscene || idx >= steps.length) {
        if (cutsceneResolve) cutsceneResolve();
        return;
      }
      const s = steps[idx];
      sub.textContent = s.text;
      camera.position.copy(s.pos);
      camera.lookAt(s.look);
      if (s.sound) s.sound();
      timer = setTimeout(() => { idx++; runStep(); }, s.dur);
    };
    runStep();

    document.getElementById('btn-skip-cutscene').onclick = () => {
      clearTimeout(timer);
      if (cutsceneResolve) cutsceneResolve();
    };
  });
}

async function startIntroCutscene() {
  await playCutscene([
    { pos: new THREE.Vector3(0, 2.5, 6), look: new THREE.Vector3(0, 2, -10), dur: 3200, text: '10 years ago, PlayCo Toy Factory vanished off the map...' },
    { pos: new THREE.Vector3(-4, 1.8, -1), look: new THREE.Vector3(-11, 1.4, -6), dur: 3200, text: 'Find the GrabPack in the Equipment Room to restore power.' },
    { pos: new THREE.Vector3(0, 1.65, 4), look: new THREE.Vector3(0, 1.65, -2), dur: 2200, text: 'Stay quiet. Something is still inside.' }
  ]);
  player.pos.set(0, 1.65, 4);
  player.yaw = 0;
  player.pitch = 0;
  setObjective('Find the GrabPack in the Equipment Room');
}

// === GAME FLOW ===
function startGame() {
  audio.init();
  showOverlay(null);
  isPlaying = true;
  isPaused = false;
  checkMobileUI();
  startIntroCutscene();
}

function restartFromCheckpoint() {
  showOverlay(null);
  player.pos.copy(player.checkpoint);
  player.vel.set(0, 0, 0);
  battery = Math.max(battery, 50);
  isPlaying = true;
  isPaused = false;
  hud.classList.remove('hidden');
  monsters.spawnMonsters();
  if (escapeActive) monsters.triggerEscapeChase(player.pos);
}

function openDoor(id) {
  const d = world.doors[id];
  if (!d || d.open) return;
  d.open = true;
  audio.playDoorOpen();
  d.mesh.position.y = d.openY;
  d.box.makeEmpty();
}

function handlePuzzleEvent(event, obj) {
  if (event === 'charged') {
    showToast('GrabPack Charged! Shoot the Power Receiver!');
  } else if (event === 'need_power') {
    showToast('Needs Power! Shoot a glowing Power Source first.');
  } else if (event === 'activated') {
    if (obj.userData.id === 'lobby_rec') {
      openDoor('door_lobby');
      player.checkpoint.set(0, 1.65, -13);
      showToast('Checkpoint Reached — Production Hall');
      setObjective('Restore Power in Production to unlock Offices');
      monsters.activateMonster('barnaby', new THREE.Vector3(-4, 0, -28));
    } else if (obj.userData.id === 'prod_rec') {
      openDoor('door_offices');
      showToast('Offices Unlocked!');
      setObjective('Find the Lab Keycard in Offices & Crouch through Vents');
    }
  } else if (event === 'grab_item') {
    interactWithObject(obj);
  }
}

function interactWithObject(obj) {
  if (!obj || !obj.visible) return;
  const t = obj.userData.type;
  audio.playClick();

  if (t === 'grabpack_pickup') {
    obj.visible = false;
    grabPack.unlock();
    document.getElementById('grabpack-status').classList.remove('hidden');
    showToast('GrabPack Acquired! Left/Right Click to fire hands.');
    setObjective('Charge Blue Hand & Open Lobby Security Door');
  } else if (t === 'battery') {
    obj.visible = false;
    battery = Math.min(100, battery + 45);
    showToast('+45% Flashlight Battery');
  } else if (t === 'keycard') {
    obj.visible = false;
    hasKeycard = true;
    showToast('Lab Security Keycard Collected!');
    setObjective('Crouch [C] through the Storage Vent to the Secret Lab');
  } else if (t === 'document') {
    if (!obj.userData.read) {
      obj.userData.read = true;
      docsFound++;
      document.getElementById('docs-count').textContent = `${docsFound}/3`;
    }
    isPaused = true;
    if (document.pointerLockElement) document.exitPointerLock();
    document.getElementById('doc-title').textContent = obj.userData.title;
    document.getElementById('doc-body').textContent = obj.userData.body;
    showOverlay('doc-modal');
  } else if (t === 'escape_switch') {
    if (!hasKeycard) {
      showToast('Requires Lab Security Keycard from Offices!');
      return;
    }
    if (escapeActive) return;
    escapeActive = true;
    openDoor('door_final');
    audio.playElectricZap();
    showToast('EMERGENCY ESCAPE! RUN TO THE FINAL SAFE ROOM!');
    setObjective('ESCAPE! Reach the Green Safe Room Blast Door!');
    monsters.triggerEscapeChase(player.pos);
  }
}

// === INPUT & MOBILE CONTROLS ===
window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'KeyF' && isPlaying && !isPaused) {
    flashlightOn = !flashlightOn;
    audio.playClick();
  }
  if (e.code === 'KeyC' || e.code === 'ControlLeft') {
    if (isPlaying && !isPaused) player.crouching = !player.crouching;
  }
  if (e.code === 'KeyE' && isPlaying) {
    if (document.getElementById('doc-modal').classList.contains('active')) {
      showOverlay(null);
      isPaused = false;
    } else if (!isPaused && currentTarget) {
      interactWithObject(currentTarget);
    }
  }
  if (e.code === 'Escape' && isPlaying && !inCutscene) {
    if (document.getElementById('doc-modal').classList.contains('active')) {
      showOverlay(null);
      isPaused = false;
    } else {
      isPaused = !isPaused;
      showOverlay(isPaused ? 'pause-menu' : null);
    }
  }
});

window.addEventListener('keyup', e => { keys[e.code] = false; });

canvas.addEventListener('mousedown', e => {
  if (!isPlaying || isPaused || inCutscene) return;
  if (document.pointerLockElement !== canvas && !('ontouchstart' in window)) {
    canvas.requestPointerLock();
    return;
  }
  if (e.button === 0) grabPack.fire('blue', raycaster, world.interactables, world.powerNodes, handlePuzzleEvent);
  if (e.button === 2) grabPack.fire('red', raycaster, world.interactables, world.powerNodes, handlePuzzleEvent);
});

canvas.addEventListener('contextmenu', e => e.preventDefault());

window.addEventListener('mousemove', e => {
  if (document.pointerLockElement === canvas && !isPaused && !inCutscene) {
    player.yaw -= e.movementX * 0.0022 * settings.sensitivity;
    player.pitch -= e.movementY * 0.0022 * settings.sensitivity;
    player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch));
  }
});

// Mobile Joystick & Look
const joyZone = document.getElementById('joystick-zone');
const joyStick = document.getElementById('joystick-stick');
joyZone.addEventListener('touchmove', e => {
  e.preventDefault();
  const rect = joyZone.getBoundingClientRect();
  const t = e.touches[0];
  let dx = (t.clientX - (rect.left + rect.width / 2)) / 45;
  let dy = (t.clientY - (rect.top + rect.height / 2)) / 45;
  const len = Math.hypot(dx, dy);
  if (len > 1) { dx /= len; dy /= len; }
  mobileInput.moveX = dx;
  mobileInput.moveY = dy;
  joyStick.style.transform = `translate(${dx * 34 - 24}px, ${dy * 34 - 24}px)`;
});
joyZone.addEventListener('touchend', () => {
  mobileInput.moveX = 0; mobileInput.moveY = 0;
  joyStick.style.transform = 'translate(-50%, -50%)';
});

let lastTouch = null;
const lookZone = document.getElementById('touch-look-zone');
lookZone.addEventListener('touchstart', e => { lastTouch = e.touches[0]; });
lookZone.addEventListener('touchmove', e => {
  e.preventDefault();
  const t = e.touches[0];
  if (lastTouch) {
    player.yaw -= (t.clientX - lastTouch.clientX) * 0.005 * settings.sensitivity;
    player.pitch -= (t.clientY - lastTouch.clientY) * 0.005 * settings.sensitivity;
    player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch));
  }
  lastTouch = t;
});
lookZone.addEventListener('touchend', () => { lastTouch = null; });

document.getElementById('m-btn-blue').onclick = () => grabPack.fire('blue', raycaster, world.interactables, world.powerNodes, handlePuzzleEvent);
document.getElementById('m-btn-red').onclick = () => grabPack.fire('red', raycaster, world.interactables, world.powerNodes, handlePuzzleEvent);
document.getElementById('m-btn-interact').onclick = () => { if (currentTarget) interactWithObject(currentTarget); };
document.getElementById('m-btn-flash').onclick = () => { flashlightOn = !flashlightOn; audio.playClick(); };
document.getElementById('m-btn-crouch').onclick = () => { player.crouching = !player.crouching; };
document.getElementById('m-btn-jump').onclick = () => { if (player.onGround) { player.vel.y = 5.5; player.onGround = false; } };
document.getElementById('m-btn-sprint').ontouchstart = () => { mobileInput.sprint = true; };
document.getElementById('m-btn-sprint').ontouchend = () => { mobileInput.sprint = false; };

// === MAIN UPDATE LOOP ===
let currentTarget = null;
let prevTime = performance.now();
let creakTimer = 10;

function checkCollision(nextPos) {
  const height = player.crouching ? 1.15 : 1.7;
  const pBox = new THREE.Box3().setFromCenterAndSize(
    new THREE.Vector3(nextPos.x, nextPos.y - height / 2 + 0.1, nextPos.z),
    new THREE.Vector3(0.65, height - 0.1, 0.65)
  );
  return world.colliders.some(b => !b.isEmpty() && b.intersectsBox(pBox));
}

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const dt = Math.min(0.05, (now - prevTime) / 1000);
  prevTime = now;

  // Live 3D atmospheric backdrop when on Main Menu
  if (!isPlaying && !inCutscene) {
    const t = now * 0.00025;
    camera.position.set(Math.sin(t) * 2.5, 2.2, 4.5);
    camera.lookAt(0, 2.4, -10);
    world.flickeringLights.forEach(fl => {
      fl.light.intensity = Math.random() > 0.94 ? fl.base * 0.15 : fl.base;
    });
  }

  if (isPlaying && !isPaused && !inCutscene) {
    if (flashlightOn && battery > 0) {
      battery = Math.max(0, battery - dt * 1.1);
      flashlight.intensity = battery < 15 && Math.random() > 0.85 ? 0.3 : 2.6;
    } else {
      flashlight.intensity = 0;
    }
    document.getElementById('battery-fill').style.width = `${battery}%`;

    const sprinting = (keys['ShiftLeft'] || mobileInput.sprint) && stamina > 5 && !player.crouching;
    const speed = player.crouching ? 2.4 : (sprinting ? 6.2 : 4.0);
    if (sprinting) stamina = Math.max(0, stamina - dt * 22);
    else stamina = Math.min(100, stamina + dt * 14);
    document.getElementById('stamina-fill').style.width = `${stamina}%`;

    let fwd = (keys['KeyW'] ? 1 : 0) - (keys['KeyS'] ? 1 : 0) - mobileInput.moveY;
    let strafe = (keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0) + mobileInput.moveX;

    const dir = new THREE.Vector3();
    if (fwd !== 0 || strafe !== 0) {
      const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
      dir.x = -sin * fwd + cos * strafe;
      dir.z = -cos * fwd - sin * strafe;
      dir.normalize();

      player.stepTimer -= dt;
      if (player.stepTimer <= 0 && player.onGround) {
        audio.playFootstep(sprinting);
        player.stepTimer = sprinting ? 0.32 : 0.48;
      }
    }

    const nextX = player.pos.clone();
    nextX.x += dir.x * speed * dt;
    if (!checkCollision(nextX)) player.pos.x = nextX.x;

    const nextZ = player.pos.clone();
    nextZ.z += dir.z * speed * dt;
    if (!checkCollision(nextZ)) player.pos.z = nextZ.z;

    if (keys['Space'] && player.onGround) {
      player.vel.y = 5.6;
      player.onGround = false;
    }
    player.vel.y -= 15 * dt;
    player.pos.y += player.vel.y * dt;

    const targetEye = player.crouching ? 1.0 : 1.65;
    if (player.pos.y <= targetEye) {
      player.pos.y = targetEye;
      player.vel.y = 0;
      player.onGround = true;
    }

    camera.position.copy(player.pos);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = player.yaw;
    camera.rotation.x = player.pitch;

    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
    const hits = raycaster.intersectObjects(world.interactables, false);
    if (hits.length > 0 && hits[0].distance < 3.4 && hits[0].object.visible) {
      currentTarget = hits[0].object;
      interactPrompt.textContent = currentTarget.userData.prompt;
      interactPrompt.classList.remove('hidden');
    } else {
      currentTarget = null;
      interactPrompt.classList.add('hidden');
    }

    grabPack.update(dt);

    const danger = monsters.update(dt, player.pos, player.crouching, killerName => {
      isPlaying = false;
      audio.playJumpscare();
      if (document.pointerLockElement) document.exitPointerLock();
      document.getElementById('death-reason').textContent = `Caught by ${killerName}.`;
      showOverlay('gameover-screen');
    });

    document.getElementById('chase-vignette').style.opacity = danger;
    audio.updateHeartbeat(dt, danger);

    world.flickeringLights.forEach(fl => {
      fl.light.intensity = Math.random() > 0.94 ? fl.base * 0.15 : fl.base;
    });
    creakTimer -= dt;
    if (creakTimer <= 0) {
      audio.playRandomCreak();
      creakTimer = 8 + Math.random() * 12;
    }

    if (escapeActive && player.pos.distanceTo(world.safeTrigger.position) < 2.8) {
      isPlaying = false;
      if (document.pointerLockElement) document.exitPointerLock();
      playCutscene([
        { pos: new THREE.Vector3(-10, 1.8, -64), look: new THREE.Vector3(-10, 1.8, -55), dur: 3500, text: 'The blast door slams shut just as Barnaby lunges at the glass!' }
      ]).then(() => {
        document.getElementById('victory-stats').textContent = `Documents Recovered: ${docsFound}/3`;
        showOverlay('victory-screen');
      });
    }
  }

  renderer.render(scene, camera);
}

// === UI BINDINGS ===
document.getElementById('btn-play').onclick = startGame;
document.getElementById('btn-settings').onclick = () => showOverlay('settings-menu');
document.getElementById('btn-controls-info').onclick = () => showOverlay('controls-menu');
document.getElementById('btn-controls-back').onclick = () => showOverlay('main-menu');
document.getElementById('btn-settings-back').onclick = () => {
  settings.graphics = document.getElementById('opt-graphics').value;
  settings.sensitivity = parseFloat(document.getElementById('opt-sens').value);
  settings.mobile = document.getElementById('opt-mobile').value;
  audio.setVolume('master', parseFloat(document.getElementById('opt-master').value));
  audio.setVolume('sfx', parseFloat(document.getElementById('opt-sfx').value));
  audio.setVolume('music', parseFloat(document.getElementById('opt-music').value));
  applyGraphicsSettings();
  checkMobileUI();
  showOverlay(isPlaying ? 'pause-menu' : 'main-menu');
};

document.getElementById('btn-resume').onclick = () => { isPaused = false; showOverlay(null); };
document.getElementById('btn-pause-settings').onclick = () => showOverlay('settings-menu');
document.getElementById('btn-restart-cp').onclick = restartFromCheckpoint;
document.getElementById('btn-retry-cp').onclick = restartFromCheckpoint;
document.getElementById('btn-restart-game').onclick = () => location.reload();
document.getElementById('btn-main-menu').onclick = () => location.reload();
document.getElementById('btn-go-menu').onclick = () => location.reload();
document.getElementById('btn-play-again').onclick = () => location.reload();
document.getElementById('btn-vic-menu').onclick = () => location.reload();
document.getElementById('btn-mobile-pause').onclick = () => { isPaused = true; showOverlay('pause-menu'); };
document.getElementById('btn-close-doc').onclick = () => { showOverlay(null); isPaused = false; };

// Boot directly into Main Menu
initThree();
showOverlay('main-menu');
animate();