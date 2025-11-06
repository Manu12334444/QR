/* app.js
  Docu-QR (separado)
  - Uso: localStorage, QR generation, camera scanner (jsQR)
  - Asegúrate de servir por HTTP/HTTPS para getUserMedia en móviles.
*/

const STORAGE_KEY = 'docuqr_db_v1';

// Util
const uid = (prefix='id') => prefix + '-' + Math.random().toString(36).slice(2,9);
const escapeHtml = (str='') => (''+str).replace(/[&<>"']/g, m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;"}[m]));

// Demo data
const demoData = {
  almacen: [
    { id: uid('item'), name:'Plumas azules', qty: 250, unit:'pieza', state:'Nuevo', obs:''},
    { id: uid('item'), name:'Correctores líquidos', qty: 40, unit:'pieza', state:'Nuevo', obs:''},
    { id: uid('item'), name:'Cajas de clips', qty: 12, unit:'paquete', state:'Nuevo', obs:''},
    { id: uid('item'), name:'Hojas bond A4', qty: 50, unit:'paquete', state:'Nuevo', obs:''}
  ],
  cubiculos: [
    { id:'cubiculo-juan', name:'Juan Pérez', assignments: [
      { folio:'15384', name:'Laptop Lenovo', state:'Regular', obs:'Batería con desgaste 40%'},
      { folio:'15385', name:'Silla ergonómica', state:'Bueno', obs:''}
    ]},
    { id:'cubiculo-ana', name:'Ana García', assignments: [
      { folio:'16321', name:'Laptop HP', state:'Bueno', obs:''},
      { folio:'16322', name:'Regulador', state:'Bueno', obs:''},
      { folio:'16323', name:'Monitor 24"', state:'Regular', obs:'rayadura lateral'}
    ]}
  ]
};

let DB = (function loadDB(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return JSON.parse(JSON.stringify(demoData));
    return JSON.parse(raw);
  }catch(e){
    console.error('DB load error', e);
    return JSON.parse(JSON.stringify(demoData));
  }
})();

function saveDB(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(DB)); }

// --- DOM Refs
const qrcanvasAlmacen = document.getElementById('qrcanvas-almacen');
const urlAlmacen = document.getElementById('url-almacen');
const cubiculosList = document.getElementById('cubiculos-list');
const statItems = document.getElementById('stat-items');
const statEmployees = document.getElementById('stat-employees');
const statAssignments = document.getElementById('stat-assignments');

const viewHome = document.getElementById('view-home');
const viewAlmacen = document.getElementById('view-almacen');
const viewCubiculo = document.getElementById('view-cubiculo');

let currentCubiculoId = null;

// QR creation
function makeQR(container, text, size=120){
  container.innerHTML='';
  new QRCode(container, {text, width:size, height:size, colorDark:"#000000", colorLight:"#ffffff", correctLevel: QRCode.CorrectLevel.M});
}

// sidebar render
function renderSidebar(){
  const hashAlmacen = '#list/almacen';
  urlAlmacen.textContent = location.origin + location.pathname + hashAlmacen;
  makeQR(qrcanvasAlmacen, location.origin + location.pathname + hashAlmacen, 120);

  cubiculosList.innerHTML = '';
  DB.cubiculos.forEach(c => {
    const wrapper = document.createElement('div');
    wrapper.className = 'item';
    const left = document.createElement('div');
    left.innerHTML = `<div style="font-weight:700">${escapeHtml(c.name)}</div><div class="muted tiny">${escapeHtml(c.id)}</div>`;
    const right = document.createElement('div');
    right.style.display='flex'; right.style.gap='8px'; right.style.alignItems='center';

    const holder = document.createElement('div');
    holder.style.width='68px'; holder.style.height='68px'; holder.id = 'qr-'+c.id;
    right.appendChild(holder);

    const btnOpen = document.createElement('button');
    btnOpen.className='btn ghost'; btnOpen.textContent='Abrir';
    btnOpen.onclick = ()=> openCubiculo(c.id);
    right.appendChild(btnOpen);

    wrapper.appendChild(left); wrapper.appendChild(right);
    cubiculosList.appendChild(wrapper);

    // generate small QR
    makeQR(holder, location.origin + location.pathname + '#list/' + c.id, 64);
  });

  statItems.textContent = DB.almacen.length;
  statEmployees.textContent = DB.cubiculos.length;
  statAssignments.textContent = DB.cubiculos.reduce((a,c)=>a + c.assignments.length,0);
}

// navigation
function showView(name){
  viewHome.style.display = name==='home'?'block':'none';
  viewAlmacen.style.display = name==='almacen'?'block':'none';
  viewCubiculo.style.display = name==='cubiculo'?'block':'none';
}

// open almacen
document.getElementById('btn-open-almacen').addEventListener('click', ()=> openAlmacen());
document.getElementById('btn-back-home').addEventListener('click', ()=> { showView('home'); history.replaceState(null,'',' ');});
document.getElementById('btn-back-home-2').addEventListener('click', ()=> { showView('home'); history.replaceState(null,'',' ');});

function openAlmacen(){
  showView('almacen');
  renderAlmacenTable();
}

function openCubiculo(id){
  currentCubiculoId = id;
  const cub = DB.cubiculos.find(c => c.id===id);
  if(!cub){ alert('Cubículo no encontrado'); return; }
  document.getElementById('cubiculo-title').textContent = `Cubículo — ${cub.name}`;
  showView('cubiculo');
  renderAssignmentsTable(cub);
}

// Almacén actions
document.getElementById('btn-add-item').addEventListener('click', ()=>{
  const name = document.getElementById('new-name').value.trim();
  const qty = parseInt(document.getElementById('new-qty').value,10)||0;
  const unit = document.getElementById('new-unit').value;
  if(!name || qty<=0){ alert('Nombre y cantidad válidos'); return; }
  const exist = DB.almacen.find(it => it.name.toLowerCase()===name.toLowerCase() && it.unit===unit);
  if(exist){
    exist.qty += qty;
    exist.state = exist.state || 'Nuevo';
    exist.obs = exist.obs || '';
  }else{
    DB.almacen.push({ id: uid('item'), name, qty, unit, state:'Nuevo', obs:''});
  }
  saveDB(); renderAlmacenTable(); renderSidebar();
  document.getElementById('new-name').value=''; document.getElementById('new-qty').value='1';
});

function renderAlmacenTable(){
  const tbody = document.querySelector('#table-items tbody'); tbody.innerHTML='';
  DB.almacen.forEach(it=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${escapeHtml(it.name)}</td>
      <td style="width:110px"><div style="display:flex;gap:6px;align-items:center">
        <button class="small-btn" data-act="dec" data-id="${it.id}">-</button>
        <span>${it.qty}</span>
        <button class="small-btn" data-act="inc" data-id="${it.id}">+</button>
      </div></td>
      <td style="width:110px">${escapeHtml(it.unit)}</td>
      <td style="width:140px">
        <select data-id="${it.id}" class="select-state">
          <option ${it.state==='Nuevo'?'selected':''}>Nuevo</option>
          <option ${it.state==='Usado'?'selected':''}>Usado</option>
          <option ${it.state==='Caducado'?'selected':''}>Caducado</option>
        </select>
      </td>
      <td><input data-id="${it.id}" class="input-obs" value="${escapeHtml(it.obs||'')}" /></td>
      <td style="width:90px"><button class="btn ghost" data-del="${it.id}">Eliminar</button></td>
    `;
    tbody.appendChild(tr);
  });

  // handlers
  tbody.querySelectorAll('button[data-act]').forEach(b=>{
    b.addEventListener('click', (e)=>{
      const id = e.target.getAttribute('data-id');
      const act = e.target.getAttribute('data-act');
      const it = DB.almacen.find(x=>x.id===id); if(!it) return;
      it.qty += (act==='inc'?1:-1); if(it.qty<0) it.qty=0;
      saveDB(); renderAlmacenTable(); renderSidebar();
    });
  });

  tbody.querySelectorAll('.select-state').forEach(s=>{
    s.addEventListener('change', (e)=>{
      const id = e.target.getAttribute('data-id');
      const it = DB.almacen.find(x=>x.id===id); if(!it) return;
      it.state = e.target.value; saveDB(); renderSidebar();
    });
  });

  tbody.querySelectorAll('.input-obs').forEach(inp=>{
    inp.addEventListener('change', (e)=>{
      const id = e.target.getAttribute('data-id');
      const it = DB.almacen.find(x=>x.id===id); if(!it) return;
      it.obs = e.target.value; saveDB();
    });
  });

  tbody.querySelectorAll('button[data-del]').forEach(b=>{
    b.addEventListener('click', (e)=>{
      const id = e.target.getAttribute('data-del');
      if(!confirm('Eliminar artículo?')) return;
      DB.almacen = DB.almacen.filter(x=>x.id!==id); saveDB(); renderAlmacenTable(); renderSidebar();
    });
  });
}

// Cubículo actions
document.getElementById('btn-assign-item').addEventListener('click', ()=>{
  const name = document.getElementById('assign-name').value.trim();
  const folio = document.getElementById('assign-folio').value.trim() || ('F-'+Math.floor(Math.random()*90000+1000));
  const state = document.getElementById('assign-state').value;
  const obs = document.getElementById('assign-obs').value.trim();
  if(!name){ alert('Nombre del bien requerido'); return;}
  const cub = DB.cubiculos.find(c=>c.id===currentCubiculoId);
  if(!cub){ alert('Cubículo no encontrado'); return; }
  cub.assignments.push({ folio, name, state, obs });
  saveDB(); renderAssignmentsTable(cub); renderSidebar();
  document.getElementById('assign-name').value=''; document.getElementById('assign-folio').value=''; document.getElementById('assign-obs').value='';
});

function renderAssignmentsTable(cub){
  const tbody = document.querySelector('#table-assignments tbody'); tbody.innerHTML='';
  cub.assignments.forEach(a=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="width:140px">${escapeHtml(cub.name)}</td>
      <td style="width:120px">${escapeHtml(a.folio)}</td>
      <td>${escapeHtml(a.name)}</td>
      <td style="width:160px">
        <select data-fold="${a.folio}" class="sel-ass-state">
          <option ${a.state==='Bueno'?'selected':''}>Bueno</option>
          <option ${a.state==='Regular'?'selected':''}>Regular</option>
          <option ${a.state==='Malo'?'selected':''}>Malo</option>
        </select>
      </td>
      <td><input data-fold="${a.folio}" class="inp-ass-obs" value="${escapeHtml(a.obs||'')}" /></td>
      <td style="width:80px"><button class="btn ghost" data-del="${a.folio}">Quitar</button></td>
    `;
    tbody.appendChild(tr);
  });

  tbody.querySelectorAll('.sel-ass-state').forEach(s=>{
    s.addEventListener('change', (e)=>{
      const folio = e.target.getAttribute('data-fold');
      const cub = DB.cubiculos.find(c=>c.id===currentCubiculoId);
      if(!cub) return;
      const item = cub.assignments.find(x=>x.folio===folio);
      if(item){ item.state = e.target.value; saveDB(); renderSidebar(); }
    });
  });

  tbody.querySelectorAll('.inp-ass-obs').forEach(inp=>{
    inp.addEventListener('change',(e)=>{
      const folio = e.target.getAttribute('data-fold');
      const cub = DB.cubiculos.find(c=>c.id===currentCubiculoId);
      if(!cub) return;
      const item = cub.assignments.find(x=>x.folio===folio);
      if(item){ item.obs = e.target.value; saveDB(); }
    });
  });

  tbody.querySelectorAll('button[data-del]').forEach(b=>{
    b.addEventListener('click', (e)=>{
      const folio = e.target.getAttribute('data-del');
      if(!confirm('Quitar este bien del cubículo?')) return;
      const cub = DB.cubiculos.find(c=>c.id===currentCubiculoId);
      if(!cub) return;
      cub.assignments = cub.assignments.filter(x=>x.folio!==folio);
      saveDB(); renderAssignmentsTable(cub); renderSidebar();
    });
  });
}

// admin: sample, clear, export/import, new cubiculo
document.getElementById('btn-add-sample').addEventListener('click', ()=>{
  if(!confirm('Cargar datos de ejemplo (reemplaza actual)?')) return;
  DB = JSON.parse(JSON.stringify(demoData)); saveDB(); renderSidebar(); showView('home'); renderAlmacenTable();
});

document.getElementById('btn-clear').addEventListener('click', ()=>{
  if(!confirm('Borrar todos los datos?')) return;
  DB = { almacen:[], cubiculos:[] }; saveDB(); renderSidebar(); showView('home'); renderAlmacenTable();
});

document.getElementById('btn-export').addEventListener('click', ()=>{
  const dataStr = JSON.stringify(DB, null, 2);
  const blob = new Blob([dataStr], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'docuqr_export.json'; a.click(); URL.revokeObjectURL(url);
});

document.getElementById('import-file').addEventListener('change', (e)=>{
  const f = e.target.files[0];
  if(!f) return;
  const reader = new FileReader();
  reader.onload = function(ev){
    try{
      const parsed = JSON.parse(ev.target.result);
      if(!confirm('Importar y reemplazar datos?')) return;
      DB = parsed; saveDB(); renderSidebar(); showView('home'); alert('Importado correctamente');
    }catch(err){ alert('JSON inválido'); }
  };
  reader.readAsText(f);
});

document.getElementById('btn-new-cub').addEventListener('click', ()=>{
  const name = prompt('Nombre del trabajador (ej: Juan Pérez):');
  if(!name) return;
  const id = 'cubiculo-' + name.toLowerCase().replace(/\s+/g,'-').replace(/[^a-z0-9\-]/g,'') + '-' + Math.floor(Math.random()*9000+100);
  DB.cubiculos.push({ id, name, assignments:[] }); saveDB(); renderSidebar();
});

// initial render
renderSidebar();
renderAlmacenTable();

// simple hash handler if user opens QR url
function handleHash(){
  const h = location.hash || '';
  if(h.startsWith('#list/')){
    const key = h.replace('#list/','');
    if(key==='almacen'){ openAlmacen(); }
    else {
      const c = DB.cubiculos.find(x=>x.id===key);
      if(c) openCubiculo(key); else showView('home');
    }
  } else showView('home');
}
handleHash();
window.addEventListener('hashchange', handleHash);

// --- Camera scanner (jsQR)
let scanning = false;
let videoStream = null;
let scanReq = null;

const btnScan = document.getElementById('btn-scan');
const btnStopScan = document.getElementById('btn-stop-scan');

btnScan.addEventListener('click', startScanner);
btnStopScan.addEventListener('click', stopScanner);

function createScannerOverlay(){
  // create overlay elements dynamically
  let overlay = document.getElementById('scanner-overlay');
  if(overlay) return overlay;
  overlay = document.createElement('div'); overlay.id='scanner-overlay';
  overlay.style.position='fixed'; overlay.style.left=0; overlay.style.top=0; overlay.style.right=0; overlay.style.bottom=0;
  overlay.style.background='rgba(0,0,0,0.6)'; overlay.style.display='flex'; overlay.style.alignItems='center'; overlay.style.justifyContent='center'; overlay.style.zIndex=9999;
  const box = document.createElement('div'); box.style.width='92%'; box.style.maxWidth='720px'; box.style.background='white'; box.style.padding='10px'; box.style.borderRadius='10px';
  box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><strong>Escáner QR</strong><button id="close-scanner" class="small-btn">Cerrar</button></div>
    <div style="margin-top:8px"><video id="scanner-video" autoplay style="width:100%;border-radius:8px;background:#000"></video></div>
    <div style="margin-top:8px;display:flex;gap:8px;justify-content:flex-end"><button id="btn-take-photo" class="btn ghost">Tomar foto</button></div>
  `;
  overlay.appendChild(box); document.body.appendChild(overlay);
  document.getElementById('close-scanner').addEventListener('click', stopScanner);
  document.getElementById('btn-take-photo').addEventListener('click', () => {
    // take a frame and attempt decode once
    takePhotoAndDecode();
  });
  return overlay;
}

async function startScanner(){
  if(scanning) return;
  createScannerOverlay();
  const overlay = document.getElementById('scanner-overlay');
  overlay.style.display='flex';
  const video = document.getElementById('scanner-video');

  // get camera (prefer environment)
  try{
    const constraints = { video: { facingMode: 'environment' }, audio: false };
    videoStream = await navigator.mediaDevices.getUserMedia(constraints);
    video.srcObject = videoStream;
    scanning = true;
    btnScan.style.display='none'; btnStopScan.style.display='inline-block';
    tickScan();
  }catch(err){
    alert('No fue posible acceder a la cámara. Asegúrate de dar permisos y usar HTTPS o localhost.');
    console.error(err);
    stopScanner();
  }
}

function stopScanner(){
  scanning = false;
  if(scanReq) cancelAnimationFrame(scanReq);
  if(videoStream){
    videoStream.getTracks().forEach(t=>t.stop());
    videoStream = null;
  }
  const overlay = document.getElementById('scanner-overlay'); if(overlay) overlay.style.display='none';
  btnScan.style.display='inline-block'; btnStopScan.style.display='none';
}

function tickScan(){
  const video = document.getElementById('scanner-video');
  if(!scanning || video.readyState !== video.HAVE_ENOUGH_DATA){
    scanReq = requestAnimationFrame(tickScan);
    return;
  }
  const width = video.videoWidth, height = video.videoHeight;
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d'); ctx.drawImage(video,0,0,width,height);
  const imageData = ctx.getImageData(0,0,width,height);
  const code = jsQR(imageData.data, width, height);
  if(code && code.data){
    // decode and handle
    handleScannedText(code.data);
    stopScanner();
    return;
  }
  scanReq = requestAnimationFrame(tickScan);
}

function takePhotoAndDecode(){
  const video = document.getElementById('scanner-video');
  if(!video) return;
  const width = video.videoWidth, height = video.videoHeight;
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d'); ctx.drawImage(video,0,0,width,height);
  const imageData = ctx.getImageData(0,0,width,height);
  const code = jsQR(imageData.data, width, height);
  if(code && code.data){ handleScannedText(code.data); stopScanner(); }
  else alert('No se detectó un QR en la foto.');
}

// scanned QR handler
function handleScannedText(text){
  try{
    const url = new URL(text);
    // expect hash #list/...
    const hash = url.hash || '';
    if(hash.startsWith('#list/')){
      const key = hash.replace('#list/','');
      if(key==='almacen'){ openAlmacen(); }
      else {
        const cub = DB.cubiculos.find(c=>c.id===key);
        if(cub) openCubiculo(key);
        else { alert('QR detectado, pero no corresponde a un cubículo registrado.'); }
      }
    }else{
      alert('QR detectado, pero no apunta a lista válida (ej: #list/almacen).');
    }
  }catch(e){
    // if not full url, could be direct '#list/...' or other
    if(text.startsWith('#list/')){
      const key = text.replace('#list/','');
      if(key==='almacen') openAlmacen();
      else {
        const cub = DB.cubiculos.find(c=>c.id===key);
        if(cub) openCubiculo(key);
        else alert('QR detectado, cubículo no registrado.');
      }
      return;
    }
    alert('Contenido QR: ' + text);
  }
}

// helper: allow clicking the QR 'Abrir' in sidebar to open view
document.getElementById('btn-open-almacen').addEventListener('click', ()=> { openAlmacen(); });

// Clean up when unloading
window.addEventListener('beforeunload', ()=> { if(videoStream) videoStream.getTracks().forEach(t=>t.stop()); });

