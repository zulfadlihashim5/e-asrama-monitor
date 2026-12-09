// ============================================================
// MODUL BERASINGAN: ANTARAMUKA SEKATAN DISIPLIN (sDISIPLIN)
// Filter berangkai: 1) DORM -> 2) KELAS -> 3) NAMA
// ============================================================

state.disiplinRecords = JSON.parse(sessionStorage.getItem('easrama_disiplin_records')) || [];
state.disiplinStudents = JSON.parse(sessionStorage.getItem('easrama_disiplin_students')) || [];
state.dispFilterDorm = "";
state.dispFilterKelas = "";
state.dispSelectedEmail = "";
state.dispSelectedNama = "";

function getStudentDisiplinInfo(dataObj) {
  if (dataObj && dataObj.disiplin) {
    return {
      blocked: Boolean(dataObj.disiplin.blocked),
      status: dataObj.disiplin.status || (dataObj.disiplin.blocked ? 'DISEKAT' : 'TIADA REKOD'),
      catatan: dataObj.disiplin.catatan || '',
      tarikhKemaskini: dataObj.disiplin.tarikhKemaskini || ''
    };
  }
  return { blocked: false, status: 'TIADA REKOD', catatan: '', tarikhKemaskini: '' };
}

function getFilteredDisiplinStudents() {
  const list = Array.isArray(state.disiplinStudents) ? state.disiplinStudents : [];
  const dSel = state.dispFilterDorm || "";
  const kSel = state.dispFilterKelas || "";

  return list.filter(s => {
    if (dSel && (s.dorm || "-") !== dSel) return false;
    if (kSel && (s.kelas || "-") !== kSel) return false;
    return true;
  });
}

function getUniqueDormOptions() {
  const list = Array.isArray(state.disiplinStudents) ? state.disiplinStudents : [];
  const kSel = state.dispFilterKelas || "";
  const setD = new Set();
  list.forEach(s => {
    if (kSel && (s.kelas || "-") !== kSel) return;
    if (s.dorm && s.dorm !== "-") setD.add(s.dorm);
  });
  return Array.from(setD).sort((a, b) => a.localeCompare(b));
}

function getUniqueKelasOptions() {
  const list = Array.isArray(state.disiplinStudents) ? state.disiplinStudents : [];
  const dSel = state.dispFilterDorm || "";
  const setK = new Set();
  list.forEach(s => {
    if (dSel && (s.dorm || "-") !== dSel) return;
    if (s.kelas && s.kelas !== "-") setK.add(s.kelas);
  });
  return Array.from(setK).sort((a, b) => a.localeCompare(b));
}

function onDisiplinFilterChange(changedField, val) {
  const list = Array.isArray(state.disiplinStudents) ? state.disiplinStudents : [];

  if (changedField === 'DORM') {
    state.dispFilterDorm = val || "";
    // Jika kelas yang dipilih tidak wujud lagi dalam dorm baharu, reset kelas
    if (state.dispFilterDorm && state.dispFilterKelas) {
      const existsInDorm = list.some(s => (s.dorm || "-") === state.dispFilterDorm && (s.kelas || "-") === state.dispFilterKelas);
      if (!existsInDorm) state.dispFilterKelas = "";
    }
    state.dispSelectedEmail = "";
    state.dispSelectedNama = "";
  } else if (changedField === 'KELAS') {
    state.dispFilterKelas = val || "";
    // Jika dorm yang dipilih tidak wujud lagi dalam kelas baharu, reset dorm
    if (state.dispFilterKelas && state.dispFilterDorm) {
      const existsInKelas = list.some(s => (s.kelas || "-") === state.dispFilterKelas && (s.dorm || "-") === state.dispFilterDorm);
      if (!existsInKelas) state.dispFilterDorm = "";
    }
    state.dispSelectedEmail = "";
    state.dispSelectedNama = "";
  } else if (changedField === 'NAMA') {
    const chosenKey = val || "";
    if (!chosenKey) {
      state.dispSelectedEmail = "";
      state.dispSelectedNama = "";
    } else {
      const matched = list.find(s => `${s.email}__${s.kelas}__${s.dorm}` === chosenKey);
      if (matched) {
        state.dispSelectedEmail = matched.email;
        state.dispSelectedNama = matched.nama;
        state.dispFilterDorm = matched.dorm || "";
        state.dispFilterKelas = matched.kelas || "";
      }
    }
  }

  renderCurrentTab();

  // Pastikan ID DELIMa di kotak input turut selari dengan NAMA yang dipilih
  const emailInput = document.getElementById('disp-email-input');
  if (emailInput) {
    emailInput.value = state.dispSelectedEmail || "";
  }
}

function renderAdminDisiplinSectionHtml() {
  const records = Array.isArray(state.disiplinRecords) ? state.disiplinRecords : [];
  const blockedCount = records.filter(r => String(r.status || "").toUpperCase() === "DISEKAT").length;

  const dormOptions = getUniqueDormOptions();
  const kelasOptions = getUniqueKelasOptions();
  const namaCandidates = getFilteredDisiplinStudents();

  const currentNamaKey = state.dispSelectedEmail
    ? `${state.dispSelectedEmail}__${state.dispFilterKelas || "-"}__${state.dispFilterDorm || "-"}`
    : "";

  return `
    <div class="ios-card p-4 space-y-3 border border-blue-100">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <div class="w-8 h-8 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
            <i data-lucide="shield-alert" class="w-4 h-4"></i>
          </div>
          <div>
            <h3 class="text-base font-extrabold text-blue-950">Sekatan Balik Kampung (sDISIPLIN)</h3>
            <p class="text-[10px] text-slate-400">Sekat atau buka balik kampung pelajar bermasalah secara langsung</p>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <span class="text-[10px] font-extrabold bg-rose-100 text-rose-700 px-2.5 py-0.5 rounded-full">
            ${blockedCount} Disekat
          </span>
          <button onclick="loadAdminDisiplin()" class="text-[11px] font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg flex items-center gap-1">
            <i data-lucide="refresh-cw" class="w-3 h-3"></i>
          </button>
        </div>
      </div>

      <div class="space-y-2.5 bg-blue-50/50 p-3 rounded-2xl border border-blue-100">
        <!-- 1. DORM | 2. KELAS | 3. NAMA (Saling Berubah Automatik) -->
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="text-[10px] font-bold text-slate-600 block mb-1">1) DORM (Lajur P)</label>
            <select id="disp-filter-dorm" onchange="onDisiplinFilterChange('DORM', this.value)" class="w-full bg-white px-2.5 py-2 rounded-xl border border-blue-200 text-xs font-bold text-blue-950 focus:outline-none focus:border-blue-600">
              <option value="">Semua Dorm</option>
              ${dormOptions.map(d => `
                <option value="${d.replace(/"/g, '&quot;')}" ${state.dispFilterDorm === d ? 'selected' : ''}>${d}</option>
              `).join('')}
            </select>
          </div>

          <div>
            <label class="text-[10px] font-bold text-slate-600 block mb-1">2) KELAS (Lajur F)</label>
            <select id="disp-filter-kelas" onchange="onDisiplinFilterChange('KELAS', this.value)" class="w-full bg-white px-2.5 py-2 rounded-xl border border-blue-200 text-xs font-bold text-blue-950 focus:outline-none focus:border-blue-600">
              <option value="">Semua Kelas</option>
              ${kelasOptions.map(k => `
                <option value="${k.replace(/"/g, '&quot;')}" ${state.dispFilterKelas === k ? 'selected' : ''}>${k}</option>
              `).join('')}
            </select>
          </div>
        </div>

        <div>
          <label class="text-[10px] font-bold text-slate-600 block mb-1">3) NAMA PELAJAR (Lajur J • ${namaCandidates.length} calon)</label>
          <select id="disp-filter-nama" onchange="onDisiplinFilterChange('NAMA', this.value)" class="w-full bg-white px-2.5 py-2 rounded-xl border border-blue-200 text-xs font-bold text-blue-950 focus:outline-none focus:border-blue-600">
            <option value="">-- Pilih Nama Pelajar --</option>
            ${namaCandidates.map(s => {
              const itemKey = `${s.email}__${s.kelas}__${s.dorm}`;
              return `
                <option value="${itemKey.replace(/"/g, '&quot;')}" ${currentNamaKey === itemKey ? 'selected' : ''}>
                  ${s.nama} (${s.kelas} • ${s.dorm})
                </option>
              `;
            }).join('')}
          </select>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="text-[10px] font-bold text-slate-600 block mb-1">ID DELIMa Pelajar</label>
            <input id="disp-email-input" type="email" value="${state.dispSelectedEmail || ''}" placeholder="m-xxxx@moe-dl.edu.my" class="w-full bg-white px-3 py-2 rounded-xl border border-blue-200 text-xs font-medium focus:outline-none focus:border-blue-600" />
          </div>
          <div>
            <label class="text-[10px] font-bold text-slate-600 block mb-1">Status Sekatan</label>
            <select id="disp-status-select" class="w-full bg-white px-2.5 py-2 rounded-xl border border-blue-200 text-xs font-extrabold text-blue-950 focus:outline-none focus:border-blue-600">
              <option value="DISEKAT">DISEKAT (Halang Balik Kampung)</option>
              <option value="DIBUKA">DIBUKA (Benarkan Balik Kampung)</option>
            </select>
          </div>
        </div>

        <div>
          <label class="text-[10px] font-bold text-slate-600 block mb-1">Catatan / Kesalahan Disiplin</label>
          <textarea id="disp-catatan-input" rows="2" placeholder="Cth: Ponteng prep malam / Kes disiplin asrama" class="w-full bg-white px-3 py-2 rounded-xl border border-blue-200 text-xs text-slate-800 focus:outline-none focus:border-blue-600"></textarea>
        </div>

        <button id="btn-save-disiplin" onclick="saveAdminDisiplin()" class="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs rounded-xl shadow flex items-center justify-center gap-1.5 active:scale-98 transition">
          <i data-lucide="shield-ban" class="w-4 h-4"></i> Simpan Rekod Disiplin (sDISIPLIN)
        </button>
      </div>

      ${records.length === 0 ? `
        <p class="text-xs text-slate-400 text-center py-4">Tiada rekod sekatan disiplin dalam tab sDISIPLIN.</p>
      ` : `
        <div class="space-y-2.5 pt-1">
          ${records.map(r => {
            const isBlocked = String(r.status || "").toUpperCase() === "DISEKAT";
            return `
              <div class="p-3.5 rounded-2xl ${isBlocked ? 'bg-rose-50/60 border border-rose-200' : 'bg-blue-50/40 border border-blue-100'} space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[10px] font-extrabold text-blue-800">BIL #${r.bil} • ${r.kelas} • ${r.dorm}</span>
                  <span class="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                    isBlocked ? 'bg-rose-600 text-white' : 'bg-blue-600 text-white'
                  }">${r.status}</span>
                </div>
                <div>
                  <p class="text-xs font-extrabold text-blue-950">${r.nama}</p>
                  <p class="text-[11px] text-slate-500">${r.email}</p>
                </div>
                <div class="text-[11px] text-slate-700 bg-white p-2.5 rounded-xl border border-slate-100 space-y-0.5">
                  <p><strong>Catatan Disiplin:</strong> ${r.catatan}</p>
                  <p class="text-[10px] text-slate-400">Dikemaskini: ${r.tarikhKemaskini}</p>
                </div>
                <div class="grid grid-cols-3 gap-1.5 pt-1">
                  ${isBlocked ? `
                    <button onclick="toggleDisiplinRowStatus(${r.rowNumber}, 'DIBUKA')" class="col-span-2 py-2 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold rounded-xl active:scale-95 transition">
                      Buka Sekatan
                    </button>
                  ` : `
                    <button onclick="toggleDisiplinRowStatus(${r.rowNumber}, 'DISEKAT')" class="col-span-2 py-2 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold rounded-xl active:scale-95 transition">
                      Sekat Semula
                    </button>
                  `}
                  <button onclick="deleteDisiplinRow(${r.rowNumber})" class="py-2 bg-slate-100 hover:bg-rose-100 text-rose-600 text-[11px] font-bold rounded-xl active:scale-95 transition">
                    Padam
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}
    </div>
  `;
}

async function loadAdminDisiplin() {
  if (!state.adminPass) return;
  const res = await callApi({ action: 'adminGetDisiplin', adminPass: state.adminPass });
  if (res && res.status === 'success') {
    state.disiplinRecords = res.records || [];
    state.disiplinStudents = res.students || [];
    sessionStorage.setItem('easrama_disiplin_records', JSON.stringify(state.disiplinRecords));
    sessionStorage.setItem('easrama_disiplin_students', JSON.stringify(state.disiplinStudents));
    if (state.currentTab === 'admin' && state.adminSection === 'DISIPLIN') {
      renderCurrentTab();
    }
  }
}

async function saveAdminDisiplin() {
  const email = (document.getElementById('disp-email-input')?.value || '').trim().toLowerCase();
  const statusSekatan = (document.getElementById('disp-status-select')?.value || 'DISEKAT').trim().toUpperCase();
  const catatan = (document.getElementById('disp-catatan-input')?.value || '').trim();
  const dorm = (state.dispFilterDorm || document.getElementById('disp-filter-dorm')?.value || '').trim();
  const kelas = (state.dispFilterKelas || document.getElementById('disp-filter-kelas')?.value || '').trim();
  let nama = (state.dispSelectedNama || '').trim();

  if (!nama && email) {
    const found = (state.disiplinStudents || []).find(s => s.email === email);
    if (found) nama = found.nama;
  }

  if (!email) {
    showToast("Sila pilih pelajar atau masukkan ID DELIMa pelajar.");
    return;
  }
  if (!catatan) {
    showToast("Sila isi catatan / kesalahan disiplin pelajar.");
    return;
  }

  const btn = document.getElementById('btn-save-disiplin');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `${getSpinnerSvg("w-4 h-4 text-white")} <span>Menyimpan...</span>`;
  }

  const res = await callApi({
    action: 'adminSaveDisiplin',
    adminPass: state.adminPass,
    email,
    nama,
    dorm,
    kelas,
    catatan,
    statusSekatan
  });

  if (btn) {
    btn.disabled = false;
    btn.innerHTML = `<i data-lucide="shield-ban" class="w-4 h-4"></i> Simpan Rekod Disiplin (sDISIPLIN)`;
  }

  if (res && res.status === 'success') {
    state.disiplinRecords = res.records || [];
    sessionStorage.setItem('easrama_disiplin_records', JSON.stringify(state.disiplinRecords));
    renderCurrentTab();
    showToast(res.message || "Rekod disiplin disimpan.");
  } else {
    showToast(res?.message || "Gagal menyimpan rekod disiplin.");
  }
}

async function toggleDisiplinRowStatus(rowNumber, newStatus) {
  showToast("Mengemas kini status sekatan...");
  const res = await callApi({
    action: 'adminToggleDisiplinStatus',
    adminPass: state.adminPass,
    rowNumber,
    newStatus
  });
  if (res && res.status === 'success') {
    state.disiplinRecords = res.records || [];
    sessionStorage.setItem('easrama_disiplin_records', JSON.stringify(state.disiplinRecords));
    renderCurrentTab();
    showToast(res.message || "Status dikemas kini.");
  } else {
    showToast(res?.message || "Gagal mengemas kini status.");
  }
}

async function deleteDisiplinRow(rowNumber) {
  showToast("Memadam rekod disiplin...");
  const res = await callApi({
    action: 'adminDeleteDisiplin',
    adminPass: state.adminPass,
    rowNumber
  });
  if (res && res.status === 'success') {
    state.disiplinRecords = res.records || [];
    sessionStorage.setItem('easrama_disiplin_records', JSON.stringify(state.disiplinRecords));
    renderCurrentTab();
    showToast(res.message || "Rekod dipadam.");
  } else {
    showToast(res?.message || "Gagal memadam rekod.");
  }
}
