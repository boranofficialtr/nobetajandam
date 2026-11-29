'use strict';

const STORAGE_KEY = 'nobet-ajandam-v1';
const typeInfo = {
  work8: { label: '8 saat çalışma', short: 'GÜNDÜZ', category: 'work', icon: '8' },
  work16: { label: '16 saat çalışma', short: 'NÖBET 16', category: 'work', icon: '16' },
  work24: { label: '24 saat çalışma', short: 'NÖBET 24', category: 'work', icon: '24' },
  report: { label: 'Rapor', short: 'RAPOR', category: 'report', icon: 'R' },
  maternity: { label: 'Doğum izni', short: 'DOĞUM İZNİ', category: 'leave', icon: 'Dİ' },
  annual: { label: 'Yıllık izin', short: 'YILLIK İZİN', category: 'leave', icon: 'Yİ' },
  request: { label: 'Nöbet istemiyor', short: 'NÖBET TERCİHİ', category: 'request', icon: '.' },
  other: { label: 'Diğer / belirsiz', short: 'DİĞER', category: 'other', icon: '?' }
};

const monthTitle = document.getElementById('monthTitle');
const calendarGrid = document.getElementById('calendarGrid');
const selectedDateTitle = document.getElementById('selectedDateTitle');
const dayEntries = document.getElementById('dayEntries');
const entryCount = document.getElementById('entryCount');
const dialog = document.getElementById('entryDialog');
const entryForm = document.getElementById('entryForm');
const entryDate = document.getElementById('entryDate');
const entryType = document.getElementById('entryType');
const partnerInput = document.getElementById('partner');
const noteInput = document.getElementById('note');
const startTimeInput = document.getElementById('entryStartTime');

const today = new Date();
let viewYear = today.getFullYear();
let viewMonth = today.getMonth();
let selectedDate = dateKey(today);
let entries = loadEntries();
let editingId = null;

function dateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function loadEntries() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(stored) ? stored.filter(item => item && item.id && item.date && typeInfo[item.type]) : [];
  } catch (error) {
    console.warn('Kayıtlar okunamadı; boş liste açıldı.', error);
    return [];
  }
}

function saveEntries() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

function formatDate(dateString, options = { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }) {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Intl.DateTimeFormat('tr-TR', options).format(new Date(year, month - 1, day));
}

function entriesFor(dateString) {
  return entries.filter(entry => entry.date === dateString);
}

function renderCalendar() {
  monthTitle.textContent = new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' }).format(new Date(viewYear, viewMonth, 1));
  calendarGrid.innerHTML = '';
  const firstDay = new Date(viewYear, viewMonth, 1);
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const gridStart = new Date(viewYear, viewMonth, 1 - mondayOffset);
  const todayKey = dateKey(new Date());

  for (let i = 0; i < 42; i++) {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + i);
    const key = dateKey(date);
    const dayEntries = entriesFor(key);
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'day-cell';
    if (date.getMonth() !== viewMonth) cell.classList.add('outside');
    if (date.getDay() === 0 || date.getDay() === 6) cell.classList.add('weekend');
    if (key === selectedDate) cell.classList.add('selected');
    if (dayEntries.some(e => e.type === 'work16' || e.type === 'work24')) cell.classList.add('duty-night');
    else if (dayEntries.some(e => e.type === 'work8')) cell.classList.add('duty-day');
    cell.setAttribute('aria-label', formatDate(key));

    const number = document.createElement('span');
    number.className = 'day-number';
    number.textContent = String(date.getDate());
    if (key === todayKey) {
      cell.classList.add('today'); const mark = document.createElement('i');
      mark.className = 'today-mark';
      number.appendChild(mark);
    }
    cell.appendChild(number);

    dayEntries.slice(0, 2).forEach(entry => {
      const chip = document.createElement('span');
      chip.className = `event-chip chip-${typeInfo[entry.type].category} t-${entry.type}`;
      chip.textContent = typeInfo[entry.type].short;
      cell.appendChild(chip); const ps = partnerShort(entry); if (ps) { const pe = document.createElement('span'); pe.className = 'event-partner'; pe.textContent = ps; pe.title = entry.partner; cell.appendChild(pe); }
    });
    if (dayEntries.length > 2) {
      const more = document.createElement('span');
      more.className = 'event-chip chip-other';
      more.textContent = `+${dayEntries.length - 2} kayıt`;
      cell.appendChild(more);
    }
    if (!dayEntries.length && date.getMonth() === viewMonth) { const dl = dutyOn(key); if (dl.length) cell.appendChild(dutyListEl(dl, innerWidth < 700 ? 3 : 4)); }
    cell.addEventListener('click', () => {
      selectedDate = key; setTimeout(() => { if (innerWidth < 700) document.querySelector('.details-card').scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
      viewYear = date.getFullYear();
      viewMonth = date.getMonth();
      render();
    });
    calendarGrid.appendChild(cell);
  }
}

function renderDayEntries() {
  selectedDateTitle.textContent = formatDate(selectedDate);
  const list = entriesFor(selectedDate);
  entryCount.textContent = `${list.length} kayıt`;
  dayEntries.innerHTML = '';
  if (!list.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'Bu gün için kayıt bulunmuyor.';
    dayEntries.appendChild(empty);
    return;
  }

  list.forEach(entry => {
    const info = typeInfo[entry.type];
    const row = document.createElement('div');
    row.className = 'entry-row';
    const main = document.createElement('div');
    main.className = 'entry-main';
    const icon = document.createElement('span');
    icon.className = `entry-icon chip-${info.category} t-${entry.type}`;
    icon.textContent = info.icon;
    const textWrap = document.createElement('div');
    const title = document.createElement('div');
    title.className = 'entry-title';
    title.textContent = info.label;
    const sub = document.createElement('div');
    sub.className = 'entry-sub';
    sub.textContent = [entry.partner ? `Nöbet arkadaşı: ${entry.partner}` : '', entry.note || ''].filter(Boolean).join(' · ') || 'Ek açıklama yok';
    textWrap.append(title, sub);
    main.append(icon, textWrap);

    const actions = document.createElement('div');
    actions.className = 'entry-actions';
    const edit = document.createElement('button');
    edit.className = 'mini-btn'; edit.type = 'button'; edit.textContent = 'Düzenle';
    edit.addEventListener('click', () => openEditDialog(entry.id));
    const remove = document.createElement('button');
    remove.className = 'mini-btn'; remove.type = 'button'; remove.textContent = 'Sil';
    remove.addEventListener('click', () => deleteEntry(entry.id));
    actions.append(edit, remove);
    row.append(main, actions);
    dayEntries.appendChild(row);
  });
}

function render() {
  renderCalendar();
  renderDayEntries();
  renderDutyList();
}

function openAddDialog() {
  editingId = null;
  entryForm.reset();
  entryDate.value = selectedDate;
  startTimeInput.value = '08:00';
  document.getElementById('dialogTitle').textContent = 'Ajandaya kayıt ekle';
  dialog.showModal();
}

function openEditDialog(id) {
  const entry = entries.find(item => item.id === id);
  if (!entry) return;
  editingId = id;
  entryDate.value = entry.date;
  entryType.value = entry.type;
  partnerInput.value = entry.partner || '';
  noteInput.value = entry.note || '';
  startTimeInput.value = entry.startTime || '08:00';
  document.getElementById('dialogTitle').textContent = 'Kaydı düzenle';
  dialog.showModal();
}

function deleteEntry(id) {
  if (!confirm('Bu kaydı silmek istediğine emin misin?')) return;
  entries = entries.filter(entry => entry.id !== id);
  saveEntries();
  render();
  renderDutyStatus();
}

entryForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!entryDate.value || !typeInfo[entryType.value]) return;
  const record = {
    id: editingId || (window.crypto && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`),
    date: entryDate.value,
    type: entryType.value,
    startTime: startTimeInput.value || '08:00',
    partner: partnerInput.value.trim(),
    note: noteInput.value.trim(),
    source: 'manual',
    reviewStatus: 'approved'
  };
  if (editingId) entries = entries.map(item => item.id === editingId ? record : item);
  else entries.push(record);
  entries.sort((a, b) => a.date.localeCompare(b.date));
  selectedDate = record.date;
  const [year, month] = selectedDate.split('-').map(Number);
  viewYear = year; viewMonth = month - 1;
  saveEntries();
  dialog.close();
  render();
  renderDutyStatus();
});

document.getElementById('addEntryBtn').addEventListener('click', openAddDialog);
document.getElementById('closeDialog').addEventListener('click', () => dialog.close());
document.getElementById('cancelDialog').addEventListener('click', () => dialog.close());
document.getElementById('prevMonth').addEventListener('click', () => { viewMonth--; if (viewMonth < 0) { viewMonth = 11; viewYear--; } renderCalendar(); });
document.getElementById('nextMonth').addEventListener('click', () => { viewMonth++; if (viewMonth > 11) { viewMonth = 0; viewYear++; } renderCalendar(); });
document.getElementById('todayBtn').addEventListener('click', () => { const now = new Date(); viewYear = now.getFullYear(); viewMonth = now.getMonth(); selectedDate = dateKey(now); render(); });

function workInterval(entry) {
  if (!['work8', 'work16', 'work24'].includes(entry.type)) return null;
  const [year, month, day] = entry.date.split('-').map(Number);
  const [hour, minute] = (entry.startTime || '08:00').split(':').map(Number);
  const start = new Date(year, month - 1, day, hour, minute, 0);
  const duration = ({ work8: 8, work16: 16, work24: 24 })[entry.type];
  return { start, end: new Date(start.getTime() + duration * 60 * 60 * 1000), duration };
}

function renderDutyStatus() {
  const statusCard = document.getElementById('dutyStatusCard');
  const statusTitle = document.getElementById('dutyStatusTitle');
  const statusText = document.getElementById('dutyStatusText');
  const countdownValue = document.getElementById('countdownValue');
  const countdownText = document.getElementById('countdownText');
  const now = new Date();
  const shifts = entries.map(entry => ({ entry, interval: workInterval(entry) })).filter(item => item.interval).sort((a,b) => a.interval.start - b.interval.start);
  const active = shifts.find(item => now >= item.interval.start && now < item.interval.end);
  statusCard.classList.toggle('is-active', Boolean(active));
  if (active) {
    statusTitle.textContent = active.interval.duration === 8 ? 'ŞU AN MESAİDESİNİZ' : 'ŞU AN NÖBETTESİNİZ';
    statusText.textContent = `${formatDate(active.entry.date, {day:'numeric',month:'long'})} · ${active.interval.duration} saat ${active.interval.duration === 8 ? 'mesai' : 'nöbet'} · Bitiş ${active.interval.end.toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})}${active.entry.partner ? ' · '+active.entry.partner : ''}`;
  } else {
    statusTitle.textContent = 'Şu an nöbette değilsin';
    statusText.textContent = 'Şu anda devam eden kayıtlı bir nöbetin yok.';
  }
  const next = shifts.find(item => item.interval.start > now);
  document.getElementById('countdownLabel').textContent = next && next.interval.duration === 8 ? 'BİR SONRAKİ MESAİ (GÜNDÜZ)' : 'BİR SONRAKİ NÖBET';
  if (!next) {
    countdownValue.textContent = 'Henüz nöbet yok';
    countdownText.textContent = 'Gelecek tarihli 8, 16 veya 24 saatlik kayıt eklediğinde burada görünecek.';
    return;
  }
  const diff = next.interval.start - now;
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);
  countdownValue.textContent = `${days} gün ${hours} saat ${minutes} dk ${seconds} sn`;
  countdownText.textContent = `${formatDate(next.entry.date, {day:'numeric',month:'long',year:'numeric'})} · ${next.interval.duration} saat ${next.interval.duration === 8 ? 'mesai' : 'nöbet'} · Başlangıç ${next.interval.start.toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})}${next.entry.partner ? ' · '+next.entry.partner : ''}`;
}

const rosterFile = document.getElementById('rosterFile');
const uploadPreview = document.getElementById('uploadPreview');
const readRosterBtn = document.getElementById('readRosterBtn');
const ocrResults = document.getElementById('ocrResults');
let selectedRosterFile = null;
let pendingImportedEntries = [];
let currentPreviewUrl = null;

function normalizeText(value) {
  return String(value || '').toLocaleUpperCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/İ/g, 'I').replace(/ı/g, 'I').replace(/[^A-Z0-9]/g, '');
}
function detectCellType(raw) {
  const value = normalizeText(raw);
  if (value === '8' || value === '08') return { type: 'work8', hours: 8 };
  if (value === '16') return { type: 'work16', hours: 16 };
  if (value === '24' || value === '2A') return { type: 'work24', hours: 24 };
  if (value === 'R') return { type: 'report' };
  if (value === 'DI') return { type: 'maternity' };
  if (value === 'YI') return { type: 'annual' };
  if (String(raw).trim() === '.' || value === '·') return { type: 'request' };
  return null;
}
function monthFromInput() {
  const value = document.getElementById('rosterMonth').value;
  if (!/^\d{4}-\d{2}$/.test(value)) throw new Error('Lütfen çizelgenin ayını seç.');
  const [year, month] = value.split('-').map(Number);
  return { year, month };
}
function showImportReview(records, sourceLabel, warnings = []) {
  pendingImportedEntries = records;
  ocrResults.hidden = false;
  ocrResults.innerHTML = '';
  const heading = document.createElement('h3'); heading.textContent = 'Okunan kayıtlar'; ocrResults.appendChild(heading);
  const summary = document.createElement('p'); summary.textContent = `${sourceLabel}: ${records.length} kayıt bulundu. Hiçbir kayıt henüz ajandaya eklenmedi.`; ocrResults.appendChild(summary);
  warnings.forEach(message => { const p = document.createElement('p'); p.className = 'ocr-warning'; p.textContent = message; ocrResults.appendChild(p); });
  if (!records.length) { const p=document.createElement('p'); p.className='ocr-warning'; p.textContent='Adın veya çalışma hücrelerin bulunamadı. Fotoğrafı daha düz/yakın çekebilir ya da Excel dosyasını deneyebilirsin.'; ocrResults.appendChild(p); return; }
  const table = document.createElement('table'); table.className='ocr-table';
  table.innerHTML='<thead><tr><th>Aktar</th><th>Tarih</th><th>Okunan bilgi</th><th>Nöbet arkadaşı</th></tr></thead>';
  const body=document.createElement('tbody');
  records.forEach((record,index)=>{
    const tr=document.createElement('tr');
    const check=document.createElement('input'); check.type='checkbox'; check.checked=true; check.dataset.index=String(index); check.setAttribute('aria-label',`${record.date} kaydını aktar`);
    const tdCheck=document.createElement('td'); tdCheck.appendChild(check);
    const tdDate=document.createElement('td'); tdDate.textContent=formatDate(record.date,{day:'numeric',month:'long'});
    const tdType=document.createElement('td'); tdType.textContent=typeInfo[record.type].label;
    const tdP=document.createElement('td'); const pin=document.createElement('input'); pin.type='text'; pin.className='partner-edit'; pin.value=record.partner||''; pin.placeholder='—'; tdP.appendChild(pin); tr.append(tdCheck,tdDate,tdType,tdP); body.appendChild(tr);
  });
  table.appendChild(body); ocrResults.appendChild(table);
  const actions=document.createElement('div'); actions.className='ocr-actions';
  const importBtn=document.createElement('button'); importBtn.type='button'; importBtn.className='primary'; importBtn.textContent='Seçili kayıtları ajandaya aktar';
  importBtn.addEventListener('click',()=>{
    const chosen=[...ocrResults.querySelectorAll('tbody input[type=checkbox]:checked')].map(box=>({...pendingImportedEntries[Number(box.dataset.index)],partner:box.closest('tr').querySelector('.partner-edit').value.trim()}));
    if(!chosen.length){alert('Aktarmak için en az bir kayıt seç.');return;}
    let added=0;
    chosen.forEach(record=>{
      const exists=entries.some(item=>item.date===record.date && item.type===record.type && item.source==='roster');
      if(!exists){entries.push({...record,id:window.crypto?.randomUUID?.()||`${Date.now()}-${Math.random()}`,startTime:'08:00',partner:record.partner||'',note:`Liste aktarımı: ${selectedRosterFile?.name||'çizelge'}`,source:'roster',reviewStatus:'approved'});added++;}
    });
    entries.sort((a,b)=>a.date.localeCompare(b.date)); saveEntries(); if(pendingRoster){rosters[pendingRoster.key]=pendingRoster.people;saveRoster();}
    if(chosen.length){selectedDate=chosen[0].date;const [yy,mm]=selectedDate.split('-').map(Number);viewYear=yy;viewMonth=mm-1;}
    render();renderDutyStatus();
    const done=document.createElement('p');done.className='ocr-success';done.textContent=`${added} kayıt ajandaya aktarıldı. Aynı kayıtlar tekrar eklenmedi.`;ocrResults.appendChild(done);
    importBtn.disabled=true;
  });
  const cancelBtn=document.createElement('button');cancelBtn.type='button';cancelBtn.className='secondary';cancelBtn.textContent='İptal';cancelBtn.addEventListener('click',()=>{pendingImportedEntries=[];ocrResults.hidden=true;});
  actions.append(importBtn,cancelBtn);ocrResults.appendChild(actions);
}

function parseExcelWorkbook(arrayBuffer, targetName, year, month) {
  if (!window.XLSX) throw new Error('Excel okuma kütüphanesi yüklenemedi. İnternet bağlantını kontrol et.');
  const workbook=XLSX.read(arrayBuffer,{type:'array'}); const sheet=workbook.Sheets[workbook.SheetNames[0]];
  const rows=XLSX.utils.sheet_to_json(sheet,{header:1,defval:''});
  const target=normalizeText(targetName); let found=null;
  for(let r=0;r<rows.length;r++){
    for(let c=0;c<rows[r].length;c++){
      if(normalizeText(rows[r][c]).includes(target) || target.includes(normalizeText(rows[r][c])) && normalizeText(rows[r][c]).length>5){found={r,c};break;}
    }
    if(found)break;
  }
  if(!found) throw new Error(`Excel içinde “${targetName}” adı bulunamadı.`);
  let headerRow=-1, dayCols={};
  for(let r=Math.max(0,found.r-8);r<found.r;r++){
    const candidate={}; rows[r].forEach((cell,c)=>{const n=Number(String(cell).trim());if(Number.isInteger(n)&&n>=1&&n<=31)candidate[n]=c;});
    if(Object.keys(candidate).length>5){headerRow=r;dayCols=candidate;}
  }
  if(headerRow<0){
    for(let r=0;r<Math.min(rows.length,found.r+1);r++){const candidate={};rows[r].forEach((cell,c)=>{const n=Number(String(cell).trim());if(Number.isInteger(n)&&n>=1&&n<=31)candidate[n]=c;});if(Object.keys(candidate).length>5){headerRow=r;dayCols=candidate;break;}}
  }
  if(headerRow<0) throw new Error('Excel içinde 1–31 gün başlıkları bulunamadı.');
  const records=[];
  Object.entries(dayCols).forEach(([day,col])=>{const raw=rows[found.r][col];const parsed=detectCellType(raw);if(parsed)records.push({date:`${year}-${String(month).padStart(2,'0')}-${String(Number(day)).padStart(2,'0')}`,type:parsed.type});});
  return records;
}

async function parseImageRoster(file, targetName, year, month) {
  if(!window.Tesseract) throw new Error('Fotoğraf okuma motoru yüklenemedi. İnternet bağlantını kontrol et.');
  const logger=message=>{
    if(message.status) uploadPreview.querySelector('.progress-text')?.replaceChildren(document.createTextNode(`${message.status} ${Math.round((message.progress||0)*100)}%`));
  };
  let result=await Tesseract.recognize(file,'tur+eng',{logger});
  const target=normalizeText(targetName);
  const hasName=data=>(data.words||[]).some(w=>normalizeText(w.text) && (target.includes(normalizeText(w.text)) || normalizeText(w.text).includes(target)));
  // Telefonla çekilmiş çizelgeler sıkça 90 derece yan durur. İlk okumada isim bulunamazsa otomatik döndürüp tekrar dene.
  if(!hasName(result.data)){
    const bitmap=await createImageBitmap(file);
    if(bitmap.height>bitmap.width){
      const rotated=document.createElement('canvas');rotated.width=bitmap.height;rotated.height=bitmap.width;
      const rctx=rotated.getContext('2d');rctx.translate(0,rotated.height);rctx.rotate(-Math.PI/2);rctx.drawImage(bitmap,0,0);bitmap.close();
      // Sayfadaki geniş beyaz kenarları kırpıp tabloyu büyütmek OCR doğruluğunu artırır.
      const crop=document.createElement('canvas');const sx=rotated.width*0.035, sy=rotated.height*0.14;
      const sw=rotated.width*0.93, sh=rotated.height*0.74, scale=1.7;
      crop.width=Math.round(sw*scale);crop.height=Math.round(sh*scale);
      crop.getContext('2d').drawImage(rotated,sx,sy,sw,sh,0,0,crop.width,crop.height);
      result=await Tesseract.recognize(crop,'tur+eng',{logger});
    }
  }
  const words=(result.data.words||[]).filter(w=>w.text&&w.confidence>0).map(w=>({text:w.text.trim(),x:w.bbox.x0,y:w.bbox.y0,w:w.bbox.x1-w.bbox.x0,h:w.bbox.y1-w.bbox.y0,cx:(w.bbox.x0+w.bbox.x1)/2,cy:(w.bbox.y0+w.bbox.y1)/2}));
  const matching=words.filter(w=>normalizeText(w.text) && (target.includes(normalizeText(w.text)) || normalizeText(w.text).includes(target)));
  let rowY=null;
  if(matching.length){rowY=matching.reduce((sum,w)=>sum+w.cy,0)/matching.length;}
  if(rowY===null){
    const lineGroups=[];words.forEach(w=>{let line=lineGroups.find(g=>Math.abs(g.y-w.cy)<Math.max(12,w.h));if(!line){line={y:w.cy,words:[]};lineGroups.push(line);}line.words.push(w);});
    const line=lineGroups.find(g=>normalizeText(g.words.map(w=>w.text).join(' ')).includes(target));if(line)rowY=line.y;
  }
  if(rowY===null) throw new Error(`Fotoğrafta “${targetName}” satırı net bulunamadı. Adın listede farklı yazılmış olabilir.`);
  const imageHeight=result.data.height||Math.max(...words.map(w=>w.y+w.h));
  const headerWords=words.filter(w=>w.cy<rowY-18 && w.cy<imageHeight*0.65 && /^\d{1,2}$/.test(w.text));
  const dayPositions={};
  headerWords.forEach(w=>{const n=Number(w.text);if(n>=1&&n<=31 && dayPositions[n]===undefined)dayPositions[n]=w.cx;});
  if(Object.keys(dayPositions).length<8) throw new Error('Gün başlıkları fotoğraftan yeterince okunamadı. Tabloyu daha yakın ve düz çekerek tekrar dene.');
  const rowWords=words.filter(w=>Math.abs(w.cy-rowY)<Math.max(22,w.h*1.8) && w.cx>Math.max(0,...matching.map(m=>m.x+m.w))); 
  const days=Object.keys(dayPositions).map(Number).sort((a,b)=>a-b);
  const records=[];
  days.forEach(day=>{
    const x=dayPositions[day]; const spacing=days.map(d=>dayPositions[d]).sort((a,b)=>a-b); const ix=spacing.indexOf(x); const left=ix>0?(spacing[ix-1]+x)/2:-Infinity; const right=ix<spacing.length-1?(spacing[ix+1]+x)/2:Infinity;
    const cellWords=rowWords.filter(w=>w.cx>=left && w.cx<right).sort((a,b)=>a.x-b.x);
    const raw=cellWords.map(w=>w.text).join(''); const parsed=detectCellType(raw);
    if(parsed && day<=new Date(year,month,0).getDate()) records.push({date:`${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`,type:parsed.type});
  });
  return {records,confidence:result.data.confidence||0};
}

rosterFile.addEventListener('change',()=>{
  selectedRosterFile=rosterFile.files?.[0]||null; readRosterBtn.disabled=!selectedRosterFile; ocrResults.hidden=true; uploadPreview.innerHTML='';
  if(!selectedRosterFile){uploadPreview.textContent='Henüz dosya seçilmedi.';return;}
  const info=document.createElement('p');info.className='upload-file-name';info.textContent=`Seçilen dosya: ${selectedRosterFile.name} (${(selectedRosterFile.size/1024/1024).toFixed(2)} MB)`;uploadPreview.appendChild(info);
  if(selectedRosterFile.type.startsWith('image/')){if(currentPreviewUrl)URL.revokeObjectURL(currentPreviewUrl);currentPreviewUrl=URL.createObjectURL(selectedRosterFile);const img=document.createElement('img');img.src=currentPreviewUrl;img.alt='Nöbet listesi önizlemesi';img.className='roster-image-preview';uploadPreview.appendChild(img);}
  const progress=document.createElement('p');progress.className='progress-text muted';progress.textContent='Dosya hazır. “Listeyi oku” düğmesine bas.';uploadPreview.appendChild(progress);
});
readRosterBtn.addEventListener('click',async()=>{
  if(!selectedRosterFile)return;
  const name=document.getElementById('employeeName').value.trim();
  if(!name){alert('Listede yazan adını gir.');return;}
  let period;try{period=monthFromInput();}catch(error){alert(error.message);return;}
  readRosterBtn.disabled=true;readRosterBtn.textContent='Okunuyor…';ocrResults.hidden=true;
  const progress=uploadPreview.querySelector('.progress-text');if(progress)progress.textContent='Dosya analiz ediliyor…';
  try{
    let records=[];let warnings=[];
    const ext=selectedRosterFile.name.toLowerCase();
    if(selectedRosterFile.type.startsWith('image/') || /\.(png|jpe?g|jfif|webp|bmp|tif?)$/.test(ext)){
      ({records,warnings}=await readImageSmart(selectedRosterFile,name,period));
    }else{
      const buffer=await selectedRosterFile.arrayBuffer();records=rosterToRecords(parseExcelPeople(buffer),name,period.year,period.month);
    }
    showImportReview(records,selectedRosterFile.name,warnings);
    if(progress)progress.textContent='Okuma tamamlandı. Kayıtları kontrol et ve aktar.';
  }catch(error){
    console.error(error);ocrResults.hidden=false;ocrResults.innerHTML='';const p=document.createElement('p');p.className='ocr-warning';p.textContent=error.message||'Dosya okunurken bir hata oluştu.';ocrResults.appendChild(p);
  }finally{readRosterBtn.disabled=false;readRosterBtn.textContent='Listeyi oku';}
});
render();
renderDutyStatus();
setInterval(renderDutyStatus, 1000);

/* ---- v2: kalıcı profil, yapay zekâ ile okuma, nöbet arkadaşı ---- */
const PROFILE_KEY = 'nobet-ajandam-profile', ACCESS_KEY = 'nobet-ajandam-access';
(function initProfile() {
  const nameEl = document.getElementById('employeeName'), monthEl = document.getElementById('rosterMonth');
  try { const p = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}'); if (p.name) nameEl.value = p.name; } catch (e) {}
  nameEl.addEventListener('change', () => { try { localStorage.setItem(PROFILE_KEY, JSON.stringify({ name: nameEl.value.trim() })); } catch (e) {} });
  const d = new Date(); if (d.getDate() >= 20) d.setMonth(d.getMonth() + 1, 1);
  monthEl.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
})();

function lev(a, b) {
  if (!a.length || !b.length) return Math.max(a.length, b.length);
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
function sameName(a, b) {
  const x = normalizeText(a), y = normalizeText(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const tk = s => String(s).toLocaleUpperCase('tr-TR').split(/\s+/).map(normalizeText).filter(Boolean).sort().join('');
  if (tk(a) === tk(b)) return true; // "BORAN ÖMER" = "ÖMER BORAN"
  return lev(x, y) <= Math.floor(Math.min(x.length, y.length) / 6); // küçük OCR/yazım hatalarına tolerans
}
function rosterToRecords(people, name, year, month) {
  const me = people.find(p => sameName(p.name, name));
  if (!me) throw new Error(`Listede “${name}” adı bulunamadı. Okunan isimler: ${people.slice(0, 8).map(p => p.name).join(', ')}${people.length > 8 ? '…' : ''}`);
  const dim = new Date(year, month, 0).getDate(), records = [];
  for (let day = 1; day <= dim; day++) {
    const t = detectCellType(me.cells[day]); if (!t) continue;
    const rec = { date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`, type: t.type, partner: '' };
    // Nöbet arkadaşı: 8 saatliler kendi aralarında; 16 ve 24 saatliler kendi aralarında eşleşir
    const grp = x => x === 'work8' ? 'kisa' : (x === 'work16' || x === 'work24') ? 'uzun' : null;
    if (grp(t.type))
      rec.partner = people.filter(p => p !== me && grp(detectCellType(p.cells[day])?.type) === grp(t.type)).map(p => p.name).join(', ');
    records.push(rec);
  }
  pendingRoster = { key: `${year}-${String(month).padStart(2, '0')}`, people: people.map(p => { const d = {}; for (let i = 1; i <= dim; i++) { const t = detectCellType(p.cells[i]); if (t && ['work8', 'work16', 'work24'].includes(t.type)) d[i] = ({ work8: 8, work16: 16, work24: 24 })[t.type]; } return { name: p.name, d }; }) };
  return records;
}
function parseExcelPeople(buf) {
  if (!window.XLSX) throw new Error('Excel okuma kütüphanesi yüklenemedi. İnternet bağlantını kontrol et.');
  const wb = XLSX.read(buf, { type: 'array' });
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
  let hr = -1, cols = {};
  for (let r = 0; r < rows.length && hr < 0; r++) {
    const c = {};
    rows[r].forEach((v, i) => { const n = Number(String(v).trim()); if (String(v).trim() !== '' && Number.isInteger(n) && n >= 1 && n <= 31 && c[n] === undefined) c[n] = i; });
    if (Object.keys(c).length > 5) { hr = r; cols = c; }
  }
  if (hr < 0) throw new Error('Excel içinde 1–31 gün başlıkları bulunamadı.');
  const first = Math.min(...Object.values(cols)), people = [];
  rows.slice(hr + 1).forEach(row => {
    const nm = row.slice(0, first).map(v => String(v).trim()).find(v => /[A-Za-zÇĞİÖŞÜçğıöşü]{3,}/.test(v));
    if (!nm) return;
    const cells = {}; Object.entries(cols).forEach(([d, i]) => cells[d] = row[i]);
    people.push({ name: nm, cells });
  });
  return people;
}

async function fileToJpegBase64(file, max = 2000) {
  const bmp = await createImageBitmap(file);
  const turn = bmp.height > bmp.width; // geniş tablo dik çekilmişse sola 90° yatır
  const sw = turn ? bmp.height : bmp.width, sh = turn ? bmp.width : bmp.height;
  const s = Math.min(1, max / Math.max(sw, sh));
  const c = document.createElement('canvas'); c.width = Math.round(sw * s); c.height = Math.round(sh * s);
  const x = c.getContext('2d'); x.scale(s, s);
  if (turn) { x.translate(0, sh); x.rotate(-Math.PI / 2); }
  x.drawImage(bmp, 0, 0); bmp.close();
  return c.toDataURL('image/jpeg', 0.9).split(',')[1];
}
async function analyzeWithAI(file) {
  const image = await fileToJpegBase64(file);
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch('/api/analyze', { method: 'POST', headers: { 'content-type': 'application/json', 'x-access-code': localStorage.getItem(ACCESS_KEY) || '' }, body: JSON.stringify({ image }) });
    if (res.status === 401 && attempt === 0) {
      const code = prompt('Erişim kodunu gir:'); if (!code) throw new Error('Erişim kodu girilmedi.');
      localStorage.setItem(ACCESS_KEY, code); continue;
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Sunucu hatası (${res.status})`);
    return data;
  }
}
async function readImageSmart(file, name, period) {
  const progress = uploadPreview.querySelector('.progress-text');
  let data;
  try {
    if (progress) progress.textContent = 'Yapay zekâ listeyi okuyor… (10–30 sn sürebilir)';
    data = await analyzeWithAI(file);
  } catch (err) {
    if (err.message === 'Erişim kodu girilmedi.') throw err;
    if (progress) progress.textContent = 'Yedek OCR ile okunuyor…';
    const r = await parseImageRoster(file, name, period.year, period.month);
    return { records: r.records, warnings: [`Yapay zekâ kullanılamadı (${err.message}); yedek OCR kullanıldı (güven %${Math.round(r.confidence)}). Bu yöntemde nöbet arkadaşı bulunamaz; sonuçları dikkatle kontrol et.`] };
  }
  let { year, month } = period; const warnings = [];
  if (data.year && data.month && (data.year !== year || data.month !== month)) {
    year = data.year; month = data.month;
    document.getElementById('rosterMonth').value = `${year}-${String(month).padStart(2, '0')}`;
    warnings.push(`Çizelge başlığına göre ay ${String(month).padStart(2, '0')}/${year} olarak alındı.`);
  }
  warnings.push('Yapay zekâ ile okundu. Tarih, tür ve nöbet arkadaşı bilgilerini aktarmadan önce kontrol et; arkadaş kutularını düzenleyebilirsin.');
  return { records: rosterToRecords(data.people || [], name, year, month), warnings };
}

/* ---- v3: veri sıfırlama ve takvimde nöbet arkadaşı ---- */
function partnerShort(entry) {
  if (!['work8', 'work16', 'work24'].includes(entry.type) || !entry.partner) return '';
  const names = entry.partner.split(',').map(s => s.trim()).filter(Boolean);
  if (!names.length) return '';
  const first = names[0].split(/\s+/)[0];
  const cap = first.charAt(0).toLocaleUpperCase('tr-TR') + first.slice(1).toLocaleLowerCase('tr-TR');
  return cap + (names.length > 1 ? ` +${names.length - 1}` : '');
}
document.getElementById('resetBtn').addEventListener('click', () => {
  if (!confirm('Tüm nöbet kayıtların bu cihazdan silinecek. Bu işlem geri alınamaz. Devam edilsin mi?')) return;
  entries = []; localStorage.removeItem(STORAGE_KEY); rosters = {}; localStorage.removeItem(ROSTER_KEY);
  pendingImportedEntries = []; ocrResults.hidden = true;
  render(); renderDutyStatus();
});

/* ---- v5: tüm çizelge kaydı, takvim görseli, .ics aktarımı ---- */
var ROSTER_KEY = 'nobet-ajandam-rosters-v1', pendingRoster = null, rosters = {};
try { rosters = JSON.parse(localStorage.getItem(ROSTER_KEY) || '{}'); } catch (e) {}
function saveRoster() { try { localStorage.setItem(ROSTER_KEY, JSON.stringify(rosters)); } catch (e) {} }
function firstName(n) { const f = String(n).trim().split(/\s+/)[0] || ''; return f.charAt(0).toLocaleUpperCase('tr-TR') + f.slice(1).toLocaleLowerCase('tr-TR'); }
function dutyOn(key) { // o gün nöbette/mesaide olan diğer kişiler (ben hariç)
  const r = (rosters || {})[key.slice(0, 7)]; if (!r) return [];
  const me = document.getElementById('employeeName').value, d = String(Number(key.slice(8)));
  return r.filter(p => p.d[d] && !sameName(p.name, me)).map(p => ({ name: p.name, hours: p.d[d] })).sort((a, b) => b.hours - a.hours || a.name.localeCompare(b.name, 'tr'));
}
function dutyListEl(list, max) {
  const box = document.createElement('span'); box.className = 'duty-list';
  list.slice(0, max).forEach(p => { const s = document.createElement('span'); s.textContent = `${firstName(p.name)} (${p.hours})`; s.title = p.name; box.appendChild(s); });
  if (list.length > max) { const s = document.createElement('span'); s.textContent = `+${list.length - max} kişi`; box.appendChild(s); }
  return box;
}
function renderDutyList() {
  const l = dutyOn(selectedDate);
  if (!l.length && !Object.keys(rosters || {}).length) return;
  const box = document.createElement('div'); box.className = 'duty-all';
  const h = document.createElement('div'); h.className = 'duty-head'; h.innerHTML = '<h3>Bu gün nöbette / mesaide olanlar</h3>';
  const eb = document.createElement('button'); eb.type = 'button'; eb.className = 'mini-btn'; eb.textContent = '✏️ Düzenle'; eb.addEventListener('click', openDutyEditor);
  h.appendChild(eb); box.appendChild(h);
  if (!l.length) { const p = document.createElement('p'); p.className = 'empty-state'; p.textContent = 'Bu gün için kayıtlı başka nöbetçi yok.'; box.appendChild(p); }
  l.forEach(p => { const sp = document.createElement('span'); sp.className = `duty-pill h${p.hours}`; sp.textContent = `${p.name} (${p.hours})`; box.appendChild(sp); });
  dayEntries.appendChild(box);
}
function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function exportDutyImage() {
  const y = viewYear, m = viewMonth, off = (new Date(y, m, 1).getDay() + 6) % 7, dim = new Date(y, m + 1, 0).getDate(), rows = Math.ceil((off + dim) / 7);
  const CW = 210, CH = 215, P = 30, head = 140, wk = 46, W = P * 2 + CW * 7, H = head + wk + rows * CH + P, F = '"Segoe UI",system-ui,-apple-system,sans-serif';
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const rr = (px, py, w, h, r) => { x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r); x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath(); };
  const grad = (x0, y0, x1, y1, a, b) => { const g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
  x.fillStyle = '#f4f5ff'; x.fillRect(0, 0, W, H);
  x.fillStyle = grad(0, 0, W, head, '#4338ca', '#db2777'); x.fillRect(0, 0, W, head);
  x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = `800 56px ${F}`;
  x.fillText(new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' }).format(new Date(y, m, 1)).toLocaleUpperCase('tr-TR'), P, head / 2);
  ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].forEach((n, i) => { x.fillStyle = i > 4 ? '#ec4899' : '#6b7392'; x.textAlign = 'center'; x.font = `800 22px ${F}`; x.fillText(n, P + i * CW + CW / 2, head + wk / 2); });
  x.textAlign = 'left';
  for (let d = 1; d <= dim; d++) {
    const idx = off + d - 1, px = P + (idx % 7) * CW, py = head + wk + Math.floor(idx / 7) * CH, key = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const es = entriesFor(key).filter(e => workInterval(e)), night = es.some(e => e.type !== 'work8'), col = es.length > 0;
    x.fillStyle = night ? grad(px, py, px + CW, py + CH, '#6366f1', '#8b5cf6') : col ? grad(px, py, px + CW, py + CH, '#34d399', '#14b8a6') : (idx % 7 > 4 ? '#faf5ff' : '#fff');
    rr(px + 3, py + 3, CW - 6, CH - 6, 18); x.fill(); if (!col) { x.strokeStyle = '#e6e8f5'; x.lineWidth = 2; x.stroke(); }
    x.fillStyle = col ? '#fff' : '#1e1b4b'; x.font = `800 28px ${F}`; x.fillText(String(d), px + 16, py + 30);
    if (col) {
      x.font = `800 21px ${F}`; x.fillStyle = '#fff'; x.fillText(night ? 'NÖBET ' + Math.max(...es.map(e => workInterval(e).duration)) : 'GÜNDÜZ', px + 16, py + 66);
      const ps = partnerShort(es[0]); if (ps) { x.font = `600 17px ${F}`; x.fillStyle = '#ffffffe6'; x.fillText(ps, px + 16, py + 94); }
    } else {
      const l = dutyOn(key); x.font = `600 17px ${F}`; x.fillStyle = '#4b5280';
      l.slice(0, 5).forEach((p, i) => x.fillText(`${firstName(p.name)} (${p.hours})`, px + 16, py + 66 + i * 24));
      if (l.length > 5) x.fillText(`+${l.length - 5} kişi`, px + 16, py + 66 + 5 * 24);
    }
  }
  c.toBlob(b => download(b, `nobet-takvim-${y}-${String(m + 1).padStart(2, '0')}.png`), 'image/png');
}
function exportICS() {
  const list = entries.map(e => ({ e, i: workInterval(e) })).filter(o => o.i);
  if (!list.length) { alert('Takvime aktarılacak nöbet veya gündüz kaydı yok.'); return; }
  const f = d => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}00`;
  const esc = t => String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nobet Ajandam//TR', 'CALSCALE:GREGORIAN'];
  list.forEach(({ e, i }) => {
    L.push('BEGIN:VEVENT', `UID:${e.date}-${e.type}@nobetajandam`, `DTSTAMP:${stamp}`, `DTSTART:${f(i.start)}`, `DTEND:${f(i.end)}`, `SUMMARY:${e.type === 'work8' ? 'Gündüz mesai' : 'Nöbet'} (${i.duration} saat)`);
    if (e.partner) L.push(`DESCRIPTION:${esc('Nöbet arkadaşı: ' + e.partner)}`);
    L.push('END:VEVENT');
  });
  L.push('END:VCALENDAR');
  download(new Blob([L.join('\r\n')], { type: 'text/calendar;charset=utf-8' }), 'nobet-takvim.ics');
}
const AI_PROMPT = `Ekteki fotoğraf bir hastane servisinin aylık nöbet çizelgesi (yan dönük olabilir). Bunu Excel (.xlsx) tablosuna çevir.
- İlk satır: sütun başlıkları. İlk sütun "ADI-SOYADI", sonraki sütunlar 1'den 31'e kadar gün numaraları.
- Her personel için bir satır; hücrelerde yalnızca 8, 16, 24, R, Dİ, Yİ, nokta (.) veya boş bırakılan değer olsun.
- "ÇALIŞTIĞI SAAT", "ÇALIŞMASI GEREKEN", "ALACAĞI FARK" gibi toplam sütunlarını ekleme.
- Satırları ve gün sütunlarını karıştırma; emin olmadığın hücreyi boş bırakma, sarıyla işaretle.
Sonucu indirilebilir Excel dosyası olarak ver.`;
document.getElementById('exportBtn').addEventListener('click', exportDutyImage);
document.getElementById('icsBtn').addEventListener('click', exportICS);
document.getElementById('copyPromptBtn').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(AI_PROMPT); alert('İstem kopyalandı. Fotoğrafla birlikte ChatGPT, Gemini veya Claude\'a yapıştır, çıkan Excel dosyasını buraya yükle.'); }
  catch (e) { prompt('Bu metni kopyala:', AI_PROMPT); }
});
/* ---- v6: günün nöbetçilerini elle düzenleme (isim havuzu) ---- */
const dutyDialog = document.getElementById('dutyDialog'), dutyRows = document.getElementById('dutyRows');
let dutyEditKey = '';
function addDutyRow(name, hours) {
  const row = document.createElement('div'); row.className = 'duty-row'; row.dataset.name = name;
  const lab = document.createElement('span'); lab.textContent = name;
  const sel = document.createElement('select');
  [['', 'Yok'], ['8', '8 saat'], ['16', '16 saat'], ['24', '24 saat']].forEach(([v, t]) => { const o = document.createElement('option'); o.value = v; o.textContent = t; sel.appendChild(o); });
  sel.value = hours ? String(hours) : ''; row.append(lab, sel); dutyRows.appendChild(row);
}
function openDutyEditor() {
  dutyEditKey = selectedDate; document.getElementById('dutyDialogTitle').textContent = formatDate(selectedDate);
  const me = document.getElementById('employeeName').value, d = String(Number(selectedDate.slice(8))), r = rosters[selectedDate.slice(0, 7)] || [], names = new Set();
  Object.values(rosters).forEach(m => m.forEach(p => { if (!sameName(p.name, me)) names.add(p.name); }));
  const rows = [...names].map(n => { const p = r.find(q => sameName(q.name, n)); return { n, h: p && p.d[d] }; }).sort((a, b) => (b.h || 0) - (a.h || 0) || a.n.localeCompare(b.n, 'tr'));
  dutyRows.innerHTML = ''; rows.forEach(o => addDutyRow(o.n, o.h)); document.getElementById('newDutyName').value = '';
  dutyDialog.showModal();
}
document.getElementById('dutyAddBtn').addEventListener('click', () => {
  const inp = document.getElementById('newDutyName'), n = inp.value.trim(); if (!n) return;
  const ex = [...dutyRows.children].find(r => sameName(r.dataset.name, n));
  if (ex) ex.querySelector('select').value = ex.querySelector('select').value || '8'; else addDutyRow(n, 8);
  inp.value = '';
});
['dutyClose', 'dutyCancel'].forEach(id => document.getElementById(id).addEventListener('click', () => dutyDialog.close()));
document.getElementById('dutySave').addEventListener('click', () => {
  const key = dutyEditKey, mk = key.slice(0, 7), d = String(Number(key.slice(8))), r = (rosters[mk] = rosters[mk] || []);
  dutyRows.querySelectorAll('.duty-row').forEach(row => {
    const name = row.dataset.name, v = row.querySelector('select').value; let p = r.find(q => sameName(q.name, name));
    if (!p) { if (!v) return; p = { name, d: {} }; r.push(p); }
    if (v) p.d[d] = Number(v); else delete p.d[d];
  });
  saveRoster();
  const grp = h => h === 8 ? 'k' : 'u'; // kendi nöbet arkadaşımı yeniden hesapla
  entries.forEach(e => { const iv = workInterval(e); if (iv && e.date === key && e.source === 'roster') e.partner = dutyOn(key).filter(p => grp(p.hours) === grp(iv.duration)).map(p => p.name).join(', '); });
  saveEntries(); dutyDialog.close(); render(); renderDutyStatus();
});
render();

/* ---- hafif caydırıcı: sağ tık ve geliştirici kısayollarını kapatır (gerçek güvenlik değildir) ---- */
if (location.hash !== '#dev') { // adrese #dev eklersen kapalı kalır, hata ayıklamak için
  document.addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea')) e.preventDefault(); });
  document.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (e.key === 'F12' || (e.ctrlKey && e.shiftKey && ['i', 'j', 'c'].includes(k)) || (e.ctrlKey && k === 'u') || (e.metaKey && e.altKey && ['i', 'j', 'u'].includes(k))) e.preventDefault();
  });
}
