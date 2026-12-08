// ==========================================
// 1. DAFTAR SERVICE WORKER & PWA INSTALL
// ==========================================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      reg.update();
    }).catch(() => {});
  });
}

let deferredPrompt;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
});

function triggerInstall() {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(() => { deferredPrompt = null; });
  } else {
    openModal(`
      <div class="text-center space-y-3">
        <div class="w-12 h-12 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center mx-auto">
          <i data-lucide="smartphone" class="w-6 h-6"></i>
        </div>
        <h3 class="text-base font-extrabold text-slate-900">Pasang Aplikasi ke Telefon</h3>
        <p class="text-xs text-slate-600 leading-relaxed">
          Untuk paparan skrin penuh seperti aplikasi sebenar:<br><br>
          <strong>Android (Chrome):</strong> Tekan ikon 3 titik (⋮) di penjuru atas kanan dan pilih <strong>"Add to Home screen" / "Install app"</strong>.<br><br>
          <strong>iPhone (Safari):</strong> Tekan ikon <strong>Share</strong> di bawah dan pilih <strong>"Add to Home Screen"</strong>.
        </p>
        <button onclick="closeModal()" class="w-full py-2.5 bg-slate-900 text-white rounded-xl text-xs font-bold">Faham</button>
      </div>
    `);
  }
}

// ==========================================
// 2. KONFIGURASI GOOGLE APPS SCRIPT API TERKINI
// ==========================================
const API_URL = "https://script.google.com/macros/s/AKfycbxF-MG_CvYMu0ma41e40zi3trb2o7GXmKP3U8WNu4R977g6LKg-IFFDXb8m6g0rNCa2Dw/exec";

let state = {
  currentTab: 'home',
  studentData: JSON.parse(sessionStorage.getItem('easrama_student_data')) || null,
  guardianChildData: JSON.parse(localStorage.getItem('easrama_guardian_data')) || null,
  adminPass: sessionStorage.getItem('easrama_admin_pass') || null,
  adminLeaves: [],
  html5QrScanner: null,
  isLoading: false
};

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
// 3. ANALITIK KELAYAKAN KEHADIRAN & FOTO
// ==========================================
function hasMissedAttendance(attendanceList) {
  if (!attendanceList || attendanceList.length === 0) return true;
  return attendanceList.some(r =>
    (r.pagi || "").toUpperCase().includes('GAGAL') ||
    (r.malam || "").toUpperCase().includes('GAGAL') ||
    r.status === 'TIDAK LENGKAP'
  );
}

function getAttendanceRate(attendanceList) {
  if (!attendanceList || attendanceList.length === 0) return 0;
  let totalSlots = attendanceList.length * 2;
  let attended = 0;
  attendanceList.forEach(r => {
    if (!(r.pagi || "").toUpperCase().includes('GAGAL')) attended++;
    if (!(r.malam || "").toUpperCase().includes('GAGAL')) attended++;
  });
  return Math.round((attended / totalSlots) * 100);
}

function formatProfileValue(val) {
  if (!val || val === "MAKLUMAT TIDAK LENGKAP") {
    return `<span class="text-[10px] font-extrabold bg-amber-100 text-amber-800 px-2 py-0.5 rounded">MAKLUMAT TIDAK LENGKAP</span>`;
  }
  return `<span class="text-xs font-bold text-slate-800">${val}</span>`;
}

function renderStudentPhotoHtml(photoUrl, sizeClass = "w-16 h-20") {
  if (photoUrl) {
    return `
      <div class="${sizeClass} rounded-2xl overflow-hidden border-2 border-blue-100 bg-slate-100 shrink-0 shadow-xs">
        <img src="${photoUrl}" alt="Foto Passport Pelajar" class="w-full h-full object-cover" onerror="this.parentElement.innerHTML='<div class=\\'w-full h-full flex flex-col items-center justify-center text-slate-400 p-1 text-center\\'><i data-lucide=\\'user\\' class=\\'w-6 h-6\\'></i><span class=\\'text-[8px] font-bold leading-tight mt-0.5\\'>TIADA FOTO</span></div>'; lucide.createIcons();" />
      </div>
    `;
  }
  return `
    <div class="${sizeClass} rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50 flex flex-col items-center justify-center text-amber-700 p-1 text-center shrink-0">
      <i data-lucide="user" class="w-5 h-5"></i>
      <span class="text-[8px] font-extrabold leading-tight mt-1">TIADA FOTO</span>
    </div>
  `;
}

// ==========================================
// 4. NAVIGASI & PAPARAN UTAMA
// ==========================================
function switchTab(tab) {
  state.currentTab = tab;
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.remove('text-blue-600');
    btn.classList.add('text-slate-400');
  });
  const activeBtn = document.getElementById(`nav-${tab}`);
  if (activeBtn) {
    activeBtn.classList.remove('text-slate-400');
    activeBtn.classList.add('text-blue-600');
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
    <div class="rounded-3xl bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-900 p-5 text-white shadow-lg relative overflow-hidden">
      <div class="relative z-10">
        <span class="text-[10px] font-extrabold uppercase tracking-widest bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 px-2.5 py-1 rounded-full">
          SAMBUNGAN LIVE • eHADIR & eASRAMA
        </span>
        <h2 class="text-xl font-extrabold mt-2.5 leading-snug">Sistem Pemantauan Kehadiran & Balik Kampung</h2>
        <p class="text-xs text-slate-300 mt-1 leading-relaxed">
          Penghantaran kehadiran wajib setiap hari pada jam <strong>7:00–8:00 Pagi</strong> & <strong>7:00–8:00 Malam</strong> melalui AppSheet ID DELIMa.
        </p>
        <div class="flex gap-2 mt-4">
          <button onclick="switchTab('pelajar')" class="bg-white text-slate-900 text-xs font-extrabold px-4 py-2.5 rounded-xl shadow active:scale-95 transition">
            Log Masuk Pelajar
          </button>
          <button onclick="switchTab('penjaga')" class="bg-blue-600/90 border border-blue-400/40 text-white text-xs font-bold px-4 py-2.5 rounded-xl active:scale-95 transition">
            Imbas QR Penjaga
          </button>
        </div>
      </div>
      <i data-lucide="shield-check" class="w-32 h-32 text-white/5 absolute -right-4 -bottom-4"></i>
    </div>

    <div class="ios-card p-4 flex items-center gap-3 bg-emerald-50/60 border-emerald-200/80">
      <div class="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
        <i data-lucide="lock" class="w-5 h-5"></i>
      </div>
      <div>
        <h3 class="text-xs font-extrabold text-emerald-900">Perlindungan Data & Saringan Pelayan Aktif</h3>
        <p class="text-[11px] text-emerald-700 mt-0.5 leading-snug">
          Semua kata laluan disulitkan (SHA-256) dan rekod hanya dipaparkan kepada pemilik ID DELIMa serta penjaga yang sah.
        </p>
      </div>
    </div>

    <div class="ios-card p-4 space-y-2">
      <h3 class="text-sm font-extrabold text-slate-900">Pilih Peranan Pengguna</h3>
      <div class="divide-y divide-slate-100">
        <div onclick="switchTab('pelajar')" class="py-3 flex items-center justify-between cursor-pointer active:bg-slate-50 rounded-xl px-1">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center">
              <i data-lucide="graduation-cap" class="w-5 h-5"></i>
            </div>
            <div>
              <p class="text-xs font-extrabold text-slate-900">Pelajar Asrama</p>
              <p class="text-[11px] text-slate-500">Semak profil sPENDAFTARAN, jana QR & status pulang</p>
            </div>
          </div>
          <span class="text-xs font-bold bg-slate-100 text-blue-600 px-3 py-1.5 rounded-full">Masuk</span>
        </div>

        <div onclick="switchTab('penjaga')" class="py-3 flex items-center justify-between cursor-pointer active:bg-slate-50 rounded-xl px-1">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <i data-lucide="qr-code" class="w-5 h-5"></i>
            </div>
            <div>
              <p class="text-xs font-extrabold text-slate-900">Penjaga / Ibu Bapa</p>
              <p class="text-[11px] text-slate-500">Imbas QR anak, pantau kehadiran & mohon pulang</p>
            </div>
          </div>
          <span class="text-xs font-bold bg-slate-100 text-emerald-600 px-3 py-1.5 rounded-full">Imbas</span>
        </div>

        <div onclick="switchTab('admin')" class="py-3 flex items-center justify-between cursor-pointer active:bg-slate-50 rounded-xl px-1">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center">
              <i data-lucide="shield" class="w-5 h-5"></i>
            </div>
            <div>
              <p class="text-xs font-extrabold text-slate-900">Warden & Pentadbir</p>
              <p class="text-[11px] text-slate-500">Semak dan sahkan permohonan balik kampung</p>
            </div>
          </div>
          <span class="text-xs font-bold bg-slate-100 text-amber-700 px-3 py-1.5 rounded-full">Admin</span>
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
// 5. PORTAL PELAJAR (GAMBAR PASSPORT + PROFIL + QR)
// ==========================================
function renderPelajar(container) {
  if (!state.studentData) {
    container.innerHTML = `
      <div class="ios-card p-5 space-y-4">
        <div class="flex items-center gap-3">
          <div class="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center">
            <i data-lucide="graduation-cap" class="w-6 h-6"></i>
          </div>
          <div>
            <h2 class="text-base font-extrabold text-slate-900">Log Masuk Pelajar</h2>
            <p class="text-xs text-slate-500">Gunakan ID DELIMa berdaftar dalam eHADIR</p>
          </div>
        </div>

        <div class="space-y-3">
          <div>
            <label class="text-xs font-bold text-slate-700 block mb-1">ID DELIMa (E-mel)</label>
            <input id="login-email" type="email" placeholder="contoh: m-8xxxxxxx@moe-dl.edu.my" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-medium focus:outline-none focus:border-blue-600" />
          </div>

          <div>
            <label class="text-xs font-bold text-slate-700 block mb-1">Kata Laluan</label>
            <input id="login-pass" type="password" placeholder="Masukkan kata laluan (atau set baharu)" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-medium focus:outline-none focus:border-blue-600" />
            <p class="text-[10px] text-slate-400 mt-1">*Jika log masuk kali pertama, kata laluan ini akan disimpan terus dalam sPASSWORD.</p>
          </div>

          <button id="btn-student-login" onclick="handleStudentLogin()" class="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow-md active:scale-98 transition">
            Log Masuk / Set Kata Laluan
          </button>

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

  const { profile, attendance, leaves } = state.studentData;
  const missed = hasMissedAttendance(attendance);
  const rate = getAttendanceRate(attendance);

  container.innerHTML = `
    <div class="ios-card p-4 space-y-3">
      <div class="flex items-start justify-between gap-3">
        <div class="flex items-start gap-3">
          ${renderStudentPhotoHtml(profile.photoUrl, "w-16 h-20")}
          <div>
            <span class="text-[10px] font-extrabold bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
              KELAS: ${profile.kelas} • DORM: ${profile.dorm}
            </span>
            <h2 class="text-sm font-extrabold text-slate-900 mt-1.5 leading-snug">${profile.nama}</h2>
            <p class="text-[11px] text-slate-500 mt-0.5 break-all">${profile.email}</p>
          </div>
        </div>
        <button onclick="logoutStudent()" class="text-xs font-bold text-rose-600 bg-rose-50 px-3 py-1.5 rounded-xl shrink-0">Keluar</button>
      </div>

      <div class="p-3 rounded-2xl ${missed ? 'bg-rose-50 border border-rose-200' : 'bg-emerald-50 border border-emerald-200'} flex items-center justify-between">
        <div>
          <p class="text-[11px] font-extrabold ${missed ? 'text-rose-800' : 'text-emerald-800'}">
            ${missed ? 'Amaran: Rekod Kehadiran Tidak Lengkap' : 'Status Kehadiran: Layak Balik Kampung'}
          </p>
          <p class="text-[10px] ${missed ? 'text-rose-600' : 'text-emerald-600'} mt-0.5">
            ${missed ? 'Penjaga tidak dapat memohon balik kampung selagi ada rekod gagal hantar.' : 'Penjaga boleh mengimbas QR di bawah untuk memohon balik kampung.'}
          </p>
        </div>
        <span class="text-lg font-extrabold ${missed ? 'text-rose-700' : 'text-emerald-700'}">${rate}%</span>
      </div>
    </div>

    <!-- Profil Pelajar Dinamik dari sPENDAFTARAN -->
    <div class="ios-card p-4 space-y-2.5">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="text-sm font-extrabold text-slate-900">Profil Pelajar (sPENDAFTARAN)</h3>
          <p class="text-[10px] text-slate-400">Ruangan kosong ditandakan sebagai maklumat tidak lengkap</p>
        </div>
        <button onclick="refreshStudentData()" class="text-xs font-bold text-blue-600 flex items-center gap-1">
          <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i> Segar Semula
        </button>
      </div>
      <div class="divide-y divide-slate-100 text-xs">
        <div class="py-2.5 flex justify-between items-center gap-3">
          <span class="text-slate-500">Photo Passport Berbaju Korporat</span>
          <div>${profile.photoUrl ? '<span class="text-[10px] font-extrabold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded">DIMUAT NAIK</span>' : '<span class="text-[10px] font-extrabold bg-amber-100 text-amber-800 px-2 py-0.5 rounded">MAKLUMAT TIDAK LENGKAP</span>'}</div>
        </div>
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

    <!-- Kod QR untuk Dikongsi Kepada Penjaga -->
    <div class="ios-card p-4 text-center space-y-3">
      <div>
        <h3 class="text-sm font-extrabold text-slate-900">Kod QR Akaun Pelajar</h3>
        <p class="text-[11px] text-slate-500">Kongsikan kod QR ini kepada penjaga anda untuk memautkan pemantauan anak.</p>
      </div>
      <div id="student-qrcode" class="flex justify-center p-3 bg-white rounded-2xl border border-slate-200 w-fit mx-auto"></div>
      <button onclick="copyText('${profile.email}')" class="text-xs font-bold text-blue-600 bg-blue-50 px-4 py-2 rounded-xl inline-flex items-center gap-1.5">
        <i data-lucide="share-2" class="w-3.5 h-3.5"></i> Salin ID DELIMa
      </button>
    </div>

    <!-- Status Permohonan Balik Kampung -->
    <div class="ios-card p-4 space-y-3">
      <h3 class="text-sm font-extrabold text-slate-900">Status Permohonan Balik Kampung</h3>
      ${(!leaves || leaves.length === 0) ? `
        <p class="text-xs text-slate-400 text-center py-3">Tiada permohonan balik kampung dibuat oleh penjaga setakat ini.</p>
      ` : leaves.map(l => `
        <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-bold text-slate-400">Permohonan #${l.bil || '-'}</span>
            <span class="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
              l.status === 'DILULUSKAN' ? 'bg-emerald-100 text-emerald-700' :
              l.status === 'DITOLAK' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
            }">${l.status}</span>
          </div>
          <p class="text-xs font-bold text-slate-800">Tarikh Keluar: ${l.tarikhMohon}</p>
          <p class="text-xs font-bold text-slate-800">Tarikh Pulang: ${l.tarikhPulang}</p>
        </div>
      `).join('')}
    </div>

    <!-- Rekod Kehadiran Harian -->
    <div class="ios-card p-4 space-y-2.5">
      <h3 class="text-sm font-extrabold text-slate-900">Rekod Kehadiran (7-8 PG & 7-8 MLM)</h3>
      ${(!attendance || attendance.length === 0) ? `
        <p class="text-xs text-slate-400 text-center py-3">Tiada rekod kehadiran ditemui dalam sKEHADIRAN.</p>
      ` : attendance.map(a => `
        <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between">
          <div>
            <p class="text-xs font-extrabold text-slate-800">${a.date}</p>
            <p class="text-[11px] text-slate-500 mt-0.5">Pagi (7–8 PG): <strong class="${(a.pagi || '').includes('GAGAL') ? 'text-rose-600' : 'text-emerald-600'}">${a.pagi}</strong></p>
            <p class="text-[11px] text-slate-500">Malam (7–8 MLM): <strong class="${(a.malam || '').includes('GAGAL') ? 'text-rose-600' : 'text-emerald-600'}">${a.malam}</strong></p>
          </div>
          <span class="text-[10px] font-extrabold px-2 py-1 rounded-lg ${a.status === 'LENGKAP' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}">
            ${a.status}
          </span>
        </div>
      `).join('')}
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
        colorDark: "#0F172A",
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
  btn.disabled = true;
  btn.textContent = "Menyemak Pangkalan Data...";

  const res = await callApi({ action: 'studentLogin', email, password });

  btn.disabled = false;
  btn.textContent = "Log Masuk / Set Kata Laluan";

  if (res.status === 'success') {
    state.studentData = {
      profile: res.profile,
      attendance: res.attendance,
      leaves: res.leaves
    };
    sessionStorage.setItem('easrama_student_data', JSON.stringify(state.studentData));
    showToast("Log masuk berjaya!");
    renderCurrentTab();
  } else {
    showToast(res.message || "Gagal log masuk.");
  }
}

async function refreshStudentData() {
  if (!state.studentData) return;
  showToast("Mengemas kini data dari eHADIR...");
  const res = await callApi({ action: 'guardianAccess', email: state.studentData.profile.email });
  if (res.status === 'success') {
    state.studentData = {
      profile: res.profile,
      attendance: res.attendance,
      leaves: res.leaves
    };
    sessionStorage.setItem('easrama_student_data', JSON.stringify(state.studentData));
    renderCurrentTab();
    showToast("Data berjaya dikemas kini.");
  }
}

function logoutStudent() {
  state.studentData = null;
  sessionStorage.removeItem('easrama_student_data');
  renderCurrentTab();
}

function openForgotPasswordModal() {
  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-slate-900">Set Semula Kata Laluan</h3>
        <button onclick="closeModal()" class="text-slate-400 hover:text-slate-700"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>
      <p class="text-xs text-slate-600">Masukkan e-mel ID DELIMa anda. Kod pengesahan (OTP) 6-digit akan dihantar terus ke peti masuk e-mel DELIMa anda.</p>
      <input id="reset-email" type="email" placeholder="m-xxxxxxx@moe-dl.edu.my" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs" />
      <button id="btn-send-otp" onclick="sendResetEmail()" class="w-full py-2.5 bg-blue-600 text-white font-bold text-xs rounded-xl">Hantar Kod OTP ke E-mel DELIMa</button>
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
  btn.textContent = "Menghantar e-mel...";

  const res = await callApi({ action: 'sendResetOtp', email });
  if (res.status !== 'success') {
    btn.disabled = false;
    btn.textContent = "Hantar Kod OTP ke E-mel DELIMa";
    showToast(res.message || "Gagal menghantar e-mel.");
    return;
  }

  openModal(`
    <div class="space-y-3">
      <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
        <strong>E-mel Dihantar!</strong> Sila semak peti masuk <strong>${email}</strong> untuk mendapatkan kod OTP 6-digit.
      </div>
      <div>
        <label class="text-xs font-bold text-slate-700 block mb-1">Kod OTP (Dari E-mel)</label>
        <input id="reset-otp" type="text" placeholder="Masukkan 6 digit kod OTP" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs" />
      </div>
      <div>
        <label class="text-xs font-bold text-slate-700 block mb-1">Kata Laluan Baharu</label>
        <input id="reset-new-pass" type="password" placeholder="Masukkan kata laluan baharu" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs" />
      </div>
      <button id="btn-confirm-reset" onclick="confirmResetPassword('${email}')" class="w-full py-2.5 bg-slate-900 text-white font-bold text-xs rounded-xl">Simpan Kata Laluan Baharu</button>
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
  btn.textContent = "Menyimpan...";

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
// 6. PORTAL PENJAGA (IMBAS QR & BALIK KAMPUNG)
// ==========================================
function renderPenjaga(container) {
  if (!state.guardianChildData) {
    container.innerHTML = `
      <div class="ios-card p-5 space-y-4 text-center">
        <div class="w-14 h-14 rounded-3xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
          <i data-lucide="qr-code" class="w-7 h-7"></i>
        </div>
        <div>
          <h2 class="text-base font-extrabold text-slate-900">Portal Pemantauan Penjaga</h2>
          <p class="text-xs text-slate-500 mt-1 leading-relaxed">
            Imbas <strong>Kod QR</strong> daripada akaun pelajar untuk memautkan maklumat anak anda secara eksklusif. Penjaga hanya boleh melihat rekod anak sendiri sahaja.
          </p>
        </div>

        <button onclick="startQrScanner()" class="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-2xl shadow-md flex items-center justify-center gap-2 active:scale-98 transition">
          <i data-lucide="camera" class="w-4 h-4"></i>
          Imbas Kod QR Anak Sekarang
        </button>

        <div class="relative py-2">
          <div class="absolute inset-0 flex items-center"><div class="w-full border-t border-slate-200"></div></div>
          <div class="relative flex justify-center"><span class="bg-white px-2 text-[10px] font-bold text-slate-400 uppercase">Atau masukkan ID DELIMa anak</span></div>
        </div>

        <div class="flex gap-2">
          <input id="manual-qr-email" type="email" placeholder="ID DELIMa anak (m-xxxx@moe-dl.edu.my)" class="flex-1 px-3 py-2.5 rounded-xl border border-slate-300 text-xs" />
          <button id="btn-link-manual" onclick="linkChildByEmail()" class="bg-slate-900 text-white text-xs font-bold px-4 rounded-xl">Paut</button>
        </div>
      </div>
    `;
    return;
  }

  const { profile, attendance, leaves } = state.guardianChildData;
  const missed = hasMissedAttendance(attendance);
  const rate = getAttendanceRate(attendance);

  container.innerHTML = `
    <div class="ios-card p-4 space-y-3">
      <div class="flex items-start justify-between gap-2">
        <div class="flex items-start gap-3">
          ${renderStudentPhotoHtml(profile.photoUrl, "w-16 h-20")}
          <div>
            <span class="text-[10px] font-extrabold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">ANAK DIPAUTKAN</span>
            <h2 class="text-sm font-extrabold text-slate-900 mt-1 leading-snug">${profile.nama}</h2>
            <p class="text-xs text-slate-500">Kelas: ${profile.kelas} • Dorm: ${profile.dorm}</p>
            <p class="text-[11px] text-slate-400 mt-0.5 break-all">${profile.email}</p>
          </div>
        </div>
        <div class="flex flex-col gap-1.5 items-end shrink-0">
          <button onclick="unlinkGuardianChild()" class="text-[11px] font-bold text-slate-500 bg-slate-100 px-2.5 py-1.5 rounded-xl">Tukar Anak</button>
          <button onclick="refreshGuardianData()" class="text-[11px] font-bold text-blue-600 flex items-center gap-1">
            <i data-lucide="refresh-cw" class="w-3 h-3"></i> Kemas Kini
          </button>
        </div>
      </div>

      ${missed ? `
        <div class="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-1.5">
          <div class="flex items-center gap-2 text-rose-700">
            <i data-lucide="alert-triangle" class="w-5 h-5 shrink-0"></i>
            <h4 class="text-xs font-extrabold">Permohonan Balik Kampung Disekat</h4>
          </div>
          <p class="text-[11px] text-rose-600 leading-relaxed">
            Anak anda didapati <strong>gagal menghantar rekod kehadiran harian</strong> pada sesi wajib (7–8 Pagi / 7–8 Malam). Mengikut peraturan asrama, butang permohonan balik kampung tidak dipaparkan.
          </p>
        </div>
      ` : `
        <div class="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2.5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-extrabold text-emerald-800 flex items-center gap-1.5">
              <i data-lucide="check-circle-2" class="w-4 h-4"></i> Rekod Kehadiran Penuh
            </span>
            <span class="text-xs font-extrabold text-emerald-700">${rate}%</span>
          </div>
          <button onclick="openLeaveRequestModal()" class="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow-md flex items-center justify-center gap-2 active:scale-98 transition">
            <i data-lucide="file-plus-2" class="w-4 h-4"></i>
            Mohon Kebenaran Balik Kampung
          </button>
        </div>
      `}
    </div>

    <div class="ios-card p-4 space-y-2.5">
      <h3 class="text-sm font-extrabold text-slate-900">Pemantauan Kehadiran Harian Anak</h3>
      ${(!attendance || attendance.length === 0) ? `
        <p class="text-xs text-slate-400 text-center py-3">Tiada rekod kehadiran harian dijumpai.</p>
      ` : attendance.map(a => `
        <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between">
          <div>
            <p class="text-xs font-extrabold text-slate-800">${a.date}</p>
            <p class="text-[11px] text-slate-500 mt-0.5">Sesi Pagi (7–8 PG): <strong class="${(a.pagi || '').includes('GAGAL') ? 'text-rose-600' : 'text-emerald-600'}">${a.pagi}</strong></p>
            <p class="text-[11px] text-slate-500">Sesi Malam (7–8 MLM): <strong class="${(a.malam || '').includes('GAGAL') ? 'text-rose-600' : 'text-emerald-600'}">${a.malam}</strong></p>
          </div>
          <span class="text-[10px] font-extrabold px-2 py-1 rounded-lg ${a.status === 'LENGKAP' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}">
            ${a.status}
          </span>
        </div>
      `).join('')}
    </div>

    <div class="ios-card p-4 space-y-2.5">
      <h3 class="text-sm font-extrabold text-slate-900">Rekod Permohonan Balik Kampung</h3>
      ${(!leaves || leaves.length === 0) ? `
        <p class="text-xs text-slate-400 text-center py-2">Tiada permohonan direkodkan.</p>
      ` : leaves.map(l => `
        <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-bold text-slate-400">Permohonan #${l.bil || '-'}</span>
            <span class="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
              l.status === 'DILULUSKAN' ? 'bg-emerald-100 text-emerald-700' :
              l.status === 'DITOLAK' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
            }">${l.status}</span>
          </div>
          <p class="text-xs font-bold text-slate-800">Tarikh Mohon / Keluar: ${l.tarikhMohon}</p>
          <p class="text-xs font-bold text-slate-800">Tarikh Pulang: ${l.tarikhPulang}</p>
        </div>
      `).join('')}
    </div>
  `;
}

function startQrScanner() {
  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-sm font-extrabold text-slate-900">Imbas Kod QR Pelajar</h3>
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
  showToast("Menyemak maklumat pelajar...");
  const res = await callApi({ action: 'guardianAccess', email });
  if (res.status === 'success') {
    state.guardianChildData = {
      profile: res.profile,
      attendance: res.attendance,
      leaves: res.leaves
    };
    localStorage.setItem('easrama_guardian_data', JSON.stringify(state.guardianChildData));
    showToast(`Berjaya dipautkan dengan ${res.profile.nama}`);
    renderCurrentTab();
  } else {
    showToast(res.message || "Maklumat pelajar tidak dijumpai.");
  }
}

async function refreshGuardianData() {
  if (!state.guardianChildData) return;
  await linkChildWithEmailValue(state.guardianChildData.profile.email);
}

function unlinkGuardianChild() {
  state.guardianChildData = null;
  localStorage.removeItem('easrama_guardian_data');
  renderCurrentTab();
}

function openLeaveRequestModal() {
  const { profile } = state.guardianChildData;
  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-slate-900">Borang Balik Kampung</h3>
        <button onclick="closeModal()" class="text-slate-400"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>
      <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-0.5">
        <p class="font-extrabold text-slate-900">${profile.nama}</p>
        <p class="text-slate-500">Kelas: ${profile.kelas} • Dorm: ${profile.dorm}</p>
      </div>
      <div class="space-y-2.5">
        <div>
          <label class="text-xs font-bold text-slate-700 block mb-1">Tarikh & Masa Mohon / Keluar Asrama</label>
          <input id="leave-mohon" type="text" placeholder="Cth: 11/12/2026 (3:00 Petang)" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
        </div>
        <div>
          <label class="text-xs font-bold text-slate-700 block mb-1">Tarikh & Masa Pulang ke Asrama</label>
          <input id="leave-pulang" type="text" placeholder="Cth: 13/12/2026 (6:00 Petang)" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
        </div>
        <button id="btn-submit-leave" onclick="submitLeaveRequest()" class="w-full py-3 bg-blue-600 text-white font-extrabold text-xs rounded-xl shadow">
          Hantar Permohonan ke sPERMOHONAN BALIK KAMPUNG
        </button>
      </div>
    </div>
  `);
}

async function submitLeaveRequest() {
  const { profile } = state.guardianChildData;
  const tarikhMohon = document.getElementById('leave-mohon').value.trim();
  const tarikhPulang = document.getElementById('leave-pulang').value.trim();

  if (!tarikhMohon || !tarikhPulang) {
    showToast("Sila isi tarikh mohon dan tarikh pulang.");
    return;
  }

  const btn = document.getElementById('btn-submit-leave');
  btn.disabled = true;
  btn.textContent = "Menghantar permohonan...";

  const res = await callApi({
    action: 'submitLeave',
    email: profile.email,
    tarikhMohon,
    tarikhPulang
  });

  if (res.status === 'success') {
    closeModal();
    showToast("Permohonan balik kampung berjaya direkodkan!");
    await refreshGuardianData();
  } else {
    btn.disabled = false;
    btn.textContent = "Hantar Permohonan ke sPERMOHONAN BALIK KAMPUNG";
    showToast(res.message || "Gagal menghantar permohonan.");
  }
}

// ==========================================
// 7. TAB REKOD HARIAN
// ==========================================
function renderAnalitik(container) {
  const activeRecord = state.studentData || state.guardianChildData;
  if (!activeRecord) {
    container.innerHTML = `
      <div class="ios-card p-5 text-center space-y-3">
        <div class="w-12 h-12 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center mx-auto">
          <i data-lucide="bar-chart-3" class="w-6 h-6"></i>
        </div>
        <h3 class="text-sm font-extrabold text-slate-900">Analitik Kehadiran Terkawal</h3>
        <p class="text-xs text-slate-500 leading-relaxed">
          Demi keselamatan privasi pelajar, analitik kehadiran harian hanya dipaparkan selepas pelajar log masuk atau penjaga mengimbas Kod QR anak mereka.
        </p>
        <div class="flex gap-2 justify-center pt-1">
          <button onclick="switchTab('pelajar')" class="bg-blue-600 text-white text-xs font-bold px-4 py-2 rounded-xl">Log Masuk Pelajar</button>
          <button onclick="switchTab('penjaga')" class="bg-emerald-600 text-white text-xs font-bold px-4 py-2 rounded-xl">Portal Penjaga</button>
        </div>
      </div>
    `;
    return;
  }

  const { profile, attendance } = activeRecord;
  const rate = getAttendanceRate(attendance);
  const missed = hasMissedAttendance(attendance);

  container.innerHTML = `
    <div class="ios-card p-4 space-y-3">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-base font-extrabold text-slate-900">Analitik Kehadiran DELIMa</h2>
          <p class="text-xs text-slate-500">${profile.nama} (${profile.kelas})</p>
        </div>
        <span class="text-sm font-extrabold px-3 py-1 rounded-xl ${missed ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}">
          ${rate}%
        </span>
      </div>

      <div class="space-y-2 pt-1">
        ${attendance.map(a => `
          <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-xs font-extrabold text-slate-800">${a.date}</span>
              <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full ${a.status === 'LENGKAP' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}">
                ${a.status}
              </span>
            </div>
            <div class="grid grid-cols-2 gap-2 text-[11px]">
              <div class="bg-white p-2 rounded-xl">
                <span class="text-slate-400 block text-[10px]">Sesi Pagi (7-8 PG)</span>
                <strong class="${a.pagi.includes('GAGAL') ? 'text-rose-600' : 'text-emerald-600'}">${a.pagi}</strong>
              </div>
              <div class="bg-white p-2 rounded-xl">
                <span class="text-slate-400 block text-[10px]">Sesi Malam (7-8 MLM)</span>
                <strong class="${a.malam.includes('GAGAL') ? 'text-rose-600' : 'text-emerald-600'}">${a.malam}</strong>
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

// ==========================================
// 8. PANEL ADMIN / WARDEN
// ==========================================
function renderAdmin(container) {
  if (!state.adminPass) {
    container.innerHTML = `
      <div class="ios-card p-5 space-y-4 text-center">
        <div class="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
          <i data-lucide="lock" class="w-6 h-6"></i>
        </div>
        <div>
          <h2 class="text-base font-extrabold text-slate-900">Panel Warden & Admin</h2>
          <p class="text-xs text-slate-500 mt-1">Masukkan kata laluan pentadbir untuk menyemak dan meluluskan permohonan balik kampung dalam tab sPERMOHONAN BALIK KAMPUNG.</p>
        </div>
        <input id="admin-pass-input" type="password" placeholder="Kata laluan Admin" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-center font-bold" />
        <button id="btn-admin-login" onclick="loginAdmin()" class="w-full py-3 bg-slate-900 text-white font-extrabold text-xs rounded-xl shadow">
          Buka Panel Admin
        </button>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="ios-card p-4 flex items-center justify-between">
      <div>
        <h2 class="text-base font-extrabold text-slate-900">Panel Kawalan Warden</h2>
        <p class="text-xs text-slate-500">Tab: sPERMOHONAN BALIK KAMPUNG</p>
      </div>
      <div class="flex gap-2">
        <button onclick="loadAdminLeaves()" class="text-xs font-bold text-blue-600 bg-blue-50 px-3 py-1.5 rounded-xl">Refresh</button>
        <button onclick="logoutAdmin()" class="text-xs font-bold text-rose-600 bg-rose-50 px-3 py-1.5 rounded-xl">Kunci</button>
      </div>
    </div>

    <div class="ios-card p-4 space-y-3">
      <h3 class="text-sm font-extrabold text-slate-900">Senarai Permohonan (${state.adminLeaves.length})</h3>
      ${state.adminLeaves.length === 0 ? `
        <p class="text-xs text-slate-400 text-center py-4">Tiada permohonan balik kampung dalam rekod.</p>
      ` : state.adminLeaves.map(l => `
        <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-extrabold text-blue-600">BIL #${l.bil} • ${l.kelas} • ${l.dorm}</span>
            <span class="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
              l.status === 'DILULUSKAN' ? 'bg-emerald-100 text-emerald-700' :
              l.status === 'DITOLAK' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
            }">${l.status}</span>
          </div>
          <div>
            <p class="text-xs font-extrabold text-slate-900">${l.nama}</p>
            <p class="text-[11px] text-slate-500">${l.email}</p>
          </div>
          <div class="text-[11px] text-slate-700 bg-white p-2.5 rounded-xl border border-slate-200/60 space-y-0.5">
            <p><strong>Tarikh Mohon / Keluar:</strong> ${l.tarikhMohon}</p>
            <p><strong>Tarikh Pulang:</strong> ${l.tarikhPulang}</p>
          </div>
          <div class="grid grid-cols-2 gap-2 pt-1">
            <button onclick="updateLeaveStatus(${l.rowNumber}, 'DILULUSKAN')" class="py-2 bg-emerald-600 text-white text-xs font-bold rounded-xl active:scale-95">
              Luluskan
            </button>
            <button onclick="updateLeaveStatus(${l.rowNumber}, 'DITOLAK')" class="py-2 bg-rose-600 text-white text-xs font-bold rounded-xl active:scale-95">
              Tolak
            </button>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

async function loginAdmin() {
  const pass = document.getElementById('admin-pass-input').value.trim();
  if (!pass) {
    showToast("Sila masukkan kata laluan Admin.");
    return;
  }

  const btn = document.getElementById('btn-admin-login');
  btn.disabled = true;
  btn.textContent = "Mengesahkan...";

  const res = await callApi({ action: 'adminGetLeaves', adminPass: pass });

  btn.disabled = false;
  btn.textContent = "Buka Panel Admin";

  if (res.status === 'success') {
    state.adminPass = pass;
    state.adminLeaves = res.leaves || [];
    sessionStorage.setItem('easrama_admin_pass', pass);
    showToast("Log masuk Admin berjaya.");
    renderCurrentTab();
  } else {
    showToast(res.message || "Kata laluan Admin salah!");
  }
}

async function loadAdminLeaves() {
  if (!state.adminPass) return;
  showToast("Memuatkan permohonan terkini...");
  const res = await callApi({ action: 'adminGetLeaves', adminPass: state.adminPass });
  if (res.status === 'success') {
    state.adminLeaves = res.leaves || [];
    renderCurrentTab();
    showToast("Senarai dikemas kini.");
  }
}

function logoutAdmin() {
  state.adminPass = null;
  state.adminLeaves = [];
  sessionStorage.removeItem('easrama_admin_pass');
  renderCurrentTab();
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
    showToast(`Status dikemas kini kepada: ${newStatus}`);
    await loadAdminLeaves();
  } else {
    showToast(res.message || "Gagal mengemas kini status.");
  }
}

// Mulakan Aplikasi
switchTab('home');
