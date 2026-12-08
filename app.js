// ==========================================
// 1. DAFTAR SERVICE WORKER & PWA INSTALL
// ==========================================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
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
// 2. KONFIGURASI GOOGLE SHEET API & DATA
// ==========================================
// URL Web App Google Apps Script akan dimasukkan di panel Admin atau di sini
const DEFAULT_API_URL = "";

const DEFAULT_STUDENTS = [
  {
    email: "m-1029384@moe-dl.edu.my",
    name: "Ahmad Danial Bin Zulkifli",
    tingkatan: "4 Sains 1",
    dorm: "Blok A - 12",
    password: "",
    attendance: [
      { date: "2026-12-08", pagi: "Hadir (07:14)", malam: "Hadir (19:22)", status: "LENGKAP" },
      { date: "2026-12-07", pagi: "Hadir (07:08)", malam: "Hadir (19:40)", status: "LENGKAP" }
    ]
  },
  {
    email: "m-5566778@moe-dl.edu.my",
    name: "Nurul Aina Binti Roslan",
    tingkatan: "5 Akaun",
    dorm: "Blok Puteri B - 04",
    password: "123",
    attendance: [
      { date: "2026-12-08", pagi: "Hadir (07:31)", malam: "GAGAL HANTAR", status: "TIDAK LENGKAP" },
      { date: "2026-12-07", pagi: "Hadir (07:10)", malam: "Hadir (19:05)", status: "LENGKAP" }
    ]
  }
];

const DEFAULT_LEAVES = [
  {
    id: "BK-2026-001",
    studentEmail: "m-1029384@moe-dl.edu.my",
    studentName: "Ahmad Danial Bin Zulkifli",
    dorm: "Blok A - 12",
    guardianName: "Zulkifli Bin Ahmad",
    guardianPhone: "012-3456789",
    dateOut: "2026-12-11 (Jumaat, 3:00 PM)",
    dateIn: "2026-12-13 (Ahad, 6:00 PM)",
    reason: "Kenduri kahwin kakak di Ipoh",
    status: "DILULUSKAN"
  }
];

let state = {
  currentTab: 'home',
  students: JSON.parse(localStorage.getItem('easrama_students')) || DEFAULT_STUDENTS,
  leaves: JSON.parse(localStorage.getItem('easrama_leaves')) || DEFAULT_LEAVES,
  apiUrl: localStorage.getItem('easrama_api_url') || DEFAULT_API_URL,
  loggedStudentEmail: sessionStorage.getItem('easrama_student_email') || null,
  linkedGuardianEmail: localStorage.getItem('easrama_guardian_child') || null,
  isAdminLoggedIn: sessionStorage.getItem('easrama_admin') === 'true',
  html5QrScanner: null,
  isSyncing: false
};

function saveLocalCache() {
  localStorage.setItem('easrama_students', JSON.stringify(state.students));
  localStorage.setItem('easrama_leaves', JSON.stringify(state.leaves));
  localStorage.setItem('easrama_api_url', state.apiUrl);
}

function showToast(msg) {
  const t = document.getElementById('toast');
  document.getElementById('toast-msg').textContent = msg;
  t.classList.remove('hidden');
  setTimeout(() => t.classList.add('hidden'), 3200);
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

// ==========================================
// 3. KOMUNIKASI DUA HALA KE GOOGLE SHEET API
// ==========================================
async function syncFromGoogleSheet() {
  if (!state.apiUrl) {
    showToast("Sila masukkan URL Google Apps Script di panel Admin.");
    return;
  }
  state.isSyncing = true;
  showToast("Menyegerak data dari Google Sheet...");
  try {
    const response = await fetch(`${state.apiUrl}?action=getAll`);
    const data = await response.json();
    if (data.status === 'success') {
      if (Array.isArray(data.students) && data.students.length > 0) {
        state.students = data.students;
      }
      if (Array.isArray(data.leaves)) {
        state.leaves = data.leaves;
      }
      saveLocalCache();
      renderCurrentTab();
      showToast("Data Google Sheet berjaya dikemas kini!");
    } else {
      showToast("Ralat: " + (data.message || "Gagal membaca data."));
    }
  } catch (err) {
    showToast("Gagal menyambung ke Google Sheet. Semak URL API.");
  } finally {
    state.isSyncing = false;
  }
}

async function postToGoogleSheet(payload) {
  if (!state.apiUrl) return;
  try {
    await fetch(state.apiUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch (err) {
    console.error("Ralat simpan ke Google Sheet:", err);
  }
}

// ==========================================
// 4. LOGIK KELAYAKAN & ANALITIK DELIMA
// ==========================================
function hasMissedAttendance(student) {
  if (!student || !student.attendance || student.attendance.length === 0) return true;
  return student.attendance.some(r =>
    (r.pagi || "").toUpperCase().includes('GAGAL') ||
    (r.malam || "").toUpperCase().includes('GAGAL') ||
    r.status === 'TIDAK LENGKAP'
  );
}

function getAttendanceRate(student) {
  if (!student || !student.attendance || !student.attendance.length) return 0;
  let totalSlots = student.attendance.length * 2;
  let attended = 0;
  student.attendance.forEach(r => {
    if (!(r.pagi || "").toUpperCase().includes('GAGAL')) attended++;
    if (!(r.malam || "").toUpperCase().includes('GAGAL')) attended++;
  });
  return Math.round((attended / totalSlots) * 100);
}

// ==========================================
// 5. NAVIGASI & PAPARAN ANTARAMUKA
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
    analitik: 'Analitik DELIMa',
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
  const totalStudents = state.students.length;
  const compliantCount = state.students.filter(s => !hasMissedAttendance(s)).length;
  const missedCount = totalStudents - compliantCount;
  const pendingLeaves = state.leaves.filter(l => l.status === 'MENUNGGU KELULUSAN').length;

  container.innerHTML = `
    <div class="rounded-3xl bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-900 p-5 text-white shadow-lg relative overflow-hidden">
      <div class="relative z-10">
        <span class="text-[10px] font-extrabold uppercase tracking-widest bg-blue-500/30 border border-blue-400/30 text-blue-200 px-2.5 py-1 rounded-full">
          SISTEM BERSEPADU ASRAMA
        </span>
        <h2 class="text-xl font-extrabold mt-2.5 leading-snug">Rekod Kehadiran Harian & Kebenaran Pulang</h2>
        <p class="text-xs text-slate-300 mt-1 leading-relaxed">
          Penghantaran wajib setiap hari pada jam <strong>7:00–8:00 Pagi</strong> & <strong>7:00–8:00 Malam</strong> melalui AppSheet DELIMa.
        </p>
        <div class="flex gap-2 mt-4">
          <button onclick="switchTab('pelajar')" class="bg-white text-slate-900 text-xs font-extrabold px-4 py-2.5 rounded-xl shadow active:scale-95 transition">
            Log Masuk Pelajar
          </button>
          <button onclick="switchTab('penjaga')" class="bg-blue-600/80 border border-blue-400/40 text-white text-xs font-bold px-4 py-2.5 rounded-xl active:scale-95 transition">
            Imbas QR Penjaga
          </button>
        </div>
      </div>
      <i data-lucide="qr-code" class="w-32 h-32 text-white/5 absolute -right-4 -bottom-4"></i>
    </div>

    <div class="grid grid-cols-3 gap-2.5">
      <div class="ios-card p-3.5 text-center">
        <p class="text-[10px] font-bold text-slate-400 uppercase">Hadir Penuh</p>
        <p class="text-2xl font-extrabold text-emerald-600 mt-1">${compliantCount}</p>
        <p class="text-[10px] text-slate-500 mt-0.5">Layak Balik</p>
      </div>
      <div class="ios-card p-3.5 text-center">
        <p class="text-[10px] font-bold text-slate-400 uppercase">Gagal Hantar</p>
        <p class="text-2xl font-extrabold text-rose-600 mt-1">${missedCount}</p>
        <p class="text-[10px] text-slate-500 mt-0.5">Sekatan Aktif</p>
      </div>
      <div class="ios-card p-3.5 text-center">
        <p class="text-[10px] font-bold text-slate-400 uppercase">Permohonan</p>
        <p class="text-2xl font-extrabold text-amber-600 mt-1">${pendingLeaves}</p>
        <p class="text-[10px] text-slate-500 mt-0.5">Baru / Pending</p>
      </div>
    </div>

    <div class="ios-card p-4 space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-sm font-extrabold text-slate-900">Akses Pantas Pengguna</h3>
        <button onclick="syncFromGoogleSheet()" class="text-xs font-bold text-blue-600 flex items-center gap-1">
          <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i> Sync Sheet
        </button>
      </div>

      <div class="divide-y divide-slate-100">
        <div onclick="switchTab('pelajar')" class="py-3 flex items-center justify-between cursor-pointer active:bg-slate-50 rounded-xl px-1">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center">
              <i data-lucide="key-round" class="w-5 h-5"></i>
            </div>
            <div>
              <p class="text-xs font-extrabold text-slate-900">Pelajar (ID DELIMa)</p>
              <p class="text-[11px] text-slate-500">Set kata laluan, jana QR & semak status</p>
            </div>
          </div>
          <span class="text-xs font-bold bg-slate-100 text-blue-600 px-3 py-1.5 rounded-full">Buka</span>
        </div>

        <div onclick="switchTab('penjaga')" class="py-3 flex items-center justify-between cursor-pointer active:bg-slate-50 rounded-xl px-1">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <i data-lucide="scan-line" class="w-5 h-5"></i>
            </div>
            <div>
              <p class="text-xs font-extrabold text-slate-900">Penjaga / Ibu Bapa</p>
              <p class="text-[11px] text-slate-500">Pantau anak & mohon balik kampung</p>
            </div>
          </div>
          <span class="text-xs font-bold bg-slate-100 text-emerald-600 px-3 py-1.5 rounded-full">Buka</span>
        </div>

        <div onclick="switchTab('admin')" class="py-3 flex items-center justify-between cursor-pointer active:bg-slate-50 rounded-xl px-1">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center">
              <i data-lucide="shield" class="w-5 h-5"></i>
            </div>
            <div>
              <p class="text-xs font-extrabold text-slate-900">Guru & Warden Asrama</p>
              <p class="text-[11px] text-slate-500">Luluskan permohonan & urus Google Sheet</p>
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

// ---------- PORTAL PELAJAR ----------
function renderPelajar(container) {
  const student = state.students.find(s => s.email === state.loggedStudentEmail);

  if (!student) {
    container.innerHTML = `
      <div class="ios-card p-5 space-y-4">
        <div class="flex items-center gap-3">
          <div class="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center">
            <i data-lucide="graduation-cap" class="w-6 h-6"></i>
          </div>
          <div>
            <h2 class="text-base font-extrabold text-slate-900">Log Masuk Pelajar</h2>
            <p class="text-xs text-slate-500">Gunakan e-mel rasmi ID DELIMa anda</p>
          </div>
        </div>

        <div class="space-y-3">
          <div>
            <label class="text-xs font-bold text-slate-700 block mb-1">ID DELIMa (E-mel)</label>
            <input id="login-email" type="email" placeholder="contoh: m-1029384@moe-dl.edu.my" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-medium focus:outline-none focus:border-blue-600" />
          </div>

          <div>
            <label class="text-xs font-bold text-slate-700 block mb-1">Kata Laluan</label>
            <input id="login-pass" type="password" placeholder="Masukkan kata laluan (atau set baharu)" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-medium focus:outline-none focus:border-blue-600" />
            <p class="text-[10px] text-slate-400 mt-1">*Jika log masuk kali pertama, kata laluan akan terus disimpan ke Google Sheet.</p>
          </div>

          <button onclick="handleStudentLogin()" class="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow-md active:scale-98 transition">
            Log Masuk / Set Kata Laluan
          </button>

          <div class="pt-1 text-center">
            <button onclick="openForgotPasswordModal()" class="text-xs font-bold text-blue-600 hover:underline">
              Lupa kata laluan? Hantar kod set semula ke e-mel
            </button>
          </div>
        </div>
      </div>
    `;
    return;
  }

  const studentLeaves = state.leaves.filter(l => l.studentEmail.toLowerCase() === student.email.toLowerCase());
  const missed = hasMissedAttendance(student);

  container.innerHTML = `
    <div class="ios-card p-4 space-y-3">
      <div class="flex items-start justify-between">
        <div>
          <span class="text-[10px] font-extrabold bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">${student.tingkatan} • ${student.dorm}</span>
          <h2 class="text-base font-extrabold text-slate-900 mt-1.5">${student.name}</h2>
          <p class="text-xs text-slate-500">${student.email}</p>
        </div>
        <button onclick="logoutStudent()" class="text-xs font-bold text-rose-600 bg-rose-50 px-3 py-1.5 rounded-xl">Keluar</button>
      </div>

      <div class="p-3 rounded-2xl ${missed ? 'bg-rose-50 border border-rose-200' : 'bg-emerald-50 border border-emerald-200'} flex items-center justify-between">
        <div>
          <p class="text-[11px] font-extrabold ${missed ? 'text-rose-800' : 'text-emerald-800'}">
            ${missed ? 'Amaran: Rekod Kehadiran Tidak Lengkap' : 'Status Kehadiran: Cemerlang'}
          </p>
          <p class="text-[10px] ${missed ? 'text-rose-600' : 'text-emerald-600'} mt-0.5">
            ${missed ? 'Penjaga tidak dapat memohon balik kampung sehingga rekod lengkap.' : 'Penjaga layak memohon kebenaran balik kampung.'}
          </p>
        </div>
        <span class="text-lg font-extrabold ${missed ? 'text-rose-700' : 'text-emerald-700'}">${getAttendanceRate(student)}%</span>
      </div>
    </div>

    <div class="ios-card p-4 text-center space-y-3">
      <div>
        <h3 class="text-sm font-extrabold text-slate-900">Kod QR Akaun Pelajar</h3>
        <p class="text-[11px] text-slate-500">Kongsikan kod QR ini kepada penjaga anda untuk memautkan akaun pemantauan.</p>
      </div>
      <div id="student-qrcode" class="flex justify-center p-3 bg-white rounded-2xl border border-slate-200 w-fit mx-auto"></div>
      <button onclick="copyText('${student.email}')" class="text-xs font-bold text-blue-600 bg-blue-50 px-4 py-2 rounded-xl inline-flex items-center gap-1.5">
        <i data-lucide="share-2" class="w-3.5 h-3.5"></i> Salin ID DELIMa
      </button>
    </div>

    <div class="ios-card p-4 space-y-3">
      <h3 class="text-sm font-extrabold text-slate-900">Status Permohonan Balik Kampung</h3>
      ${studentLeaves.length === 0 ? `
        <p class="text-xs text-slate-400 text-center py-3">Tiada permohonan balik kampung dibuat oleh penjaga setakat ini.</p>
      ` : studentLeaves.map(l => `
        <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-bold text-slate-400">${l.id}</span>
            <span class="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
              l.status === 'DILULUSKAN' ? 'bg-emerald-100 text-emerald-700' :
              l.status === 'DITOLAK' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
            }">${l.status}</span>
          </div>
          <p class="text-xs font-bold text-slate-800">Keluar: ${l.dateOut}</p>
          <p class="text-xs font-bold text-slate-800">Masuk: ${l.dateIn}</p>
          <p class="text-[11px] text-slate-500">Sebab: ${l.reason}</p>
        </div>
      `).join('')}
    </div>

    <div class="ios-card p-4 space-y-2.5">
      <h3 class="text-sm font-extrabold text-slate-900">Rekod Kehadiran (7-8 PG & 7-8 MLM)</h3>
      ${student.attendance.map(a => `
        <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between">
          <div>
            <p class="text-xs font-extrabold text-slate-800">${a.date}</p>
            <p class="text-[11px] text-slate-500 mt-0.5">Pagi: <strong class="${(a.pagi || '').includes('GAGAL') ? 'text-rose-600' : 'text-emerald-600'}">${a.pagi}</strong></p>
            <p class="text-[11px] text-slate-500">Malam: <strong class="${(a.malam || '').includes('GAGAL') ? 'text-rose-600' : 'text-emerald-600'}">${a.malam}</strong></p>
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
        text: JSON.stringify({ app: "e-Asrama", email: student.email }),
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
  const pass = document.getElementById('login-pass').value.trim();

  if (!email || !pass) {
    showToast("Sila masukkan ID DELIMa dan kata laluan.");
    return;
  }

  const student = state.students.find(s => s.email.toLowerCase() === email);
  if (!student) {
    showToast("ID DELIMa tidak ditemui dalam rekod asrama.");
    return;
  }

  if (!student.password) {
    student.password = pass;
    saveLocalCache();
    await postToGoogleSheet({ action: 'setPassword', email: student.email, password: pass });
    state.loggedStudentEmail = student.email;
    sessionStorage.setItem('easrama_student_email', student.email);
    showToast("Kata laluan baharu berjaya ditetapkan!");
    renderCurrentTab();
  } else if (String(student.password) === pass) {
    state.loggedStudentEmail = student.email;
    sessionStorage.setItem('easrama_student_email', student.email);
    showToast("Log masuk berjaya!");
    renderCurrentTab();
  } else {
    showToast("Kata laluan salah. Tekan 'Lupa kata laluan' jika perlu.");
  }
}

function logoutStudent() {
  state.loggedStudentEmail = null;
  sessionStorage.removeItem('easrama_student_email');
  renderCurrentTab();
}

function openForgotPasswordModal() {
  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-slate-900">Set Semula Kata Laluan</h3>
        <button onclick="closeModal()" class="text-slate-400 hover:text-slate-700"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>
      <p class="text-xs text-slate-600">Masukkan e-mel ID DELIMa anda. Kod pengesahan set semula kata laluan akan dihantar ke e-mel tersebut.</p>
      <input id="reset-email" type="email" placeholder="m-xxxxxxx@moe-dl.edu.my" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs" />
      <button onclick="sendResetEmail()" class="w-full py-2.5 bg-blue-600 text-white font-bold text-xs rounded-xl">Hantar Kod ke E-mel DELIMa</button>
    </div>
  `);
}

async function sendResetEmail() {
  const email = document.getElementById('reset-email').value.trim().toLowerCase();
  const student = state.students.find(s => s.email.toLowerCase() === email);
  if (!student) {
    showToast("E-mel DELIMa tidak dijumpai.");
    return;
  }
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  await postToGoogleSheet({ action: 'sendResetOtp', email: student.email, name: student.name, otp });

  openModal(`
    <div class="space-y-3">
      <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
        <strong>E-mel Dihantar!</strong> Sila semak peti masuk <strong>${student.email}</strong>.<br>
        ${!state.apiUrl ? `<span class="text-[10px] text-emerald-600">(Mod Demo Kod OTP: <strong>${otp}</strong>)</span>` : ''}
      </div>
      <div>
        <label class="text-xs font-bold text-slate-700 block mb-1">Masukkan Kod OTP</label>
        <input id="reset-otp" type="text" placeholder="6 digit kod dari e-mel" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs" />
      </div>
      <div>
        <label class="text-xs font-bold text-slate-700 block mb-1">Kata Laluan Baharu</label>
        <input id="reset-new-pass" type="password" placeholder="Masukkan kata laluan baharu" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs" />
      </div>
      <button onclick="confirmResetPassword('${student.email}', '${otp}')" class="w-full py-2.5 bg-slate-900 text-white font-bold text-xs rounded-xl">Simpan Kata Laluan Baharu</button>
    </div>
  `);
}

async function confirmResetPassword(email, expectedOtp) {
  const enteredOtp = document.getElementById('reset-otp').value.trim();
  const newPass = document.getElementById('reset-new-pass').value.trim();
  if (enteredOtp !== expectedOtp) {
    showToast("Kod OTP tidak sah.");
    return;
  }
  if (!newPass) {
    showToast("Sila masukkan kata laluan baharu.");
    return;
  }
  const student = state.students.find(s => s.email === email);
  if (student) {
    student.password = newPass;
    saveLocalCache();
    await postToGoogleSheet({ action: 'setPassword', email: student.email, password: newPass });
    closeModal();
    showToast("Kata laluan baharu berjaya disimpan! Sila log masuk.");
  }
}

// ---------- PORTAL PENJAGA ----------
function renderPenjaga(container) {
  const child = state.students.find(s => s.email === state.linkedGuardianEmail);

  if (!child) {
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
          <div class="relative flex justify-center"><span class="bg-white px-2 text-[10px] font-bold text-slate-400 uppercase">Atau masukkan ID QR secara manual</span></div>
        </div>

        <div class="flex gap-2">
          <input id="manual-qr-email" type="email" placeholder="ID DELIMa anak (m-xxxx@moe-dl.edu.my)" class="flex-1 px-3 py-2.5 rounded-xl border border-slate-300 text-xs" />
          <button onclick="linkChildByEmail()" class="bg-slate-900 text-white text-xs font-bold px-4 rounded-xl">Paut</button>
        </div>
      </div>
    `;
    return;
  }

  const missed = hasMissedAttendance(child);
  const childLeaves = state.leaves.filter(l => l.studentEmail.toLowerCase() === child.email.toLowerCase());

  container.innerHTML = `
    <div class="ios-card p-4 space-y-3">
      <div class="flex items-start justify-between">
        <div>
          <span class="text-[10px] font-extrabold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">ANAK DIPAUTKAN</span>
          <h2 class="text-base font-extrabold text-slate-900 mt-1">${child.name}</h2>
          <p class="text-xs text-slate-500">${child.tingkatan} • ${child.dorm}</p>
          <p class="text-[11px] text-slate-400 mt-0.5">${child.email}</p>
        </div>
        <button onclick="unlinkGuardianChild()" class="text-[11px] font-bold text-slate-500 bg-slate-100 px-2.5 py-1.5 rounded-xl">Tukar Anak</button>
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
            <span class="text-xs font-extrabold text-emerald-700">${getAttendanceRate(child)}%</span>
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
      ${child.attendance.map(a => `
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
      ${childLeaves.length === 0 ? `
        <p class="text-xs text-slate-400 text-center py-2">Tiada permohonan direkodkan.</p>
      ` : childLeaves.map(l => `
        <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-bold text-slate-400">${l.id}</span>
            <span class="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
              l.status === 'DILULUSKAN' ? 'bg-emerald-100 text-emerald-700' :
              l.status === 'DITOLAK' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
            }">${l.status}</span>
          </div>
          <p class="text-xs font-bold text-slate-800">Tarikh Keluar: ${l.dateOut}</p>
          <p class="text-xs font-bold text-slate-800">Tarikh Pulang: ${l.dateIn}</p>
          <p class="text-[11px] text-slate-500">Tujuan: ${l.reason}</p>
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
      showToast("Kamera tidak dapat diakses. Sila gunakan input manual.");
      closeModal();
    });
  }, 200);
}

function linkChildByEmail() {
  const email = document.getElementById('manual-qr-email').value.trim().toLowerCase();
  linkChildWithEmailValue(email);
}

function linkChildWithEmailValue(email) {
  const child = state.students.find(s => s.email.toLowerCase() === email.toLowerCase());
  if (!child) {
    showToast("Maklumat pelajar tidak dijumpai.");
    return;
  }
  state.linkedGuardianEmail = child.email;
  localStorage.setItem('easrama_guardian_child', child.email);
  showToast(`Berjaya dipautkan dengan ${child.name}`);
  renderCurrentTab();
}

function unlinkGuardianChild() {
  state.linkedGuardianEmail = null;
  localStorage.removeItem('easrama_guardian_child');
  renderCurrentTab();
}

function openLeaveRequestModal() {
  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-slate-900">Borang Balik Kampung</h3>
        <button onclick="closeModal()" class="text-slate-400"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>
      <div class="space-y-2.5">
        <div>
          <label class="text-xs font-bold text-slate-700 block mb-1">Nama Penjaga</label>
          <input id="leave-guardian" type="text" placeholder="Nama penuh ibu / bapa / penjaga" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
        </div>
        <div>
          <label class="text-xs font-bold text-slate-700 block mb-1">No. Telefon Penjaga</label>
          <input id="leave-phone" type="tel" placeholder="01X-XXXXXXX" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
        </div>
        <div>
          <label class="text-xs font-bold text-slate-700 block mb-1">Tarikh & Masa Keluar Asrama</label>
          <input id="leave-out" type="text" placeholder="Cth: 12 Dis 2026, 3:00 Petang" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
        </div>
        <div>
          <label class="text-xs font-bold text-slate-700 block mb-1">Tarikh & Masa Kembali ke Asrama</label>
          <input id="leave-in" type="text" placeholder="Cth: 14 Dis 2026, 6:00 Petang" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
        </div>
        <div>
          <label class="text-xs font-bold text-slate-700 block mb-1">Sebab / Tujuan Balik Kampung</label>
          <textarea id="leave-reason" rows="2" placeholder="Nyatakan sebab permohonan" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"></textarea>
        </div>
        <button onclick="submitLeaveRequest()" class="w-full py-3 bg-blue-600 text-white font-extrabold text-xs rounded-xl shadow">
          Hantar Permohonan kepada Warden
        </button>
      </div>
    </div>
  `);
}

async function submitLeaveRequest() {
  const child = state.students.find(s => s.email === state.linkedGuardianEmail);
  if (!child || hasMissedAttendance(child)) {
    showToast("Permohonan ditolak: Pelajar mempunyai rekod gagal hantar kehadiran.");
    closeModal();
    return;
  }

  const guardianName = document.getElementById('leave-guardian').value.trim();
  const guardianPhone = document.getElementById('leave-phone').value.trim();
  const dateOut = document.getElementById('leave-out').value.trim();
  const dateIn = document.getElementById('leave-in').value.trim();
  const reason = document.getElementById('leave-reason').value.trim();

  if (!guardianName || !dateOut || !dateIn || !reason) {
    showToast("Sila lengkapkan semua maklumat permohonan.");
    return;
  }

  const newLeave = {
    id: `BK-${Date.now().toString().slice(-6)}`,
    studentEmail: child.email,
    studentName: child.name,
    dorm: child.dorm,
    guardianName,
    guardianPhone: guardianPhone || "-",
    dateOut,
    dateIn,
    reason,
    status: "MENUNGGU KELULUSAN"
  };

  state.leaves.unshift(newLeave);
  saveLocalCache();
  await postToGoogleSheet({ action: 'addLeave', leave: newLeave });

  closeModal();
  showToast("Permohonan balik kampung berjaya dihantar!");
  renderCurrentTab();
}

// ---------- ANALITIK DELIMA ----------
function renderAnalitik(container) {
  container.innerHTML = `
    <div class="ios-card p-4 space-y-3">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-base font-extrabold text-slate-900">Analitik ID DELIMa</h2>
          <p class="text-xs text-slate-500">Tapisan data sesi 7–8 Pagi & 7–8 Malam</p>
        </div>
        <button onclick="syncFromGoogleSheet()" class="bg-blue-50 text-blue-600 text-xs font-bold px-3 py-1.5 rounded-xl flex items-center gap-1">
          <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i> Sync
        </button>
      </div>

      <input id="analytic-search" oninput="filterAnalyticList()" type="text" placeholder="Cari nama atau e-mel ID DELIMa..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs" />

      <div id="analytic-list" class="space-y-2.5 pt-1">
        ${renderAnalyticCards(state.students)}
      </div>
    </div>
  `;
}

function renderAnalyticCards(list) {
  return list.map(s => {
    const rate = getAttendanceRate(s);
    const missed = hasMissedAttendance(s);
    const latest = (s.attendance && s.attendance[0]) || { date: '-', pagi: '-', malam: '-' };
    return `
      <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
        <div class="flex items-start justify-between">
          <div>
            <p class="text-xs font-extrabold text-slate-900">${s.name}</p>
            <p class="text-[11px] text-blue-600 font-semibold">${s.email}</p>
            <p class="text-[10px] text-slate-500">${s.tingkatan} • ${s.dorm}</p>
          </div>
          <span class="text-xs font-extrabold px-2.5 py-1 rounded-xl ${missed ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}">
            ${rate}%
          </span>
        </div>
        <div class="grid grid-cols-2 gap-2 text-[11px] pt-1 border-t border-slate-200/70">
          <div class="bg-white p-2 rounded-xl">
            <span class="text-slate-400 block text-[10px]">Sesi Pagi (${latest.date})</span>
            <strong class="${(latest.pagi || '').includes('GAGAL') ? 'text-rose-600' : 'text-emerald-600'}">${latest.pagi}</strong>
          </div>
          <div class="bg-white p-2 rounded-xl">
            <span class="text-slate-400 block text-[10px]">Sesi Malam (${latest.date})</span>
            <strong class="${(latest.malam || '').includes('GAGAL') ? 'text-rose-600' : 'text-emerald-600'}">${latest.malam}</strong>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function filterAnalyticList() {
  const q = document.getElementById('analytic-search').value.toLowerCase();
  const filtered = state.students.filter(s =>
    s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)
  );
  document.getElementById('analytic-list').innerHTML = renderAnalyticCards(filtered);
}

// ---------- PANEL ADMIN (PASSWORD: 123) ----------
function renderAdmin(container) {
  if (!state.isAdminLoggedIn) {
    container.innerHTML = `
      <div class="ios-card p-5 space-y-4 text-center">
        <div class="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
          <i data-lucide="lock" class="w-6 h-6"></i>
        </div>
        <div>
          <h2 class="text-base font-extrabold text-slate-900">Panel Warden & Admin</h2>
          <p class="text-xs text-slate-500 mt-1">Masukkan kata laluan pentadbir untuk mengurus permohonan balik kampung dan integrasi Google Sheet.</p>
        </div>
        <input id="admin-pass-input" type="password" placeholder="Kata laluan Admin" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-center font-bold" />
        <button onclick="loginAdmin()" class="w-full py-3 bg-slate-900 text-white font-extrabold text-xs rounded-xl shadow">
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
        <p class="text-xs text-slate-500">Pengesahan Balik Kampung & Google Sheet API</p>
      </div>
      <button onclick="logoutAdmin()" class="text-xs font-bold text-rose-600 bg-rose-50 px-3 py-1.5 rounded-xl">Kunci</button>
    </div>

    <div class="ios-card p-4 space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-sm font-extrabold text-slate-900">Permohonan Balik Kampung (${state.leaves.length})</h3>
        <button onclick="syncFromGoogleSheet()" class="text-xs font-bold text-blue-600">Muat Semula</button>
      </div>
      ${state.leaves.length === 0 ? `
        <p class="text-xs text-slate-400 text-center py-3">Tiada permohonan balik kampung.</p>
      ` : state.leaves.map((l, idx) => `
        <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-extrabold text-blue-600">${l.id} • ${l.dorm}</span>
            <span class="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
              l.status === 'DILULUSKAN' ? 'bg-emerald-100 text-emerald-700' :
              l.status === 'DITOLAK' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
            }">${l.status}</span>
          </div>
          <div>
            <p class="text-xs font-extrabold text-slate-900">${l.studentName}</p>
            <p class="text-[11px] text-slate-500">Penjaga: ${l.guardianName} (${l.guardianPhone})</p>
          </div>
          <div class="text-[11px] text-slate-700 bg-white p-2.5 rounded-xl border border-slate-200/60 space-y-0.5">
            <p><strong>Keluar:</strong> ${l.dateOut}</p>
            <p><strong>Pulang:</strong> ${l.dateIn}</p>
            <p><strong>Sebab:</strong> ${l.reason}</p>
          </div>
          <div class="grid grid-cols-2 gap-2 pt-1">
            <button onclick="updateLeaveStatus(${idx}, 'DILULUSKAN')" class="py-2 bg-emerald-600 text-white text-xs font-bold rounded-xl active:scale-95">
              Luluskan
            </button>
            <button onclick="updateLeaveStatus(${idx}, 'DITOLAK')" class="py-2 bg-rose-600 text-white text-xs font-bold rounded-xl active:scale-95">
              Tolak
            </button>
          </div>
        </div>
      `).join('')}
    </div>

    <div class="ios-card p-4 space-y-3">
      <h3 class="text-sm font-extrabold text-slate-900">Sambungan Google Apps Script (Sheet)</h3>
      <p class="text-[11px] text-slate-500 leading-relaxed">
        Tampal pautan <strong>Web App URL</strong> daripada Google Apps Script anda untuk menyegerak kehadiran AppSheet, kata laluan pelajar, dan permohonan balik kampung secara 2-hala:
      </p>
      <input id="api-url-input" type="url" value="${state.apiUrl}" placeholder="https://script.google.com/macros/s/.../exec" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs" />
      <button onclick="saveApiUrl()" class="w-full py-2.5 bg-blue-600 text-white font-bold text-xs rounded-xl">Simpan & Segerak Data</button>
    </div>
  `;
}

function loginAdmin() {
  const pass = document.getElementById('admin-pass-input').value.trim();
  if (pass === '123') {
    state.isAdminLoggedIn = true;
    sessionStorage.setItem('easrama_admin', 'true');
    showToast("Log masuk Admin berjaya.");
    renderCurrentTab();
  } else {
    showToast("Kata laluan Admin salah!");
  }
}

function logoutAdmin() {
  state.isAdminLoggedIn = false;
  sessionStorage.removeItem('easrama_admin');
  renderCurrentTab();
}

async function updateLeaveStatus(index, newStatus) {
  const leave = state.leaves[index];
  leave.status = newStatus;
  saveLocalCache();
  await postToGoogleSheet({ action: 'updateLeaveStatus', id: leave.id, status: newStatus });
  showToast(`Status dikemas kini kepada: ${newStatus}`);
  renderCurrentTab();
}

function saveApiUrl() {
  state.apiUrl = document.getElementById('api-url-input').value.trim();
  saveLocalCache();
  syncFromGoogleSheet();
}

// Mulakan Aplikasi
switchTab('home');
