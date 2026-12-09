// ============================================================
// MODUL BERASINGAN: ANTARAMUKA SEKATAN DISIPLIN (sDISIPLIN)
// Fail: disiplin.js
// ============================================================

state.disiplinRecords = JSON.parse(sessionStorage.getItem('easrama_disiplin_records')) || [];
state.disiplinStudents = JSON.parse(sessionStorage.getItem('easrama_disiplin_students')) || [];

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

function renderAdminDisiplinSectionHtml() {
  const records = Array.isArray(state.disiplinRecords) ? state.disiplinRecords : [];
  const students = Array.isArray(state.disiplinStudents) ? state.disiplinStudents : [];
  const blockedCount = records.filter(r => String(r.status || "").toUpperCase() === "DISEKAT").length;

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
        <div>
          <label class="text-[10px] font-bold text-slate-600 block mb-1">Pilih Pelajar Berdaftar (sPENDAFTARAN)</label>
          <select id="disp-student-select" onchange="onDisiplinStudentSelectChange(this.value)" class="w-full bg-white px-2.5 py-2 rounded-xl border border-blue-200 text-xs font-bold text-blue-950 focus:outline-none focus:border-blue-600">
            <option value="">-- Pilih Pelajar atau Taip ID DELIMa di bawah --</option>
            ${students.map(s => `
              <option value="${s.email}" data-nama="${s.nama.replace(/"/g, '&quot;')}" data-dorm="${s.dorm.replace(/"/g, '&quot;')}" data-kelas="${s.kelas.replace(/"/g, '&quot;')}">
                ${s.nama} (${s.kelas} • ${s.dorm})
              </option>
            `).join('')}
          </select>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="text-[10px] font-bold text-slate-600 block mb-1">ID DELIMa Pelajar</label>
            <input id="disp-email-input" type="email" placeholder="m-xxxx@moe-dl.edu.my" class="w-full bg-white px-3 py-2 rounded-xl border border-blue-200 text-xs font-medium focus:outline-none focus:border-blue-600" />
          </div>
          <div>
            <label class="text-[10px] font-bold text-slate-600 block mb-1">Status Sekatan</label>
            <select id="disp-status-select" class="w-full bg-white px-2.5 py-2 rounded-xl border border-blue-200 text-xs font-extrabold text-blue-950 focus:outline-none focus:border-blue-600">
              <option value="DISEKAT">DISEKAT (Halang Balik Kampung)</option>
              <option value="DIBUKA">DIBUKA (Benarkan Balik Kampung)</option>
            </select>
          </div>
        </div>

        <input id="disp-nama-hidden" type="hidden" value="" />
        <input id="disp-dorm-hidden" type="hidden" value="" />
        <input id="disp-kelas-hidden" type="hidden" value="" />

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

function onDisiplinStudentSelectChange(emailVal) {
  const sel = document.getElementById('disp-student-select');
  const emailInput = document.getElementById('disp-email-input');
  const namaH = document.getElementById('disp-nama-hidden');
  const dormH = document.getElementById('disp-dorm-hidden');
  const kelasH = document.getElementById('disp-kelas-hidden');
  if (!sel || !emailInput) return;

  if (emailVal) {
    emailInput.value = emailVal;
    const opt = sel.options[sel.selectedIndex];
    if (namaH) namaH.value = opt ? (opt.getAttribute('data-nama') || '') : '';
    if (dormH) dormH.value = opt ? (opt.getAttribute('data-dorm') || '') : '';
    if (kelasH) kelasH.value = opt ? (opt.getAttribute('data-kelas') || '') : '';
  }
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
  const nama = (document.getElementById('disp-nama-hidden')?.value || '').trim();
  const dorm = (document.getElementById('disp-dorm-hidden')?.value || '').trim();
  const kelas = (document.getElementById('disp-kelas-hidden')?.value || '').trim();

  if (!email) {
    showToast("Sila pilih atau masukkan ID DELIMa pelajar.");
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
