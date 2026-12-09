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
const MAX_ACTIVE_LEAVES = 2;

let state = {
  currentTab: 'home',
  branding: JSON.parse(localStorage.getItem('easrama_branding')) || {
    title: DEFAULT_SYSTEM_TITLE,
    logoBase64: '',
    requiredDays: 3,
    leaveEnabled: true
  },
  announcements: JSON.parse(localStorage.getItem('easrama_announcements')) || [],
  pendingLogoBase64: null,
  studentData: JSON.parse(sessionStorage.getItem('easrama_student_data')) || null,
  studentProfileExpanded: false,
  guardianChildData: JSON.parse(localStorage.getItem('easrama_guardian_data')) || null,
  guardianCheckingEligibility: false,
  analitikStartDate: '',
  analitikEndDate: '',
  adminPass: sessionStorage.getItem('easrama_admin_pass') || null,
  adminLeaves: JSON.parse(sessionStorage.getItem('easrama_admin_leaves')) || [],
  adminSection: 'LEAVES',
  adminLeaveFilter: 'PENDING',
  html5QrScanner: null,
  isLoading: false
};

const MALAY_MONTHS_SHORT = ["Jan", "Feb", "Mac", "Apr", "Mei", "Jun", "Jul", "Ogos", "Sep", "Okt", "Nov", "Dis"];

function getSpinnerSvg(sizeClass) {
  const s = sizeClass || "w-4 h-4";
  return `<svg class="${s} animate-spin inline-block shrink-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>`;
}

function getLoadingCardHtml(titleText, subText) {
  return `
    <div class="p-3.5 rounded-2xl bg-blue-50/90 border border-blue-200 space-y-2 animate-pulse">
      <div class="flex items-center gap-2.5 text-blue-800">
        ${getSpinnerSvg("w-4 h-4 text-blue-600")}
        <span class="text-xs font-extrabold">${titleText}</span>
      </div>
      <div class="w-full h-1.5 bg-blue-200/80 rounded-full overflow-hidden">
        <div class="h-full w-2/3 bg-blue-600 rounded-full animate-pulse"></div>
      </div>
      ${subText ? `<p class="text-[10px] text-blue-700">${subText}</p>` : ''}
    </div>
  `;
}

function formatMalayDateLabel(rawStr, isoFallback) {
  const iso = (isoFallback && /^\d{4}-\d{2}-\d{2}$/.test(isoFallback)) ? isoFallback : "";
  let timePart = "";
  if (rawStr) {
    const tMatch = String(rawStr).match(/(\d{1,2}:\d{2})/);
    if (tMatch) timePart = " " + tMatch[1];
  }
  if (iso) {
    const [y, m, d] = iso.split('-').map(Number);
    const mName = MALAY_MONTHS_SHORT[m - 1] || "";
    return `${d} ${mName} ${y}${timePart}`;
  }
  if (!rawStr) return "-";
  const s = String(rawStr).trim();
  if (/^\d{1,2}\s+[A-Za-z]{3,4}\s+\d{4}/.test(s)) return s;

  const dateOnly = s.split(' ')[0];
  const parts = dateOnly.split('/');
  if (parts.length === 3) {
    const p0 = parseInt(parts[0], 10);
    const p1 = parseInt(parts[1], 10);
    const p2 = parseInt(parts[2], 10);
    let day = p0, month = p1;
    if (p0 <= 12 && p1 > 12) {
      month = p0;
      day = p1;
    }
    const mName = MALAY_MONTHS_SHORT[month - 1] || "";
    if (mName) return `${day} ${mName} ${p2}${timePart}`;
  }
  return s;
}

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
        logoBase64: res.logoBase64 || '',
        requiredDays: res.requiredDays || 3,
        leaveEnabled: res.leaveEnabled !== undefined ? Boolean(res.leaveEnabled) : true
      };
      if (Array.isArray(res.announcements)) {
        state.announcements = res.announcements;
        localStorage.setItem('easrama_announcements', JSON.stringify(state.announcements));
      }
      localStorage.setItem('easrama_branding', JSON.stringify(state.branding));
      applyBrandingToHeader();
      renderCurrentTab();
    }
  } catch (e) {}
}

async function syncGuardianDataSilent() {
  if (!state.guardianChildData || !state.guardianChildData.profile || !state.guardianChildData.profile.email) return;
  try {
    const res = await callApi({ action: 'guardianAccess', email: state.guardianChildData.profile.email });
    state.guardianCheckingEligibility = false;
    if (res && res.status === 'success') {
      if (res.eligibility && res.eligibility.requiredDays) {
        state.branding.requiredDays = res.eligibility.requiredDays;
      }
      if (res.leaveEnabled !== undefined) {
        state.branding.leaveEnabled = Boolean(res.leaveEnabled);
      }
      if (Array.isArray(res.announcements)) {
        state.announcements = res.announcements;
        localStorage.setItem('easrama_announcements', JSON.stringify(state.announcements));
      }
      localStorage.setItem('easrama_branding', JSON.stringify(state.branding));

      state.guardianChildData = {
        profile: res.profile,
        attendance: res.attendance,
        rawAttendance: res.rawAttendance || [],
        eligibility: res.eligibility || null,
        disiplin: res.disiplin || null,
        leaves: res.leaves
      };
      localStorage.setItem('easrama_guardian_data', JSON.stringify(state.guardianChildData));
      if (state.currentTab === 'penjaga' || state.currentTab === 'home') renderCurrentTab();
    }
  } catch (e) {
    state.guardianCheckingEligibility = false;
  }
}

async function syncAdminLeavesSilent() {
  if (!state.adminPass) return;
  try {
    const res = await callApi({ action: 'adminGetLeaves', adminPass: state.adminPass });
    if (res && res.status === 'success') {
      state.adminLeaves = res.leaves || [];
      sessionStorage.setItem('easrama_admin_leaves', JSON.stringify(state.adminLeaves));
      if (res.requiredDays) state.branding.requiredDays = res.requiredDays;
      if (res.leaveEnabled !== undefined) state.branding.leaveEnabled = Boolean(res.leaveEnabled);
      if (Array.isArray(res.announcements)) {
        state.announcements = res.announcements;
        localStorage.setItem('easrama_announcements', JSON.stringify(state.announcements));
      }
      localStorage.setItem('easrama_branding', JSON.stringify(state.branding));
      if (state.currentTab === 'admin' || state.currentTab === 'home') renderCurrentTab();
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
// 3. ANALITIK & SEMAKAN N HARI BERTURUT-TURUT 'ADA'
// ==========================================
function evaluateConsecutiveAdaEligibility(dataObj) {
  const requiredDays = Number(
    (dataObj && dataObj.eligibility && dataObj.eligibility.requiredDays) ||
    state.branding.requiredDays ||
    3
  );

  const rawRecords = dataObj && Array.isArray(dataObj.rawAttendance) ? dataObj.rawAttendance : [];
  const summaryRecords = dataObj && Array.isArray(dataObj.attendance) ? dataObj.attendance : [];
  const sourceList = rawRecords.length > 0 ? rawRecords : summaryRecords;

  let consecutiveCount = 0;

  for (let i = 0; i < sourceList.length; i++) {
    const item = sourceList[i];
    const isAda =
      item.overallStatus === 'ADA' ||
      item.status === 'ADA' ||
      (item.pagiHadir && item.malamHadir);

    if (isAda) {
      consecutiveCount++;
    } else {
      break;
    }
  }

  return {
    eligible: consecutiveCount >= requiredDays,
    consecutiveDays: consecutiveCount,
    requiredDays: requiredDays
  };
}

function countActiveLeaves(leavesList) {
  if (!Array.isArray(leavesList)) return 0;
  return leavesList.filter(l => String(l.status || "").toUpperCase() !== "DITOLAK").length;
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
// 4. NAVIGASI & PAPARAN UTAMA
// ==========================================
function switchTab(tab) {
  state.currentTab = tab;

  ['pelajar', 'penjaga', 'analitik', 'admin'].forEach(t => {
    const btn = document.getElementById(`nav-${t}`);
    if (!btn) return;
    if (t === tab) {
      btn.className = "nav-btn flex flex-col items-center justify-center py-1.5 px-1 rounded-2xl bg-blue-50 text-blue-700 shadow-2xs transition-all duration-200";
    } else {
      btn.className = "nav-btn flex flex-col items-center justify-center py-1.5 px-1 rounded-2xl text-slate-400 hover:text-blue-600 transition-all duration-200";
    }
  });

  const homeCircle = document.getElementById('nav-home-circle');
  const homeLabel = document.getElementById('nav-home-label');
  if (homeCircle) {
    if (tab === 'home') {
      homeCircle.className = "w-14 h-14 rounded-full bg-gradient-to-b from-blue-500 to-blue-700 text-white flex items-center justify-center shadow-[0_8px_22px_rgba(29,78,216,0.48)] border-4 border-white ring-4 ring-blue-100 scale-105 transition-all duration-200";
      if (homeLabel) homeLabel.className = "text-[10px] font-extrabold text-blue-700 tracking-wide mt-1";
    } else {
      homeCircle.className = "w-14 h-14 rounded-full bg-gradient-to-b from-blue-600 to-blue-800 text-white flex items-center justify-center shadow-[0_6px_16px_rgba(29,78,216,0.32)] border-4 border-white ring-2 ring-blue-50 transition-all duration-200";
      if (homeLabel) homeLabel.className = "text-[10px] font-bold text-slate-500 tracking-wide mt-1";
    }
  }

  const isAnyLoggedIn = Boolean(state.studentData || state.guardianChildData || state.adminPass);
  const badges = {
    home: isAnyLoggedIn ? 'Dashboard Pengumuman' : 'Laman Utama',
    pelajar: 'Portal Pelajar',
    penjaga: 'Portal Penjaga',
    analitik: 'Rekod Harian',
    admin: 'Warden / Admin'
  };
  document.getElementById('header-role-badge').textContent = badges[tab] || 'e-Asrama';

  if (tab === 'penjaga' && state.guardianChildData) {
    syncGuardianDataSilent();
  } else if (tab === 'admin' && state.adminPass) {
    syncAdminLeavesSilent();
  } else if (tab === 'home') {
    fetchRemoteBranding();
  }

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

function getAnnouncementBadgeStyle(kategori) {
  const k = String(kategori || "UMUM").toUpperCase();
  if (k === "PENTING") return "bg-rose-100 text-rose-700 border border-rose-200";
  if (k === "BALIK KAMPUNG") return "bg-blue-100 text-blue-800 border border-blue-200";
  if (k === "AKTIVITI") return "bg-amber-100 text-amber-800 border border-amber-200";
  return "bg-slate-100 text-slate-700 border border-slate-200";
}

function renderHome(container) {
  const isStudentLogged = Boolean(state.studentData);
  const isGuardianLogged = Boolean(state.guardianChildData);
  const isAdminLogged = Boolean(state.adminPass);
  const isLoggedIn = isStudentLogged || isGuardianLogged || isAdminLogged;

  if (isLoggedIn) {
    let userLabel = "Pentadbir / Warden";
    let portalTarget = "admin";
    let portalBtnLabel = "Buka Panel Admin";

    if (isAdminLogged) {
      userLabel = "Warden & Pentadbir Asrama";
      portalTarget = "admin";
      portalBtnLabel = "Urus Pengumuman & Kelulusan";
    } else if (isStudentLogged) {
      userLabel = `${state.studentData.profile.nama} (${state.studentData.profile.kelas})`;
      portalTarget = "pelajar";
      portalBtnLabel = "Ke Portal Pelajar";
    } else if (isGuardianLogged) {
      userLabel = `Penjaga: ${state.guardianChildData.profile.nama}`;
      portalTarget = "penjaga";
      portalBtnLabel = "Ke Portal Penjaga";
    }

    const announcements = Array.isArray(state.announcements) ? state.announcements : [];

    container.innerHTML = `
      <div class="rounded-3xl bg-gradient-to-br from-blue-700 via-blue-800 to-blue-950 p-4 text-white shadow-md relative overflow-hidden">
        <div class="relative z-10 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <span class="text-[9px] font-extrabold uppercase tracking-wider bg-white/15 border border-white/25 px-2.5 py-0.5 rounded-full">
              LOG MASUK AKTIF
            </span>
            <h2 class="text-sm font-extrabold mt-1.5 truncate">${userLabel}</h2>
            <p class="text-[11px] text-blue-100 mt-0.5">Paparan info dan pengumuman rasmi terkini daripada pihak pengurusan kolej kediaman.</p>
          </div>
        </div>
        <div class="relative z-10 mt-3 flex gap-2">
          <button onclick="switchTab('${portalTarget}')" class="bg-white text-blue-800 text-xs font-extrabold px-3.5 py-2 rounded-xl shadow-xs active:scale-95 transition">
            ${portalBtnLabel}
          </button>
          <button onclick="fetchRemoteBranding()" class="bg-blue-500/40 border border-white/30 text-white text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1 active:scale-95 transition">
            <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i> Segar Semula
          </button>
        </div>
        <i data-lucide="megaphone" class="w-28 h-28 text-white/10 absolute -right-3 -bottom-3"></i>
      </div>

      <div class="ios-card p-4 space-y-3 border border-blue-100">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <div class="w-9 h-9 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
              <i data-lucide="megaphone" class="w-5 h-5"></i>
            </div>
            <div>
              <h3 class="text-base font-extrabold text-blue-950">Dashboard Pengumuman</h3>
              <p class="text-[10px] text-slate-400">Makluman rasmi terkini daripada Pentadbir / Warden</p>
            </div>
          </div>
          <span class="text-[10px] font-extrabold bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full">
            ${announcements.length} Info
          </span>
        </div>

        ${announcements.length === 0 ? `
          <div class="text-center py-8 px-3 bg-blue-50/40 rounded-2xl border border-blue-100/80 space-y-1.5">
            <i data-lucide="bell-off" class="w-7 h-7 text-blue-300 mx-auto"></i>
            <p class="text-xs font-bold text-slate-600">Tiada pengumuman terkini buat masa ini.</p>
            <p class="text-[10px] text-slate-400">Sebarang makluman baharu oleh pihak warden akan dipaparkan terus di sini.</p>
          </div>
        ` : `
          <div class="space-y-2.5">
            ${announcements.map(a => `
              <div class="p-3.5 rounded-2xl bg-blue-50/40 border border-blue-100 space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[9px] font-extrabold px-2.5 py-0.5 rounded-full ${getAnnouncementBadgeStyle(a.kategori)}">
                    ${a.kategori || 'UMUM'}
                  </span>
                  <span class="text-[10px] font-semibold text-slate-400">${a.tarikh}</span>
                </div>
                <h4 class="text-xs font-extrabold text-blue-950 leading-snug">${a.tajuk}</h4>
                <p class="text-xs text-slate-700 leading-relaxed whitespace-pre-line">${a.kandungan}</p>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    `;
    return;
  }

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
              <p class="text-xs font-extrabold text-blue-950">Penjaga / Ibu Bapa</p>
              <p class="text-[11px] text-slate-500">Imbas QR anak & mohon kebenaran balik kampung</p>
            </div>
          </div>
          <span class="text-xs font-bold bg-blue-600 text-white px-3 py-1.5 rounded-full">Imbas</span>
        </div>

        <div onclick="switchTab('admin')" class="py-3 flex items-center justify-between cursor-pointer active:bg-blue-50/60 rounded-xl px-1">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center">
              <i data-lucide="shield" class="w-5 h-5"></i>
            </div>
            <div>
              <p class="text-xs font-extrabold text-blue-950">Warden & Pentadbir</p>
              <p class="text-[11px] text-slate-500">Semak permohonan, kawalan butang & tetapan sistem</p>
            </div>
          </div>
          <span class="text-xs font-bold bg-blue-600 text-white px-3 py-1.5 rounded-full">Admin</span>
        </div>
      </div>
    </div>
  `;
}

function copyText(txt) {
  navigator.clipboard?.writeText(txt);
  showToast(`Disalin: ${txt}`);
}

// ==========================================
// 5. PORTAL PELAJAR (BUTTON PROFILE + URUTAN 1. PERMOHONAN, 2. DISIPLIN, 3. QR)
// ==========================================
function toggleStudentProfilePanel() {
  state.studentProfileExpanded = !state.studentProfileExpanded;
  renderCurrentTab();
}

function renderPelajar(container) {
  if (!state.studentData) {
    container.innerHTML = `
      <div class="ios-card p-5 space-y-4 border border-blue-100">
        <div class="flex items-center gap-3">
          <div class="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center">
            <i data-lucide="graduation-cap" class="w-6 h-6"></i>
          </div>
          <div>
            <h2 class="text-base font-extrabold text-blue-950">Log Masuk Pelajar</h2>
            <p class="text-xs text-slate-500">Gunakan ID DELIMa berdaftar dalam eHADIR</p>
          </div>
        </div>

        <div class="space-y-3">
          <div>
            <label class="text-xs font-bold text-slate-700 block mb-1">ID DELIMa (E-mel)</label>
            <input id="login-email" type="email" placeholder="contoh: m-8xxxxxxx@moe-dl.edu.my" class="w-full px-3.5 py-2.5 rounded-xl border border-blue-200 text-xs font-medium focus:outline-none focus:border-blue-600" />
          </div>

          <div>
            <label class="text-xs font-bold text-slate-700 block mb-1">Kata Laluan</label>
            <input id="login-pass" type="password" placeholder="Masukkan kata laluan (atau set baharu)" onkeydown="if(event.key==='Enter') handleStudentLogin()" class="w-full px-3.5 py-2.5 rounded-xl border border-blue-200 text-xs font-medium focus:outline-none focus:border-blue-600" />
            <p class="text-[10px] text-slate-400 mt-1">*Jika log masuk kali pertama, kata laluan ini akan disimpan terus dalam sPASSWORD.</p>
          </div>

          <button id="btn-student-login" onclick="handleStudentLogin()" class="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow-md flex items-center justify-center gap-2 active:scale-98 transition">
            <span>Log Masuk / Set Kata Laluan</span>
          </button>

          <div id="student-login-loader" class="hidden"></div>

          <div class="pt-1 text-center">
            <button onclick="openForgotPasswordModal()" class="text-xs font-bold text-blue-600 hover:underline">
              Lupa kata laluan? Hantar kod OTP ke e-mel DELIMa
            </button>
          </div>
        </div>
      </div>
    `;
    return;
  }

  const { profile, leaves, disiplin } = state.studentData;
  const elig = evaluateConsecutiveAdaEligibility(state.studentData);
  const isBlocked = Boolean(disiplin && disiplin.blocked);

  const profileCollapsibleHtml = state.studentProfileExpanded ? `
    <div class="ios-card p-4 space-y-2.5 border border-blue-200 bg-white">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="text-base font-extrabold text-blue-950">Profil Pelajar (sPENDAFTARAN)</h3>
          <p class="text-[10px] text-slate-400">Ruangan kosong ditandakan sebagai maklumat tidak lengkap</p>
        </div>
        <button onclick="toggleStudentProfilePanel()" class="text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-xl">
          Tutup
        </button>
      </div>
      <div class="divide-y divide-slate-100 text-xs">
        ${(profile.fields && profile.fields.length > 0) ? profile.fields.map(f => `
          <div class="py-2.5 flex justify-between items-start gap-3">
            <span class="text-slate-500 shrink-0 max-w-[45%]">${f.label}</span>
            <div class="text-right break-words">${formatProfileValue(f.value)}</div>
          </div>
        `).join('') : `
          <div class="py-2 flex justify-between items-center gap-2"><span class="text-slate-500">Nama</span>${formatProfileValue(profile.nama)}</div>
          <div class="py-2 flex justify-between items-center gap-2"><span class="text-slate-500">Kelas</span>${formatProfileValue(profile.kelas)}</div>
          <div class="py-2 flex justify-between items-center gap-2"><span class="text-slate-500">Dorm</span>${formatProfileValue(profile.dorm)}</div>
        `}
      </div>
    </div>
  ` : '';

  container.innerHTML = `
    <div class="ios-card p-4 space-y-3 border border-blue-100">
      <div class="flex items-start justify-between gap-2">
        <div>
          <span class="text-[10px] font-extrabold bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full">
            KELAS: ${profile.kelas} • DORM: ${profile.dorm}
          </span>
          <h2 class="text-base font-extrabold text-blue-950 mt-1.5">${profile.nama}</h2>
          <p class="text-xs text-slate-500">${profile.email}</p>
        </div>
        <div class="flex flex-col gap-1.5 items-end shrink-0">
          <button onclick="logoutStudent()" class="text-xs font-bold text-rose-600 bg-rose-50 px-3 py-1.5 rounded-xl">Keluar</button>
          <button onclick="refreshStudentData()" class="text-[11px] font-bold text-blue-600 flex items-center gap-1">
            <i data-lucide="refresh-cw" class="w-3 h-3"></i> Segar Semula
          </button>
        </div>
      </div>

      <div class="p-3 rounded-2xl ${!elig.eligible ? 'bg-rose-50 border border-rose-200' : 'bg-blue-50 border border-blue-200'} flex items-center justify-between gap-2">
        <div>
          <p class="text-[11px] font-extrabold ${!elig.eligible ? 'text-rose-800' : 'text-blue-900'}">
            ${!elig.eligible
              ? `Belum Layak Balik Kampung (${elig.consecutiveDays}/${elig.requiredDays} Hari ADA)`
              : `Layak Balik Kampung (${elig.consecutiveDays} Hari Berturut-Turut ADA)`}
          </p>
          <p class="text-[10px] ${!elig.eligible ? 'text-rose-600' : 'text-blue-700'} mt-0.5">
            ${!elig.eligible
              ? `Perlu hadir pagi & malam ('ADA') selama ${elig.requiredDays} hari berturut-turut dari tarikh mohon.`
              : `Syarat ${elig.requiredDays} hari berturut-turut dipenuhi. Penjaga boleh memohon balik kampung.`}
          </p>
        </div>
        <span class="text-sm font-extrabold px-2.5 py-1 rounded-xl shrink-0 ${!elig.eligible ? 'bg-rose-100 text-rose-700' : 'bg-blue-600 text-white'}">
          ${elig.consecutiveDays}/${elig.requiredDays}h
        </span>
      </div>

      <div class="grid grid-cols-2 gap-2">
        <button onclick="toggleStudentProfilePanel()" class="py-2.5 px-3 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-xs transition ${
          state.studentProfileExpanded
            ? 'bg-blue-900 text-white'
            : 'bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200'
        }">
          <i data-lucide="user-check" class="w-4 h-4"></i> PROFILE
        </button>

        <button onclick="switchTab('analitik')" class="py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-xs transition">
          <i data-lucide="bar-chart-3" class="w-4 h-4"></i> Analitik Hadir
        </button>
      </div>
    </div>

    ${profileCollapsibleHtml}

    <div class="ios-card p-4 space-y-3 border border-blue-100">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-blue-950">1) Status Permohonan Balik Kampung</h3>
        <span class="text-[10px] font-extrabold bg-blue-50 text-blue-700 px-2.5 py-0.5 rounded-full">
          ${(leaves && leaves.length) || 0} Rekod
        </span>
      </div>
      ${(!leaves || leaves.length === 0) ? `
        <p class="text-xs text-slate-400 text-center py-3">Tiada permohonan balik kampung dibuat oleh penjaga setakat ini.</p>
      ` : leaves.map(l => `
        <div class="p-3 rounded-2xl bg-blue-50/50 border border-blue-100 space-y-1.5">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-bold text-slate-400">Permohonan #${l.bil || '-'}</span>
            <span class="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
              l.status === 'DILULUSKAN' ? 'bg-blue-600 text-white' :
              l.status === 'DITOLAK' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
            }">${l.status}</span>
          </div>
          <p class="text-[11px] text-slate-500">Tarikh Mohon: <span class="font-semibold text-slate-700">${formatMalayDateLabel(l.tarikhMohon)}</span></p>
          <p class="text-xs font-bold text-slate-800">Tarikh Keluar Asrama: ${formatMalayDateLabel(l.tarikhKeluar, l.keluarIso)}</p>
          <p class="text-xs font-bold text-slate-800">Tarikh Pulang Asrama: ${formatMalayDateLabel(l.tarikhPulang, l.pulangIso)}</p>
        </div>
      `).join('')}
    </div>

    <div class="ios-card p-4 space-y-2.5 border ${isBlocked ? 'border-rose-200 bg-rose-50/30' : 'border-blue-100'}">
      <div class="flex items-center justify-between gap-2">
        <h3 class="text-base font-extrabold text-blue-950">2) Rekod Disiplin</h3>
        <span class="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
          isBlocked ? 'bg-rose-600 text-white' : 'bg-blue-100 text-blue-800'
        }">
          ${isBlocked ? 'DISEKAT' : 'TIADA SEKATAN'}
        </span>
      </div>
      ${isBlocked ? `
        <div class="p-3 rounded-2xl bg-rose-50 border border-rose-200 space-y-1 text-xs">
          <p class="font-extrabold text-rose-700">Status Sekatan Balik Kampung: DISEKAT</p>
          <p class="text-rose-800"><strong>Catatan / Kesalahan:</strong> ${disiplin.catatan || '-'}</p>
          ${disiplin.tarikhKemaskini ? `<p class="text-[10px] text-rose-500">Dikemaskini: ${disiplin.tarikhKemaskini}</p>` : ''}
        </div>
      ` : `
        <p class="text-xs text-slate-600 bg-blue-50/50 p-3 rounded-2xl border border-blue-100">
          Tiada rekod sekatan disiplin aktif (sDISIPLIN) direkodkan atas akaun anda.
        </p>
      `}
    </div>

    <div class="ios-card p-4 text-center space-y-3 border border-blue-100">
      <div>
        <h3 class="text-base font-extrabold text-blue-950">3) Kod QR Akaun Pelajar</h3>
        <p class="text-[11px] text-slate-500">Kongsikan kod QR ini kepada penjaga anda untuk memautkan pemantauan anak.</p>
      </div>
      <div id="student-qrcode" class="flex justify-center p-3 bg-white rounded-2xl border border-blue-200 w-fit mx-auto"></div>
      <button onclick="copyText('${profile.email}')" class="text-xs font-bold text-blue-700 bg-blue-50 px-4 py-2 rounded-xl inline-flex items-center gap-1.5">
        <i data-lucide="share-2" class="w-3.5 h-3.5"></i> Salin ID DELIMa
      </button>
    </div>
  `;

  setTimeout(() => {
    const qrBox = document.getElementById('student-qrcode');
    if (qrBox) {
      qrBox.innerHTML = "";
      new QRCode(qrBox, {
        text: JSON.stringify({ app: "e-Asrama", email: profile.email }),
        width: 150,
        height: 150,
        colorDark: "#1E3A8A",
        colorLight: "#FFFFFF"
      });
    }
  }, 50);
}

async function handleStudentLogin() {
  const email = document.getElementById('login-email').value.trim().toLowerCase();
  const password = document.getElementById('login-pass').value.trim();

  if (!email || !password) {
    showToast("Sila masukkan ID DELIMa dan kata laluan.");
    return;
  }

  const btn = document.getElementById('btn-student-login');
  const loader = document.getElementById('student-login-loader');
  btn.disabled = true;
  btn.classList.add('opacity-80', 'cursor-not-allowed');
  btn.innerHTML = `${getSpinnerSvg("w-4 h-4 text-white")} <span>Mengesahkan Akaun...</span>`;
  if (loader) {
    loader.innerHTML = getLoadingCardHtml("Menyemak ID DELIMa & Rekod Kehadiran...", "Sila tunggu sebentar, sistem sedang menyambung ke pangkalan data.");
    loader.classList.remove('hidden');
  }

  const res = await callApi({ action: 'studentLogin', email, password });

  if (res.status === 'success') {
    if (res.eligibility && res.eligibility.requiredDays) {
      state.branding.requiredDays = res.eligibility.requiredDays;
    }
    if (res.leaveEnabled !== undefined) {
      state.branding.leaveEnabled = Boolean(res.leaveEnabled);
    }
    if (Array.isArray(res.announcements)) {
      state.announcements = res.announcements;
      localStorage.setItem('easrama_announcements', JSON.stringify(state.announcements));
    }
    localStorage.setItem('easrama_branding', JSON.stringify(state.branding));

    state.studentData = {
      profile: res.profile,
      attendance: res.attendance,
      rawAttendance: res.rawAttendance || [],
      eligibility: res.eligibility || null,
      disiplin: res.disiplin || null,
      leaves: res.leaves
    };
    state.studentProfileExpanded = false;
    if (state.guardianChildData && state.guardianChildData.profile && state.guardianChildData.profile.email === email) {
      state.guardianChildData = { ...state.studentData };
      localStorage.setItem('easrama_guardian_data', JSON.stringify(state.guardianChildData));
    }
    state.analitikStartDate = '';
    state.analitikEndDate = '';
    sessionStorage.setItem('easrama_student_data', JSON.stringify(state.studentData));
    showToast("Log masuk berjaya!");
    renderCurrentTab();
  } else {
    btn.disabled = false;
    btn.classList.remove('opacity-80', 'cursor-not-allowed');
    btn.innerHTML = `<span>Log Masuk / Set Kata Laluan</span>`;
    if (loader) loader.classList.add('hidden');
    showToast(res.message || "Gagal log masuk.");
  }
}

async function refreshStudentData() {
  if (!state.studentData) return;
  showToast("Mengemas kini data dari eHADIR & Surau Maghrib...");
  const res = await callApi({ action: 'guardianAccess', email: state.studentData.profile.email });
  if (res.status === 'success') {
    if (res.eligibility && res.eligibility.requiredDays) {
      state.branding.requiredDays = res.eligibility.requiredDays;
    }
    if (res.leaveEnabled !== undefined) {
      state.branding.leaveEnabled = Boolean(res.leaveEnabled);
    }
    if (Array.isArray(res.announcements)) {
      state.announcements = res.announcements;
      localStorage.setItem('easrama_announcements', JSON.stringify(state.announcements));
    }
    localStorage.setItem('easrama_branding', JSON.stringify(state.branding));

    state.studentData = {
      profile: res.profile,
      attendance: res.attendance,
      rawAttendance: res.rawAttendance || [],
      eligibility: res.eligibility || null,
      disiplin: res.disiplin || null,
      leaves: res.leaves
    };
    if (state.guardianChildData && state.guardianChildData.profile && state.guardianChildData.profile.email === res.profile.email) {
      state.guardianChildData = { ...state.studentData };
      localStorage.setItem('easrama_guardian_data', JSON.stringify(state.guardianChildData));
    }
    sessionStorage.setItem('easrama_student_data', JSON.stringify(state.studentData));
    renderCurrentTab();
    showToast("Data berjaya dikemas kini.");
  }
}

function logoutStudent() {
  state.studentData = null;
  state.studentProfileExpanded = false;
  state.analitikStartDate = '';
  state.analitikEndDate = '';
  sessionStorage.removeItem('easrama_student_data');
  switchTab('home');
}

function openForgotPasswordModal() {
  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-blue-950">Set Semula Kata Laluan</h3>
        <button onclick="closeModal()" class="text-slate-400 hover:text-slate-700"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>
      <p class="text-xs text-slate-600">Masukkan e-mel ID DELIMa anda. Kod pengesahan (OTP) 6-digit akan dihantar terus ke peti masuk e-mel DELIMa anda.</p>
      <input id="reset-email" type="email" placeholder="m-xxxxxxx@moe-dl.edu.my" class="w-full px-3.5 py-2.5 rounded-xl border border-blue-200 text-xs" />
      <button id="btn-send-otp" onclick="sendResetEmail()" class="w-full py-2.5 bg-blue-600 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2">Hantar Kod OTP ke E-mel DELIMa</button>
    </div>
  `);
}

async function sendResetEmail() {
  const email = document.getElementById('reset-email').value.trim().toLowerCase();
  if (!email) {
    showToast("Sila masukkan e-mel ID DELIMa.");
    return;
  }
  const btn = document.getElementById('btn-send-otp');
  btn.disabled = true;
  btn.innerHTML = `${getSpinnerSvg("w-4 h-4 text-white")} <span>Menghantar kod OTP...</span>`;

  const res = await callApi({ action: 'sendResetOtp', email });
  if (res.status !== 'success') {
    btn.disabled = false;
    btn.textContent = "Hantar Kod OTP ke E-mel DELIMa";
    showToast(res.message || "Gagal menghantar e-mel.");
    return;
  }

  openModal(`
    <div class="space-y-3">
      <div class="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 space-y-1">
        <p><strong>E-mel Dihantar!</strong> Sila semak peti masuk <strong>${email}</strong> untuk mendapatkan kod OTP 6-digit.</p>
        <p class="text-[11px] text-blue-700 font-semibold">*Nota: Jika tiada di Inbox, sila semak folder <strong>Spam</strong>.</p>
      </div>
      <div>
        <label class="text-xs font-bold text-slate-700 block mb-1">Kod OTP (Dari E-mel)</label>
        <input id="reset-otp" type="text" placeholder="Masukkan 6 digit kod OTP" class="w-full px-3.5 py-2.5 rounded-xl border border-blue-200 text-xs" />
      </div>
      <div>
        <label class="text-xs font-bold text-slate-700 block mb-1">Kata Laluan Baharu</label>
        <input id="reset-new-pass" type="password" placeholder="Masukkan kata laluan baharu" class="w-full px-3.5 py-2.5 rounded-xl border border-blue-200 text-xs" />
      </div>
      <button id="btn-confirm-reset" onclick="confirmResetPassword('${email}')" class="w-full py-2.5 bg-blue-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2">Simpan Kata Laluan Baharu</button>
    </div>
  `);
}

async function confirmResetPassword(email) {
  const otp = document.getElementById('reset-otp').value.trim();
  const newPassword = document.getElementById('reset-new-pass').value.trim();
  if (!otp || !newPassword) {
    showToast("Sila lengkapkan kod OTP dan kata laluan baharu.");
    return;
  }
  const btn = document.getElementById('btn-confirm-reset');
  btn.disabled = true;
  btn.innerHTML = `${getSpinnerSvg("w-4 h-4 text-white")} <span>Menyimpan kata laluan...</span>`;

  const res = await callApi({ action: 'resetPassword', email, otp, newPassword });
  if (res.status === 'success') {
    closeModal();
    showToast("Kata laluan baharu berjaya disimpan! Sila log masuk.");
  } else {
    btn.disabled = false;
    btn.textContent = "Simpan Kata Laluan Baharu";
    showToast(res.message || "Gagal menetapkan semula kata laluan.");
  }
}

// ==========================================
// 6. PORTAL PENJAGA
// ==========================================
function renderPenjaga(container) {
  if (!state.guardianChildData) {
    container.innerHTML = `
      <div class="ios-card p-5 space-y-4 text-center border border-blue-100">
        <div class="w-14 h-14 rounded-3xl bg-blue-100 text-blue-600 flex items-center justify-center mx-auto">
          <i data-lucide="qr-code" class="w-7 h-7"></i>
        </div>
        <div>
          <h2 class="text-base font-extrabold text-blue-950">Portal Pemantauan Penjaga</h2>
          <p class="text-xs text-slate-500 mt-1 leading-relaxed">
            Imbas <strong>Kod QR</strong> daripada akaun pelajar untuk memautkan maklumat anak anda secara eksklusif. Penjaga hanya boleh melihat rekod anak sendiri sahaja.
          </p>
        </div>

        <button onclick="startQrScanner()" class="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-2xl shadow-md flex items-center justify-center gap-2 active:scale-98 transition">
          <i data-lucide="camera" class="w-4 h-4"></i>
          Imbas Kod QR Anak Sekarang
        </button>

        <div class="relative py-2">
          <div class="absolute inset-0 flex items-center"><div class="w-full border-t border-blue-100"></div></div>
          <div class="relative flex justify-center"><span class="bg-white px-2 text-[10px] font-bold text-slate-400 uppercase">Atau masukkan ID DELIMa anak</span></div>
        </div>

        <div class="flex gap-2">
          <input id="manual-qr-email" type="email" onkeydown="if(event.key==='Enter') linkChildByEmail()" placeholder="ID DELIMa anak (m-xxxx@moe-dl.edu.my)" class="flex-1 px-3 py-2.5 rounded-xl border border-blue-200 text-xs" />
          <button id="btn-link-manual" onclick="linkChildByEmail()" class="bg-blue-700 text-white text-xs font-bold px-4 rounded-xl flex items-center justify-center gap-1.5">Paut</button>
        </div>

        <div id="guardian-link-loader" class="hidden text-left"></div>
      </div>
    `;
    return;
  }

  const { profile, leaves } = state.guardianChildData;
  const elig = evaluateConsecutiveAdaEligibility(state.guardianChildData);
  const disp = typeof getStudentDisiplinInfo === 'function'
    ? getStudentDisiplinInfo(state.guardianChildData)
    : { blocked: false, status: 'TIADA REKOD', catatan: '' };
  const activeCount = countActiveLeaves(leaves);
  const isLeaveEnabled = state.branding.leaveEnabled !== false;
  const reachedQuota = activeCount >= MAX_ACTIVE_LEAVES;

  let actionBoxHtml = "";
  if (disp.blocked) {
    actionBoxHtml = `
      <div class="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 text-rose-700">
            <i data-lucide="shield-ban" class="w-5 h-5 shrink-0"></i>
            <h4 class="text-xs font-extrabold">Disekat Atas Rekod Disiplin</h4>
          </div>
          <span class="text-[10px] font-extrabold bg-rose-600 text-white px-2 py-0.5 rounded-full shrink-0">
            DISEKAT
          </span>
        </div>
        <p class="text-[11px] text-rose-700 leading-relaxed">
          Permohonan balik kampung disekat kerana anak anda mempunyai rekod dalam <strong>sDISIPLIN</strong>: <strong>${disp.catatan || 'Kesalahan Disiplin'}</strong>.
        </p>
      </div>
    `;
  } else if (!isLeaveEnabled) {
    actionBoxHtml = `
      <div class="p-4 rounded-2xl bg-slate-100 border border-slate-200 space-y-1.5">
        <div class="flex items-center gap-2 text-slate-700">
          <i data-lucide="power-off" class="w-5 h-5 shrink-0 text-rose-600"></i>
          <h4 class="text-xs font-extrabold">Permohonan Balik Kampung Ditutup Sementara</h4>
        </div>
        <p class="text-[11px] text-slate-600 leading-relaxed">
          Butang permohonan balik kampung sedang dimatikan (<strong>OFF</strong>) oleh pihak pentadbir/warden asrama buat masa ini.
        </p>
      </div>
    `;
  } else if (state.guardianCheckingEligibility) {
    actionBoxHtml = getLoadingCardHtml(
      "Menyemak Kelayakan Balik Kampung...",
      "Mengesahkan rekod kehadiran pagi & malam anak anda."
    );
  } else if (!elig.eligible) {
    actionBoxHtml = `
      <div class="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 text-rose-700">
            <i data-lucide="alert-triangle" class="w-5 h-5 shrink-0"></i>
            <h4 class="text-xs font-extrabold">Permohonan Balik Kampung Disekat</h4>
          </div>
          <span class="text-[10px] font-extrabold bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full shrink-0">
            ${elig.consecutiveDays} / ${elig.requiredDays} Hari ADA
          </span>
        </div>
        <p class="text-[11px] text-rose-600 leading-relaxed">
          Syarat kelayakan memerlukan pelajar hadir sesi Pagi & Malam (<strong>ADA</strong>) selama <strong>${elig.requiredDays} hari berturut-turut</strong> dari tarikh mohon. Rekod berturut-turut anak anda setakat ini ialah <strong>${elig.consecutiveDays} hari</strong>.
        </p>
      </div>
    `;
  } else if (reachedQuota) {
    actionBoxHtml = `
      <div class="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 text-amber-800">
            <i data-lucide="layers" class="w-5 h-5 shrink-0"></i>
            <h4 class="text-xs font-extrabold">Had 2 Permohonan Aktif Tercapai</h4>
          </div>
          <span class="text-[10px] font-extrabold bg-amber-200/80 text-amber-900 px-2 py-0.5 rounded-full shrink-0">
            ${activeCount} / ${MAX_ACTIVE_LEAVES} Aktif
          </span>
        </div>
        <p class="text-[11px] text-amber-800 leading-relaxed">
          Penjaga hanya dibenarkan memohon balik kampung maksimum <strong>${MAX_ACTIVE_LEAVES} kali dalam satu-satu masa</strong>. Sila edit atau padam permohonan sedia ada di bawah jika ingin membuat pertukaran.
        </p>
      </div>
    `;
  } else {
    actionBoxHtml = `
      <div class="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-extrabold text-blue-900 flex items-center gap-1.5">
            <i data-lucide="check-circle-2" class="w-4 h-4 text-blue-600 shrink-0"></i>
            Layak Mohon (${elig.consecutiveDays} Hari Berturut-Turut ADA)
          </span>
          <span class="text-[10px] font-extrabold bg-blue-600 text-white px-2 py-0.5 rounded-full shrink-0">
            Kuota: ${activeCount}/${MAX_ACTIVE_LEAVES}
          </span>
        </div>
        <button onclick="openLeaveRequestModal()" class="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow-md flex items-center justify-center gap-2 active:scale-98 transition">
          <i data-lucide="file-plus-2" class="w-4 h-4"></i>
          Mohon Kebenaran Balik Kampung
        </button>
      </div>
    `;
  }

  container.innerHTML = `
    <div class="ios-card p-4 space-y-3 border border-blue-100">
      <div class="flex items-start justify-between gap-2">
        <div>
          <span class="text-[10px] font-extrabold bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full">ANAK DIPAUTKAN</span>
          <h2 class="text-base font-extrabold text-blue-950 mt-1">${profile.nama}</h2>
          <p class="text-xs text-slate-500">Kelas: ${profile.kelas} • Dorm: ${profile.dorm}</p>
          <p class="text-[11px] text-slate-400 mt-0.5">${profile.email}</p>
        </div>
        <div class="flex flex-col gap-1.5 items-end shrink-0">
          <button onclick="unlinkGuardianChild()" class="text-[11px] font-bold text-slate-600 bg-slate-100 px-2.5 py-1.5 rounded-xl">Tukar Anak</button>
          <button onclick="refreshGuardianData()" class="text-[11px] font-bold text-blue-600 flex items-center gap-1">
            <i data-lucide="refresh-cw" class="w-3 h-3"></i> Kemas Kini
          </button>
        </div>
      </div>

      ${actionBoxHtml}
    </div>

    <div class="ios-card p-4 space-y-2.5 border border-blue-100">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-blue-950">Rekod Permohonan Balik Kampung</h3>
        <span class="text-[10px] font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full">
          Aktif: ${activeCount}/${MAX_ACTIVE_LEAVES}
        </span>
      </div>
      ${(!leaves || leaves.length === 0) ? `
        <p class="text-xs text-slate-400 text-center py-2">Tiada permohonan direkodkan.</p>
      ` : leaves.map(l => {
        const stUpper = String(l.status || "").toUpperCase();
        const isEditable = stUpper === "MENUNGGU KELULUSAN" || stUpper === "";
        return `
        <div class="p-3.5 rounded-2xl bg-blue-50/50 border border-blue-100 space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[10px] font-bold text-slate-400">Permohonan #${l.bil || '-'}</span>
            <span class="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
              stUpper === 'DILULUSKAN' ? 'bg-blue-600 text-white' :
              stUpper === 'DITOLAK' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
            }">${l.status}</span>
          </div>
          <p class="text-[11px] text-slate-500">Tarikh Mohon: <span class="font-semibold text-slate-700">${formatMalayDateLabel(l.tarikhMohon)}</span></p>
          <p class="text-xs font-bold text-slate-800">Tarikh Keluar Asrama: ${formatMalayDateLabel(l.tarikhKeluar, l.keluarIso)}</p>
          <p class="text-xs font-bold text-slate-800">Tarikh Pulang Asrama: ${formatMalayDateLabel(l.tarikhPulang, l.pulangIso)}</p>

          ${(isEditable && l.rowNumber) ? `
            <div class="grid grid-cols-2 gap-2 pt-2 border-t border-blue-100/80">
              <button onclick="openEditLeaveModal(${l.rowNumber}, '${l.keluarIso || ''}', '${l.pulangIso || ''}', '${l.bil || ''}')" class="py-1.5 px-3 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 active:scale-95 transition">
                <i data-lucide="pencil" class="w-3.5 h-3.5"></i> Edit Tarikh
              </button>
              <button onclick="confirmDeleteLeave(${l.rowNumber}, '${l.bil || ''}')" class="py-1.5 px-3 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 active:scale-95 transition">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i> Padam
              </button>
            </div>
          ` : ''}
        </div>
      `;
      }).join('')}
    </div>
  `;
}

function startQrScanner() {
  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-blue-950">Imbas Kod QR Pelajar</h3>
        <button onclick="closeModal()" class="text-slate-400"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>
      <div id="qr-reader" class="w-full rounded-2xl overflow-hidden bg-slate-900"></div>
      <p class="text-[11px] text-slate-500 text-center">Halakan kamera ke Kod QR pada skrin telefon anak anda.</p>
    </div>
  `);

  setTimeout(() => {
    state.html5QrScanner = new Html5Qrcode("qr-reader");
    state.html5QrScanner.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: 220 },
      (decodedText) => {
        try {
          const parsed = JSON.parse(decodedText);
          if (parsed.email) {
            closeModal();
            linkChildWithEmailValue(parsed.email);
          }
        } catch (e) {
          if (decodedText.includes('@')) {
            closeModal();
            linkChildWithEmailValue(decodedText);
          }
        }
      }
    ).catch(() => {
      showToast("Kamera tidak dapat diakses. Sila gunakan input ID DELIMa di bawah.");
      closeModal();
    });
  }, 200);
}

function linkChildByEmail() {
  const email = document.getElementById('manual-qr-email').value.trim().toLowerCase();
  linkChildWithEmailValue(email);
}

async function linkChildWithEmailValue(email) {
  if (!email) {
    showToast("Sila masukkan ID DELIMa pelajar.");
    return;
  }

  if (state.guardianChildData && state.guardianChildData.profile && state.guardianChildData.profile.email === email) {
    state.guardianCheckingEligibility = true;
    renderCurrentTab();
    syncGuardianDataSilent();
    return;
  }

  const btn = document.getElementById('btn-link-manual');
  const loader = document.getElementById('guardian-link-loader');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = getSpinnerSvg("w-4 h-4 text-white");
  }
  if (loader) {
    loader.innerHTML = getLoadingCardHtml("Memautkan Akaun Anak...", "Membuka profil dan rekod permohonan dengan pantas.");
    loader.classList.remove('hidden');
  }

  const res = await callApi({ action: 'guardianQuickLink', email });
  if (res.status === 'success') {
    if (res.eligibility && res.eligibility.requiredDays) {
      state.branding.requiredDays = res.eligibility.requiredDays;
    }
    if (res.leaveEnabled !== undefined) {
      state.branding.leaveEnabled = Boolean(res.leaveEnabled);
    }
    localStorage.setItem('easrama_branding', JSON.stringify(state.branding));

    const hasAttendance = Array.isArray(res.rawAttendance) && res.rawAttendance.length > 0;
    state.guardianCheckingEligibility = !hasAttendance;

    state.guardianChildData = {
      profile: res.profile,
      attendance: res.attendance || [],
      rawAttendance: res.rawAttendance || [],
      eligibility: res.eligibility || null,
      disiplin: res.disiplin || null,
      leaves: res.leaves || []
    };
    localStorage.setItem('easrama_guardian_data', JSON.stringify(state.guardianChildData));
    showToast(`Berjaya dipautkan dengan ${res.profile.nama}`);
    renderCurrentTab();

    if (!hasAttendance) {
      syncGuardianDataSilent();
    }
  } else {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Paut";
    }
    if (loader) loader.classList.add('hidden');
    showToast(res.message || "Maklumat pelajar tidak dijumpai.");
  }
}

async function refreshGuardianData() {
  if (!state.guardianChildData) return;
  state.guardianCheckingEligibility = true;
  renderCurrentTab();
  await syncGuardianDataSilent();
  showToast("Rekod anak dikemas kini.");
}

function unlinkGuardianChild() {
  state.guardianChildData = null;
  state.guardianCheckingEligibility = false;
  localStorage.removeItem('easrama_guardian_data');
  switchTab('home');
}

function findOverlappingLeave(keluarIso, pulangIso, leavesList, ignoreRowNumber) {
  if (!keluarIso || !pulangIso || !Array.isArray(leavesList)) return null;
  return leavesList.find(l => {
    if (ignoreRowNumber && Number(l.rowNumber) === Number(ignoreRowNumber)) return false;
    const st = String(l.status || "").toUpperCase();
    if (st === "DITOLAK") return false;
    if (!l.keluarIso || !l.pulangIso) return false;
    return keluarIso <= l.pulangIso && pulangIso >= l.keluarIso;
  }) || null;
}

function validateLeaveDatesLive(ignoreRowNumber) {
  const keluarEl = document.getElementById('leave-keluar');
  const pulangEl = document.getElementById('leave-pulang');
  const warnBox = document.getElementById('leave-date-warning');
  const submitBtn = document.getElementById('btn-submit-leave');
  if (!keluarEl || !pulangEl || !warnBox || !submitBtn) return;

  const keluarVal = keluarEl.value;
  const pulangVal = pulangEl.value;

  if (keluarVal) {
    pulangEl.min = keluarVal;
  }

  if (!keluarVal || !pulangVal) {
    warnBox.classList.add('hidden');
    submitBtn.disabled = false;
    submitBtn.classList.remove('opacity-50');
    return;
  }

  if (pulangVal < keluarVal) {
    warnBox.innerHTML = `<i data-lucide="alert-circle" class="w-4 h-4 shrink-0"></i><span>Tarikh Pulang Asrama tidak boleh lebih awal daripada Tarikh Keluar Asrama.</span>`;
    warnBox.classList.remove('hidden');
    submitBtn.disabled = true;
    submitBtn.classList.add('opacity-50');
    lucide.createIcons();
    return;
  }

  const leaves = (state.guardianChildData && state.guardianChildData.leaves) || [];
  const overlap = findOverlappingLeave(keluarVal, pulangVal, leaves, ignoreRowNumber);
  if (overlap) {
    warnBox.innerHTML = `<i data-lucide="alert-triangle" class="w-4 h-4 shrink-0"></i><span>Tarikh bertindih dengan Permohonan #${overlap.bil} (${formatMalayDateLabel(overlap.tarikhKeluar, overlap.keluarIso)} hingga ${formatMalayDateLabel(overlap.tarikhPulang, overlap.pulangIso)} • ${overlap.status}).</span>`;
    warnBox.classList.remove('hidden');
    submitBtn.disabled = true;
    submitBtn.classList.add('opacity-50');
    lucide.createIcons();
    return;
  }

  warnBox.classList.add('hidden');
  submitBtn.disabled = false;
  submitBtn.classList.remove('opacity-50');
}

function openLeaveRequestModal() {
  const { profile, leaves } = state.guardianChildData;
  const disp = typeof getStudentDisiplinInfo === 'function'
    ? getStudentDisiplinInfo(state.guardianChildData)
    : { blocked: false, catatan: '' };

  if (disp.blocked) {
    showToast(`Permohonan balik kampung disekat atas rekod disiplin (${disp.catatan || 'DISEKAT'}).`);
    return;
  }
  if (state.branding.leaveEnabled === false) {
    showToast("Permohonan balik kampung sedang ditutup (OFF) oleh Admin.");
    return;
  }
  const activeCount = countActiveLeaves(leaves);
  if (activeCount >= MAX_ACTIVE_LEAVES) {
    showToast(`Had maksimum ${MAX_ACTIVE_LEAVES} permohonan aktif dalam satu-satu masa telah dicapai.`);
    return;
  }

  const todayIso = new Date().toISOString().split('T')[0];
  const activeLeaves = (leaves || []).filter(l => String(l.status || "").toUpperCase() !== "DITOLAK" && l.tarikhKeluar && l.tarikhKeluar !== "-");

  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-blue-950">Borang Balik Kampung (${activeCount + 1}/${MAX_ACTIVE_LEAVES})</h3>
        <button onclick="closeModal()" class="text-slate-400"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>

      <div class="p-2.5 rounded-xl bg-blue-50 border border-blue-100 text-xs space-y-0.5">
        <p class="font-extrabold text-blue-950">${profile.nama}</p>
        <p class="text-slate-600">Kelas: ${profile.kelas} • Dorm: ${profile.dorm}</p>
        <p class="text-[10px] font-bold text-blue-700 pt-0.5">*Tarikh Mohon direkodkan secara automatik oleh sistem</p>
      </div>

      ${activeLeaves.length > 0 ? `
        <div class="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 space-y-1">
          <p class="font-extrabold">Tarikh Telah Dipohon (Tidak Boleh Bertindih):</p>
          ${activeLeaves.slice(0, 3).map(al => `
            <p class="text-[10px]">• ${formatMalayDateLabel(al.tarikhKeluar, al.keluarIso)} hingga ${formatMalayDateLabel(al.tarikhPulang, al.pulangIso)} (${al.status})</p>
          `).join('')}
        </div>
      ` : ''}

      <div class="space-y-2.5">
        <div>
          <label class="text-xs font-bold text-slate-700 block mb-1">Tarikh Keluar Asrama</label>
          <input
            id="leave-keluar"
            type="date"
            min="${todayIso}"
            onchange="validateLeaveDatesLive(null)"
            class="w-full bg-white px-3 py-2.5 rounded-xl border border-blue-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600"
          />
        </div>

        <div>
          <label class="text-xs font-bold text-slate-700 block mb-1">Tarikh Pulang Asrama</label>
          <input
            id="leave-pulang"
            type="date"
            min="${todayIso}"
            onchange="validateLeaveDatesLive(null)"
            class="w-full bg-white px-3 py-2.5 rounded-xl border border-blue-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600"
          />
        </div>

        <div id="leave-date-warning" class="hidden p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-700 flex items-center gap-2"></div>

        <button id="btn-submit-leave" onclick="submitLeaveRequest()" class="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow flex items-center justify-center gap-2 transition">
          Hantar Permohonan Balik Kampung
        </button>
      </div>
    </div>
  `);
}

async function submitLeaveRequest() {
  const { profile, leaves } = state.guardianChildData;
  const tarikhKeluar = document.getElementById('leave-keluar').value.trim();
  const tarikhPulang = document.getElementById('leave-pulang').value.trim();

  if (!tarikhKeluar || !tarikhPulang) {
    showToast("Sila pilih Tarikh Keluar Asrama dan Tarikh Pulang Asrama daripada kalendar.");
    return;
  }

  if (tarikhPulang < tarikhKeluar) {
    showToast("Tarikh Pulang Asrama tidak boleh lebih awal daripada Tarikh Keluar Asrama.");
    return;
  }

  if (countActiveLeaves(leaves) >= MAX_ACTIVE_LEAVES) {
    showToast(`Had maksimum ${MAX_ACTIVE_LEAVES} permohonan aktif dalam satu-satu masa telah dicapai.`);
    return;
  }

  const overlap = findOverlappingLeave(tarikhKeluar, tarikhPulang, leaves, null);
  if (overlap) {
    showToast(`Tarikh bertindih dengan Permohonan #${overlap.bil}.`);
    return;
  }

  const btn = document.getElementById('btn-submit-leave');
  btn.disabled = true;
  btn.innerHTML = `${getSpinnerSvg("w-4 h-4 text-white")} <span>Menghantar permohonan...</span>`;

  const res = await callApi({
    action: 'submitLeave',
    email: profile.email,
    nama: profile.nama,
    dorm: profile.dorm,
    kelas: profile.kelas,
    tarikhKeluar,
    tarikhPulang
  });

  if (res.status === 'success') {
    if (Array.isArray(res.leaves)) {
      state.guardianChildData.leaves = res.leaves;
      localStorage.setItem('easrama_guardian_data', JSON.stringify(state.guardianChildData));
      if (state.studentData && state.studentData.profile && state.studentData.profile.email === profile.email) {
        state.studentData.leaves = res.leaves;
        sessionStorage.setItem('easrama_student_data', JSON.stringify(state.studentData));
      }
    }
    closeModal();
    renderCurrentTab();
    showToast("Permohonan berjaya dihantar!");
  } else {
    btn.disabled = false;
    btn.textContent = "Hantar Permohonan Balik Kampung";
    showToast(res.message || "Gagal menghantar permohonan.");
  }
}

function openEditLeaveModal(rowNumber, currentKeluarIso, currentPulangIso, bil) {
  const { profile } = state.guardianChildData;
  const todayIso = new Date().toISOString().split('T')[0];

  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-blue-950">Edit Permohonan #${bil}</h3>
        <button onclick="closeModal()" class="text-slate-400"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>

      <div class="p-2.5 rounded-xl bg-blue-50 border border-blue-100 text-xs space-y-0.5">
        <p class="font-extrabold text-blue-950">${profile.nama}</p>
        <p class="text-[11px] text-slate-600">Pilih tarikh baharu pada kalendar di bawah:</p>
      </div>

      <div class="space-y-2.5">
        <div>
          <label class="text-xs font-bold text-slate-700 block mb-1">Tarikh Keluar Asrama (Baharu)</label>
          <input
            id="leave-keluar"
            type="date"
            value="${currentKeluarIso}"
            min="${todayIso}"
            onchange="validateLeaveDatesLive(${rowNumber})"
            class="w-full bg-white px-3 py-2.5 rounded-xl border border-blue-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600"
          />
        </div>

        <div>
          <label class="text-xs font-bold text-slate-700 block mb-1">Tarikh Pulang Asrama (Baharu)</label>
          <input
            id="leave-pulang"
            type="date"
            value="${currentPulangIso}"
            min="${currentKeluarIso || todayIso}"
            onchange="validateLeaveDatesLive(${rowNumber})"
            class="w-full bg-white px-3 py-2.5 rounded-xl border border-blue-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600"
          />
        </div>

        <div id="leave-date-warning" class="hidden p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-700 flex items-center gap-2"></div>

        <button id="btn-submit-leave" onclick="submitEditLeave(${rowNumber})" class="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow flex items-center justify-center gap-2 transition">
          Simpan Perubahan Tarikh
        </button>
      </div>
    </div>
  `);
}

async function submitEditLeave(rowNumber) {
  const { profile, leaves } = state.guardianChildData;
  const tarikhKeluar = document.getElementById('leave-keluar').value.trim();
  const tarikhPulang = document.getElementById('leave-pulang').value.trim();

  if (!tarikhKeluar || !tarikhPulang) {
    showToast("Sila pilih kedua-dua tarikh daripada kalendar.");
    return;
  }
  if (tarikhPulang < tarikhKeluar) {
    showToast("Tarikh Pulang tidak boleh lebih awal daripada Tarikh Keluar.");
    return;
  }

  const overlap = findOverlappingLeave(tarikhKeluar, tarikhPulang, leaves, rowNumber);
  if (overlap) {
    showToast(`Tarikh bertindih dengan Permohonan #${overlap.bil}.`);
    return;
  }

  const btn = document.getElementById('btn-submit-leave');
  btn.disabled = true;
  btn.innerHTML = `${getSpinnerSvg("w-4 h-4 text-white")} <span>Menyimpan perubahan...</span>`;

  const res = await callApi({
    action: 'editLeave',
    email: profile.email,
    rowNumber: rowNumber,
    tarikhKeluar: tarikhKeluar,
    tarikhPulang: tarikhPulang
  });

  if (res.status === 'success') {
    if (Array.isArray(res.leaves)) {
      state.guardianChildData.leaves = res.leaves;
      localStorage.setItem('easrama_guardian_data', JSON.stringify(state.guardianChildData));
      if (state.studentData && state.studentData.profile && state.studentData.profile.email === profile.email) {
        state.studentData.leaves = res.leaves;
        sessionStorage.setItem('easrama_student_data', JSON.stringify(state.studentData));
      }
    }
    closeModal();
    renderCurrentTab();
    showToast("Tarikh permohonan berjaya dikemas kini!");
  } else {
    btn.disabled = false;
    btn.textContent = "Simpan Perubahan Tarikh";
    showToast(res.message || "Gagal mengemas kini permohonan.");
  }
}

function confirmDeleteLeave(rowNumber, bil) {
  openModal(`
    <div class="text-center space-y-3">
      <div class="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
        <i data-lucide="trash-2" class="w-6 h-6"></i>
      </div>
      <h3 class="text-base font-extrabold text-blue-950">Padam Permohonan #${bil}?</h3>
      <p class="text-xs text-slate-600 leading-relaxed">
        Adakah anda pasti mahu memadam rekod permohonan balik kampung ini? Tindakan ini akan membuang rekod tersebut daripada senarai.
      </p>
      <div class="grid grid-cols-2 gap-2 pt-1">
        <button onclick="closeModal()" class="py-2.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold">Batal</button>
        <button id="btn-confirm-delete-leave" onclick="executeDeleteLeave(${rowNumber})" class="py-2.5 bg-rose-600 text-white rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5">Ya, Padam</button>
      </div>
    </div>
  `);
}

async function executeDeleteLeave(rowNumber) {
  const { profile } = state.guardianChildData;
  const btn = document.getElementById('btn-confirm-delete-leave');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `${getSpinnerSvg("w-3.5 h-3.5 text-white")} <span>Memadam...</span>`;
  }

  const res = await callApi({
    action: 'deleteLeave',
    email: profile.email,
    rowNumber: rowNumber
  });

  if (res.status === 'success') {
    if (Array.isArray(res.leaves)) {
      state.guardianChildData.leaves = res.leaves;
      localStorage.setItem('easrama_guardian_data', JSON.stringify(state.guardianChildData));
      if (state.studentData && state.studentData.profile && state.studentData.profile.email === profile.email) {
        state.studentData.leaves = res.leaves;
        sessionStorage.setItem('easrama_student_data', JSON.stringify(state.studentData));
      }
    }
    closeModal();
    renderCurrentTab();
    showToast("Permohonan berjaya dipadam.");
  } else {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Ya, Padam";
    }
    showToast(res.message || "Gagal memadam permohonan.");
  }
}

// ==========================================
// 7. TAB ANALITIK (PAPARAN RINGKASAN ANALITIK DIPERKEMAS)
// ==========================================
function renderAnalitik(container) {
  const activeRecord = state.studentData || state.guardianChildData;
  if (!activeRecord) {
    container.innerHTML = `
      <div class="ios-card p-5 text-center space-y-3 border border-blue-100">
        <div class="w-12 h-12 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center mx-auto">
          <i data-lucide="bar-chart-3" class="w-6 h-6"></i>
        </div>
        <h3 class="text-base font-extrabold text-blue-950">Analitik Kehadiran Terkawal</h3>
        <p class="text-xs text-slate-500 leading-relaxed">
          Demi keselamatan privasi pelajar, analitik kehadiran pagi & malam hanya dipaparkan selepas pelajar log masuk atau penjaga mengimbas Kod QR anak mereka.
        </p>
        <div class="flex gap-2 justify-center pt-1">
          <button onclick="switchTab('pelajar')" class="bg-blue-600 text-white text-xs font-bold px-4 py-2 rounded-xl">Log Masuk Pelajar</button>
          <button onclick="switchTab('penjaga')" class="bg-blue-800 text-white text-xs font-bold px-4 py-2 rounded-xl">Portal Penjaga</button>
        </div>
      </div>
    `;
    return;
  }

  const { profile, attendance, rawAttendance } = activeRecord;
  const overallRate = getAttendanceRate(attendance);
  const elig = evaluateConsecutiveAdaEligibility(activeRecord);

  const records = Array.isArray(rawAttendance) ? rawAttendance : [];
  const start = state.analitikStartDate;
  const end = state.analitikEndDate;
  const isFiltered = Boolean(start || end);

  const filteredRecords = records.filter(r => {
    const d = r.isoDate || "";
    if (!d) return false;
    if (start && d < start) return false;
    if (end && d > end) return false;
    return true;
  });

  const totalDays = filteredRecords.length;
  const fullAdaDays = filteredRecords.filter(r => r.overallStatus === 'ADA' || (r.pagiHadir && r.malamHadir)).length;
  const pagiHadirCount = filteredRecords.filter(r => r.pagiHadir).length;
  const malamHadirCount = filteredRecords.filter(r => r.malamHadir).length;
  const totalAttendedSlots = pagiHadirCount + malamHadirCount;
  const totalSlots = totalDays * 2;
  const tidakHadirCount = filteredRecords.filter(r => !r.pagiHadir || !r.malamHadir).length;
  const filteredRate = totalSlots > 0
    ? Math.round((totalAttendedSlots / totalSlots) * 100)
    : 0;

  let rangeBadgeText = "Semua Tarikh";
  if (start && end) rangeBadgeText = `${start} → ${end}`;
  else if (start) rangeBadgeText = `Dari ${start}`;
  else if (end) rangeBadgeText = `Hingga ${end}`;

  container.innerHTML = `
    <div class="ios-card p-4 space-y-3 border border-blue-100">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-base font-extrabold text-blue-950">Analitik Kehadiran DELIMa</h2>
          <p class="text-xs text-slate-500">${profile.nama} (${profile.kelas})</p>
        </div>
        <span class="text-sm font-extrabold px-3 py-1 rounded-xl ${!elig.eligible ? 'bg-rose-100 text-rose-700' : 'bg-blue-100 text-blue-800'}">
          ${overallRate}%
        </span>
      </div>
    </div>

    <div class="ios-card p-4 space-y-3 border border-blue-100">
      <div class="flex items-center justify-between gap-2">
        <div>
          <h3 class="text-base font-extrabold text-blue-950">Kehadiran Pagi & Malam</h3>
          <p class="text-[10px] text-slate-400">Terkini di atas • Paparan: ${filteredRecords.length} daripada ${records.length} hari</p>
        </div>
        <button onclick="resetAnalitikDateFilter()" class="text-[11px] font-extrabold px-3 py-1.5 rounded-xl transition shrink-0 ${
          !isFiltered ? 'bg-blue-600 text-white shadow-xs' : 'bg-blue-900 text-white hover:bg-blue-800'
        }">
          Semua Tarikh
        </button>
      </div>

      <div class="bg-blue-50/60 p-3 rounded-2xl border border-blue-100 space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold text-blue-900 flex items-center gap-1.5">
            <i data-lucide="calendar-range" class="w-3.5 h-3.5 text-blue-600"></i> Tapis Mengikut Tempoh Tarikh
          </span>
          <span class="text-[10px] font-extrabold text-blue-700 bg-white border border-blue-200 px-2 py-0.5 rounded-full">
            ${rangeBadgeText}
          </span>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="text-[10px] font-bold text-slate-500 block mb-1">Tarikh Mula</label>
            <input
              type="date"
              value="${start}"
              onchange="setAnalitikStartDate(this.value)"
              class="w-full bg-white px-2.5 py-1.5 rounded-xl border border-blue-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600"
            />
          </div>
          <div>
            <label class="text-[10px] font-bold text-slate-500 block mb-1">Tarikh Akhir</label>
            <input
              type="date"
              value="${end}"
              onchange="setAnalitikEndDate(this.value)"
              class="w-full bg-white px-2.5 py-1.5 rounded-xl border border-blue-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>
      </div>

      <!-- KAD RINGKASAN ANALISIS KEHADIRAN DIPERKEMAS -->
      <div class="rounded-2xl bg-gradient-to-br from-blue-700 via-blue-800 to-blue-950 p-3.5 text-white space-y-3 shadow-sm">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5">
            <i data-lucide="pie-chart" class="w-4 h-4 text-blue-200"></i>
            <span class="text-xs font-extrabold tracking-tight">Ringkasan Analisis Kehadiran</span>
          </div>
          <span class="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-white text-blue-800 shrink-0">
            ${filteredRate}% Hadir
          </span>
        </div>

        <div class="flex items-center justify-between gap-2 bg-white/10 border border-white/15 rounded-xl px-2.5 py-2 text-[10px]">
          <span class="text-blue-100">Slot Hadir: <strong>${totalAttendedSlots}/${totalSlots}</strong> • Lengkap ADA: <strong>${fullAdaDays}/${totalDays} hari</strong></span>
          <span class="font-extrabold px-2 py-0.5 rounded-full shrink-0 ${
            elig.eligible ? 'bg-blue-400/30 text-white' : 'bg-rose-500/30 text-rose-100'
          }">
            ${elig.eligible ? 'Layak' : 'Belum Layak'} (${elig.consecutiveDays}/${elig.requiredDays}h ADA)
          </span>
        </div>

        <div class="w-full h-2 bg-white/20 rounded-full overflow-hidden">
          <div class="h-full bg-white rounded-full transition-all duration-300" style="width: ${filteredRate}%"></div>
        </div>

        <div class="grid grid-cols-4 gap-1.5 text-center">
          <div class="bg-white/15 rounded-xl p-2">
            <p class="text-sm font-extrabold text-white">${totalDays}</p>
            <p class="text-[9px] font-semibold text-blue-100 leading-tight mt-0.5">Jumlah Hari</p>
          </div>
          <div class="bg-white text-blue-900 rounded-xl p-2 shadow-xs">
            <p class="text-sm font-extrabold text-blue-700">${fullAdaDays}</p>
            <p class="text-[9px] font-bold text-blue-900 leading-tight mt-0.5">Lengkap (ADA)</p>
          </div>
          <div class="bg-white/15 rounded-xl p-2">
            <p class="text-sm font-extrabold text-white">${pagiHadirCount}/${totalDays}</p>
            <p class="text-[9px] font-semibold text-blue-100 leading-tight mt-0.5">Sesi Pagi</p>
          </div>
          <div class="bg-white/15 rounded-xl p-2">
            <p class="text-sm font-extrabold text-white">${malamHadirCount}/${totalDays}</p>
            <p class="text-[9px] font-semibold text-blue-100 leading-tight mt-0.5">Sesi Malam</p>
          </div>
        </div>

        <p class="text-[10px] text-blue-100/90 leading-snug">
          *Peratusan dikira daripada jumlah slot sesi Pagi &amp; Malam hadir (${totalAttendedSlots} daripada ${totalSlots} slot). Kelayakan balik kampung memerlukan <strong>${elig.requiredDays} hari berturut-turut 'ADA'</strong> (semasa: <strong>${elig.consecutiveDays} hari</strong>).
        </p>

        ${tidakHadirCount > 0 ? `
          <p class="text-[10px] text-amber-200 font-semibold flex items-center gap-1 pt-0.5">
            <i data-lucide="alert-circle" class="w-3.5 h-3.5 shrink-0"></i>
            Terdapat ${tidakHadirCount} hari tidak lengkap / tidak hadir dalam tempoh ini.
          </p>
        ` : `
          <p class="text-[10px] text-blue-100 font-semibold flex items-center gap-1 pt-0.5">
            <i data-lucide="check-circle" class="w-3.5 h-3.5 shrink-0"></i>
            Cemerlang! Kehadiran pagi & malam penuh dalam tempoh ini.
          </p>
        `}
      </div>

      <div class="space-y-2.5">
        ${filteredRecords.length === 0 ? `
          <div class="text-center py-6 space-y-1">
            <p class="text-xs font-bold text-slate-500">Tiada rekod kehadiran dijumpai dalam tempoh tarikh yang dipilih.</p>
            <p class="text-[10px] text-slate-400">Tekan butang <strong>Semua Tarikh</strong> di atas untuk melihat keseluruhan rekod.</p>
          </div>
        ` : filteredRecords.map(r => renderCombinedAttendanceCardHtml(r)).join('')}
      </div>
    </div>
  `;
}

// ==========================================
// 8. PANEL ADMIN / WARDEN
// ==========================================
function setAdminSection(sectionName) {
  state.adminSection = sectionName;
  renderCurrentTab();
  if (sectionName === 'DISIPLIN' && typeof loadAdminDisiplin === 'function') {
    loadAdminDisiplin();
  }
}

function setAdminLeaveFilter(filterMode) {
  state.adminLeaveFilter = filterMode;
  renderCurrentTab();
}

function renderAdmin(container) {
  if (!state.adminPass) {
    container.innerHTML = `
      <div class="ios-card p-5 space-y-4 text-center border border-blue-100">
        <div class="w-12 h-12 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center mx-auto">
          <i data-lucide="lock" class="w-6 h-6"></i>
        </div>
        <div>
          <h2 class="text-base font-extrabold text-blue-950">Panel Warden & Admin</h2>
          <p class="text-xs text-slate-500 mt-1">Masukkan kata laluan pentadbir untuk menguruskan pengumuman, pengesahan balik kampung, disiplin, serta tetapan sistem.</p>
        </div>
        <input id="admin-pass-input" type="password" onkeydown="if(event.key==='Enter') loginAdmin()" placeholder="Kata laluan Admin" class="w-full px-3.5 py-2.5 rounded-xl border border-blue-200 text-xs text-center font-bold" />
        <button id="btn-admin-login" onclick="loginAdmin()" class="w-full py-3 bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow flex items-center justify-center gap-2">
          <span>Buka Panel Admin</span>
        </button>
        <div id="admin-login-loader" class="hidden text-left"></div>
      </div>
    `;
    return;
  }

  const previewLogo = state.pendingLogoBase64 !== null ? state.pendingLogoBase64 : state.branding.logoBase64;
  const currentReqDays = state.branding.requiredDays || 3;
  const isLeaveEnabled = state.branding.leaveEnabled !== false;

  const allLeaves = Array.isArray(state.adminLeaves) ? state.adminLeaves : [];
  const pendingLeaves = allLeaves.filter(l => {
    const s = String(l.status || "").toUpperCase();
    return s === "" || s === "MENUNGGU KELULUSAN";
  });
  const approvedLeaves = allLeaves.filter(l => String(l.status || "").toUpperCase() === "DILULUSKAN");

  const currentFilter = state.adminLeaveFilter || 'PENDING';
  let displayedLeaves = allLeaves;
  if (currentFilter === 'PENDING') displayedLeaves = pendingLeaves;
  else if (currentFilter === 'APPROVED') displayedLeaves = approvedLeaves;

  const announcements = Array.isArray(state.announcements) ? state.announcements : [];
  const activeSec = state.adminSection || 'LEAVES';

  let sectionHtml = "";

  if (activeSec === 'LEAVES') {
    sectionHtml = `
      <div class="ios-card p-4 space-y-3 border border-blue-100">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 class="text-base font-extrabold text-blue-950">Permohonan Balik Kampung (${allLeaves.length})</h3>
            <p class="text-[10px] text-slate-400">Belum Lulus: ${pendingLeaves.length} • Telah Lulus: ${approvedLeaves.length}</p>
          </div>
          <button onclick="loadAdminLeaves()" class="text-[11px] font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg flex items-center gap-1">
            <i data-lucide="refresh-cw" class="w-3 h-3"></i> Muat Semula
          </button>
        </div>

        ${pendingLeaves.length > 0 ? `
          <div class="p-3 rounded-2xl bg-gradient-to-r from-blue-600 to-blue-800 text-white flex items-center justify-between gap-2 shadow-xs">
            <div>
              <p class="text-xs font-extrabold">${pendingLeaves.length} Permohonan Belum Diluluskan</p>
              <p class="text-[10px] text-blue-100">Sahkan semua permohonan menunggu secara serentak</p>
            </div>
            <button id="btn-bulk-approve" onclick="confirmBulkApproveLeaves(${pendingLeaves.length})" class="bg-white text-blue-800 hover:bg-blue-50 text-xs font-extrabold px-3.5 py-2 rounded-xl shadow active:scale-95 transition shrink-0 flex items-center gap-1.5">
              <i data-lucide="check-check" class="w-4 h-4"></i> Luluskan Semua (${pendingLeaves.length})
            </button>
          </div>
        ` : ''}

        <div class="grid grid-cols-3 gap-1.5 bg-blue-50/80 p-1.5 rounded-2xl border border-blue-100">
          <button onclick="setAdminLeaveFilter('PENDING')" class="py-2 px-2 rounded-xl text-[11px] font-extrabold transition ${
            currentFilter === 'PENDING' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-blue-700'
          }">
            Belum Lulus (${pendingLeaves.length})
          </button>
          <button onclick="setAdminLeaveFilter('APPROVED')" class="py-2 px-2 rounded-xl text-[11px] font-extrabold transition ${
            currentFilter === 'APPROVED' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-blue-700'
          }">
            Telah Lulus (${approvedLeaves.length})
          </button>
          <button onclick="setAdminLeaveFilter('ALL')" class="py-2 px-2 rounded-xl text-[11px] font-extrabold transition ${
            currentFilter === 'ALL' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-blue-700'
          }">
            Semua (${allLeaves.length})
          </button>
        </div>

        ${displayedLeaves.length === 0 ? `
          <p class="text-xs text-slate-400 text-center py-5">
            ${currentFilter === 'PENDING'
              ? 'Tiada permohonan yang sedang menunggu kelulusan.'
              : currentFilter === 'APPROVED'
              ? 'Belum ada permohonan yang diluluskan.'
              : 'Tiada permohonan balik kampung dalam rekod.'}
          </p>
        ` : displayedLeaves.map(l => {
          const stUpper = String(l.status || "").toUpperCase();
          return `
          <div class="p-3.5 rounded-2xl bg-blue-50/50 border border-blue-100 space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-[10px] font-extrabold text-blue-700">BIL #${l.bil} • ${l.kelas} • ${l.dorm}</span>
              <span class="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                stUpper === 'DILULUSKAN' ? 'bg-blue-600 text-white' :
                stUpper === 'DITOLAK' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
              }">${l.status}</span>
            </div>
            <div>
              <p class="text-xs font-extrabold text-blue-950">${l.nama}</p>
              <p class="text-[11px] text-slate-500">${l.email}</p>
            </div>
            <div class="text-[11px] text-slate-700 bg-white p-2.5 rounded-xl border border-blue-100 space-y-0.5">
              <p><strong>Tarikh Mohon:</strong> ${formatMalayDateLabel(l.tarikhMohon)}</p>
              <p><strong>Tarikh Keluar Asrama:</strong> ${formatMalayDateLabel(l.tarikhKeluar)}</p>
              <p><strong>Tarikh Pulang Asrama:</strong> ${formatMalayDateLabel(l.tarikhPulang)}</p>
            </div>
            <div class="grid grid-cols-2 gap-2 pt-1">
              <button onclick="updateLeaveStatus(${l.rowNumber}, 'DILULUSKAN')" class="py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl active:scale-95 transition">
                Luluskan
              </button>
              <button onclick="updateLeaveStatus(${l.rowNumber}, 'DITOLAK')" class="py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl active:scale-95 transition">
                Tolak
              </button>
            </div>
          </div>
        `;
        }).join('')}
      </div>
    `;
  } else if (activeSec === 'ANNOUNCEMENTS') {
    sectionHtml = `
      <div class="ios-card p-4 space-y-3 border border-blue-100">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <div class="w-8 h-8 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
              <i data-lucide="megaphone" class="w-4 h-4"></i>
            </div>
            <div>
              <h3 class="text-base font-extrabold text-blue-950">Siar Pengumuman Baharu</h3>
              <p class="text-[10px] text-slate-400">Dipaparkan terus pada Dashboard Pengumuman semua pengguna</p>
            </div>
          </div>
          <span class="text-[10px] font-extrabold bg-blue-50 text-blue-700 px-2.5 py-0.5 rounded-full">
            ${announcements.length} Aktif
          </span>
        </div>

        <div class="space-y-2.5">
          <div class="grid grid-cols-3 gap-2">
            <div>
              <label class="text-[10px] font-bold text-slate-600 block mb-1">Kategori</label>
              <select id="admin-ann-category" class="w-full bg-white px-2.5 py-2 rounded-xl border border-blue-200 text-xs font-bold text-blue-950 focus:outline-none focus:border-blue-600">
                <option value="PENTING">PENTING</option>
                <option value="BALIK KAMPUNG">BALIK KAMPUNG</option>
                <option value="AKTIVITI">AKTIVITI</option>
                <option value="UMUM">UMUM</option>
              </select>
            </div>
            <div class="col-span-2">
              <label class="text-[10px] font-bold text-slate-600 block mb-1">Tajuk Pengumuman</label>
              <input id="admin-ann-title" type="text" placeholder="Cth: Makluman Balik Kampung Hujung Minggu" class="w-full bg-white px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600" />
            </div>
          </div>

          <div>
            <label class="text-[10px] font-bold text-slate-600 block mb-1">Kandungan Pengumuman</label>
            <textarea id="admin-ann-content" rows="3" placeholder="Tulis maklumat lengkap pengumuman untuk pelajar dan penjaga..." class="w-full bg-white px-3 py-2 rounded-xl border border-blue-200 text-xs text-slate-800 focus:outline-none focus:border-blue-600"></textarea>
          </div>

          <button id="btn-publish-ann" onclick="publishAdminAnnouncement()" class="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow flex items-center justify-center gap-1.5 active:scale-98 transition">
            <i data-lucide="send" class="w-3.5 h-3.5"></i> Terbitkan Pengumuman
          </button>
        </div>

        ${announcements.length > 0 ? `
          <div class="pt-3 border-t border-blue-100 space-y-2">
            <p class="text-[11px] font-extrabold text-slate-600">Senarai Pengumuman Semasa (${announcements.length}):</p>
            ${announcements.map(a => `
              <div class="p-3 rounded-2xl bg-blue-50/50 border border-blue-100 flex items-start justify-between gap-2">
                <div class="min-w-0 space-y-1">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="text-[9px] font-extrabold px-2 py-0.5 rounded-full ${getAnnouncementBadgeStyle(a.kategori)}">${a.kategori}</span>
                    <span class="text-[10px] text-slate-400">${a.tarikh}</span>
                  </div>
                  <p class="text-xs font-extrabold text-blue-950">${a.tajuk}</p>
                  <p class="text-[11px] text-slate-600 whitespace-pre-line">${a.kandungan}</p>
                </div>
                <button onclick="deleteAdminAnnouncement(${a.rowNumber})" class="p-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl shrink-0 active:scale-95 transition" title="Padam Pengumuman">
                  <i data-lucide="trash-2" class="w-4 h-4"></i>
                </button>
              </div>
            `).join('')}
          </div>
        ` : `
          <p class="text-xs text-slate-400 text-center py-3">Belum ada pengumuman diterbitkan.</p>
        `}
      </div>
    `;
  } else if (activeSec === 'DISIPLIN') {
    sectionHtml = typeof renderAdminDisiplinSectionHtml === 'function'
      ? renderAdminDisiplinSectionHtml()
      : `<p class="text-xs text-slate-400 text-center py-4">Modul disiplin sedang dimuatkan...</p>`;
  } else if (activeSec === 'SETTINGS') {
    sectionHtml = `
      <div class="ios-card p-4 space-y-3 border border-blue-100">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <div class="w-8 h-8 rounded-xl ${isLeaveEnabled ? 'bg-blue-100 text-blue-600' : 'bg-rose-100 text-rose-600'} flex items-center justify-center shrink-0">
              <i data-lucide="power" class="w-4 h-4"></i>
            </div>
            <div>
              <h3 class="text-base font-extrabold text-blue-950">Butang Permohonan Balik Kampung</h3>
              <p class="text-[10px] text-slate-400">Aktifkan (ON) atau matikan (OFF) borang permohonan untuk semua penjaga</p>
            </div>
          </div>
          <span class="text-[10px] font-extrabold px-2.5 py-1 rounded-full shrink-0 ${
            isLeaveEnabled ? 'bg-blue-600 text-white' : 'bg-rose-100 text-rose-700'
          }">
            ${isLeaveEnabled ? 'AKTIF (ON)' : 'TUTUP (OFF)'}
          </span>
        </div>

        <div class="grid grid-cols-2 gap-2 pt-1">
          <button id="btn-leave-on" onclick="toggleAdminLeaveButton(true)" class="py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
            isLeaveEnabled
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100'
          }">
            <i data-lucide="check-circle" class="w-4 h-4"></i> AKTIFKAN (ON)
          </button>
          <button id="btn-leave-off" onclick="toggleAdminLeaveButton(false)" class="py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
            !isLeaveEnabled
              ? 'bg-rose-600 text-white shadow-sm'
              : 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
          }">
            <i data-lucide="x-circle" class="w-4 h-4"></i> MATIKAN (OFF)
          </button>
        </div>
      </div>

      <div class="ios-card p-4 space-y-3 border border-blue-100">
        <div class="flex items-center gap-2">
          <div class="w-8 h-8 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <i data-lucide="calendar-check-2" class="w-4 h-4"></i>
          </div>
          <div>
            <h3 class="text-base font-extrabold text-blue-950">Syarat Kelayakan Balik Kampung</h3>
            <p class="text-[10px] text-slate-400">Bilangan hari berturut-turut pelajar mesti berstatus 'ADA' (Hadir Pagi & Malam) dari tarikh mohon</p>
          </div>
        </div>

        <div class="flex items-center gap-2 bg-blue-50/60 p-3 rounded-2xl border border-blue-100">
          <div class="flex-1">
            <label class="text-[11px] font-bold text-blue-950 block mb-1">Bilangan Hari Berturut-Turut 'ADA'</label>
            <input id="admin-required-days-input" type="number" min="1" max="60" value="${currentReqDays}" class="w-full bg-white px-3 py-2 rounded-xl border border-blue-200 text-xs font-extrabold text-blue-950 focus:outline-none focus:border-blue-600" />
          </div>
          <button id="btn-save-leave-rule" onclick="saveAdminLeaveRule()" class="mt-4 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow active:scale-95 transition shrink-0">
            Simpan Syarat
          </button>
        </div>
      </div>

      <div class="ios-card p-4 space-y-3 border border-blue-100">
        <div class="flex items-center gap-2">
          <div class="w-8 h-8 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
            <i data-lucide="image" class="w-4 h-4"></i>
          </div>
          <div>
            <h3 class="text-base font-extrabold text-blue-950">Tetapan Tajuk & Logo Sistem</h3>
            <p class="text-[10px] text-slate-400">Perubahan akan dipaparkan pada bahagian atas aplikasi semua pengguna</p>
          </div>
        </div>

        <div class="space-y-2.5">
          <div>
            <label class="text-xs font-bold text-slate-700 block mb-1">Tajuk Utama Sistem</label>
            <textarea id="admin-system-title-input" rows="2" class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600">${state.branding.title || DEFAULT_SYSTEM_TITLE}</textarea>
          </div>

          <div>
            <label class="text-xs font-bold text-slate-700 block mb-1">Logo Kolej / Asrama (PNG / JPG)</label>
            <div class="flex items-center gap-3 bg-blue-50/50 p-2.5 rounded-2xl border border-blue-100">
              <div id="admin-logo-preview" class="w-12 h-12 rounded-xl bg-white border border-blue-200 flex items-center justify-center overflow-hidden shrink-0 p-1">
                ${previewLogo
                  ? `<img src="${previewLogo}" alt="Pratonton Logo" class="w-full h-full object-contain" />`
                  : `<i data-lucide="school" class="w-5 h-5 text-blue-400"></i>`}
              </div>
              <div class="flex-1 space-y-1.5">
                <input id="admin-logo-file" type="file" accept="image/*" onchange="handleLogoFileSelect(this)" class="block w-full text-[11px] text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[11px] file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-700" />
                ${previewLogo ? `
                  <button type="button" onclick="clearAdminLogo()" class="text-[10px] font-bold text-rose-600 hover:underline">Buang Logo (Guna Ikon Lalai)</button>
                ` : ''}
              </div>
            </div>
          </div>

          <button id="btn-save-branding" onclick="saveAdminBranding()" class="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow active:scale-98 transition">
            Simpan Tajuk & Logo Sistem
          </button>
        </div>
      </div>
    `;
  }

  container.innerHTML = `
    <div class="ios-card p-4 space-y-3 border border-blue-100">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-base font-extrabold text-blue-950">Panel Kawalan Warden</h2>
          <p class="text-xs text-slate-500">Pilih bahagian pengurusan di bawah</p>
        </div>
        <div class="flex gap-2">
          <button onclick="loadAdminLeaves()" class="text-xs font-bold text-blue-700 bg-blue-50 px-3 py-1.5 rounded-xl">Refresh</button>
          <button onclick="logoutAdmin()" class="text-xs font-bold text-rose-600 bg-rose-50 px-3 py-1.5 rounded-xl">Kunci</button>
        </div>
      </div>

      <div class="grid grid-cols-4 gap-1.5 pt-1">
        <button onclick="setAdminSection('LEAVES')" class="p-2 rounded-2xl border flex flex-col items-center justify-center gap-1 transition relative ${
          activeSec === 'LEAVES'
            ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
            : 'bg-blue-50/60 text-blue-950 border-blue-100 hover:bg-blue-100/70'
        }">
          ${pendingLeaves.length > 0 ? `
            <span class="absolute -top-1.5 -right-1 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full ${
              activeSec === 'LEAVES' ? 'bg-amber-300 text-blue-950' : 'bg-rose-600 text-white'
            }">${pendingLeaves.length}</span>
          ` : ''}
          <i data-lucide="file-check-2" class="w-4 h-4"></i>
          <span class="text-[9px] font-extrabold leading-tight text-center">Permohonan</span>
        </button>

        <button onclick="setAdminSection('ANNOUNCEMENTS')" class="p-2 rounded-2xl border flex flex-col items-center justify-center gap-1 transition relative ${
          activeSec === 'ANNOUNCEMENTS'
            ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
            : 'bg-blue-50/60 text-blue-950 border-blue-100 hover:bg-blue-100/70'
        }">
          <i data-lucide="megaphone" class="w-4 h-4"></i>
          <span class="text-[9px] font-extrabold leading-tight text-center">Pengumuman</span>
        </button>

        <button onclick="setAdminSection('DISIPLIN')" class="p-2 rounded-2xl border flex flex-col items-center justify-center gap-1 transition relative ${
          activeSec === 'DISIPLIN'
            ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
            : 'bg-rose-50/60 text-rose-950 border-rose-100 hover:bg-rose-100/70'
        }">
          <i data-lucide="shield-alert" class="w-4 h-4"></i>
          <span class="text-[9px] font-extrabold leading-tight text-center">Disiplin</span>
        </button>

        <button onclick="setAdminSection('SETTINGS')" class="p-2 rounded-2xl border flex flex-col items-center justify-center gap-1 transition relative ${
          activeSec === 'SETTINGS'
            ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
            : 'bg-blue-50/60 text-blue-950 border-blue-100 hover:bg-blue-100/70'
        }">
          <i data-lucide="settings" class="w-4 h-4"></i>
          <span class="text-[9px] font-extrabold leading-tight text-center">Setting</span>
        </button>
      </div>
    </div>

    ${sectionHtml}
  `;
}

async function publishAdminAnnouncement() {
  const categoryEl = document.getElementById('admin-ann-category');
  const titleEl = document.getElementById('admin-ann-title');
  const contentEl = document.getElementById('admin-ann-content');

  const kategori = categoryEl ? categoryEl.value : "UMUM";
  const tajuk = titleEl ? titleEl.value.trim() : "";
  const kandungan = contentEl ? contentEl.value.trim() : "";

  if (!tajuk || !kandungan) {
    showToast("Sila isi tajuk dan kandungan pengumuman.");
    return;
  }

  const btn = document.getElementById('btn-publish-ann');
  btn.disabled = true;
  btn.innerHTML = `${getSpinnerSvg("w-4 h-4 text-white")} <span>Menerbitkan pengumuman...</span>`;

  const res = await callApi({
    action: 'adminAddAnnouncement',
    adminPass: state.adminPass,
    kategori: kategori,
    tajuk: tajuk,
    kandungan: kandungan
  });

  btn.disabled = false;
  btn.innerHTML = `<i data-lucide="send" class="w-3.5 h-3.5"></i> Terbitkan Pengumuman`;

  if (res.status === 'success') {
    if (Array.isArray(res.announcements)) {
      state.announcements = res.announcements;
      localStorage.setItem('easrama_announcements', JSON.stringify(state.announcements));
    }
    renderCurrentTab();
    showToast(res.message || "Pengumuman diterbitkan!");
  } else {
    showToast(res.message || "Gagal menerbitkan pengumuman.");
  }
}

async function deleteAdminAnnouncement(rowNumber) {
  showToast("Memadam pengumuman...");
  const res = await callApi({
    action: 'adminDeleteAnnouncement',
    adminPass: state.adminPass,
    rowNumber: rowNumber
  });

  if (res.status === 'success') {
    if (Array.isArray(res.announcements)) {
      state.announcements = res.announcements;
      localStorage.setItem('easrama_announcements', JSON.stringify(state.announcements));
    }
    renderCurrentTab();
    showToast("Pengumuman dipadam.");
  } else {
    showToast(res.message || "Gagal memadam pengumuman.");
  }
}

function confirmBulkApproveLeaves(pendingCount) {
  openModal(`
    <div class="text-center space-y-3">
      <div class="w-12 h-12 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center mx-auto">
        <i data-lucide="check-check" class="w-6 h-6"></i>
      </div>
      <h3 class="text-base font-extrabold text-blue-950">Sahkan Semua (${pendingCount}) Permohonan?</h3>
      <p class="text-xs text-slate-600 leading-relaxed">
        Semua <strong>${pendingCount} permohonan</strong> yang berstatus <em>Menunggu Kelulusan</em> akan ditukar kepada <strong>DILULUSKAN</strong> secara pukal.
      </p>
      <div class="grid grid-cols-2 gap-2 pt-1">
        <button onclick="closeModal()" class="py-2.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold">Batal</button>
        <button id="btn-confirm-bulk-approve" onclick="executeBulkApproveLeaves()" class="py-2.5 bg-blue-600 text-white rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5">Ya, Luluskan Semua</button>
      </div>
    </div>
  `);
}

async function executeBulkApproveLeaves() {
  const btn = document.getElementById('btn-confirm-bulk-approve');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `${getSpinnerSvg("w-3.5 h-3.5 text-white")} <span>Mengesahkan...</span>`;
  }

  const res = await callApi({
    action: 'adminBulkApproveLeaves',
    adminPass: state.adminPass,
    newStatus: 'DILULUSKAN'
  });

  if (res.status === 'success') {
    if (Array.isArray(res.leaves)) {
      state.adminLeaves = res.leaves;
      sessionStorage.setItem('easrama_admin_leaves', JSON.stringify(state.adminLeaves));
    }
    closeModal();
    renderCurrentTab();
    showToast(res.message || "Pengesahan pukal berjaya!");
  } else {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Ya, Luluskan Semua";
    }
    showToast(res.message || "Gagal melaksanakan pengesahan pukal.");
  }
}

async function toggleAdminLeaveButton(enableState) {
  showToast(enableState ? "Mengaktifkan butang balik kampung..." : "Mematikan butang balik kampung...");
  const res = await callApi({
    action: 'adminToggleLeaveButton',
    adminPass: state.adminPass,
    leaveEnabled: enableState
  });

  if (res.status === 'success') {
    state.branding.leaveEnabled = Boolean(res.leaveEnabled);
    localStorage.setItem('easrama_branding', JSON.stringify(state.branding));
    renderCurrentTab();
    showToast(res.message);
  } else {
    showToast(res.message || "Gagal mengemas kini status butang.");
  }
}

async function saveAdminLeaveRule() {
  const input = document.getElementById('admin-required-days-input');
  const days = parseInt(input ? input.value : "3", 10);
  if (isNaN(days) || days < 1 || days > 60) {
    showToast("Masukkan nilai hari antara 1 hingga 60.");
    return;
  }

  const btn = document.getElementById('btn-save-leave-rule');
  btn.disabled = true;
  btn.innerHTML = `${getSpinnerSvg("w-3.5 h-3.5 text-white")} <span>Simpan...</span>`;

  const res = await callApi({
    action: 'adminSaveLeaveRule',
    adminPass: state.adminPass,
    requiredDays: days
  });

  btn.disabled = false;
  btn.textContent = "Simpan Syarat";

  if (res.status === 'success') {
    state.branding.requiredDays = res.requiredDays;
    localStorage.setItem('easrama_branding', JSON.stringify(state.branding));
    showToast(res.message || "Syarat balik kampung dikemas kini!");
    renderCurrentTab();
  } else {
    showToast(res.message || "Gagal menyimpan syarat.");
  }
}

function handleLogoFileSelect(input) {
  const file = input.files && input.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      const maxDim = 160;
      let w = img.width;
      let h = img.height;
      if (w > maxDim || h > maxDim) {
        if (w > h) {
          h = Math.round((h * maxDim) / w);
          w = maxDim;
        } else {
          w = Math.round((w * maxDim) / h);
          h = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);

      const compressedDataUrl = canvas.toDataURL('image/png', 0.85);
      state.pendingLogoBase64 = compressedDataUrl;
      renderCurrentTab();
      showToast("Logo sedia untuk disimpan. Tekan 'Simpan Tajuk & Logo Sistem'.");
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function clearAdminLogo() {
  state.pendingLogoBase64 = "";
  renderCurrentTab();
}

async function saveAdminBranding() {
  const titleInput = document.getElementById('admin-system-title-input');
  const newTitle = (titleInput ? titleInput.value.trim() : "") || DEFAULT_SYSTEM_TITLE;
  const logoToSave = state.pendingLogoBase64 !== null ? state.pendingLogoBase64 : state.branding.logoBase64;

  const btn = document.getElementById('btn-save-branding');
  btn.disabled = true;
  btn.innerHTML = `${getSpinnerSvg("w-4 h-4 text-white")} <span>Menyimpan Tetapan...</span>`;

  const res = await callApi({
    action: 'adminSaveBranding',
    adminPass: state.adminPass,
    title: newTitle,
    logoBase64: logoToSave
  });

  btn.disabled = false;
  btn.textContent = "Simpan Tajuk & Logo Sistem";

  if (res.status === 'success') {
    state.branding.title = res.title;
    state.branding.logoBase64 = res.logoBase64;
    state.pendingLogoBase64 = null;
    localStorage.setItem('easrama_branding', JSON.stringify(state.branding));
    applyBrandingToHeader();
    renderCurrentTab();
    showToast("Tajuk dan logo sistem berjaya disimpan!");
  } else {
    showToast(res.message || "Gagal menyimpan tetapan.");
  }
}

async function loginAdmin() {
  const pass = document.getElementById('admin-pass-input').value.trim();
  if (!pass) {
    showToast("Sila masukkan kata laluan Admin.");
    return;
  }

  const btn = document.getElementById('btn-admin-login');
  const loader = document.getElementById('admin-login-loader');
  btn.disabled = true;
  btn.classList.add('opacity-80', 'cursor-not-allowed');
  btn.innerHTML = `${getSpinnerSvg("w-4 h-4 text-white")} <span>Mengesahkan Admin...</span>`;
  if (loader) {
    loader.innerHTML = getLoadingCardHtml("Membuka Panel Kawalan Warden...", "Sedang memuatkan senarai permohonan dan pengumuman.");
    loader.classList.remove('hidden');
  }

  const res = await callApi({ action: 'adminGetLeaves', adminPass: pass });

  if (res.status === 'success') {
    state.adminPass = pass;
    state.adminLeaves = res.leaves || [];
    sessionStorage.setItem('easrama_admin_leaves', JSON.stringify(state.adminLeaves));
    if (res.requiredDays) {
      state.branding.requiredDays = res.requiredDays;
    }
    if (res.leaveEnabled !== undefined) {
      state.branding.leaveEnabled = Boolean(res.leaveEnabled);
    }
    if (Array.isArray(res.announcements)) {
      state.announcements = res.announcements;
      localStorage.setItem('easrama_announcements', JSON.stringify(state.announcements));
    }
    localStorage.setItem('easrama_branding', JSON.stringify(state.branding));
    state.pendingLogoBase64 = null;
    sessionStorage.setItem('easrama_admin_pass', pass);
    if (typeof loadAdminDisiplin === 'function') loadAdminDisiplin();
    showToast("Log masuk Admin berjaya.");
    renderCurrentTab();
  } else {
    btn.disabled = false;
    btn.classList.remove('opacity-80', 'cursor-not-allowed');
    btn.innerHTML = `<span>Buka Panel Admin</span>`;
    if (loader) loader.classList.add('hidden');
    showToast(res.message || "Kata laluan Admin salah!");
  }
}

async function loadAdminLeaves() {
  if (!state.adminPass) return;
  showToast("Memuatkan permohonan terkini...");
  const res = await callApi({ action: 'adminGetLeaves', adminPass: state.adminPass });
  if (res.status === 'success') {
    state.adminLeaves = res.leaves || [];
    sessionStorage.setItem('easrama_admin_leaves', JSON.stringify(state.adminLeaves));
    if (res.requiredDays) {
      state.branding.requiredDays = res.requiredDays;
    }
    if (res.leaveEnabled !== undefined) {
      state.branding.leaveEnabled = Boolean(res.leaveEnabled);
    }
    if (Array.isArray(res.announcements)) {
      state.announcements = res.announcements;
      localStorage.setItem('easrama_announcements', JSON.stringify(state.announcements));
    }
    localStorage.setItem('easrama_branding', JSON.stringify(state.branding));
    if (typeof loadAdminDisiplin === 'function') loadAdminDisiplin();
    renderCurrentTab();
    showToast("Senarai dikemas kini.");
  }
}

function logoutAdmin() {
  state.adminPass = null;
  state.adminLeaves = [];
  state.pendingLogoBase64 = null;
  sessionStorage.removeItem('easrama_admin_pass');
  sessionStorage.removeItem('easrama_admin_leaves');
  sessionStorage.removeItem('easrama_disiplin_records');
  sessionStorage.removeItem('easrama_disiplin_students');
  switchTab('home');
}

async function updateLeaveStatus(rowNumber, newStatus) {
  showToast("Menyimpan pengesahan...");
  const res = await callApi({
    action: 'adminUpdateLeave',
    adminPass: state.adminPass,
    rowNumber,
    newStatus
  });
  if (res.status === 'success') {
    if (Array.isArray(res.leaves)) {
      state.adminLeaves = res.leaves;
      sessionStorage.setItem('easrama_admin_leaves', JSON.stringify(state.adminLeaves));
      renderCurrentTab();
    } else {
      await loadAdminLeaves();
    }
    showToast(`Status dikemas kini kepada: ${newStatus}`);
  } else {
    showToast(res.message || "Gagal mengemas kini status.");
  }
}

// Mulakan Aplikasi, Kemas Kini Status Butang Pasang & Selaraskan Data
updateInstallButtonVisibility();
applyBrandingToHeader();
fetchRemoteBranding();
syncGuardianDataSilent();
syncAdminLeavesSilent();
switchTab('home');
