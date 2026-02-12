/* main.js - Three.js scenes + GSAP interactions for MRY CODE landing */

// helpers
const qs = s => document.querySelector(s);
const qsa = s => Array.from(document.querySelectorAll(s));
qs('#year').textContent = new Date().getFullYear();
gsap.registerPlugin(ScrollTrigger);

function createRenderer(container){
  const w = Math.max(1, container.clientWidth);
  const h = Math.max(1, container.clientHeight);
  const renderer = new THREE.WebGLRenderer({antialias:true, alpha:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
  renderer.setSize(w,h,true);
  renderer.outputEncoding = THREE.sRGBEncoding;
  container.appendChild(renderer.domElement);
  return renderer;
}

// create a canvas texture that renders lines of code and a blinking cursor
function createCodeTexture(lines = [], opts = {}){
  const w = opts.width || 512; const h = opts.height || 320; const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h; const ctx = canvas.getContext('2d');
  const font = '14px "JetBrains Mono", monospace';
  ctx.font = font;
  const bg = opts.bg || '#021216'; const fg = opts.fg || '#7CFFB1';
  let showCursor = true;

  function draw(){
    ctx.fillStyle = bg; ctx.fillRect(0,0,w,h);
    ctx.fillStyle = fg; ctx.textBaseline = 'top'; ctx.font = font;
    const pad = 18; const lineH = 20;
    for(let i=0;i<lines.length;i++){
      const y = pad + i*lineH;
      ctx.fillText(lines[i], pad, y);
    }
    // cursor at end of first line
    if(showCursor){
      const cursorX = pad + ctx.measureText(lines[0] || '').width + 2;
      ctx.fillRect(cursorX, pad + 2, 8, 16);
    }
  }

  draw();
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;

  // blink cursor
  setInterval(()=>{ showCursor = !showCursor; draw(); tex.needsUpdate = true; }, 600);
  return tex;
}

/* HERO: floating code panels, cursor, terminal-like panels */
function heroSceneInit(){
  // Single interactive </> object in center
  const container = qs('#three-canvas'); if(!container) return;
  const renderer = createRenderer(container);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x06070a);
  const camera = new THREE.PerspectiveCamera(40, container.clientWidth/container.clientHeight, 0.1, 1000);
  camera.position.set(0,0,5.2);

  // lights
  const ambient = new THREE.AmbientLight(0xffffff, 0.35); scene.add(ambient);
  const dir = new THREE.DirectionalLight(0xffffff, 1.0); dir.position.set(2,3,4); scene.add(dir);

  // group for the symbol
  const symbol = new THREE.Group(); scene.add(symbol);

  // material with canvas gradient map (blue -> purple)
  const gCanvas = document.createElement('canvas'); gCanvas.width = 512; gCanvas.height = 128; const gCtx = gCanvas.getContext('2d');
  const grad = gCtx.createLinearGradient(0,0, gCanvas.width, 0);
  grad.addColorStop(0, '#6ef0ff'); grad.addColorStop(0.6, '#00b2ff'); grad.addColorStop(1, '#8b62ff');
  gCtx.fillStyle = grad; gCtx.fillRect(0,0,gCanvas.width,gCanvas.height);
  const gradTex = new THREE.CanvasTexture(gCanvas);

  const mat = new THREE.MeshPhysicalMaterial({map: gradTex, metalness:0.25, roughness:0.15, clearcoat:0.6, clearcoatRoughness:0.05, reflectivity:0.5});

  // helper to build angled bracket using two boxes
  function makeBracket(sign){
    const br = new THREE.Group();
    const barGeo = new THREE.BoxGeometry(0.18,1.2,0.12);
    const b1 = new THREE.Mesh(barGeo, mat); const b2 = new THREE.Mesh(barGeo, mat);
    b1.position.set( (sign===1? -0.18:0.18 ), 0.2, 0 ); b1.rotation.z = sign===1 ? -0.55 : 0.55;
    b2.position.set( (sign===1? -0.18:0.18 ), -0.2, 0 ); b2.rotation.z = sign===1 ? 0.55 : -0.55;
    br.add(b1,b2);
    return br;
  }

  // slash
  const slashGeo = new THREE.BoxGeometry(0.18,1.6,0.12);
  const slash = new THREE.Mesh(slashGeo, mat); slash.rotation.z = -0.38;

  const left = makeBracket(1); left.position.x = -0.9; const right = makeBracket(-1); right.position.x = 0.9;
  slash.position.x = 0; symbol.add(left, slash, right);

  // rim glow: slightly larger, additive mesh
  const glowMat = new THREE.MeshBasicMaterial({color:0x6ef0ff, transparent:true, opacity:0.06, blending:THREE.AdditiveBlending, depthWrite:false});
  const glowGroup = new THREE.Group();
  [left, slash, right].forEach(part=>{
    const clone = part.clone(); clone.traverse(n=>{ if(n.isMesh){ n.material = glowMat; n.scale.multiplyScalar(1.12); } }); glowGroup.add(clone);
  });
  symbol.add(glowGroup);

  // ensure symbol fits in view
  symbol.scale.set(1.1,1.1,1.1);

  // rotation state
  let rotY = 0; let rotX = 0; const baseSpeed = 0.0025;

  // mouse interaction -> small offset
  let mouseX = 0, mouseY = 0; window.addEventListener('mousemove', e=>{
    const r = container.getBoundingClientRect(); mouseX = (e.clientX - r.left)/r.width - 0.5; mouseY = (e.clientY - r.top)/r.height - 0.5;
  });

  // scroll -> adjust light intensity and material depth-like properties
  ScrollTrigger.create({ trigger:'#hero', start:'top top', end:'bottom top', scrub:0.4, onUpdate:self=>{
    const p = self.progress; ambient.intensity = 0.25 + p*0.6; dir.intensity = 0.7 + p*0.6;
    // simulate depth by adjusting material clearcoat and roughness
    mat.clearcoat = 0.4 + p*0.6; mat.roughness = 0.35 - p*0.2; mat.needsUpdate = true;
  }});

  function resize(){ const w = container.clientWidth, h = container.clientHeight; camera.aspect = w/h; camera.updateProjectionMatrix(); renderer.setSize(w,h,true); }
  window.addEventListener('resize', resize);

  // animation loop: continuous rotation + apply mouse offsets smoothly
  function animate(){
    rotY += baseSpeed;
    // lerp for mouse influence
    rotX += ((mouseY * 0.5) - rotX) * 0.06;
    const targetY = rotY + mouseX * 0.6;
    symbol.rotation.x = -0.25 + rotX;
    symbol.rotation.y += (targetY - symbol.rotation.y) * 0.08;
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  animate();
}

/* PRODUCT / PROGRAMS: laptop mockup with code screen */
function productSceneInit(){
  const container = qs('#product-canvas'); if(!container) return;
  container.style.pointerEvents='none';
  const renderer = createRenderer(container);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, container.clientWidth/container.clientHeight, 0.1, 1000);
  camera.position.set(0,0,6);

  scene.add(new THREE.AmbientLight(0xffffff, 0.7));
  const pl = new THREE.PointLight(0x6ef0ff, 1.1); pl.position.set(3,2,5); scene.add(pl);

  // laptop base and screen
  const baseGeo = new THREE.BoxGeometry(3.2, 2, 0.14);
  const screenGeo = new THREE.BoxGeometry(3.2, 1.8, 0.06);
  const baseMat = new THREE.MeshStandardMaterial({color:0x07121a, metalness:0.6, roughness:0.35});

  const codeTex = createCodeTexture(['// Belajar di MRY CODE', 'let a = 1;', 'console.log(a);'], {width:800, height:480, bg:'#021216', fg:'#7CFFB1'});
  const screenMat = new THREE.MeshStandardMaterial({map:codeTex, emissive:0x003330, emissiveIntensity:0.6});

  const base = new THREE.Mesh(baseGeo, baseMat); base.position.y = -0.35; scene.add(base);
  const screen = new THREE.Mesh(screenGeo, screenMat); screen.position.y = 0.25; screen.position.z = 0.04; scene.add(screen);

  ScrollTrigger.create({ trigger:'#programs', start:'top center', end:'bottom top', scrub:0.7, onUpdate:self=>{ const r = self.progress * Math.PI*2; screen.rotation.y = r*0.06; base.rotation.y = r*0.04; } });

  function resize(){ const w = container.clientWidth, h = container.clientHeight; camera.aspect = w/h; camera.updateProjectionMatrix(); renderer.setSize(w,h,true); }
  window.addEventListener('resize', resize);
  function loop(){ renderer.render(scene,camera); requestAnimationFrame(loop); }
  loop();
}

/* SUPPORT: simple 3D illustration for why section */
function supportSceneInit(){
  const container = qs('#support-canvas'); if(!container) return; container.style.pointerEvents='none';
  const renderer = createRenderer(container); const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, container.clientWidth/container.clientHeight, 0.1, 1000); camera.position.set(0,0,5);
  scene.add(new THREE.AmbientLight(0xffffff,0.7));

  const geo = new THREE.TorusKnotGeometry(0.7,0.2,120,16);
  const mat = new THREE.MeshStandardMaterial({color:0x00ff9f, emissive:0x006655, metalness:0.5, roughness:0.25});
  const mesh = new THREE.Mesh(geo, mat); scene.add(mesh);
  gsap.to(mesh.rotation, {y:Math.PI*2, duration:24, repeat:-1, ease:'none'});

  function resize(){ const w=container.clientWidth,h=container.clientHeight; camera.aspect=w/h;camera.updateProjectionMatrix(); renderer.setSize(w,h,true); }
  window.addEventListener('resize', resize);
  function loop(){ renderer.render(scene,camera); requestAnimationFrame(loop); }
  loop();
}

/* UI Interactions */
function initUI(){
  qsa('[data-tilt]').forEach(card=>{
    card.addEventListener('pointermove', e=>{
      const r = card.getBoundingClientRect(); const px = (e.clientX - r.left)/r.width - 0.5; const py = (e.clientY - r.top)/r.height - 0.5;
      gsap.to(card, {duration:0.45, rotationY: px*10, rotationX: -py*7, scale:1.02, ease:'power3'});
    });
    card.addEventListener('pointerleave', ()=> gsap.to(card, {duration:0.6, rotationY:0, rotationX:0, scale:1, ease:'power3.out'}));
  });

  gsap.from('.feature-card',{opacity:0,y:20,stagger:0.12,duration:0.9,scrollTrigger:{trigger:'#features',start:'top 80%'}});

  qsa('.stat-value').forEach(el=>{
    const target = parseInt(el.getAttribute('data-target')||0,10); const obj={v:0};
    ScrollTrigger.create({ trigger: el, start:'top 80%', onEnter: ()=> gsap.to(obj,{v:target,duration:1.6,roundProps:'v',onUpdate:()=> el.textContent = obj.v}) });
  });

  gsap.to('.btn.primary',{boxShadow:`0 20px 80px rgba(0,255,159,0.10)`, repeat:-1, yoyo:true, duration:2.8, ease:'sine.inOut'});
}

function boot(){ heroSceneInit(); productSceneInit(); supportSceneInit(); initUI(); }
if(document.readyState==='complete' || document.readyState==='interactive') boot(); else window.addEventListener('DOMContentLoaded', boot);
