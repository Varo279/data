// ---------- State ----------
let people = [];
let relations = [];
let nodesDS, edgesDS, network;
let activePersonId = null;
let activeRelationId = null;
let personPanelMode = 'edit'; // 'edit' | 'new'

const $ = sel => document.querySelector(sel);
const el = {
  graph: $('#graph'),
  emptyState: $('#emptyState'),
  search: $('#search'),
  searchResults: $('#searchResults'),
  btnAddPerson: $('#btnAddPerson'),
  personPanel: $('#personPanel'),
  relPanel: $('#relPanel'),
  pName: $('#pName'),
  pMeta: $('#pMeta'),
  pNameInput: $('#pNameInput'),
  pNotesInput: $('#pNotesInput'),
  pSave: $('#pSave'),
  pDelete: $('#pDelete'),
  relList: $('#relList'),
  addRelSection: null, // set below
  addRelSelect: $('#addRelSelect'),
  addRelNewName: $('#addRelNewName'),
  addRelCloseness: $('#addRelCloseness'),
  addRelClosenessVal: $('#addRelClosenessVal'),
  pAddRel: $('#pAddRel'),
  rTitle: $('#rTitle'),
  rMeta: $('#rMeta'),
  rCloseness: $('#rCloseness'),
  rClosenessVal: $('#rClosenessVal'),
  rDelete: $('#rDelete'),
  rInteractionNote: $('#rInteractionNote'),
  rAddInteraction: $('#rAddInteraction'),
  interactionList: $('#interactionList'),
  toast: $('#toast'),
};

function toast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  setTimeout(() => el.toast.classList.remove('show'), 2200);
}

// ---------- API helpers ----------
async function api(path, opts) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Terjadi kesalahan' }));
    throw new Error(err.error || 'Terjadi kesalahan');
  }
  return res.json();
}

// ---------- Graph setup ----------
function initGraph() {
  nodesDS = new vis.DataSet([]);
  edgesDS = new vis.DataSet([]);

  const options = {
    nodes: {
      shape: 'dot',
      font: { color: '#ece6da', face: 'IBM Plex Sans', size: 14 },
      borderWidth: 2,
      shadow: { enabled: true, color: 'rgba(227,174,79,0.15)', size: 12, x: 0, y: 0 }
    },
    edges: {
      smooth: { type: 'continuous', roundness: 0.35 },
      color: { color: 'rgba(111,156,143,0.55)', highlight: '#e3ae4f', hover: '#e3ae4f' },
      hoverWidth: 1.5
    },
    physics: {
      solver: 'forceAtlas2Based',
      forceAtlas2Based: { gravitationalConstant: -55, springLength: 130, springConstant: 0.06, damping: 0.5 },
      stabilization: { iterations: 120 }
    },
    interaction: { hover: true, tooltipDelay: 150 }
  };

  network = new vis.Network(el.graph, { nodes: nodesDS, edges: edgesDS }, options);

  network.on('click', params => {
    if (params.nodes.length > 0) {
      openPersonPanel(params.nodes[0]);
    } else if (params.edges.length > 0) {
      openRelationPanel(params.edges[0]);
    }
  });
}

function connectionsCount(personId) {
  return relations.filter(r => r.from === personId || r.to === personId).length;
}

function nodeSize(personId) {
  const n = connectionsCount(personId);
  return Math.min(14 + n * 4, 42);
}

function nodeColorFor(personId) {
  const n = connectionsCount(personId);
  const base = n === 0 ? '#4a4750' : '#3a4d47';
  return {
    background: base,
    border: n === 0 ? '#6b6670' : '#6f9c8f',
    highlight: { background: '#4a4032', border: '#e3ae4f' },
    hover: { background: '#3f3c44', border: '#e3ae4f' }
  };
}

function edgeWidthFor(closeness) {
  return 1 + (closeness - 1) * 1.6;
}

function rebuildGraph() {
  const nodeItems = people.map(p => ({
    id: p.id,
    label: p.name,
    title: p.notes || p.name,
    size: nodeSize(p.id),
    color: nodeColorFor(p.id)
  }));
  const edgeItems = relations.map(r => ({
    id: r.id,
    from: r.from,
    to: r.to,
    width: edgeWidthFor(r.closeness || 3)
  }));
  nodesDS.clear();
  edgesDS.clear();
  nodesDS.add(nodeItems);
  edgesDS.add(edgeItems);
  el.emptyState.classList.toggle('hidden', people.length > 0);
}

function refreshNode(personId) {
  if (!nodesDS.get(personId)) return;
  nodesDS.update({ id: personId, size: nodeSize(personId), color: nodeColorFor(personId) });
}

function refreshEdge(relationId) {
  const r = relations.find(x => x.id === relationId);
  if (!r || !edgesDS.get(relationId)) return;
  edgesDS.update({ id: relationId, width: edgeWidthFor(r.closeness || 3) });
}

// ---------- Load initial data ----------
async function loadAll() {
  const data = await api('/api/data');
  people = data.people;
  relations = data.relations;
  rebuildGraph();
}

// ---------- Person panel ----------
function personById(id) { return people.find(p => p.id === id); }

function closePanels() {
  el.personPanel.classList.remove('open');
  el.relPanel.classList.remove('open');
  activePersonId = null;
  activeRelationId = null;
}

function openPersonPanel(personId, isNew = false) {
  el.relPanel.classList.remove('open');
  activePersonId = personId;
  personPanelMode = isNew ? 'new' : 'edit';

  const p = personById(personId) || { name: '', notes: '' };
  el.pName.textContent = isNew ? 'Orang baru' : p.name;
  el.pMeta.textContent = isNew ? 'Belum disimpan' : `${connectionsCount(personId)} koneksi`;
  el.pNameInput.value = p.name || '';
  el.pNotesInput.value = p.notes || '';
  el.pDelete.style.display = isNew ? 'none' : 'inline-block';

  renderRelList(personId, isNew);
  renderAddRelSelect(personId);
  el.addRelCloseness.value = 3;
  el.addRelClosenessVal.textContent = 3;
  el.addRelNewName.value = '';

  el.personPanel.classList.add('open');
  if (!isNew) network.focus(personId, { scale: 1.1, animation: { duration: 400 } });
}

function renderRelList(personId, isNew) {
  el.relList.innerHTML = '';
  if (isNew) {
    el.relList.innerHTML = '<div class="empty-note">Simpan orang ini dulu sebelum menghubungkan.</div>';
    return;
  }
  const myRels = relations.filter(r => r.from === personId || r.to === personId);
  if (myRels.length === 0) {
    el.relList.innerHTML = '<div class="empty-note">Belum ada yang terhubung.</div>';
    return;
  }
  myRels.forEach(r => {
    const otherId = r.from === personId ? r.to : r.from;
    const other = personById(otherId);
    if (!other) return;
    const item = document.createElement('div');
    item.className = 'rel-item';
    const dots = [1, 2, 3, 4, 5].map(i => `<div class="dot ${i <= (r.closeness || 3) ? 'filled' : ''}"></div>`).join('');
    item.innerHTML = `<span>${escapeHtml(other.name)}</span><div class="dots">${dots}</div>`;
    item.addEventListener('click', () => openRelationPanel(r.id));
    el.relList.appendChild(item);
  });
}

function renderAddRelSelect(personId) {
  el.addRelSelect.innerHTML = '<option value="">— pilih orang yang sudah ada —</option>';
  people.filter(p => p.id !== personId).forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name;
    el.addRelSelect.appendChild(opt);
  });
}

el.pSave.addEventListener('click', async () => {
  const name = el.pNameInput.value.trim();
  const notes = el.pNotesInput.value;
  if (!name) { toast('Nama wajib diisi'); return; }
  try {
    if (personPanelMode === 'new') {
      const person = await api('/api/people', { method: 'POST', body: JSON.stringify({ name, notes }) });
      people.push(person);
      rebuildGraph();
      openPersonPanel(person.id, false);
      toast('Orang baru ditambahkan');
    } else {
      const person = await api(`/api/people/${activePersonId}`, { method: 'PUT', body: JSON.stringify({ name, notes }) });
      const idx = people.findIndex(p => p.id === activePersonId);
      people[idx] = person;
      nodesDS.update({ id: person.id, label: person.name, title: person.notes || person.name });
      el.pName.textContent = person.name;
      toast('Tersimpan');
    }
  } catch (e) { toast(e.message); }
});

el.pDelete.addEventListener('click', async () => {
  if (!activePersonId) return;
  if (!confirm('Hapus orang ini beserta semua relasinya?')) return;
  try {
    await api(`/api/people/${activePersonId}`, { method: 'DELETE' });
    people = people.filter(p => p.id !== activePersonId);
    relations = relations.filter(r => r.from !== activePersonId && r.to !== activePersonId);
    rebuildGraph();
    closePanels();
    toast('Orang dihapus');
  } catch (e) { toast(e.message); }
});

el.addRelCloseness.addEventListener('input', () => {
  el.addRelClosenessVal.textContent = el.addRelCloseness.value;
});

el.pAddRel.addEventListener('click', async () => {
  if (!activePersonId) return;
  const closeness = parseInt(el.addRelCloseness.value, 10);
  const newName = el.addRelNewName.value.trim();
  const selectedId = el.addRelSelect.value;

  try {
    let targetId = selectedId;
    if (!targetId && newName) {
      const person = await api('/api/people', { method: 'POST', body: JSON.stringify({ name: newName, notes: '' }) });
      people.push(person);
      targetId = person.id;
    }
    if (!targetId) { toast('Pilih atau ketik nama orang dulu'); return; }

    const relation = await api('/api/relations', {
      method: 'POST',
      body: JSON.stringify({ from: activePersonId, to: targetId, closeness })
    });
    if (!relations.find(r => r.id === relation.id)) relations.push(relation);
    rebuildGraph();
    openPersonPanel(activePersonId, false);
    toast('Terhubung');
  } catch (e) { toast(e.message); }
});

// ---------- Relation panel ----------
function openRelationPanel(relationId) {
  el.personPanel.classList.remove('open');
  activeRelationId = relationId;
  const r = relations.find(x => x.id === relationId);
  if (!r) return;
  const a = personById(r.from), b = personById(r.to);
  el.rTitle.textContent = `${a ? a.name : '?'} & ${b ? b.name : '?'}`;
  el.rMeta.textContent = `${r.interactions.length} interaksi tercatat`;
  el.rCloseness.value = r.closeness || 3;
  el.rClosenessVal.textContent = r.closeness || 3;
  el.rInteractionNote.value = '';
  renderInteractionList(r);
  el.relPanel.classList.add('open');
}

function renderInteractionList(r) {
  el.interactionList.innerHTML = '';
  if (!r.interactions || r.interactions.length === 0) {
    el.interactionList.innerHTML = '<div class="empty-note">Belum ada interaksi tercatat.</div>';
    return;
  }
  r.interactions.forEach(i => {
    const item = document.createElement('div');
    item.className = 'interaction-item';
    const date = new Date(i.date).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
    item.innerHTML = `<span class="idel" data-id="${i.id}">hapus</span><div class="idate">${date}</div><div>${escapeHtml(i.note) || '<span class="empty-note">(tanpa catatan)</span>'}</div>`;
    item.querySelector('.idel').addEventListener('click', () => deleteInteraction(r.id, i.id));
    el.interactionList.appendChild(item);
  });
}

el.rCloseness.addEventListener('input', () => {
  el.rClosenessVal.textContent = el.rCloseness.value;
});

el.rCloseness.addEventListener('change', async () => {
  if (!activeRelationId) return;
  const closeness = parseInt(el.rCloseness.value, 10);
  try {
    const relation = await api(`/api/relations/${activeRelationId}`, { method: 'PUT', body: JSON.stringify({ closeness }) });
    const idx = relations.findIndex(r => r.id === activeRelationId);
    relations[idx] = relation;
    refreshEdge(activeRelationId);
  } catch (e) { toast(e.message); }
});

el.rDelete.addEventListener('click', async () => {
  if (!activeRelationId) return;
  if (!confirm('Putuskan relasi ini?')) return;
  try {
    await api(`/api/relations/${activeRelationId}`, { method: 'DELETE' });
    const r = relations.find(x => x.id === activeRelationId);
    relations = relations.filter(x => x.id !== activeRelationId);
    if (r) { refreshNode(r.from); refreshNode(r.to); }
    edgesDS.remove(activeRelationId);
    closePanels();
    toast('Relasi diputus');
  } catch (e) { toast(e.message); }
});

el.rAddInteraction.addEventListener('click', async () => {
  if (!activeRelationId) return;
  const note = el.rInteractionNote.value.trim();
  try {
    const relation = await api(`/api/relations/${activeRelationId}/interactions`, { method: 'POST', body: JSON.stringify({ note }) });
    const idx = relations.findIndex(r => r.id === activeRelationId);
    relations[idx] = relation;
    el.rInteractionNote.value = '';
    el.rMeta.textContent = `${relation.interactions.length} interaksi tercatat`;
    renderInteractionList(relation);
    toast('Interaksi dicatat');
  } catch (e) { toast(e.message); }
});

async function deleteInteraction(relId, intId) {
  try {
    const relation = await api(`/api/relations/${relId}/interactions/${intId}`, { method: 'DELETE' });
    const idx = relations.findIndex(r => r.id === relId);
    relations[idx] = relation;
    el.rMeta.textContent = `${relation.interactions.length} interaksi tercatat`;
    renderInteractionList(relation);
  } catch (e) { toast(e.message); }
}

// ---------- Add new person ----------
el.btnAddPerson.addEventListener('click', () => {
  el.relPanel.classList.remove('open');
  activePersonId = null;
  personPanelMode = 'new';
  el.pName.textContent = 'Orang baru';
  el.pMeta.textContent = 'Belum disimpan';
  el.pNameInput.value = '';
  el.pNotesInput.value = '';
  el.pDelete.style.display = 'none';
  el.relList.innerHTML = '<div class="empty-note">Simpan orang ini dulu sebelum menghubungkan.</div>';
  el.personPanel.classList.add('open');
  el.pNameInput.focus();
});

// ---------- Panel close buttons ----------
document.querySelectorAll('[data-close]').forEach(btn => {
  btn.addEventListener('click', closePanels);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closePanels();
});

// ---------- Search ----------
el.search.addEventListener('input', () => {
  const q = el.search.value.trim().toLowerCase();
  if (!q) { el.searchResults.classList.remove('show'); return; }
  const matches = people.filter(p => p.name.toLowerCase().includes(q)).slice(0, 8);
  if (matches.length === 0) {
    el.searchResults.innerHTML = '<div class="search-item">Tidak ditemukan</div>';
    el.searchResults.classList.add('show');
    return;
  }
  el.searchResults.innerHTML = '';
  matches.forEach(p => {
    const item = document.createElement('div');
    item.className = 'search-item';
    item.innerHTML = `${escapeHtml(p.name)}<small>${connectionsCount(p.id)} koneksi</small>`;
    item.addEventListener('click', () => {
      el.searchResults.classList.remove('show');
      el.search.value = '';
      openPersonPanel(p.id, false);
    });
    el.searchResults.appendChild(item);
  });
  el.searchResults.classList.add('show');
});
document.addEventListener('click', e => {
  if (!el.search.contains(e.target) && !el.searchResults.contains(e.target)) {
    el.searchResults.classList.remove('show');
  }
});

// ---------- Utils ----------
function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------- Boot ----------
initGraph();
loadAll().catch(e => toast('Gagal memuat data: ' + e.message));
