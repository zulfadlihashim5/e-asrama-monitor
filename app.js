// ==========================================
// 1. DAFTAR SERVICE WORKER & PWA INSTALL (SEMBUNYI BILA SUDAH DIPASANG)
// ==========================================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      reg.update();
    }).catch(() => {});
  });
}

function isAppInstalledOnPhone() {
  const isStandaloneDisplay = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
  const isIosStandalone = window.navigator.standalone === true;
  const isMarkedInstalled = localStorage.getItem('easrama_pwa_installed') === 'true';
  return Boolean(isStandaloneDisplay || isIosStandalone || isMarkedInstalled);
}

function updateInstallButtonVisibility() {
  const btn = document.getElementById('btn-install-app');
  if (!btn) return;
  if (isAppInstalledOnPhone()) {
    btn.classList.add('hidden');
  } else {
    btn.classList.remove('hidden');
  }
}

let deferredPrompt;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  updateInstallButtonVisibility();
});

window.addEventListener('appinstalled', () => {
  localStorage.setItem('easrama_pwa_installed', 'true');
  deferredPrompt = null;
  updateInstallButtonVisibility();
  showToast("Aplikasi berjaya dipasang ke telefon anda!");
});

function triggerInstall() {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then((choice) => {
      if (choice && choice.outcome === 'accepted') {
        localStorage.setItem('easrama_pwa_installed', 'true');
        updateInstallButtonVisibility();
      }
      deferredPrompt = null;
    });
  } else {
    openModal(`
      <div class="text-center space-y-3">
        <div class="w-12 h-12 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center mx-auto">
          <i data-lucide="smartphone" class="w-6 h-6"></i>
        </div>
        <h3 class="text-base font-extrabold text-blue-950">Pasang Aplikasi ke Telefon</h3>
        <p class="text-xs text-slate-600 leading-relaxed">
          Untuk paparan skrin penuh seperti aplikasi sebenar:<br><br>
          <strong>Android (Chrome):</strong> Tekan ikon 3 titik (⋮) di penjuru atas kanan dan pilih <strong>"Add to Home screen" / "Install app"</strong>.<br><br>
          <strong>iPhone (Safari):</strong> Tekan ikon <strong>Share</strong> di bawah dan pilih <strong>"Add to Home Screen"</strong>.
        </p>
        <div class="space-y-2 pt-1">
          <button onclick="markAsInstalledManual()" class="w-full py-2.5 bg-blue-600 text-white rounded-xl text-xs font-extrabold">Saya Sudah Pasang (Sembunyikan Butang)</button>
          <button onclick="closeModal()" class="w-full py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold">Tutup</button>
        </div>
      </div>
    `);
  }
}

function markAsInstalledManual() {
  localStorage.setItem('easrama_pwa_installed', 'true');
  updateInstallButtonVisibility();
  closeModal();
}

// ==========================================
// 2. KONFIGURASI GOOGLE APPS SCRIPT API TERKINI
// ==========================================
const API_URL = "https://script.google.com/macros/s/AKfycbxF-MG_CvYMu0ma41e40zi3trb2o7GXmKP3U8WNu4R977g6LKg-IFFDXb8m6g0rNCa2Dw/exec";
const DEFAULT_SYSTEM_TITLE = "SISTEM KEHADIRAN KOLEJ KEDIAMAN KOLEJ VOKASIONAL KERIAN";

let state = {
  currentTab: 'home',
  branding: JSON.parse(localStorage.getItem('easrama_branding')) || {
    title: DEFAULT_SYSTEM_TITLE,
    logoBase64: ''
  },
  pendingLogoBase64: null,
  studentData: JSON.parse(sessionStorage.getItem('easrama_student_data')) || null,
  guardianChildData: JSON.parse(localStorage.getItem('easrama_guardian_data')) || null,
  analitikStartDate: '',
  analitikEndDate: '',
  guardianDateFilter: '',
  adminPass: sessionStorage.getItem('easrama_admin_pass') || null,
  adminLeaves: [],
  html5QrScanner: null,
  isLoading: false
};

function applyBrandingToHeader() {
  const titleEl = document.getElementById('system-main-title');
  const logoBox = document.getElementById('system-logo-box');
  if (titleEl) {
    titleEl.textContent = state.branding.title || DEFAULT_SYSTEM_TITLE;
    document.title = state.branding.title || DEFAULT_SYSTEM_TITLE;
  }
  if (logoBox) {
    if (state.branding.logoBase64) {
      logoBox.className = "w-14 h-14 rounded-2xl bg-white flex items-center justify-center shadow-sm shrink-0 overflow-hidden border border-blue-200 p-1";
      logoBox.innerHTML = `<img src="${state.branding.logoBase64}" alt="Logo" class="w-full h-full object-contain" />`;
    } else {
      logoBox.className = "w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center text-white shadow-md shrink-0 overflow-hidden border border-blue-200";
      logoBox.innerHTML = `<i data-lucide="school" class="w-7 h-7"></i>`;
      lucide.createIcons();
    }
  }
}

async function fetchRemoteBranding() {
  try {
    const res = await callApi({ action: 'getBranding' });
    if (res && res.status === 'success') {
      state.branding = {
        title: res.title || DEFAULT_SYSTEM_TITLE,
        logoBase64: res.logoBase64 || ''
      };
      localStorage.setItem('easrama_branding', JSON.stringify(state.branding));
      applyBrandingToHeader();
    }
  } catch (e) {}
}

function showToast(msg) {
  const t = document.getElementById('toast');
  document.getElementById('toast-msg').textContent = msg;
  t.classList.remove('hidden');
  setTimeout(() => t.classList.add('hidden'), 3500);
}

function openModal(html) {
  const overlay = document.getElementById('modal-overlay');
  const box = document.getElementById('modal-box');
  box.innerHTML = html;
  overlay.classList.remove('hidden');
  overlay.classList.add('flex');
  lucide.createIcons();
}

function closeModal() {
  if (state.html5QrScanner) {
    state.html5QrScanner.stop().catch(() => {});
    state.html5QrScanner = null;
  }
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.add('hidden');
  overlay.classList.remove('flex');
}

async function callApi(payload) {
  state.isLoading = true;
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    const data = await response.json();
    return data;
  } catch (err) {
    return { status: 'error', message: 'Ralat rangkaian. Pastikan sambungan internet aktif.' };
  } finally {
    state.isLoading = false;
  }
}

// ==========================================
// 3. ANALITIK & KOMPONEN PAPARAN KEHADIRAN PAGI + MALAM
// ==========================================
function hasMissedAttendance(attendanceList) {
  if (!attendanceList || attendanceList.length === 0) return true;
  return attendanceList.some(r =>
    (r.pagi || "").toUpperCase().includes('TIDAK HADIR') ||
    (r.pagi || "").toUpperCase().includes('GAGAL') ||
    (r.malam || "").toUpperCase().includes('TIDAK HADIR') ||
    (r.malam || "").toUpperCase().includes('GAGAL') ||
    (r.status !== 'ADA' && r.status !== 'LENGKAP')
  );
}

function getAttendanceRate(attendanceList) {
  if (!attendanceList || attendanceList.length === 0) return 0;
  let totalSlots = attendanceList.length * 2;
  let attended = 0;
  attendanceList.forEach(r => {
    const p = (r.pagi || "").toUpperCase();
    const m = (r.malam || "").toUpperCase();
    if (!p.includes('TIDAK HADIR') && !p.includes('GAGAL')) attended++;
    if (!m.includes('TIDAK HADIR') && !m.includes('GAGAL')) attended++;
  });
  return Math.round((attended / totalSlots) * 100);
}

function formatProfileValue(val) {
  if (!val || val === "MAKLUMAT TIDAK LENGKAP") {
    return `<span class="text-[10px] font-extrabold bg-amber-100 text-amber-800 px-2 py-0.5 rounded">MAKLUMAT TIDAK LENGKAP</span>`;
  }
  return `<span class="text-xs font-bold text-slate-800">${val}</span>`;
}

// Dapatkan Nama Hari dalam Bahasa Melayu (ISNIN - AHAD)
function getMalayDayName(isoDate, displayDate) {
  const hariList = ["AHAD", "ISNIN", "SELASA", "RABU", "KHAMIS", "JUMAAT", "SABTU"];
  if (isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    const [y, m, d] = isoDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    if (!isNaN(dt.getTime())) return hariList[dt.getDay()];
  }
  if (displayDate && /^\d{2}\/\d{2}\/\d{4}$/.test(displayDate)) {
    const [d, m, y] = displayDate.split('/').map(Number);
    const dt = new Date(y, m - 1, d);
    if (!isNaN(dt.getTime())) return hariList[dt.getDay()];
  }
  return "";
}

// Kad Bersepadu Kehadiran Pagi (sKEHADIRAN) & Kehadiran Malam (SURAU MAGHRIB)
function renderCombinedAttendanceCardHtml(r) {
  const isAda = r.overallStatus === 'ADA' || (r.pagiHadir && r.malamHadir);
  const hariName = getMalayDayName(r.isoDate, r.displayDate);
  const tarikhDenganHari = hariName ? `${r.displayDate} (${hariName})` : r.displayDate;

  return `
    <div class="p-3.5 rounded-2xl bg-blue-50/50 border ${isAda ? 'border-blue-200' : 'border-slate-200/80'} space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="text-xs font-extrabold text-blue-950">${tarikhDenganHari}</span>
        </div>
        <span class="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
          isAda ? 'bg-blue-600 text-white shadow-xs' : 'bg-rose-100 text-rose-700'
        }">
          ${isAda ? 'ADA' : 'TIDAK LENGKAP'}
        </span>
      </div>

      <div class="grid grid-cols-2 gap-2 text-[11px]">
        <!-- Kehadiran Pagi (sKEHADIRAN) -->
        <div class="bg-white p-2.5 rounded-xl border ${r.pagiHadir ? 'border-blue-200' : 'border-rose-200/80'} space-y-1">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-bold text-slate-400">KEHADIRAN PAGI</span>
            ${r.pagiHadir ? `<span class="text-[9px] font-extrabold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">${r.pagiTime.slice(0, 5)}</span>` : ''}
          </div>
          ${r.pagiHadir ? `
            <p class="font-extrabold text-blue-700 leading-tight">${r.pagiStatus}</p>
            ${r.pagiProgram && r.pagiProgram !== '-' ? `<p class="text-[9px] text-slate-500 truncate">${r.pagiProgram}</p>` : ''}
          ` : `
            <p class="font-extrabold text-rose-600">TIDAK HADIR</p>
          `}
        </div>

        <!-- Kehadiran Malam (SURAU MAGHRIB) -->
        <div class="bg-white p-2.5 rounded-xl border ${r.malamHadir ? 'border-blue-200' : 'border-rose-200/80'} space-y-1">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-bold text-slate-400">KEHADIRAN MALAM</span>
            ${r.malamHadir ? `<span class="text-[9px] font-extrabold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">${r.malamTime.slice(0, 5)}</span>` : ''}
          </div>
          ${r.malamHadir ? `
            <p class="font-extrabold text-blue-700 leading-tight">${r.malamStatus}</p>
            ${r.malamLokasi && r.malamLokasi !== '-' ? `<p class="text-[9px] text-slate-500 truncate">${r.malamLokasi}</p>` : ''}
          ` : `
            <p class="font-extrabold text-rose-600">TIDAK HADIR</p>
          `}
        </div>
      </div>
    </div>
  `;
}

// Komponen Penapis Tarikh Tunggal untuk Portal Penjaga
function renderGuardianAttendanceSectionHtml(rawRecords, selectedDate) {
  const records = Array.isArray(rawRecords) ? rawRecords : [];
  const filtered = selectedDate
    ? records.filter(r => r.isoDate === selectedDate)
    : records;

  return `
    <div class="ios-card p-4 space-y-3 border border-blue-100">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="text-base font-extrabold text-blue-950">Kehadiran Pagi & Malam</h3>
          <p class="text-[10px] text-slate-400">Susunan tarikh terkini di atas • Jumlah: ${filtered.length} hari</p>
        </div>
        <span class="text-[10px] font-extrabold bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full">
          ${selectedDate ? selectedDate : 'Semua Tarikh'}
        </span>
      </div>

      <div class="flex items-center gap-2 bg-blue-50/60 p-2.5 rounded-2xl border border-blue-100">
        <div class="flex items-center gap-1.5 text-blue-700 pl-1 shrink-0">
          <i data-lucide="calendar" class="w-4 h-4 text-blue-600"></i>
          <span class="text-[11px] font-bold">Tarikh:</span>
        </div>
        <input
          type="date"
          value="${selectedDate}"
          onchange="setGuardianDateFilter(this.value)"
          class="flex-1 bg-white px-2.5 py-1.5 rounded-xl border border-blue-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600"
        />
        ${selectedDate ? `
          <button onclick="setGuardianDateFilter('')" class="bg-blue-700 text-white text-[11px] font-bold px-3 py-1.5 rounded-xl shrink-0">
            Semua
          </button>
        ` : ''}
      </div>

      <div class="space-y-2.5 max-h-[440px] overflow-y-auto pr-0.5">
        ${filtered.length === 0 ? `
          <div class="text-center py-6 space-y-1">
            <p class="text-xs font-bold text-slate-500">Tiada rekod kehadiran dijumpai${selectedDate ? ' pada tarikh ' + selectedDate : ''}.</p>
            <p class="text-[10px] text-slate-400">Pastikan penghantaran kehadiran dibuat menggunakan ID DELIMa rasmi.</p>
          </div>
        ` : filtered.map(r => renderCombinedAttendanceCardHtml(r)).join('')}
      </div>
    </div>
  `;
}

function setGuardianDateFilter(val) {
  state.guardianDateFilter = val;
  renderCurrentTab();
}

function setAnalitikStartDate(val) {
  state.analitikStartDate = val;
  renderCurrentTab();
}

function setAnalitikEndDate(val) {
  state.analitikEndDate = val;
  renderCurrentTab();
}

function resetAnalitikDateFilter() {
  state.analitikStartDate = '';
  state.analitikEndDate = '';
  renderCurrentTab();
}

// ==========================================
// 4. NAVIGASI & PAPARAN UTAMA (CONCEPT 2: ERGONOMIC ELEVATED DOCK)
// ==========================================
function switchTab(tab) {
  state.currentTab = tab;

  // Kemas kini gaya Kad Glassmorphism + Titik Emas Penunjuk Aktif (Concept 2)
  ['pelajar', 'penjaga', 'analitik', 'admin'].forEach(t => {
    const btn = document.getElementById(`nav-${t}`);
    if (!btn) return;
    const dot = btn.querySelector('.nav-dot');

    if (t === tab) {
      btn.className = "nav-btn flex flex-col items-center justify-center py-2 px-1 rounded-2xl bg-white/18 backdrop-blur-md border border-white/40 text-white shadow-[0_4px_15px_rgba(56,189,248,0.35)] scale-105 transition-all duration-200";
      if (dot) dot.classList.remove('opacity-0');
    } else {
      btn.className = "nav-btn flex flex-col items-center justify-center py-2 px-1 rounded-2xl border border-transparent text-white/80 hover:text-white transition-all duration-200";
      if (dot) dot.classList.add('opacity-0');
    }
  });

  // Butang HOME Terapung di Lengkungan Ergonomik Tengah
  const homeCircle = document.getElementById('nav-home-circle');
  const homeLabel = document.getElementById('nav-home-label');
  if (homeCircle) {
    if (tab === 'home') {
      homeCircle.className = "w-15 h-15 rounded-full bg-gradient-to-b from-sky-300 via-blue-500 to-indigo-700 text-white flex items-center justify-center shadow-[0_8px_25px_rgba(56,189,248,0.75)] border-[3.5px] border-white ring-4 ring-sky-300/50 scale-105 transition-all duration-200";
      if (homeLabel) homeLabel.className = "text-[10px] font-extrabold text-amber-300 tracking-wider uppercase";
    } else {
      homeCircle.className = "w-15 h-15 rounded-full bg-gradient-to-b from-sky-400 via-blue-600 to-indigo-800 text-white flex items-center justify-center shadow-[0_8px_20px_rgba(30,64,175,0.5)] border-[3.5px] border-white ring-4 ring-blue-400/30 transition-all duration-200";
      if (homeLabel) homeLabel.className = "text-[10px] font-extrabold text-white/90 tracking-wider uppercase";
    }
  }

  const badges = {
    home: 'Laman Utama',
    pelajar: 'Portal Pelajar',
    penjaga: 'Portal Penjaga',
    analitik: 'Rekod Harian',
    admin: 'Warden / Admin'
  };
  document.getElementById('header-role-badge').textContent = badges[tab] || 'e-Asrama';
  renderCurrentTab();
}

function renderCurrentTab() {
  const main = document.getElementById('main-content');
  if (state.currentTab === 'home') renderHome(main);
  else if (state.currentTab === 'pelajar') renderPelajar(main);
  else if (state.currentTab === 'penjaga') renderPenjaga(main);
  else if (state.currentTab === 'analitik') renderAnalitik(main);
  else if (state.currentTab === 'admin') renderAdmin(main);
  lucide.createIcons();
}

function renderHome(container) {
  container.innerHTML = `
    <div class="rounded-3xl bg-gradient-to-br from-blue-700 via-blue-800 to-blue-950 p-5 text-white shadow-lg relative overflow-hidden">
      <div class="relative z-10">
        <span class="text-[10px] font-extrabold uppercase tracking-widest bg-white/15 border border-white/30 text-white px-2.5 py-1 rounded-full">
          SAMBUNGAN LIVE • eHADIR & SURAU MAGHRIB
        </span>
        <h2 class="text-base font-extrabold mt-2.5 leading-snug">Pemantauan Kehadiran & Balik Kampung</h2>
        <p class="text-xs text-blue-100 mt-1 leading-relaxed">
          Penghantaran kehadiran wajib setiap hari bagi sesi <strong>Pagi (eHADIR)</strong> & <strong>Malam (Surau Maghrib)</strong> melalui AppSheet ID DELIMa.
        </p>
        <div class="flex gap-2 mt-4">
          <button onclick="switchTab('pelajar')" class="bg-white text-blue-800 text-xs font-extrabold px-4 py-2.5 rounded-xl shadow active:scale-95 transition">
            Log Masuk Pelajar
          </button>
          <button onclick="switchTab('penjaga')" class="bg-blue-500/80 border border-white/40 text-white text-xs font-bold px-4 py-2.5 rounded-xl active:scale-95 transition">
            Imbas QR Penjaga
          </button>
        </div>
      </div>
      <i data-lucide="shield-check" class="w-32 h-32 text-white/10 absolute -right-4 -bottom-4"></i>
    </div>

    <div class="ios-card p-4 flex items-center gap-3 bg-white border border-blue-100">
      <div class="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0">
        <i data-lucide="lock" class="w-5 h-5"></i>
      </div>
      <div>
        <h3 class="text-xs font-extrabold text-blue-950">Perlindungan Data & Saringan Pelayan Aktif</h3>
        <p class="text-[11px] text-slate-600 mt-0.5 leading-snug">
          Semua kata laluan disulitkan (SHA-256) dan rekod hanya dipaparkan kepada pemilik ID DELIMa serta penjaga yang sah.
        </p>
      </div>
    </div>

    <div class="ios-card p-4 space-y-2 border border-blue-100">
      <h3 class="text-base font-extrabold text-blue-950">Pilih Peranan Pengguna</h3>
      <div class="divide-y divide-blue-50">
        <div onclick="switchTab('pelajar')" class="py-3 flex items-center justify-between cursor-pointer active:bg-blue-50/60 rounded-xl px-1">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center">
              <i data-lucide="graduation-cap" class="w-5 h-5"></i>
            </div>
            <div>
              <p class="text-xs font-extrabold text-blue-950">Pelajar Asrama</p>
              <p class="text-[11px] text-slate-500">Semak profil, jana QR & status pulang</p>
            </div>
          </div>
          <span class="text-xs font-bold bg-blue-600 text-white px-3 py-1.5 rounded-full">Masuk</span>
        </div>

        <div onclick="switchTab('penjaga')" class="py-3 flex items-center justify-between cursor-pointer active:bg-blue-50/60 rounded-xl px-1">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center">
              <i data-lucide="qr-code" class="w-5 h-5"></i>
            </div>
            <div>
              <p class="text-xs font-extrabold text-blue-950">
