import * as THREE from 'three';

function makeCanvas(w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createTextures() {
  const wallConcrete = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#363b42';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.06)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
    }
    // Grime stripe at bottom
    const grad = ctx.createLinearGradient(0, h * 0.65, 0, h);
    grad.addColorStop(0, 'rgba(10,12,10,0)');
    grad.addColorStop(1, 'rgba(10,12,10,0.55)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, h * 0.65, w, h * 0.35);
  });
  wallConcrete.repeat.set(2, 1);

  const floorTile = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#23272e';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#15181c';
    ctx.lineWidth = 4;
    for (let x = 0; x <= w; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y <= h; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  });
  floorTile.repeat.set(16, 16);

  const hazard = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#d4a017';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#18181b';
    for (let i = -w; i < w * 2; i += 48) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 24, 0);
      ctx.lineTo(i + 24 - h, h);
      ctx.lineTo(i - h, h);
      ctx.closePath();
      ctx.fill();
    }
  });

  const rustedMetal = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#2b3036';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = Math.random() > 0.6 ? 'rgba(110,50,25,0.25)' : 'rgba(20,20,25,0.25)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 8, 8);
    }
    ctx.strokeStyle = '#181b1f';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, w - 8, h - 8);
  });

  const crateWood = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#63462d';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#3b2818';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(w, h);
    ctx.moveTo(w, 0); ctx.lineTo(0, h);
    ctx.stroke();
  });

  const signPlayco = makeCanvas(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#12223d';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PLAYCO. TOY FACTORY', w / 2, 62);
    ctx.fillStyle = '#93c5fd';
    ctx.font = '18px monospace';
    ctx.fillText('SECTOR 4 — PRODUCTION & LABS', w / 2, 98);
  });

  return { wallConcrete, floorTile, hazard, rustedMetal, crateWood, signPlayco };
}