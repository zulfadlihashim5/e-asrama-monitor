// ============================================================
// MODUL BERASINGAN: JUALAN PERALATAN ASRAMA (sJUAL, sORDER, sSEJARAH_JUALAN & sIKLAN)
// Fail: jualan.js (Paparan Terpisah Pesanan & Stok + Penapis Pantas + Tukar Password Admin)
// ============================================================

const DEFAULT_JUALAN_PAGE_TITLE = "Jualan Peralatan Asrama";
const DEFAULT_JUALAN_PAGE_SUBTITLE = "Pilih peralatan asrama dan hantar pesanan.";
const ADMIN_STOCK_PAGE_SIZE = 15;

function ensureJualanState() {
  if (typeof state === 'undefined') {
    window.state = {};
  }
  if (state.jualanAdminPass === undefined) {
    state.jualanAdminPass = sessionStorage.getItem('easrama_jualan_admin_pass') || null;
  }
  if (!state.jualanHeader || typeof state.jualanHeader !== 'object') {
    state.jualanHeader = JSON.parse(localStorage.getItem('easrama_jualan_header')) || {
      title: DEFAULT_JUALAN_PAGE_TITLE,
      subtitle: DEFAULT_JUALAN_PAGE_SUBTITLE,
      tngQrBase64: '',
      tngAccountName: '',
      businessName: ''
    };
  }
  if (!Array.isArray(state.jualanItems)) {
    state.jualanItems = JSON.parse(sessionStorage.getItem('easrama_jualan_items')) || [];
  }
  if (!Array.isArray(state.jualanOrders)) {
    state.jualanOrders = JSON.parse(sessionStorage.getItem('easrama_jualan_orders')) || [];
  }
  if (!Array.isArray(state.userJualanOrders)) {
    state.userJualanOrders = JSON.parse(sessionStorage.getItem('easrama_user_jualan_orders')) || [];
  }
  if (!Array.isArray(state.jualanAds)) {
    state.jualanAds = JSON.parse(sessionStorage.getItem('easrama_jualan_ads')) || [];
  }
  if (!state.jualanAnalytics || typeof state.jualanAnalytics !== 'object') {
    state.jualanAnalytics = {
      records: [],
      summary: { totalRevenue: 0, totalCost: 0, totalProfit: 0, totalUnits: 0, orderCount: 0 },
      topItems: []
    };
  }
  if (!state.jualanCart || typeof state.jualanCart !== 'object') {
    state.jualanCart = JSON.parse(sessionStorage.getItem('easrama_jualan_cart')) || {};
  }
  if (!state.jualanCategoryFilter) {
    state.jualanCategoryFilter = 'SEMUA';
  }
  if (state.jualanSearchQuery === undefined) {
    state.jualanSearchQuery = '';
  }
  if (state.jualanOrderFilter === undefined) {
    state.jualanOrderFilter = 'SEMUA';
  }
  if (state.jualanOrderSearchQuery === undefined) {
    state.jualanOrderSearchQuery = '';
  }
  if (state.jualanAdminStockSearch === undefined) {
    state.jualanAdminStockSearch = '';
  }
  if (state.jualanAdminStockStatusFilter === undefined) {
    state.jualanAdminStockStatusFilter = 'SEMUA'; // 'SEMUA' | 'RENDAH' | 'HABIS'
  }
  if (state.jualanAdminStockCatFilter === undefined) {
    state.jualanAdminStockCatFilter = 'SEMUA';
  }
  if (state.jualanAdminStockLimit === undefined) {
    state.jualanAdminStockLimit = ADMIN_STOCK_PAGE_SIZE;
  }
  if (state.jualanSubView === undefined) {
    state.jualanSubView = 'KATALOG';
  }
  if (state.jualanAdminTab === undefined) {
    state.jualanAdminTab = 'PESANAN'; // 'PESANAN' | 'STOK' | 'SEJARAH' | 'IKLAN'
  }
  if (state.jualanHistoryPeriod === undefined) {
    state.jualanHistoryPeriod = 'ALL';
  }
  if (state.jualanHistoryMonth === undefined) {
    state.jualanHistoryMonth = new Date().getMonth() + 1;
  }
  if (state.jualanHistoryYear === undefined) {
    state.jualanHistoryYear = new Date().getFullYear();
  }
  if (state.jualanCatalogLoaded === undefined) {
    state.jualanCatalogLoaded = false;
  }
  if (state.pendingJualImageBase64 === undefined) {
    state.pendingJualImageBase64 = '';
  }
  if (state.pendingAdImageBase64 === undefined) {
    state.pendingAdImageBase64 = '';
  }
  if (state.pendingTngQrBase64 === undefined) {
    state.pendingTngQrBase64 = null;
  }
  if (state.pendingUserReceiptBase64 === undefined) {
    state.pendingUserReceiptBase64 = '';
  }
  if (state.jualanBarcodeScanner === undefined) {
    state.jualanBarcodeScanner = null;
  }
}

function formatRM(amount) {
  const num = Number(amount || 0);
  return 'RM ' + num.toFixed(2);
}

function getOrderStatusBadgeInfo(rawStatus) {
  const st = String(rawStatus || 'MENUNGGU BAYARAN').trim().toUpperCase();
  if (st === 'SELESAI') {
    return {
      label: 'SELESAI',
      cls: 'bg-emerald-600 text-white',
      cardCls: 'bg-slate-50 border border-slate-200'
    };
  }
  if (st === 'ORDER DIPROSES') {
    return {
      label: 'ORDER DIPROSES',
      cls: 'bg-blue-600 text-white',
      cardCls: 'bg-blue-50/70 border border-blue-200'
    };
  }
  if (st === 'SEMAKAN BAYARAN' || st === 'MENUNGGU SEMAKAN') {
    return {
      label: 'SEMAKAN BAYARAN',
      cls: 'bg-purple-600 text-white',
      cardCls: 'bg-purple-50/50 border border-purple-200'
    };
  }
  return {
    label: 'MENUNGGU BAYARAN',
    cls: 'bg-amber-100 text-amber-800',
    cardCls: 'bg-amber-50/40 border border-amber-200'
  };
}

function getActiveJualanAdminPass() {
  ensureJualanState();
  return state.jualanAdminPass || null;
}

function saveHeaderToLocal(hdr) {
  ensureJualanState();
  state.jualanHeader = {
    title: (hdr && hdr.title) || DEFAULT_JUALAN_PAGE_TITLE,
    subtitle: (hdr && hdr.subtitle) || DEFAULT_JUALAN_PAGE_SUBTITLE,
    tngQrBase64: (hdr && hdr.tngQrBase64 !== undefined) ? hdr.tngQrBase64 : (state.jualanHeader.tngQrBase64 || ''),
    tngAccountName: (hdr && hdr.tngAccountName !== undefined) ? hdr.tngAccountName : (state.jualanHeader.tngAccountName || ''),
    businessName: (hdr && hdr.businessName !== undefined) ? hdr.businessName : (state.jualanHeader.businessName || '')
  };
  localStorage.setItem('easrama_jualan_header', JSON.stringify(state.jualanHeader));
}

function getNextPreviewSku() {
  ensureJualanState();
  let maxNum = 0;
  (state.jualanItems || []).forEach(it => {
    const s = String(it.sku || '').trim().toUpperCase();
    const m = s.match(/^SKU-(\d+)$/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (!isNaN(n) && n > maxNum) maxNum = n;
    }
  });
  return 'SKU-' + String(maxNum + 1).padStart(4, '0');
}

function getAutoBuyerProfile() {
  const studentProf = (typeof state !== 'undefined' && state.studentData && state.studentData.profile) || null;
  const guardianProf = (typeof state !== 'undefined' && state.guardianChildData && state.guardianChildData.profile) || null;
  const prof = studentProf || guardianProf || null;

  if (!prof) {
    return { hasProfile: false, nama: "", dorm: "", kelas: "" };
  }

  const cleanVal = (v) => {
    const s = String(v || "").trim();
    return (!s || s === "MAKLUMAT TIDAK LENGKAP") ? "-" : s;
  };

  const nama = cleanVal(prof.nama);
  return {
    hasProfile: nama !== "-",
    nama: nama === "-" ? "" : nama,
    dorm: cleanVal(prof.dorm),
    kelas: cleanVal(prof.kelas)
  };
}

function stopJualanBarcodeScanner() {
  ensureJualanState();
  if (state.jualanBarcodeScanner) {
    state.jualanBarcodeScanner.stop().catch(() => {});
    state.jualanBarcodeScanner = null;
  }
}

async function fetchJualanCatalog(forceRefresh) {
  ensureJualanState();
  const activePass = getActiveJualanAdminPass();
  if (activePass) {
    await fetchAdminJualanOrders();
    return;
  }

  if (!forceRefresh && state.jualanCatalogLoaded && Array.isArray(state.jualanItems) && state.jualanItems.length > 0) {
    return;
  }
  const res = await callApi({ action: 'getJualanCatalog' });
  state.jualanCatalogLoaded = true;
  if (res && res.status === 'success') {
    if (res.header) saveHeaderToLocal(res.header);
    if (Array.isArray(res.items)) {
      state.jualanItems = res.items;
      sessionStorage.setItem('easrama_jualan_items', JSON.stringify(state.jualanItems));
    }
    if (Array.isArray(res.ads)) {
      state.jualanAds = res.ads;
      sessionStorage.setItem('easrama_jualan_ads', JSON.stringify(state.jualanAds));
    }
    if (state.currentTab === 'jualan') renderCurrentTab();
  }

  const buyer = getAutoBuyerProfile();
  if (buyer.hasProfile) fetchUserJualanOrders();
}

async function fetchUserJualanOrders() {
  ensureJualanState();
  const buyer = getAutoBuyerProfile();
  if (!buyer.hasProfile) return;
  const res = await callApi({ action: 'getUserJualanOrders', nama: buyer.nama });
  if (res && res.status === 'success' && Array.isArray(res.orders)) {
    state.userJualanOrders = res.orders;
    sessionStorage.setItem('easrama_user_jualan_orders', JSON.stringify(state.userJualanOrders));
    if (state.currentTab === 'jualan') renderCurrentTab();
  }
}

async function fetchAdminJualanOrders() {
  ensureJualanState();
  const activePass = getActiveJualanAdminPass();
  if (!activePass) return;
  const res = await callApi({ action: 'adminGetOrders', adminPass: activePass });
  if (res && res.status === 'success') {
    if (res.header) saveHeaderToLocal(res.header);
    if (Array.isArray(res.items)) {
      state.jualanItems = res.items;
      sessionStorage.setItem('easrama_jualan_items', JSON.stringify(state.jualanItems));
    }
    if (Array.isArray(res.orders)) {
      state.jualanOrders = res.orders;
      sessionStorage.setItem('easrama_jualan_orders', JSON.stringify(state.jualanOrders));
    }
    if (Array.isArray(res.ads)) {
      state.jualanAds = res.ads;
      sessionStorage.setItem('easrama_jualan_ads', JSON.stringify(state.jualanAds));
    }
    if (res.analytics) {
      state.jualanAnalytics = res.analytics;
    }
    if (state.currentTab === 'jualan') renderCurrentTab();
  }
}

async function fetchAdminSalesAnalytics() {
  ensureJualanState();
  const activePass = getActiveJualanAdminPass();
  if (!activePass) return;
  showToast("Memuatkan analisis sejarah jualan...");
  const res = await callApi({
    action: 'adminGetSalesAnalytics',
    adminPass: activePass,
    periodFilter: state.jualanHistoryPeriod,
    targetMonth: state.jualanHistoryMonth,
    targetYear: state.jualanHistoryYear
  });
  if (res && res.status === 'success' && res.analytics) {
    state.jualanAnalytics = res.analytics;
    if (state.currentTab === 'jualan') renderCurrentTab();
  }
}

function setJualanSubView(viewName) {
  ensureJualanState();
  state.jualanSubView = viewName || 'KATALOG';
  renderCurrentTab();
  if (state.jualanSubView === 'PESANAN_SAYA') {
    fetchUserJualanOrders();
  }
}

function setJualanAdminTab(tabName) {
  ensureJualanState();
  state.jualanAdminTab = tabName || 'PESANAN';
  state.jualanAdminStockLimit = ADMIN_STOCK_PAGE_SIZE;
  renderCurrentTab();
  if (state.jualanAdminTab === 'SEJARAH') {
    fetchAdminSalesAnalytics();
  }
}

function setJualanHistoryFilter(period, monthVal, yearVal) {
  ensureJualanState();
  if (period) state.jualanHistoryPeriod = period;
  if (monthVal) state.jualanHistoryMonth = parseInt(monthVal, 10);
  if (yearVal) state.jualanHistoryYear = parseInt(yearVal, 10);
  fetchAdminSalesAnalytics();
}

function setAdminStockSearch(q) {
  ensureJualanState();
  state.jualanAdminStockSearch = q || '';
  state.jualanAdminStockLimit = ADMIN_STOCK_PAGE_SIZE;
  renderCurrentTab();
}

function setAdminStockStatusFilter(st) {
  ensureJualanState();
  state.jualanAdminStockStatusFilter = st || 'SEMUA';
  state.jualanAdminStockLimit = ADMIN_STOCK_PAGE_SIZE;
  renderCurrentTab();
}

function setAdminStockCatFilter(cat) {
  ensureJualanState();
  state.jualanAdminStockCatFilter = cat || 'SEMUA';
  state.jualanAdminStockLimit = ADMIN_STOCK_PAGE_SIZE;
  renderCurrentTab();
}

function loadMoreAdminStockItems() {
  ensureJualanState();
  state.jualanAdminStockLimit = Number(state.jualanAdminStockLimit || ADMIN_STOCK_PAGE_SIZE) + ADMIN_STOCK_PAGE_SIZE;
  renderCurrentTab();
}

function setJualanOrderSearchQuery(q) {
  ensureJualanState();
  state.jualanOrderSearchQuery = q || '';
  renderCurrentTab();
}

// ============================================================
// LOG MASUK & TUKAR KATA LALUAN ADMIN JUALAN
// ============================================================
function openJualanAdminLoginModal() {
  openModal(`
    <div class="space-y-3 text-center">
      <div class="flex items-center justify-between">
        <span class="text-[10px] font-extrabold bg-blue-100 text-blue-800 px-2.5 py-0.5 rounded-full">AKSES ADMIN JUALAN</span>
        <button onclick="closeModal()" class="text-slate-400 hover:text-slate-700"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>

      <div class="w-12 h-12 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center mx-auto">
        <i data-lucide="lock" class="w-6 h-6"></i>
      </div>

      <div>
        <h3 class="text-base font-extrabold text-blue-950">Log Masuk Admin Jualan</h3>
        <p class="text-xs text-slate-500 mt-1">Masukkan kata laluan Admin Jualan untuk mengurus pesanan, stok, sejarah jualan &amp; iklan.</p>
      </div>

      <input
        id="jualan-admin-pass-input"
        type="password"
        onkeydown="if(event.key==='Enter') submitJualanAdminLogin()"
        placeholder="Masukkan kata laluan Admin Jualan"
        class="w-full px-3.5 py-2.5 rounded-xl border border-blue-200 text-xs text-center font-bold focus:outline-none focus:border-blue-600"
      />

      <button id="btn-login-jualan-admin" onclick="submitJualanAdminLogin()" class="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow flex items-center justify-center gap-1.5 active:scale-98 transition">
        <i data-lucide="log-in" class="w-4 h-4"></i> Buka Panel Admin Jualan
      </button>
    </div>
  `);

  setTimeout(() => {
    document.getElementById('jualan-admin-pass-input')?.focus();
  }, 100);
}

async function submitJualanAdminLogin() {
  ensureJualanState();
  const pass = (document.getElementById('jualan-admin-pass-input')?.value || '').trim();
  if (!pass) {
    showToast("Sila masukkan kata laluan Admin Jualan.");
    return;
  }

  const btn = document.getElementById('btn-login-jualan-admin');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `${getSpinnerSvg("w-4 h-4 text-white")} <span>Mengesahkan...</span>`;
  }

  const res = await callApi({ action: 'adminGetOrders', adminPass: pass });
  if (res && res.status === 'success') {
    state.jualanAdminPass = pass;
    sessionStorage.setItem('easrama_jualan_admin_pass', pass);
    if (res.header) saveHeaderToLocal(res.header);
    if (Array.isArray(res.items)) {
      state.jualanItems = res.items;
      sessionStorage.setItem('easrama_jualan_items', JSON.stringify(state.jualanItems));
    }
    if (Array.isArray(res.orders)) {
      state.jualanOrders = res.orders;
      sessionStorage.setItem('easrama_jualan_orders', JSON.stringify(state.jualanOrders));
    }
    if (Array.isArray(res.ads)) {
      state.jualanAds = res.ads;
      sessionStorage.setItem('easrama_jualan_ads', JSON.stringify(state.jualanAds));
    }
    if (res.analytics) {
      state.jualanAnalytics = res.analytics;
    }
    closeModal();
    renderCurrentTab();
    showToast("Log masuk Admin Jualan berjaya!");
  } else {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="log-in" class="w-4 h-4"></i> Buka Panel Admin Jualan`;
      lucide.createIcons();
    }
    showToast(res?.message || "Kata laluan Admin Jualan salah!");
  }
}

function openAdminChangeJualanPasswordModal() {
  ensureJualanState();
  const activePass = getActiveJualanAdminPass();
  if (!activePass) {
    openJualanAdminLoginModal();
    return;
  }

  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-blue-950">Tukar Password Admin Jualan</h3>
        <button onclick="closeModal()" class="text-slate-400 hover:text-slate-700"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>

      <p class="text-[11px] text-slate-500 leading-relaxed">
        Kata laluan baharu akan disulitkan (SHA-256) dan disimpan terus dalam <strong>sTETAPAN</strong>.
      </p>

      <div class="space-y-2.5">
        <div>
          <label class="text-[11px] font-bold text-slate-700 block mb-1">Kata Laluan Semasa</label>
          <input id="jual-old-pass" type="password" placeholder="Masukkan kata laluan semasa" class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold focus:outline-none focus:border-blue-600" />
        </div>

        <div>
          <label class="text-[11px] font-bold text-slate-700 block mb-1">Kata Laluan Baharu (Min. 4 Aksara)</label>
          <input id="jual-new-pass" type="password" placeholder="Masukkan kata laluan baharu" class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold focus:outline-none focus:border-blue-600" />
        </div>

        <div>
          <label class="text-[11px] font-bold text-slate-700 block mb-1">Sahkan Kata Laluan Baharu</label>
          <input id="jual-confirm-pass" type="password" onkeydown="if(event.key==='Enter') submitAdminChangeJualanPassword()" placeholder="Taip semula kata laluan baharu" class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold focus:outline-none focus:border-blue-600" />
        </div>

        <button id="btn-change-jual-pass" onclick="submitAdminChangeJualanPassword()" class="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow flex items-center justify-center gap-1.5 active:scale-98 transition">
          <i data-lucide="key-round" class="w-4 h-4"></i> Simpan Kata Laluan Baharu
        </button>
      </div>
    </div>
  `);
}

async function submitAdminChangeJualanPassword() {
  ensureJualanState();
  const oldPass = (document.getElementById('jual-old-pass')?.value || '').trim();
  const newPass = (document.getElementById('jual-new-pass')?.value || '').trim();
  const confirmPass = (document.getElementById('jual-confirm-pass')?.value || '').trim();

  if (!oldPass || !newPass) {
    showToast("Sila lengkapkan kata laluan semasa dan kata laluan baharu.");
    return;
  }
  if (newPass.length < 4) {
    showToast("Kata laluan baharu mestilah sekurang-kurangnya 4 aksara.");
    return;
  }
  if (newPass !== confirmPass) {
    showToast("Pengesahan kata laluan baharu tidak sepadan.");
    return;
  }

  const btn = document.getElementById('btn-change-jual-pass');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `${getSpinnerSvg("w-4 h-4 text-white")} <span>Mengemas kini...</span>`;
  }

  const res = await callApi({
    action: 'adminChangeJualanPassword',
    oldPass,
    newPass
  });

  if (res && res.status === 'success') {
    state.jualanAdminPass = newPass;
    sessionStorage.setItem('easrama_jualan_admin_pass', newPass);
    closeModal();
    showToast(res.message || "Kata laluan Admin Jualan berjaya ditukar!");
  } else {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="key-round" class="w-4 h-4"></i> Simpan Kata Laluan Baharu`;
      lucide.createIcons();
    }
    showToast(res?.message || "Gagal menukar kata laluan Admin.");
  }
}

function logoutJualanAdmin() {
  ensureJualanState();
  stopJualanBarcodeScanner();
  state.jualanAdminPass = null;
  sessionStorage.removeItem('easrama_jualan_admin_pass');
  fetchJualanCatalog(true);
  renderCurrentTab();
  showToast("Sesi Admin Jualan telah dikunci.");
}

// ============================================================
// TETAPAN QR TnG & PERNIAGAAN OLEH ADMIN
// ============================================================
function openAdminTngQrModal() {
  ensureJualanState();
  const activePass = getActiveJualanAdminPass();
  if (!activePass) {
    openJualanAdminLoginModal();
    return;
  }

  state.pendingTngQrBase64 = null;
  const curQr = state.jualanHeader.tngQrBase64 || '';
  const curName = state.jualanHeader.tngAccountName || '';

  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-blue-950">Tetapan QR Touch 'n Go (TnG)</h3>
        <button onclick="closeModal()" class="text-slate-400 hover:text-slate-700"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>

      <div class="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-[10px] text-blue-900 space-y-0.5">
        <p class="font-extrabold">Panduan Saiz Gambar QR TnG:</p>
        <p>• Dimensi disyorkan: <strong>400 × 400 px</strong> (Nisbah <strong>1:1</strong> segi empat sama, auto-mampat &lt; 35 KB).</p>
      </div>

      <div class="space-y-2.5">
        <div>
          <label class="text-[11px] font-bold text-slate-700 block mb-1">Nama Akaun / Penerima TnG</label>
          <input id="tng-acc-name-input" type="text" value="${String(curName).replace(/"/g, '&quot;')}" placeholder="Cth: KOPERASI KV KERIAN / WARDEN ASRAMA" class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600" />
        </div>

        <div>
          <label class="text-[11px] font-bold text-slate-700 block mb-1">Gambar Kod QR TnG (400 × 400 px • 1:1)</label>
          <div class="flex flex-col items-center gap-2.5 bg-blue-50/50 p-3 rounded-2xl border border-blue-100">
            <div id="tng-qr-preview-box" class="w-40 h-40 rounded-2xl bg-white border border-blue-200 flex items-center justify-center overflow-hidden p-1.5">
              ${curQr
                ? `<img src="${curQr}" alt="QR TnG" class="w-full h-full object-contain" />`
                : `<div class="text-center text-slate-400 space-y-1"><i data-lucide="qr-code" class="w-8 h-8 mx-auto text-blue-300"></i><p class="text-[10px]">Tiada QR TnG</p></div>`}
            </div>
            <input id="tng-qr-file-input" type="file" accept="image/*" onchange="handleTngQrFileSelect(this)" class="block w-full text-[11px] text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[11px] file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-700" />
          </div>
        </div>

        <button id="btn-save-tng-qr" onclick="submitAdminSaveTngQr()" class="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow flex items-center justify-center gap-1.5 active:scale-98 transition">
          <i data-lucide="save" class="w-4 h-4"></i> Simpan Kod QR TnG
        </button>
      </div>
    </div>
  `);
}

function handleTngQrFileSelect(input) {
  ensureJualanState();
  const file = input.files && input.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      const maxDim = 320;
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

      const compressed = canvas.toDataURL('image/png', 0.9);
      state.pendingTngQrBase64 = compressed;

      const box = document.getElementById('tng-qr-preview-box');
      if (box) {
        box.innerHTML = `<img src="${compressed}" alt="Pratonton QR TnG" class="w-full h-full object-contain" />`;
      }
      showToast("Kod QR TnG sedia disimpan.");
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

async function submitAdminSaveTngQr() {
  ensureJualanState();
  const activePass = getActiveJualanAdminPass();
  if (!activePass) return;

  const accName = (document.getElementById('tng-acc-name-input')?.value || '').trim();
  const qrToSave = state.pendingTngQrBase64 !== null ? state.pendingTngQrBase64 : (state.jualanHeader.tngQrBase64 || '');

  const btn = document.getElementById('btn-save-tng-qr');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `${getSpinnerSvg("w-4 h-4 text-white")} <span>Menyimpan QR TnG...</span>`;
  }

  const res = await callApi({
    action: 'adminSaveTngQr',
    adminPass: activePass,
    tngQrBase64: qrToSave,
    tngAccountName: accName
  });

  if (res && res.status === 'success') {
    state.pendingTngQrBase64 = null;
    if (res.header) saveHeaderToLocal(res.header);
    closeModal();
    renderCurrentTab();
    showToast(res.message || "Kod QR TnG disimpan.");
  } else {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="save" class="w-4 h-4"></i> Simpan Kod QR TnG`;
      lucide.createIcons();
    }
    showToast(res?.message || "Gagal menyimpan QR TnG.");
  }
}

function openAdminEditJualanHeaderModal() {
  ensureJualanState();
  const activePass = getActiveJualanAdminPass();
  if (!activePass) {
    openJualanAdminLoginModal();
    return;
  }

  const curTitle = state.jualanHeader.title || DEFAULT_JUALAN_PAGE_TITLE;
  const curSubtitle = state.jualanHeader.subtitle || DEFAULT_JUALAN_PAGE_SUBTITLE;
  const curBiz = state.jualanHeader.businessName || '';

  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-blue-950">Tetapan Perniagaan &amp; Tajuk</h3>
        <button onclick="closeModal()" class="text-slate-400 hover:text-slate-700"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>

      <div class="space-y-2.5">
        <div>
          <label class="text-[11px] font-bold text-slate-700 block mb-1">Nama Perniagaan (Sulit — Rujukan Admin Sahaja)</label>
          <input id="jual-edit-business" type="text" value="${String(curBiz).replace(/"/g, '&quot;')}" placeholder="Cth: Koperasi Kolej Vokasional Kerian" class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600" />
        </div>

        <div>
          <label class="text-[11px] font-bold text-slate-700 block mb-1">Tajuk Utama Jualan (Paparan Pembeli)</label>
          <input id="jual-edit-title" type="text" value="${String(curTitle).replace(/"/g, '&quot;')}" class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600" />
        </div>

        <div>
          <label class="text-[11px] font-bold text-slate-700 block mb-1">Penerangan Jualan</label>
          <textarea id="jual-edit-subtitle" rows="2" class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs text-slate-800 focus:outline-none focus:border-blue-600">${String(curSubtitle)}</textarea>
        </div>

        <button id="btn-save-jual-header" onclick="submitAdminSaveJualanHeader()" class="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow flex items-center justify-center gap-1.5 active:scale-98 transition">
          <i data-lucide="save" class="w-4 h-4"></i> Simpan Tetapan
        </button>
      </div>
    </div>
  `);
}

async function submitAdminSaveJualanHeader() {
  ensureJualanState();
  const activePass = getActiveJualanAdminPass();
  if (!activePass) return;

  const businessName = (document.getElementById('jual-edit-business')?.value || '').trim();
  const title = (document.getElementById('jual-edit-title')?.value || '').trim() || DEFAULT_JUALAN_PAGE_TITLE;
  const subtitle = (document.getElementById('jual-edit-subtitle')?.value || '').trim() || DEFAULT_JUALAN_PAGE_SUBTITLE;

  const btn = document.getElementById('btn-save-jual-header');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `${getSpinnerSvg("w-4 h-4 text-white")} <span>Menyimpan...</span>`;
  }

  const res = await callApi({
    action: 'adminSaveJualanHeader',
    adminPass: activePass,
    businessName,
    title,
    subtitle
  });

  if (res && res.status === 'success') {
    if (res.header) saveHeaderToLocal(res.header);
    closeModal();
    renderCurrentTab();
    showToast(res.message || "Tetapan perniagaan dikemas kini.");
  } else {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="save" class="w-4 h-4"></i> Simpan Tetapan`;
      lucide.createIcons();
    }
    showToast(res?.message || "Gagal menyimpan perubahan.");
  }
}

// ============================================================
// TAMBAH / EDIT PRODUK & QUICK RESTOCK ADMIN
// ============================================================
function recalculateJualanSellingPrice() {
  const kosEl = document.getElementById('jual-add-harga-kos');
  const pctEl = document.getElementById('jual-add-peratus');
  const jualEl = document.getElementById('jual-add-harga');
  const profitInfoEl = document.getElementById('jual-profit-preview');
  if (!kosEl || !pctEl || !jualEl) return;

  const kos = parseFloat(kosEl.value || '0') || 0;
  const pct = parseFloat(pctEl.value || '0') || 0;
  const sellingPrice = Number((kos * (1 + (pct / 100))).toFixed(2));
  const profitUnit = Number((sellingPrice - kos).toFixed(2));

  jualEl.value = sellingPrice.toFixed(2);
  if (profitInfoEl) {
    profitInfoEl.innerHTML = `Harga Jualan Pembeli: <strong>${formatRM(sellingPrice)}</strong> • Untung Bersih: <strong class="text-emerald-700">${formatRM(profitUnit)} / unit (${pct}%)</strong>`;
  }
}

function openQuickRestockItemModal(sku, itemName, currentQty) {
  ensureJualanState();
  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <span class="text-[10px] font-extrabold bg-blue-900 text-white px-2.5 py-0.5 rounded-full">${sku}</span>
        <button onclick="closeModal()" class="text-slate-400 hover:text-slate-700"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>
      <div>
        <h3 class="text-base font-extrabold text-blue-950">Tambah Stok Pantas (Restock)</h3>
        <p class="text-xs text-slate-600 mt-0.5"><strong>${itemName}</strong> • Baki semasa: <strong>${currentQty} unit</strong></p>
      </div>
      <div>
        <label class="text-[11px] font-bold text-slate-700 block mb-1">Bilangan Unit Masuk (+QTY)</label>
        <input id="quick-restock-qty-input" type="number" min="1" value="10" onkeydown="if(event.key==='Enter') submitQuickRestockItem('${sku}')" class="w-full px-3 py-2.5 rounded-xl border border-blue-200 text-xs font-extrabold text-blue-950" />
      </div>
      <div class="grid grid-cols-3 gap-1.5">
        <button type="button" onclick="document.getElementById('quick-restock-qty-input').value=5" class="py-1.5 bg-blue-50 text-blue-800 rounded-lg text-xs font-bold">+5</button>
        <button type="button" onclick="document.getElementById('quick-restock-qty-input').value=10" class="py-1.5 bg-blue-50 text-blue-800 rounded-lg text-xs font-bold">+10</button>
        <button type="button" onclick="document.getElementById('quick-restock-qty-input').value=20" class="py-1.5 bg-blue-50 text-blue-800 rounded-lg text-xs font-bold">+20</button>
      </div>
      <button id="btn-submit-quick-restock" onclick="submitQuickRestockItem('${sku}')" class="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl shadow">
        Tambah Stok Sekarang
      </button>
    </div>
  `);
}

async function submitQuickRestockItem(sku) {
  ensureJualanState();
  const activePass = getActiveJualanAdminPass();
  if (!activePass) return;
  const addQty = Math.max(1, parseInt(document.getElementById('quick-restock-qty-input')?.value || '1', 10) || 1);

  const btn = document.getElementById('btn-submit-quick-restock');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `${getSpinnerSvg("w-4 h-4 text-white")} <span>Menambah stok...</span>`;
  }

  const res = await callApi({
    action: 'adminQuickRestockBarcode',
    adminPass: activePass,
    code: sku,
    addQty
  });

  if (res && res.status === 'success') {
    if (Array.isArray(res.items)) {
      state.jualanItems = res.items;
      sessionStorage.setItem('easrama_jualan_items', JSON.stringify(state.jualanItems));
    }
    closeModal();
    renderCurrentTab();
    showToast(res.message || "Stok berjaya ditambah!");
  } else {
    closeModal();
    showToast(res?.message || "Gagal menambah stok.");
  }
}

function openAdminEditJualItemModal(rowNumber) {
  ensureJualanState();
  const target = (state.jualanItems || []).find(it => Number(it.rowNumber) === Number(rowNumber));
  if (!target) {
    showToast("Produk tidak dijumpai.");
    return;
  }
  openAdminAddJualItemModal('', target);
}

function openAdminAddJualItemModal(prefillBarcode, editItemObj) {
  ensureJualanState();
  const activePass = getActiveJualanAdminPass();
  if (!activePass) {
    openJualanAdminLoginModal();
    return;
  }

  stopJualanBarcodeScanner();
  state.pendingJualImageBase64 = '';

  const isEditMode = Boolean(editItemObj && editItemObj.rowNumber);
  const autoSku = isEditMode ? editItemObj.sku : getNextPreviewSku();
  const initialBarcode = isEditMode
    ? String(editItemObj.barcode || '').trim()
    : String(prefillBarcode || '').trim();

  const existingItem = !isEditMode && initialBarcode
    ? (state.jualanItems || []).find(it => String(it.barcode || '').trim() === initialBarcode || String(it.sku || '').trim().toUpperCase() === initialBarcode.toUpperCase())
    : null;

  const activeData = editItemObj || existingItem || null;
  const defaultBiz = (activeData && activeData.namaPerniagaan) || state.jualanHeader.businessName || '';
  const initKos = activeData && activeData.hargaKos !== undefined ? activeData.hargaKos : '';
  const initPct = activeData && activeData.peratusKeuntungan !== undefined ? activeData.peratusKeuntungan : '20';
  const initHarga = activeData ? activeData.harga : '';

  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-blue-950">
          ${isEditMode ? `Edit Produk (${activeData.sku})` : existingItem ? `Tambah Stok (${existingItem.sku})` : 'Upload Item / Produk (sJUAL)'}
        </h3>
        <button onclick="stopJualanBarcodeScanner(); closeModal();" class="text-slate-400 hover:text-slate-700"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>

      ${isEditMode ? `
        <div class="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-[11px] text-blue-900 space-y-0.5">
          <p><strong>Mod Suntingan Produk:</strong> Nombor <strong>${activeData.sku}</strong> dikekalkan tanpa pertindihan.</p>
          <p class="text-[10px] text-slate-500">Dicipta: ${activeData.tarikhCipta || '-'} • Kemaskini: ${activeData.tarikhKemaskini || '-'}</p>
        </div>
      ` : existingItem ? `
        <div class="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
          <strong>Produk Sedia Wujud (${existingItem.sku}):</strong> Baki stok semasa ialah <strong>${existingItem.qty}</strong>. Kuantiti baharu akan ditambah terus ke stok ini.
        </div>
      ` : ''}

      <div id="jual-barcode-scanner-wrap" class="hidden space-y-2 p-2.5 rounded-2xl bg-slate-900 text-white">
        <div id="jual-barcode-reader" class="w-full rounded-xl overflow-hidden"></div>
        <div class="flex items-center justify-between text-[10px]">
          <span class="text-blue-200">Halakan kamera ke barcode produk...</span>
          <button type="button" onclick="stopInlineJualanBarcodeScanner()" class="px-2.5 py-1 bg-rose-600 rounded-lg font-bold">Tutup Kamera</button>
        </div>
      </div>

      <div class="space-y-2.5">
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="text-[11px] font-bold text-slate-700 block mb-1">SKU NO (Automatik)</label>
            <input id="jual-add-sku" type="text" readonly value="${autoSku}" class="w-full px-3 py-2 rounded-xl border border-blue-200 bg-slate-100 text-xs font-extrabold text-blue-950 focus:outline-none cursor-not-allowed" />
          </div>
          <div>
            <label class="text-[11px] font-bold text-slate-700 block mb-1">BARCODE PRODUK</label>
            <div class="flex gap-1">
              <input id="jual-add-barcode" type="text" value="${initialBarcode.replace(/"/g, '&quot;')}" placeholder="Imbas / Taip" class="w-full min-w-0 px-2.5 py-2 rounded-xl border border-blue-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600" />
              <button type="button" onclick="startInlineJualanBarcodeScanner()" class="px-2.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl shrink-0 flex items-center justify-center" title="Scan Barcode">
                <i data-lucide="scan-barcode" class="w-4 h-4"></i>
              </button>
            </div>
          </div>
        </div>

        <div>
          <label class="text-[11px] font-bold text-slate-700 block mb-1">ITEM / NAMA PRODUK</label>
          <input id="jual-add-item" type="text" value="${activeData ? String(activeData.item).replace(/"/g, '&quot;') : ''}" placeholder="Cth: Set Cadar Asrama" class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600" />
        </div>

        <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-extrabold text-slate-700 uppercase">Maklumat Dalaman Perniagaan (Sulit Admin)</span>
            <span class="text-[9px] font-bold bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full">Disembunyikan drpd Pembeli</span>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="text-[10px] font-bold text-slate-600 block mb-1">Nama Perniagaan</label>
              <input id="jual-add-perniagaan" type="text" value="${String(defaultBiz).replace(/"/g, '&quot;')}" placeholder="Cth: Koperasi KVK" class="w-full bg-white px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800" />
            </div>
            <div>
              <label class="text-[10px] font-bold text-slate-600 block mb-1">Supplier / Pembekal</label>
              <input id="jual-add-supplier" type="text" value="${activeData ? String(activeData.supplier || '').replace(/"/g, '&quot;') : ''}" placeholder="Nama Pembekal" class="w-full bg-white px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800" />
            </div>
          </div>

          <div class="grid grid-cols-3 gap-1.5">
            <div>
              <label class="text-[10px] font-bold text-slate-600 block mb-1">Harga Kos (RM)</label>
              <input id="jual-add-harga-kos" type="number" step="0.01" min="0" value="${initKos}" oninput="recalculateJualanSellingPrice()" placeholder="0.00" class="w-full bg-white px-2.5 py-1.5 rounded-xl border border-blue-200 text-xs font-extrabold text-slate-800" />
            </div>
            <div>
              <label class="text-[10px] font-bold text-slate-600 block mb-1">Untung (%)</label>
              <input id="jual-add-peratus" type="number" step="0.1" min="0" value="${initPct}" oninput="recalculateJualanSellingPrice()" placeholder="20" class="w-full bg-white px-2.5 py-1.5 rounded-xl border border-blue-200 text-xs font-extrabold text-blue-700" />
            </div>
            <div>
              <label class="text-[10px] font-bold text-blue-900 block mb-1">Harga Jual (RM)</label>
              <input id="jual-add-harga" type="number" step="0.01" min="0" value="${initHarga}" placeholder="0.00" class="w-full bg-blue-50 px-2.5 py-1.5 rounded-xl border border-blue-300 text-xs font-extrabold text-blue-950" />
            </div>
          </div>

          <p id="jual-profit-preview" class="text-[10px] text-slate-600">
            *Harga Jualan dikira automatik: <strong>Harga Kos × (1 + Peratus Keuntungan %)</strong>.
          </p>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="text-[11px] font-bold text-slate-700 block mb-1">${existingItem ? 'TAMBAH QTY' : 'QTY STOK'}</label>
            <input id="jual-add-qty" type="number" min="0" value="${isEditMode ? activeData.qty : (existingItem ? '1' : '')}" placeholder="10" class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600" />
          </div>
          <div>
            <label class="text-[11px] font-bold text-slate-700 block mb-1">KATAGORI</label>
            <input id="jual-add-katagori" type="text" value="${activeData ? String(activeData.katagori).replace(/"/g, '&quot;') : ''}" placeholder="Cth: KELENGKAPAN" class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600" />
          </div>
        </div>

        <div>
          <label class="text-[11px] font-bold text-slate-700 block mb-1">PENERANGAN</label>
          <textarea id="jual-add-penerangan" rows="2" placeholder="Penerangan ringkas item..." class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs text-slate-800 focus:outline-none focus:border-blue-600">${activeData && activeData.penerangan !== '-' ? activeData.penerangan : ''}</textarea>
        </div>

        <div>
          <div class="flex items-center justify-between mb-1">
            <label class="text-[11px] font-bold text-slate-700">GAMBAR PRODUK</label>
            <span class="text-[9px] font-extrabold bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full">Saiz Disyorkan: 500×500 px (1:1 • &lt;40KB)</span>
          </div>
          <div class="flex items-center gap-2.5 bg-blue-50/50 p-2.5 rounded-2xl border border-blue-100">
            <div id="jual-img-preview-box" class="w-14 h-14 rounded-xl bg-white border border-blue-200 flex items-center justify-center overflow-hidden shrink-0">
              ${activeData && activeData.gambar
                ? `<img src="${activeData.gambar}" alt="Produk" class="w-full h-full object-cover" />`
                : `<i data-lucide="image" class="w-5 h-5 text-blue-400"></i>`}
            </div>
            <div class="flex-1 space-y-1">
              <input id="jual-add-image-file" type="file" accept="image/*" onchange="handleJualanImageSelect(this)" class="block w-full text-[11px] text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[11px] file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-700" />
              <p class="text-[10px] text-slate-500">Nisbah <strong>1:1 (Segi Empat Sama)</strong>. Sistem auto-mampatkan gambar supaya pantas dimuatkan dalam <strong>sJUAL</strong>.</p>
            </div>
          </div>
        </div>

        <input id="jual-edit-row-number" type="hidden" value="${isEditMode ? editItemObj.rowNumber : ''}" />
        <input id="jual-restock-mode" type="hidden" value="${existingItem ? '1' : '0'}" />

        <button id="btn-submit-jual-item" onclick="submitAdminAddJualItem()" class="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow flex items-center justify-center gap-1.5 active:scale-98 transition">
          <i data-lucide="save" class="w-4 h-4"></i> ${isEditMode ? 'Simpan Perubahan Produk' : existingItem ? 'Tambah Stok ke sJUAL' : 'Muat Naik ke sJUAL'}
        </button>
      </div>
    </div>
  `);
}

function handleJualanImageSelect(input) {
  ensureJualanState();
  const file = input.files && input.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      const maxDim = 240;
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

      const compressed = canvas.toDataURL('image/jpeg', 0.72);
      state.pendingJualImageBase64 = compressed;

      const previewBox = document.getElementById('jual-img-preview-box');
      if (previewBox) {
        previewBox.innerHTML = `<img src="${compressed}" alt="Pratonton Produk" class="w-full h-full object-cover" />`;
      }
      showToast("Gambar produk dimampatkan & sedia dimuat naik.");
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function startInlineJualanBarcodeScanner() {
  ensureJualanState();
  const wrap = document.getElementById('jual-barcode-scanner-wrap');
  if (!wrap) return;
  wrap.classList.remove('hidden');

  stopJualanBarcodeScanner();
  setTimeout(() => {
    try {
      state.jualanBarcodeScanner = new Html5Qrcode("jual-barcode-reader");
      state.jualanBarcodeScanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 230, height: 120 } },
        (decodedText) => {
          const cleanCode = String(decodedText || '').trim();
          if (!cleanCode) return;
          stopInlineJualanBarcodeScanner();
          const bInput = document.getElementById('jual-add-barcode');
          if (bInput) bInput.value = cleanCode;
          showToast(`Barcode dikesan: ${cleanCode}`);

          const isEditMode = Boolean(document.getElementById('jual-edit-row-number')?.value);
          if (!isEditMode) {
            const matched = (state.jualanItems || []).find(
              it => String(it.barcode || '').trim() === cleanCode || String(it.sku || '').trim().toUpperCase() === cleanCode.toUpperCase()
            );
            if (matched) {
              openAdminAddJualItemModal(cleanCode, null);
            }
          }
        }
      ).catch(() => {
        wrap.classList.add('hidden');
        showToast("Kamera tidak dapat diakses. Sila taip kod barcode secara manual.");
      });
    } catch (e) {
      wrap.classList.add('hidden');
      showToast("Pengimbas kamera tidak disokong pada pelayar ini.");
    }
  }, 150);
}

function stopInlineJualanBarcodeScanner() {
  stopJualanBarcodeScanner();
  const wrap = document.getElementById('jual-barcode-scanner-wrap');
  if (wrap) wrap.classList.add('hidden');
}

function openDirectBarcodeScanModal() {
  ensureJualanState();
  const activePass = getActiveJualanAdminPass();
  if (!activePass) {
    openJualanAdminLoginModal();
    return;
  }

  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-blue-950">Scan Barcode Produk</h3>
        <button onclick="stopJualanBarcodeScanner(); closeModal();" class="text-slate-400 hover:text-slate-700"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>
      <div id="direct-barcode-reader" class="w-full rounded-2xl overflow-hidden bg-slate-900"></div>
      <p class="text-[11px] text-slate-500 text-center">Halakan kamera ke barcode produk untuk menambah stok atau mendaftar produk baharu ke <strong>sJUAL</strong>.</p>
      <div class="flex gap-2 pt-1">
        <input id="manual-scan-barcode-input" type="text" onkeydown="if(event.key==='Enter') handleScannedBarcodeResult(this.value)" placeholder="Atau taip kod barcode di sini" class="flex-1 px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold" />
        <button onclick="handleScannedBarcodeResult(document.getElementById('manual-scan-barcode-input')?.value)" class="px-4 py-2 bg-blue-600 text-white text-xs font-extrabold rounded-xl">Terus</button>
      </div>
    </div>
  `);

  setTimeout(() => {
    stopJualanBarcodeScanner();
    state.jualanBarcodeScanner = new Html5Qrcode("direct-barcode-reader");
    state.jualanBarcodeScanner.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 240, height: 130 } },
      (decodedText) => {
        const cleanCode = String(decodedText || '').trim();
        if (cleanCode) {
          stopJualanBarcodeScanner();
          handleScannedBarcodeResult(cleanCode);
        }
      }
    ).catch(() => {
      showToast("Kamera tidak dapat diakses. Anda boleh taip nombor barcode di bawah.");
    });
  }, 200);
}

function handleScannedBarcodeResult(codeVal) {
  const cleanCode = String(codeVal || '').trim();
  if (!cleanCode) {
    showToast("Sila imbas atau masukkan kod barcode.");
    return;
  }
  stopJualanBarcodeScanner();
  openAdminAddJualItemModal(cleanCode, null);
}

async function submitAdminAddJualItem() {
  ensureJualanState();
  const activePass = getActiveJualanAdminPass();
  if (!activePass) {
    openJualanAdminLoginModal();
    return;
  }

  stopJualanBarcodeScanner();

  const rowNumber = (document.getElementById('jual-edit-row-number')?.value || '').trim();
  const sku = (document.getElementById('jual-add-sku')?.value || '').trim().toUpperCase();
  const barcode = (document.getElementById('jual-add-barcode')?.value || '').trim();
  const item = (document.getElementById('jual-add-item')?.value || '').trim();
  const namaPerniagaan = (document.getElementById('jual-add-perniagaan')?.value || '').trim();
  const supplier = (document.getElementById('jual-add-supplier')?.value || '').trim();
  const hargaKos = (document.getElementById('jual-add-harga-kos')?.value || '0').trim();
  const peratusKeuntungan = (document.getElementById('jual-add-peratus')?.value || '0').trim();
  const harga = (document.getElementById('jual-add-harga')?.value || '').trim();
  const qty = (document.getElementById('jual-add-qty')?.value || '').trim();
  const katagori = (document.getElementById('jual-add-katagori')?.value || '').trim();
  const penerangan = (document.getElementById('jual-add-penerangan')?.value || '').trim();
  const restockMode = (document.getElementById('jual-restock-mode')?.value || '0') === '1';
  const gambar = state.pendingJualImageBase64 || '';

  if (!item || qty === '') {
    showToast("Sila isi NAMA ITEM, HARGA KOS / JUALAN, dan QTY.");
    return;
  }

  const btn = document.getElementById('btn-submit-jual-item');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `${getSpinnerSvg("w-4 h-4 text-white")} <span>Menyimpan ke sJUAL...</span>`;
  }

  const res = await callApi({
    action: 'adminAddJualItem',
    adminPass: activePass,
    rowNumber,
    sku,
    barcode,
    item,
    namaPerniagaan,
    supplier,
    hargaKos,
    peratusKeuntungan,
    harga,
    qty,
    katagori: katagori || 'UMUM',
    penerangan: penerangan || '-',
    gambar,
    restockMode
  });

  if (res && res.status === 'success') {
    state.pendingJualImageBase64 = '';
    if (Array.isArray(res.items)) {
      state.jualanItems = res.items;
      sessionStorage.setItem('easrama_jualan_items', JSON.stringify(state.jualanItems));
    }
    if (Array.isArray(res.orders)) {
      state.jualanOrders = res.orders;
      sessionStorage.setItem('easrama_jualan_orders', JSON.stringify(state.jualanOrders));
    }
    closeModal();
    renderCurrentTab();
    showToast(res.message || "Produk berjaya disimpan ke sJUAL.");
  } else {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="save" class="w-4 h-4"></i> Simpan ke sJUAL`;
      lucide.createIcons();
    }
    showToast(res?.message || "Gagal menyimpan produk ke sJUAL.");
  }
}

async function updateAdminOrderStatus(rowNumber, newStatus) {
  ensureJualanState();
  const activePass = getActiveJualanAdminPass();
  if (!activePass) return;
  showToast("Mengemas kini status pesanan...");
  const res = await callApi({
    action: 'adminUpdateOrderStatus',
    adminPass: activePass,
    rowNumber,
    newStatus
  });
  if (res && res.status === 'success') {
    if (Array.isArray(res.orders)) {
      state.jualanOrders = res.orders;
      sessionStorage.setItem('easrama_jualan_orders', JSON.stringify(state.jualanOrders));
    }
    if (res.analytics) {
      state.jualanAnalytics = res.analytics;
    }
    renderCurrentTab();
    showToast(res.message || "Status dikemas kini.");
  } else {
    showToast(res?.message || "Gagal mengemas kini status.");
  }
}

function viewReceiptImageModal(receiptUrl, orderNo) {
  openModal(`
    <div class="space-y-3 text-center">
      <div class="flex items-center justify-between">
        <span class="text-[10px] font-extrabold bg-blue-900 text-white px-2.5 py-0.5 rounded-full">RESIT TnG • ${orderNo}</span>
        <button onclick="closeModal()" class="text-slate-400 hover:text-slate-700"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>
      <div class="rounded-2xl overflow-hidden border border-blue-200 bg-slate-50">
        <img src="${receiptUrl}" alt="Resit Bayaran TnG" class="w-full max-h-[60vh] object-contain mx-auto" />
      </div>
      <button onclick="closeModal()" class="w-full py-2.5 bg-blue-600 text-white text-xs font-extrabold rounded-xl">Tutup</button>
    </div>
  `);
}

function confirmDeleteJualItem(rowNumber, sku, itemName) {
  openModal(`
    <div class="text-center space-y-3">
      <div class="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
        <i data-lucide="trash-2" class="w-6 h-6"></i>
      </div>
      <h3 class="text-base font-extrabold text-blue-950">Padam Produk ${sku}?</h3>
      <p class="text-xs text-slate-600 leading-relaxed">
        Adakah anda pasti mahu memadam <strong>${itemName}</strong> (${sku})? Nombor SKU seterusnya akan terus menaik tanpa pertindihan.
      </p>
      <div class="grid grid-cols-2 gap-2 pt-1">
        <button onclick="closeModal()" class="py-2.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold">Batal</button>
        <button id="btn-confirm-del-jual" onclick="deleteAdminJualItem(${rowNumber})" class="py-2.5 bg-rose-600 text-white rounded-xl text-xs font-extrabold">Ya, Padam</button>
      </div>
    </div>
  `);
}

async function deleteAdminJualItem(rowNumber) {
  ensureJualanState();
  const activePass = getActiveJualanAdminPass();
  if (!activePass) return;
  const btn = document.getElementById('btn-confirm-del-jual');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `${getSpinnerSvg("w-3.5 h-3.5 text-white")} <span>Memadam...</span>`;
  }
  const res = await callApi({
    action: 'adminDeleteJualItem',
    adminPass: activePass,
    rowNumber
  });
  if (res && res.status === 'success') {
    if (Array.isArray(res.items)) {
      state.jualanItems = res.items;
      sessionStorage.setItem('easrama_jualan_items', JSON.stringify(state.jualanItems));
    }
    closeModal();
    renderCurrentTab();
    showToast(res.message || "Item dipadam.");
  } else {
    closeModal();
    showToast(res?.message || "Gagal memadam item.");
  }
}

// ============================================================
// PENGURUSAN RUANG IKLAN OLEH ADMIN
// ============================================================
function handleAdminAdImageSelect(input) {
  ensureJualanState();
  const file = input.files && input.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      const maxDim = 480;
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

      const compressed = canvas.toDataURL('image/jpeg', 0.78);
      state.pendingAdImageBase64 = compressed;

      const urlInput = document.getElementById('admin-ad-url-input');
      if (urlInput) urlInput.value = '';

      const box = document.getElementById('admin-ad-preview-box');
      if (box) {
        box.innerHTML = `<img src="${compressed}" alt="Pratonton Iklan" class="w-full h-32 object-cover rounded-xl" />`;
      }
      showToast("Gambar iklan sedia diterbitkan.");
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

async function submitAdminSaveIklan() {
  ensureJualanState();
  const activePass = getActiveJualanAdminPass();
  if (!activePass) return;

  const tajuk = (document.getElementById('admin-ad-title')?.value || '').trim();
  const penerangan = (document.getElementById('admin-ad-desc')?.value || '').trim();
  const jenisMedia = (document.getElementById('admin-ad-type')?.value || 'IMAGE').trim().toUpperCase();
  const urlField = (document.getElementById('admin-ad-url-input')?.value || '').trim();

  const finalMedia = state.pendingAdImageBase64 || urlField;
  if (!tajuk && !finalMedia) {
    showToast("Sila masukkan tajuk iklan atau muat naik gambar / pautan media.");
    return;
  }

  const btn = document.getElementById('btn-save-ad');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `${getSpinnerSvg("w-4 h-4 text-white")} <span>Menyimpan Iklan...</span>`;
  }

  const res = await callApi({
    action: 'adminSaveIklan',
    adminPass: activePass,
    tajuk,
    penerangan,
    jenisMedia,
    urlMedia: finalMedia,
    status: 'AKTIF'
  });

  if (btn) {
    btn.disabled = false;
    btn.innerHTML = `<i data-lucide="megaphone" class="w-4 h-4"></i> Terbitkan Iklan`;
    lucide.createIcons();
  }

  if (res && res.status === 'success') {
    state.pendingAdImageBase64 = '';
    if (Array.isArray(res.ads)) {
      state.jualanAds = res.ads;
      sessionStorage.setItem('easrama_jualan_ads', JSON.stringify(state.jualanAds));
    }
    renderCurrentTab();
    showToast(res.message || "Iklan diterbitkan!");
  } else {
    showToast(res?.message || "Gagal menerbitkan iklan.");
  }
}

async function toggleAdminIklanStatus(rowNumber, newStatus) {
  ensureJualanState();
  const activePass = getActiveJualanAdminPass();
  if (!activePass) return;
  showToast("Mengemas kini status iklan...");
  const res = await callApi({
    action: 'adminToggleIklanStatus',
    adminPass: activePass,
    rowNumber,
    newStatus
  });
  if (res && res.status === 'success') {
    if (Array.isArray(res.ads)) {
      state.jualanAds = res.ads;
      sessionStorage.setItem('easrama_jualan_ads', JSON.stringify(state.jualanAds));
    }
    renderCurrentTab();
    showToast(res.message);
  } else {
    showToast(res?.message || "Gagal mengemas kini iklan.");
  }
}

async function deleteAdminIklan(rowNumber) {
  ensureJualanState();
  const activePass = getActiveJualanAdminPass();
  if (!activePass) return;
  showToast("Memadam iklan...");
  const res = await callApi({
    action: 'adminDeleteIklan',
    adminPass: activePass,
    rowNumber
  });
  if (res && res.status === 'success') {
    if (Array.isArray(res.ads)) {
      state.jualanAds = res.ads;
      sessionStorage.setItem('easrama_jualan_ads', JSON.stringify(state.jualanAds));
    }
    renderCurrentTab();
    showToast(res.message || "Iklan dipadam.");
  } else {
    showToast(res?.message || "Gagal memadam iklan.");
  }
}

// ============================================================
// PENGURUSAN TROLI, CHECKOUT & BAYARAN QR TnG (PEMBELI)
// ============================================================
function getJualanTotalSummary() {
  ensureJualanState();
  const items = Array.isArray(state.jualanItems) ? state.jualanItems : [];
  const cart = state.jualanCart || {};
  let totalQty = 0;
  let totalAmount = 0;

  items.forEach((item, idx) => {
    const itemKey = item.id || `${item.item}__${idx}`;
    const qty = Math.max(0, parseInt(cart[itemKey] || 0, 10));
    if (qty > 0) {
      totalQty += qty;
      totalAmount += qty * Number(item.harga || 0);
    }
  });

  return { totalQty, totalAmount };
}

function setJualanCategoryFilter(cat) {
  ensureJualanState();
  state.jualanCategoryFilter = cat || 'SEMUA';
  renderCurrentTab();
}

function setJualanSearchQuery(q) {
  ensureJualanState();
  state.jualanSearchQuery = q || '';
  renderCurrentTab();
}

function setJualanOrderFilter(f) {
  ensureJualanState();
  state.jualanOrderFilter = f || 'SEMUA';
  renderCurrentTab();
}

function updateJualanQty(itemKey, delta, maxQty, reopenCartModal) {
  ensureJualanState();
  if (!state.jualanCart) state.jualanCart = {};
  const current = Math.max(0, parseInt(state.jualanCart[itemKey] || 0, 10));
  let next = Math.max(0, current + Number(delta || 0));
  const cap = typeof maxQty === 'number' ? Math.max(0, maxQty) : next;
  if (next > cap) {
    showToast(`Melebihi baki stok tersedia (${cap}).`);
    next = cap;
  }

  if (next === 0) {
    delete state.jualanCart[itemKey];
  } else {
    state.jualanCart[itemKey] = next;
  }

  sessionStorage.setItem('easrama_jualan_cart', JSON.stringify(state.jualanCart));
  renderCurrentTab();

  if (delta > 0 && current === 0 && !reopenCartModal) {
    showToast("Item ditambah ke Troli!");
  }
  if (reopenCartModal) {
    openJualanCartModal();
  }
}

function clearJualanCart(reopenCartModal) {
  ensureJualanState();
  state.jualanCart = {};
  sessionStorage.removeItem('easrama_jualan_cart');
  renderCurrentTab();
  showToast("Troli telah dikosongkan.");
  if (reopenCartModal) closeModal();
}

function openJualanCartModal() {
  ensureJualanState();
  const items = Array.isArray(state.jualanItems) ? state.jualanItems : [];
  const cart = state.jualanCart || {};
  const selectedRows = items
    .map((item, idx) => {
      const itemKey = item.id || `${item.item}__${idx}`;
      return {
        ...item,
        itemKey,
        qtySelected: Math.max(0, parseInt(cart[itemKey] || 0, 10)),
        stockQty: Math.max(0, parseInt(item.qty || 0, 10))
      };
    })
    .filter(row => row.qtySelected > 0);

  const summary = getJualanTotalSummary();

  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <div class="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
            <i data-lucide="shopping-cart" class="w-4 h-4"></i>
          </div>
          <div>
            <h3 class="text-base font-extrabold text-blue-950">Troli Saya (${summary.totalQty})</h3>
            <p class="text-[10px] text-slate-400">Semak atau ubah kuantiti item sebelum hantar pesanan</p>
          </div>
        </div>
        <button onclick="closeModal()" class="text-slate-400 hover:text-slate-700"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>

      ${selectedRows.length === 0 ? `
        <div class="py-8 text-center space-y-2">
          <i data-lucide="shopping-cart" class="w-10 h-10 text-blue-200 mx-auto"></i>
          <p class="text-xs font-bold text-slate-600">Troli anda masih kosong.</p>
          <p class="text-[10px] text-slate-400">Tekan butang <strong>+ Troli</strong> pada produk yang ingin ditempah.</p>
          <button onclick="closeModal()" class="mt-2 px-4 py-2 bg-blue-600 text-white text-xs font-extrabold rounded-xl">Pilih Produk</button>
        </div>
      ` : `
        <div class="space-y-2 max-h-[46vh] overflow-y-auto pr-0.5">
          ${selectedRows.map(r => `
            <div class="p-2.5 rounded-2xl bg-blue-50/50 border border-blue-100 flex items-center justify-between gap-2 text-xs">
              <div class="min-w-0 flex-1">
                <p class="font-extrabold text-blue-950 truncate">${r.item}</p>
                <p class="text-[10px] text-slate-500">${formatRM(r.harga)} / unit • Stok: ${r.stockQty}</p>
                <p class="text-[11px] font-extrabold text-blue-700 mt-0.5">${formatRM(r.harga * r.qtySelected)}</p>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button onclick="updateJualanQty('${String(r.itemKey).replace(/'/g, "\\'")}', -1, ${r.stockQty}, true)" class="w-7 h-7 rounded-xl bg-white border border-slate-200 text-slate-700 font-extrabold text-xs flex items-center justify-center">
                  -
                </button>
                <span class="min-w-[22px] text-center text-xs font-extrabold text-blue-950">${r.qtySelected}</span>
                <button onclick="updateJualanQty('${String(r.itemKey).replace(/'/g, "\\'")}', 1, ${r.stockQty}, true)" class="w-7 h-7 rounded-xl bg-blue-600 text-white font-extrabold text-xs flex items-center justify-center">
                  +
                </button>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="p-3 rounded-2xl bg-blue-950 text-white flex items-center justify-between text-xs">
          <span>Jumlah Bayaran (${summary.totalQty} item)</span>
          <span class="text-sm font-extrabold">${formatRM(summary.totalAmount)}</span>
        </div>

        <div class="grid grid-cols-3 gap-2">
          <button onclick="clearJualanCart(true)" class="py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-extrabold rounded-xl">
            Kosongkan
          </button>
          <button onclick="openJualanCheckoutModal()" class="col-span-2 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold rounded-xl shadow flex items-center justify-center gap-1.5">
            <i data-lucide="clipboard-check" class="w-4 h-4"></i> Hantar Pesanan
          </button>
        </div>
      `}
    </div>
  `);
}

function openJualanCheckoutModal() {
  ensureJualanState();
  const items = Array.isArray(state.jualanItems) ? state.jualanItems : [];
  const cart = state.jualanCart || {};
  const selectedRows = items
    .map((item, idx) => {
      const itemKey = item.id || `${item.item}__${idx}`;
      return { ...item, qty: Math.max(0, parseInt(cart[itemKey] || 0, 10)) };
    })
    .filter(row => row.qty > 0);

  if (selectedRows.length === 0) {
    showToast("Sila pilih sekurang-kurangnya satu peralatan asrama dahulu.");
    return;
  }

  const buyer = getAutoBuyerProfile();
  if (!buyer.hasProfile) {
    openModal(`
      <div class="space-y-3 text-center">
        <div class="flex items-center justify-between">
          <span class="text-[10px] font-extrabold bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full">LOG MASUK DIPERLUKAN</span>
          <button onclick="closeModal()" class="text-slate-400 hover:text-slate-700"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>
        <div class="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
          <i data-lucide="user-check" class="w-6 h-6"></i>
        </div>
        <h3 class="text-base font-extrabold text-blue-950">Sahkan Identiti Pelajar</h3>
        <p class="text-xs text-slate-600 leading-relaxed">
          Untuk mengisi <strong>NAMA</strong>, <strong>DORM</strong>, dan <strong>KELAS</strong> secara automatik, sila log masuk melalui <strong>Portal Pelajar</strong> atau <strong>Portal Penjaga</strong> terlebih dahulu.
        </p>
        <div class="grid grid-cols-2 gap-2 pt-1">
          <button onclick="closeModal(); switchTab('pelajar');" class="py-2.5 bg-blue-600 text-white rounded-xl text-xs font-extrabold">Portal Pelajar</button>
          <button onclick="closeModal(); switchTab('penjaga');" class="py-2.5 bg-blue-800 text-white rounded-xl text-xs font-extrabold">Portal Penjaga</button>
        </div>
      </div>
    `);
    return;
  }

  const summary = getJualanTotalSummary();

  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-blue-950">Hantar Pesanan</h3>
        <button onclick="closeModal()" class="text-slate-400 hover:text-slate-700"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>

      <div class="p-3 rounded-2xl bg-blue-50/70 border border-blue-100 space-y-1.5 text-xs">
        ${selectedRows.map(r => `
          <div class="flex items-center justify-between gap-2">
            <span class="font-bold text-slate-800">${r.item} <span class="text-blue-700">(${r.qty}x)</span></span>
            <span class="font-extrabold text-blue-950 shrink-0">${formatRM(r.qty * r.harga)}</span>
          </div>
        `).join('')}
        <div class="pt-2 border-t border-blue-200/70 flex items-center justify-between text-xs font-extrabold text-blue-950">
          <span>Jumlah Bayaran (${summary.totalQty} item)</span>
          <span class="text-blue-700 text-sm">${formatRM(summary.totalAmount)}</span>
        </div>
      </div>

      <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
        <div class="flex items-center justify-between">
          <span class="text-[10px] font-extrabold text-blue-800 uppercase tracking-wide">Semakan Maklumat Pelajar</span>
          <span class="text-[9px] font-bold bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">Automatik</span>
        </div>
        <div class="space-y-1">
          <div class="flex justify-between gap-2">
            <span class="text-slate-500">NAMA:</span>
            <span class="font-extrabold text-blue-950 text-right">${buyer.nama}</span>
          </div>
          <div class="flex justify-between gap-2">
            <span class="text-slate-500">DORM:</span>
            <span class="font-extrabold text-blue-950 text-right">${buyer.dorm}</span>
          </div>
          <div class="flex justify-between gap-2">
            <span class="text-slate-500">KELAS:</span>
            <span class="font-extrabold text-blue-950 text-right">${buyer.kelas}</span>
          </div>
        </div>
      </div>

      <button id="btn-submit-jualan-order" onclick="submitJualanOrder()" class="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow flex items-center justify-center gap-1.5 active:scale-98 transition">
        <i data-lucide="qr-code" class="w-4 h-4"></i> Sahkan &amp; Buat Bayaran
      </button>
    </div>
  `);
}

function openTngPaymentQrModal(orderNo, totalAmountFormatted, buyerInfoText) {
  ensureJualanState();
  state.pendingUserReceiptBase64 = '';
  const qrImg = state.jualanHeader.tngQrBase64 || '';
  const accName = state.jualanHeader.tngAccountName || 'KOPERASI / ASRAMA KV KERIAN';

  openModal(`
    <div class="space-y-3 text-center">
      <div class="flex items-center justify-between">
        <span class="text-[10px] font-extrabold bg-blue-900 text-white px-2.5 py-0.5 rounded-full">${orderNo}</span>
        <button onclick="closeModal()" class="text-slate-400 hover:text-slate-700"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>

      <div>
        <span class="text-[10px] font-extrabold bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full">MENUNGGU BAYARAN • TnG</span>
        <h3 class="text-base font-extrabold text-blue-950 mt-1">Imbas QR TnG Untuk Bayaran</h3>
        <p class="text-[11px] text-slate-500 mt-0.5">${buyerInfoText}</p>
      </div>

      <div class="p-3 rounded-2xl bg-gradient-to-br from-blue-600 to-blue-800 text-white">
        <p class="text-[10px] uppercase tracking-wider text-blue-100 font-bold">Jumlah Perlu Dibayar</p>
        <p class="text-xl font-extrabold mt-0.5">${totalAmountFormatted}</p>
        <p class="text-[10px] text-blue-100 mt-0.5">Rujukan Bayaran: <strong>${orderNo}</strong></p>
      </div>

      <div class="p-3 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-2">
        <p class="text-[11px] font-extrabold text-blue-950">${accName}</p>
        ${qrImg ? `
          <div class="w-48 h-48 mx-auto rounded-2xl bg-white p-2 border border-blue-200 shadow-xs flex items-center justify-center overflow-hidden">
            <img src="${qrImg}" alt="QR Code Touch n Go" class="w-full h-full object-contain" />
          </div>
          <a href="${qrImg}" download="QR-TnG-${orderNo}.png" class="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-blue-700 bg-white border border-blue-200 px-3.5 py-1.5 rounded-xl shadow-2xs">
            <i data-lucide="download" class="w-3.5 h-3.5"></i> Simpan Gambar QR TnG
          </a>
        ` : `
          <div class="py-6 px-3 rounded-xl bg-white border border-blue-100 text-xs text-slate-500 space-y-1">
            <i data-lucide="qr-code" class="w-8 h-8 text-blue-300 mx-auto"></i>
            <p class="font-bold text-slate-700">Kod QR TnG belum dimuat naik oleh Admin.</p>
            <p class="text-[10px]">Sila rujuk pihak koperasi / warden asrama dengan nombor pesanan <strong>${orderNo}</strong>.</p>
          </div>
        `}
      </div>

      <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-left space-y-2">
        <label class="text-[11px] font-extrabold text-blue-950 block">Muat Naik Resit Bayaran TnG:</label>
        <p class="text-[10px] text-slate-500 leading-snug">
          *Sebelum muat naik resit, anda masih boleh mengedit atau memadam pesanan di <strong>Pesanan Saya</strong>. Selepas resit dihantar, status bertukar kepada <strong>SEMAKAN BAYARAN</strong>.
        </p>
        <input id="user-tng-receipt-file" type="file" accept="image/*" onchange="handleUserReceiptFileSelect(this)" class="block w-full text-[11px] text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[11px] file:font-bold file:bg-blue-600 file:text-white" />
        <div id="user-receipt-preview-wrap" class="hidden"></div>
        <button id="btn-upload-user-receipt" onclick="submitUserOrderReceipt('${orderNo}')" class="w-full py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-extrabold text-xs rounded-xl shadow flex items-center justify-center gap-1.5">
          <i data-lucide="upload" class="w-4 h-4"></i> Hantar Resit → Semakan Bayaran
        </button>
      </div>

      <button onclick="closeModal()" class="w-full py-2 bg-slate-100 text-slate-700 font-bold text-xs rounded-xl">
        Tutup &amp; Lihat Pesanan Saya
      </button>
    </div>
  `);
}

function handleUserReceiptFileSelect(input) {
  ensureJualanState();
  const file = input.files && input.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      const maxDim = 320;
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

      const compressed = canvas.toDataURL('image/jpeg', 0.72);
      state.pendingUserReceiptBase64 = compressed;

      const wrap = document.getElementById('user-receipt-preview-wrap');
      if (wrap) {
        wrap.innerHTML = `<img src="${compressed}" alt="Pratonton Resit" class="h-24 rounded-xl border border-blue-200 object-contain" />`;
        wrap.classList.remove('hidden');
      }
      showToast("Resit TnG sedia untuk dihantar.");
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

async function submitUserOrderReceipt(orderNo) {
  ensureJualanState();
  const buyer = getAutoBuyerProfile();
  if (!buyer.hasProfile) {
    showToast("Sila log masuk terlebih dahulu.");
    return;
  }
  if (!state.pendingUserReceiptBase64) {
    showToast("Sila pilih gambar resit bayaran TnG dari galeri terlebih dahulu.");
    return;
  }

  const btn = document.getElementById('btn-upload-user-receipt');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `${getSpinnerSvg("w-4 h-4 text-white")} <span>Menghantar Resit...</span>`;
  }

  const res = await callApi({
    action: 'userUploadOrderReceipt',
    nama: buyer.nama,
    orderNo,
    receiptBase64: state.pendingUserReceiptBase64
  });

  if (res && res.status === 'success') {
    state.pendingUserReceiptBase64 = '';
    if (Array.isArray(res.userOrders)) {
      state.userJualanOrders = res.userOrders;
      sessionStorage.setItem('easrama_user_jualan_orders', JSON.stringify(state.userJualanOrders));
    }
    closeModal();
    renderCurrentTab();
    showToast(res.message || "Resit dihantar! Status: SEMAKAN BAYARAN.");
  } else {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="upload" class="w-4 h-4"></i> Hantar Resit → Semakan Bayaran`;
      lucide.createIcons();
    }
    showToast(res?.message || "Gagal menghantar resit bayaran.");
  }
}

async function confirmUserOrderReceived(orderNo) {
  ensureJualanState();
  const buyer = getAutoBuyerProfile();
  if (!buyer.hasProfile) {
    showToast("Sila log masuk terlebih dahulu.");
    return;
  }

  showToast("Mengesahkan penerimaan pesanan...");
  const res = await callApi({
    action: 'userConfirmOrderReceived',
    nama: buyer.nama,
    orderNo
  });

  if (res && res.status === 'success') {
    if (Array.isArray(res.userOrders)) {
      state.userJualanOrders = res.userOrders;
      sessionStorage.setItem('easrama_user_jualan_orders', JSON.stringify(state.userJualanOrders));
    }
    closeModal();
    renderCurrentTab();
    showToast(res.message || "Terima kasih! Status pesanan kini SELESAI.");
  } else {
    showToast(res?.message || "Gagal mengesahkan penerimaan pesanan.");
  }
}

async function submitJualanOrder() {
  ensureJualanState();
  const buyer = getAutoBuyerProfile();
  if (!buyer.hasProfile) {
    showToast("Sila log masuk Pelajar atau Penjaga terlebih dahulu.");
    return;
  }

  const items = Array.isArray(state.jualanItems) ? state.jualanItems : [];
  const cart = state.jualanCart || {};
  const orders = items
    .map((item, idx) => {
      const itemKey = item.id || `${item.item}__${idx}`;
      return {
        sku: item.sku || '',
        barcode: item.barcode || '',
        item: item.item,
        harga: item.harga,
        qty: Math.max(0, parseInt(cart[itemKey] || 0, 10)),
        penerangan: item.penerangan || '-',
        katagori: item.katagori || 'UMUM'
      };
    })
    .filter(o => o.qty > 0);

  if (orders.length === 0) {
    showToast("Tiada item dipilih.");
    return;
  }

  const summary = getJualanTotalSummary();
  const btn = document.getElementById('btn-submit-jualan-order');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `${getSpinnerSvg("w-4 h-4 text-white")} <span>Mengesahkan Pesanan...</span>`;
  }

  const res = await callApi({
    action: 'submitJualanOrder',
    nama: buyer.nama,
    dorm: buyer.dorm || '-',
    kelas: buyer.kelas || '-',
    orders
  });

  if (res && res.status === 'success') {
    if (res.header) saveHeaderToLocal(res.header);
    if (Array.isArray(res.items)) {
      state.jualanItems = res.items;
      sessionStorage.setItem('easrama_jualan_items', JSON.stringify(state.jualanItems));
    }
    if (Array.isArray(res.orders)) {
      state.jualanOrders = res.orders;
      sessionStorage.setItem('easrama_jualan_orders', JSON.stringify(state.jualanOrders));
    }
    if (Array.isArray(res.userOrders)) {
      state.userJualanOrders = res.userOrders;
      sessionStorage.setItem('easrama_user_jualan_orders', JSON.stringify(state.userJualanOrders));
    }
    state.jualanCart = {};
    sessionStorage.removeItem('easrama_jualan_cart');
    state.jualanSubView = 'PESANAN_SAYA';
    renderCurrentTab();

    const confirmedOrderNo = res.orderNo || 'ORD-BARU';
    openTngPaymentQrModal(
      confirmedOrderNo,
      formatRM(summary.totalAmount),
      `${buyer.nama} (${buyer.kelas} • ${buyer.dorm})`
    );
  } else {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="qr-code" class="w-4 h-4"></i> Sahkan &amp; Buat Bayaran`;
      lucide.createIcons();
    }
    showToast(res?.message || "Gagal memproses pesanan.");
  }
}

function confirmUserDeleteOrderItem(rowNumber, orderNo, itemName) {
  openModal(`
    <div class="text-center space-y-3">
      <div class="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
        <i data-lucide="trash-2" class="w-6 h-6"></i>
      </div>
      <h3 class="text-base font-extrabold text-blue-950">Padam Item Pesanan?</h3>
      <p class="text-xs text-slate-600 leading-relaxed">
        Adakah anda pasti mahu memadam <strong>${itemName}</strong> daripada pesanan <strong>${orderNo}</strong>? Baki stok akan dipulangkan ke katalog.
      </p>
      <div class="grid grid-cols-2 gap-2 pt-1">
        <button onclick="closeModal()" class="py-2.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold">Batal</button>
        <button id="btn-cancel-user-order" onclick="submitUserOrderItemUpdate(${rowNumber}, 0)" class="py-2.5 bg-rose-600 text-white rounded-xl text-xs font-extrabold">Ya, Padam</button>
      </div>
    </div>
  `);
}

function openUserEditOrderItemModal(rowNumber) {
  ensureJualanState();
  const target = (state.userJualanOrders || []).find(o => Number(o.rowNumber) === Number(rowNumber));
  if (!target) {
    showToast("Rekod pesanan tidak dijumpai.");
    return;
  }

  const stUpper = String(target.status || 'MENUNGGU BAYARAN').trim().toUpperCase();
  const badge = getOrderStatusBadgeInfo(stUpper);
  const canEditOrder = !target.resitBayaran && stUpper === 'MENUNGGU BAYARAN';
  const isOrderProcessing = stUpper === 'ORDER DIPROSES';
  const isDone = stUpper === 'SELESAI';

  const sameOrderRows = (state.userJualanOrders || []).filter(x => x.orderNo === target.orderNo);
  const orderGroupTotal = sameOrderRows.reduce((acc, x) => acc + (Number(x.harga || 0) * Number(x.qty || 0)), 0);

  const matchedCatalog = (state.jualanItems || []).find(
    it => String(it.sku || '').toUpperCase() === String(target.sku || '').toUpperCase() || it.item === target.item
  );
  const availableExtraStock = matchedCatalog ? Math.max(0, Number(matchedCatalog.qty || 0)) : 0;
  const maxAllowedQty = Number(target.qty || 1) + availableExtraStock;

  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[10px] font-extrabold bg-blue-900 text-white px-2.5 py-0.5 rounded-full">${target.orderNo}</span>
        <span class="text-[9px] font-extrabold px-2.5 py-0.5 rounded-full ${badge.cls}">${badge.label}</span>
        <button onclick="closeModal()" class="text-slate-400 hover:text-slate-700"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>

      <div>
        <h3 class="text-base font-extrabold text-blue-950">Detail Pesanan</h3>
        <p class="text-[11px] text-slate-500">Tarikh Tempah: ${target.tarikhTempah || '-'}</p>
      </div>

      <div class="p-3 rounded-2xl bg-blue-50/70 border border-blue-100 text-xs space-y-1">
        <p class="font-extrabold text-blue-950">${target.item} <span class="text-[10px] font-bold text-slate-500">(${target.sku})</span></p>
        <p class="text-[11px] text-slate-600">${target.penerangan || '-'}</p>
        <p class="text-[11px] text-slate-700 pt-1">Kuantiti: <strong>${target.qty}</strong> × ${formatRM(target.harga)} = <strong class="text-blue-700">${formatRM(target.harga * target.qty)}</strong></p>
        ${sameOrderRows.length > 1 ? `
          <p class="text-[10px] text-slate-500 pt-0.5">Jumlah Keseluruhan Pesanan (${target.orderNo}): <strong>${formatRM(orderGroupTotal)}</strong></p>
        ` : ''}
      </div>

      ${canEditOrder ? `
        <button onclick="openTngPaymentQrModal('${target.orderNo}', '${formatRM(orderGroupTotal)}', '${String(target.nama).replace(/'/g, "\\'")} (${target.kelas} • ${target.dorm})')" class="w-full py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-extrabold rounded-xl flex items-center justify-center gap-1.5">
          <i data-lucide="qr-code" class="w-4 h-4"></i> Imbas QR TnG &amp; Muat Naik Resit
        </button>

        <div class="space-y-2 pt-1 border-t border-slate-100">
          <label class="text-[11px] font-bold text-slate-700 block">Edit Kuantiti (QTY) — Maksimum: ${maxAllowedQty}</label>
          <input
            id="user-edit-order-qty"
            type="number"
            min="1"
            max="${maxAllowedQty}"
            value="${target.qty}"
            class="w-full px-3 py-2.5 rounded-xl border border-blue-200 text-xs font-extrabold text-blue-950 focus:outline-none focus:border-blue-600"
          />
          <p class="text-[10px] text-slate-400">*Anda boleh mengedit kuantiti atau memadam item sebelum resit bayaran dimuat naik.</p>
        </div>

        <div class="grid grid-cols-2 gap-2 pt-1">
          <button id="btn-cancel-user-order" onclick="submitUserOrderItemUpdate(${target.rowNumber}, 0)" class="py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-extrabold rounded-xl">
            Padam Item
          </button>
          <button id="btn-save-user-order" onclick="submitUserOrderItemUpdate(${target.rowNumber}, null)" class="py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold rounded-xl shadow">
            Simpan Edit
          </button>
        </div>
      ` : isOrderProcessing ? `
        <div class="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 space-y-1.5">
          <p class="font-extrabold">Bayaran Disahkan • Pesanan Sedang Diproses</p>
          <p class="text-[11px] text-blue-800 leading-relaxed">
            Bayaran anda telah disahkan oleh Admin dan pesanan sedang disediakan. Setelah anda menerima barangan tersebut, sila tekan butang pengesahan di bawah.
          </p>
        </div>
        <button onclick="confirmUserOrderReceived('${target.orderNo}')" class="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold rounded-xl shadow flex items-center justify-center gap-1.5">
          <i data-lucide="package-check" class="w-4 h-4"></i> Sahkan Pesanan Diterima (Selesai)
        </button>
      ` : isDone ? `
        <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 space-y-0.5">
          <p>Pesanan ini telah <strong>SELESAI</strong> pada ${target.tarikhSelesai || '-'}.</p>
          ${target.daysRemaining !== null ? `<p class="text-[10px] text-emerald-700">Akan disembunyikan secara automatik dalam ${target.daysRemaining} hari.</p>` : ''}
        </div>
      ` : `
        <div class="p-3 rounded-xl bg-purple-50 border border-purple-200 text-xs text-purple-900 space-y-1">
          <p class="font-extrabold">Status: SEMAKAN BAYARAN</p>
          <p class="text-[11px] text-purple-800 leading-relaxed">
            Resit bayaran TnG anda telah dihantar dan sedang disemak oleh Admin. Pesanan tidak lagi boleh diedit.
          </p>
        </div>
      `}
    </div>
  `);
}

async function submitUserOrderItemUpdate(rowNumber, forcedQty) {
  ensureJualanState();
  const buyer = getAutoBuyerProfile();
  if (!buyer.hasProfile) {
    showToast("Sila log masuk terlebih dahulu.");
    return;
  }

  let newQty = forcedQty;
  if (newQty === null || newQty === undefined) {
    const inp = document.getElementById('user-edit-order-qty');
    newQty = parseInt(inp ? inp.value : '1', 10);
    if (isNaN(newQty) || newQty < 1) {
      showToast("Masukkan kuantiti sekurang-kurangnya 1 (atau tekan Padam Item).");
      return;
    }
  }

  const btnSave = document.getElementById('btn-save-user-order');
  const btnCancel = document.getElementById('btn-cancel-user-order');
  if (btnSave) {
    btnSave.disabled = true;
    btnSave.innerHTML = `${getSpinnerSvg("w-3.5 h-3.5 text-white")} <span>Memproses...</span>`;
  }
  if (btnCancel) {
    btnCancel.disabled = true;
    btnCancel.innerHTML = `${getSpinnerSvg("w-3.5 h-3.5 text-rose-600")} <span>Memadam...</span>`;
  }

  const res = await callApi({
    action: 'userUpdateOrderItem',
    nama: buyer.nama,
    rowNumber,
    newQty
  });

  if (res && res.status === 'success') {
    if (Array.isArray(res.items)) {
      state.jualanItems = res.items;
      sessionStorage.setItem('easrama_jualan_items', JSON.stringify(state.jualanItems));
    }
    if (Array.isArray(res.userOrders)) {
      state.userJualanOrders = res.userOrders;
      sessionStorage.setItem('easrama_user_jualan_orders', JSON.stringify(state.userJualanOrders));
    }
    closeModal();
    renderCurrentTab();
    showToast(res.message || "Pesanan dikemas kini.");
  } else {
    if (btnSave) {
      btnSave.disabled = false;
      btnSave.textContent = "Simpan Edit";
    }
    if (btnCancel) {
      btnCancel.disabled = false;
      btnCancel.textContent = "Padam Item";
    }
    showToast(res?.message || "Gagal mengemas kini pesanan.");
  }
}

// ============================================================
// PAPARAN UTAMA TAB JUALAN (4 TAB TERPISAH ADMIN: PESANAN | STOK | SEJARAH | IKLAN)
// ============================================================
function renderJualan(container) {
  ensureJualanState();
  const items = Array.isArray(state.jualanItems) ? state.jualanItems : [];
  const isJualanAdmin = Boolean(getActiveJualanAdminPass());
  const orders = Array.isArray(state.jualanOrders) ? state.jualanOrders : [];
  const ads = Array.isArray(state.jualanAds) ? state.jualanAds : [];

  const pageTitle = state.jualanHeader.title || DEFAULT_JUALAN_PAGE_TITLE;
  const pageSubtitle = state.jualanHeader.subtitle || DEFAULT_JUALAN_PAGE_SUBTITLE;

  if (isJualanAdmin) {
    const lowStockCount = items.filter(i => Number(i.qty || 0) > 0 && Number(i.qty || 0) < 5).length;
    const outOfStockCount = items.filter(i => Number(i.qty || 0) === 0).length;
    const reviewCount = orders.filter(o => String(o.status || '').toUpperCase() === 'SEMAKAN BAYARAN').length;
    const processingCount = orders.filter(o => String(o.status || '').toUpperCase() === 'ORDER DIPROSES').length;
    const doneCount = orders.filter(o => String(o.status || '').toUpperCase() === 'SELESAI').length;

    const hasTngQr = Boolean(state.jualanHeader.tngQrBase64);
    const adminTab = state.jualanAdminTab || 'PESANAN';

    let adminBodyHtml = '';

    if (adminTab === 'PESANAN') {
      const orderFilter = state.jualanOrderFilter || 'SEMUA';
      const orderSearchQ = (state.jualanOrderSearchQuery || '').trim().toLowerCase();

      const filteredOrders = orders.filter(o => {
        const st = String(o.status || 'MENUNGGU BAYARAN').toUpperCase();
        if (orderFilter === 'SEMAKAN' && st !== 'SEMAKAN BAYARAN') return false;
        if (orderFilter === 'DIPROSES' && st !== 'ORDER DIPROSES') return false;
        if (orderFilter === 'SELESAI' && st !== 'SELESAI') return false;
        if (orderSearchQ) {
          const hay = `${o.orderNo || ''} ${o.nama || ''} ${o.kelas || ''} ${o.dorm || ''} ${o.item || ''} ${o.sku || ''}`.toLowerCase();
          if (!hay.includes(orderSearchQ)) return false;
        }
        return true;
      });

      adminBodyHtml = `
        <div class="ios-card p-4 space-y-3 border border-blue-100 bg-white">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="text-base font-extrabold text-blue-950">Semakan Pesanan (sORDER)</h3>
              <p class="text-[10px] text-slate-400">Status SELESAI disimpan ke Sejarah &amp; auto-hide selepas 5 hari</p>
            </div>
            <span class="text-[10px] font-extrabold bg-blue-50 text-blue-700 px-2.5 py-0.5 rounded-full shrink-0">
              ${filteredOrders.length} / ${orders.length}
            </span>
          </div>

          <div class="relative">
            <input
              type="text"
              value="${String(state.jualanOrderSearchQuery || '').replace(/"/g, '&quot;')}"
              oninput="setJualanOrderSearchQuery(this.value)"
              placeholder="Cari No. Order (ORD-...), nama pelajar atau item..."
              class="w-full pl-9 pr-3 py-2 rounded-xl border border-blue-200 bg-blue-50/40 text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-600 focus:bg-white"
            />
            <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3 top-2.5"></i>
          </div>

          <div class="grid grid-cols-4 gap-1 bg-blue-50/80 p-1 rounded-2xl border border-blue-100">
            <button onclick="setJualanOrderFilter('SEMUA')" class="py-1.5 rounded-xl text-[9px] font-extrabold transition ${orderFilter === 'SEMUA' ? 'bg-blue-600 text-white' : 'text-slate-600'}">
              Semua (${orders.length})
            </button>
            <button onclick="setJualanOrderFilter('SEMAKAN')" class="py-1.5 rounded-xl text-[9px] font-extrabold transition ${orderFilter === 'SEMAKAN' ? 'bg-purple-600 text-white' : 'text-slate-600'}">
              Semakan (${reviewCount})
            </button>
            <button onclick="setJualanOrderFilter('DIPROSES')" class="py-1.5 rounded-xl text-[9px] font-extrabold transition ${orderFilter === 'DIPROSES' ? 'bg-blue-600 text-white' : 'text-slate-600'}">
              Diproses (${processingCount})
            </button>
            <button onclick="setJualanOrderFilter('SELESAI')" class="py-1.5 rounded-xl text-[9px] font-extrabold transition ${orderFilter === 'SELESAI' ? 'bg-emerald-600 text-white' : 'text-slate-600'}">
              Selesai (${doneCount})
            </button>
          </div>

          ${filteredOrders.length === 0 ? `
            <p class="text-xs text-slate-400 text-center py-5">Tiada rekod pesanan untuk carian atau tapisan ini.</p>
          ` : `
            <div class="space-y-2.5">
              ${filteredOrders.map(o => {
                const stUpper = String(o.status || 'MENUNGGU BAYARAN').toUpperCase();
                const badge = getOrderStatusBadgeInfo(stUpper);
                return `
                  <div class="p-3 rounded-2xl ${badge.cardCls} text-xs space-y-1.5">
                    <div class="flex items-center justify-between gap-2 flex-wrap">
                      <div class="flex items-center gap-1.5">
                        <span class="text-[10px] font-extrabold bg-blue-900 text-white px-2 py-0.5 rounded-full">${o.orderNo}</span>
                        <span class="text-[10px] font-bold text-blue-800">${o.sku}</span>
                      </div>
                      <span class="text-[9px] font-extrabold px-2 py-0.5 rounded-full ${badge.cls}">
                        ${badge.label}
                      </span>
                    </div>

                    <p class="font-extrabold text-blue-950">${o.nama} <span class="text-[11px] font-semibold text-slate-500">(${o.dorm} • ${o.kelas})</span></p>
                    <p class="text-[11px] text-slate-700"><strong>${o.item}</strong> — QTY: <strong>${o.qty}</strong> • Jumlah: <strong>${formatRM(o.harga * o.qty)}</strong></p>

                    ${o.resitBayaran ? `
                      <button onclick="viewReceiptImageModal('${o.resitBayaran}', '${o.orderNo}')" class="w-full py-1.5 bg-purple-100 hover:bg-purple-200 text-purple-900 border border-purple-200 text-[11px] font-extrabold rounded-xl flex items-center justify-center gap-1">
                        <i data-lucide="image" class="w-3.5 h-3.5"></i> Lihat Resit Bayaran TnG
                      </button>
                    ` : ''}

                    <div class="text-[10px] text-slate-500 bg-white p-2 rounded-xl border border-slate-100 space-y-0.5">
                      <p><strong>Tarikh Tempah:</strong> ${o.tarikhTempah || '-'}</p>
                      ${stUpper === 'SELESAI' ? `
                        <p class="text-emerald-700"><strong>Tarikh Selesai:</strong> ${o.tarikhSelesai || '-'} ${o.daysRemaining !== null ? `(Auto-hide dalam ${o.daysRemaining} hari)` : ''}</p>
                      ` : ''}
                      ${o.jejakPergerakan ? `<p class="text-[9px] text-slate-400">Jejak: ${o.jejakPergerakan}</p>` : ''}
                    </div>

                    ${o.rowNumber ? (
                      stUpper === 'SEMAKAN BAYARAN' || stUpper === 'MENUNGGU BAYARAN' ? `
                        <div class="grid grid-cols-2 gap-1.5">
                          <button onclick="updateAdminOrderStatus(${o.rowNumber}, 'ORDER DIPROSES')" class="py-1.5 px-2 bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-extrabold rounded-xl active:scale-95 transition">
                            Sahkan Bayaran → Diproses
                          </button>
                          <button onclick="updateAdminOrderStatus(${o.rowNumber}, 'SELESAI')" class="py-1.5 px-2 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold rounded-xl active:scale-95 transition">
                            Terus Selesai
                          </button>
                        </div>
                      ` : stUpper === 'ORDER DIPROSES' ? `
                        <div class="grid grid-cols-2 gap-1.5">
                          <button onclick="updateAdminOrderStatus(${o.rowNumber}, 'SELESAI')" class="py-1.5 px-2 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold rounded-xl active:scale-95 transition">
                            Tanda Selesai
                          </button>
                          <button onclick="updateAdminOrderStatus(${o.rowNumber}, 'SEMAKAN BAYARAN')" class="py-1.5 px-2 bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold rounded-xl active:scale-95 transition">
                            Undur ke Semakan
                          </button>
                        </div>
                      ` : `
                        <button onclick="updateAdminOrderStatus(${o.rowNumber}, 'ORDER DIPROSES')" class="w-full py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-bold rounded-xl active:scale-95 transition">
                          Edit Status: Kembalikan ke Order Diproses
                        </button>
                      `
                    ) : ''}
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>
      `;
    } else if (adminTab === 'STOK') {
      const stockSearchQ = (state.jualanAdminStockSearch || '').trim().toLowerCase();
      const stockStatusFilter = state.jualanAdminStockStatusFilter || 'SEMUA';
      const stockCatFilter = state.jualanAdminStockCatFilter || 'SEMUA';
      const stockLimit = Number(state.jualanAdminStockLimit || ADMIN_STOCK_PAGE_SIZE);

      const allCategories = ['SEMUA', ...Array.from(new Set(items.map(i => i.katagori).filter(Boolean)))];

      const filteredStock = items.filter(it => {
        const q = Number(it.qty || 0);
        if (stockStatusFilter === 'RENDAH' && !(q > 0 && q < 5)) return false;
        if (stockStatusFilter === 'HABIS' && q !== 0) return false;
        if (stockCatFilter !== 'SEMUA' && it.katagori !== stockCatFilter) return false;
        if (stockSearchQ) {
          const hay = `${it.sku || ''} ${it.barcode || ''} ${it.item || ''} ${it.supplier || ''} ${it.namaPerniagaan || ''} ${it.katagori || ''}`.toLowerCase();
          if (!hay.includes(stockSearchQ)) return false;
        }
        return true;
      });

      const visibleStock = filteredStock.slice(0, stockLimit);
      const hasMoreStock = filteredStock.length > stockLimit;

      adminBodyHtml = `
        <div class="ios-card p-3.5 border border-blue-200 bg-white space-y-2.5">
          <div class="grid grid-cols-3 gap-2 text-center">
            <button onclick="setAdminStockStatusFilter('SEMUA')" class="p-2 rounded-2xl border transition ${stockStatusFilter === 'SEMUA' ? 'bg-blue-600 text-white border-blue-600' : 'bg-blue-50 border-blue-100 text-blue-950'}">
              <p class="text-xs font-extrabold">${items.length}</p>
              <p class="text-[9px] font-bold opacity-85 mt-0.5">Semua SKU</p>
            </button>
            <button onclick="setAdminStockStatusFilter('RENDAH')" class="p-2 rounded-2xl border transition ${stockStatusFilter === 'RENDAH' ? 'bg-amber-500 text-white border-amber-500' : 'bg-amber-50 border-amber-200 text-amber-900'}">
              <p class="text-xs font-extrabold">${lowStockCount}</p>
              <p class="text-[9px] font-bold opacity-85 mt-0.5">Stok Rendah (&lt;5)</p>
            </button>
            <button onclick="setAdminStockStatusFilter('HABIS')" class="p-2 rounded-2xl border transition ${stockStatusFilter === 'HABIS' ? 'bg-rose-600 text-white border-rose-600' : 'bg-rose-50 border-rose-200 text-rose-800'}">
              <p class="text-xs font-extrabold">${outOfStockCount}</p>
              <p class="text-[9px] font-bold opacity-85 mt-0.5">Habis Stok (0)</p>
            </button>
          </div>

          <div class="grid grid-cols-3 gap-1.5">
            <div class="col-span-2 relative">
              <input
                type="text"
                value="${String(state.jualanAdminStockSearch || '').replace(/"/g, '&quot;')}"
                oninput="setAdminStockSearch(this.value)"
                placeholder="Cari item, SKU, barcode, supplier..."
                class="w-full pl-8 pr-2.5 py-2 rounded-xl border border-blue-200 bg-blue-50/40 text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-600 focus:bg-white"
              />
              <i data-lucide="search" class="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5"></i>
            </div>
            <select onchange="setAdminStockCatFilter(this.value)" class="px-2 py-2 rounded-xl border border-blue-200 bg-white text-[11px] font-extrabold text-blue-950">
              ${allCategories.map(c => `<option value="${String(c).replace(/"/g, '&quot;')}" ${stockCatFilter === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="ios-card p-4 space-y-3 border border-blue-200 bg-white">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="text-base font-extrabold text-blue-950">Senarai Stok (${filteredStock.length})</h3>
              <p class="text-[10px] text-slate-400">Menunjukkan ${visibleStock.length} daripada ${filteredStock.length} item</p>
            </div>
            <button onclick="openAdminAddJualItemModal('', null)" class="text-[11px] font-extrabold bg-blue-600 text-white px-3 py-1.5 rounded-xl shadow-2xs flex items-center gap-1 active:scale-95 transition shrink-0">
              <i data-lucide="plus" class="w-3.5 h-3.5"></i> Tambah Item
            </button>
          </div>

          ${visibleStock.length === 0 ? `
            <div class="p-5 rounded-2xl bg-blue-50/50 border border-blue-100 text-center space-y-2">
              <p class="text-xs font-bold text-slate-600">Tiada item stok ditemui untuk tapisan ini.</p>
              ${items.length > 0 ? `
                <button onclick="setAdminStockSearch(''); setAdminStockStatusFilter('SEMUA'); setAdminStockCatFilter('SEMUA');" class="text-xs font-extrabold text-blue-600 hover:underline">
                  Reset Tapisan Stok
                </button>
              ` : ''}
            </div>
          ` : `
            <div class="space-y-2">
              ${visibleStock.map(dbItem => {
                const qNum = Number(dbItem.qty || 0);
                const isLow = qNum > 0 && qNum < 5;
                const isOut = qNum === 0;
                const kosNum = Number(dbItem.hargaKos || 0);
                const pctNum = Number(dbItem.peratusKeuntungan || 0);
                const profitUnit = Number((Number(dbItem.harga || 0) - kosNum).toFixed(2));
                return `
                  <div class="p-3 rounded-2xl ${isOut ? 'bg-rose-50/50 border border-rose-200' : 'bg-blue-50/40 border border-blue-100'} space-y-2 text-xs">
                    <div class="flex items-start gap-2.5">
                      <div class="w-12 h-12 rounded-xl bg-white border border-blue-200 flex items-center justify-center overflow-hidden shrink-0">
                        ${dbItem.gambar
                          ? `<img src="${dbItem.gambar}" alt="${String(dbItem.item).replace(/"/g, '&quot;')}" class="w-full h-full object-cover" />`
                          : `<i data-lucide="package" class="w-5 h-5 text-blue-400"></i>`}
                      </div>
                      <div class="min-w-0 flex-1 space-y-0.5">
                        <div class="flex items-center gap-1.5 flex-wrap">
                          <span class="text-[9px] font-extrabold bg-blue-900 text-white px-2 py-0.5 rounded-full">${dbItem.sku}</span>
                          <span class="text-[9px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full">${dbItem.katagori}</span>
                          <span class="text-[9px] font-extrabold px-2 py-0.5 rounded-full ${isOut ? 'bg-rose-600 text-white' : isLow ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'}">QTY: ${dbItem.qty}</span>
                        </div>
                        <p class="font-extrabold text-blue-950">${dbItem.item} — <span class="text-blue-700">${formatRM(dbItem.harga)}</span></p>
                        <p class="text-[10px] text-slate-600">
                          Kos: <strong>${formatRM(kosNum)}</strong> • Untung: <strong class="text-emerald-700">${formatRM(profitUnit)} (${pctNum}%)</strong>
                        </p>
                        ${dbItem.supplier ? `<p class="text-[9px] text-slate-500">Supplier: ${dbItem.supplier}</p>` : ''}
                      </div>
                    </div>
                    ${dbItem.rowNumber ? `
                      <div class="grid grid-cols-3 gap-1.5 pt-1.5 border-t border-blue-100/80">
                        <button onclick="openQuickRestockItemModal('${String(dbItem.sku).replace(/'/g, "\\'")}', '${String(dbItem.item).replace(/'/g, "\\'")}', ${dbItem.qty})" class="py-1.5 px-2 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold rounded-xl flex items-center justify-center gap-1 active:scale-95 transition">
                          <i data-lucide="plus-circle" class="w-3.5 h-3.5"></i> Restock
                        </button>
                        <button onclick="openAdminEditJualItemModal(${dbItem.rowNumber})" class="py-1.5 px-2 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold rounded-xl flex items-center justify-center gap-1 active:scale-95 transition">
                          <i data-lucide="pencil" class="w-3.5 h-3.5"></i> Edit
                        </button>
                        <button onclick="confirmDeleteJualItem(${dbItem.rowNumber}, '${String(dbItem.sku).replace(/'/g, "\\'")}', '${String(dbItem.item).replace(/'/g, "\\'")}')" class="py-1.5 px-2 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-[11px] font-bold rounded-xl flex items-center justify-center gap-1 active:scale-95 transition">
                          <i data-lucide="trash-2" class="w-3.5 h-3.5"></i> Padam
                        </button>
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join('')}
            </div>

            ${hasMoreStock ? `
              <button onclick="loadMoreAdminStockItems()" class="w-full py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-extrabold rounded-xl">
                Papar Seterusnya (${filteredStock.length - visibleStock.length} baki item)
              </button>
            ` : ''}
          `}
        </div>
      `;
    } else if (adminTab === 'SEJARAH') {
      const analytics = state.jualanAnalytics || { records: [], summary: {}, topItems: [] };
      const sum = analytics.summary || { totalRevenue: 0, totalCost: 0, totalProfit: 0, totalUnits: 0, orderCount: 0 };
      const topItems = Array.isArray(analytics.topItems) ? analytics.topItems : [];
      const histRecords = Array.isArray(analytics.records) ? analytics.records : [];
      const curPeriod = state.jualanHistoryPeriod || 'ALL';
      const selMonth = state.jualanHistoryMonth || (new Date().getMonth() + 1);
      const selYear = state.jualanHistoryYear || new Date().getFullYear();

      const monthNames = ["Jan", "Feb", "Mac", "Apr", "Mei", "Jun", "Jul", "Ogos", "Sep", "Okt", "Nov", "Dis"];

      adminBodyHtml = `
        <div class="ios-card p-4 space-y-3 border border-blue-200 bg-white">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="text-base font-extrabold text-blue-950">Sejarah &amp; Analisis Jualan Kekal</h3>
              <p class="text-[10px] text-slate-400">Semua rekod selesai disimpan kekal dalam sSEJARAH_JUALAN</p>
            </div>
            <button onclick="fetchAdminSalesAnalytics()" class="text-[11px] font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg flex items-center gap-1">
              <i data-lucide="refresh-cw" class="w-3 h-3"></i>
            </button>
          </div>

          <div class="grid grid-cols-4 gap-1 bg-blue-50/80 p-1 rounded-2xl border border-blue-100">
            <button onclick="setJualanHistoryFilter('WEEKLY', null, null)" class="py-1.5 rounded-xl text-[10px] font-extrabold transition ${curPeriod === 'WEEKLY' ? 'bg-blue-600 text-white' : 'text-slate-600'}">
              Mingguan
            </button>
            <button onclick="setJualanHistoryFilter('MONTHLY', null, null)" class="py-1.5 rounded-xl text-[10px] font-extrabold transition ${curPeriod === 'MONTHLY' ? 'bg-blue-600 text-white' : 'text-slate-600'}">
              Bulanan
            </button>
            <button onclick="setJualanHistoryFilter('YEARLY', null, null)" class="py-1.5 rounded-xl text-[10px] font-extrabold transition ${curPeriod === 'YEARLY' ? 'bg-blue-600 text-white' : 'text-slate-600'}">
              Tahunan
            </button>
            <button onclick="setJualanHistoryFilter('ALL', null, null)" class="py-1.5 rounded-xl text-[10px] font-extrabold transition ${curPeriod === 'ALL' ? 'bg-blue-600 text-white' : 'text-slate-600'}">
              Semua
            </button>
          </div>

          ${curPeriod === 'MONTHLY' ? `
            <div class="grid grid-cols-2 gap-2">
              <select onchange="setJualanHistoryFilter('MONTHLY', this.value, ${selYear})" class="px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold text-blue-950 bg-white">
                ${monthNames.map((m, idx) => `<option value="${idx + 1}" ${Number(selMonth) === (idx + 1) ? 'selected' : ''}>Bulan ${m}</option>`).join('')}
              </select>
              <select onchange="setJualanHistoryFilter('MONTHLY', ${selMonth}, this.value)" class="px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold text-blue-950 bg-white">
                ${[2025, 2026, 2027, 2028].map(y => `<option value="${y}" ${Number(selYear) === y ? 'selected' : ''}>Tahun ${y}</option>`).join('')}
              </select>
            </div>
          ` : curPeriod === 'YEARLY' ? `
            <div>
              <select onchange="setJualanHistoryFilter('YEARLY', ${selMonth}, this.value)" class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold text-blue-950 bg-white">
                ${[2025, 2026, 2027, 2028].map(y => `<option value="${y}" ${Number(selYear) === y ? 'selected' : ''}>Tahun ${y}</option>`).join('')}
              </select>
            </div>
          ` : ''}

          <div class="grid grid-cols-2 gap-2 text-xs">
            <div class="p-3 rounded-2xl bg-blue-50 border border-blue-100">
              <p class="text-[10px] font-bold text-slate-500">Jumlah Jualan Kasar</p>
              <p class="text-sm font-extrabold text-blue-950 mt-0.5">${formatRM(sum.totalRevenue)}</p>
              <p class="text-[9px] text-slate-400 mt-0.5">${sum.orderCount} transaksi • ${sum.totalUnits} unit</p>
            </div>
            <div class="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
              <p class="text-[10px] font-bold text-emerald-800">Keuntungan Bersih</p>
              <p class="text-sm font-extrabold text-emerald-700 mt-0.5">${formatRM(sum.totalProfit)}</p>
              <p class="text-[9px] text-emerald-600 mt-0.5">Modal Kos: ${formatRM(sum.totalCost)}</p>
            </div>
          </div>
        </div>

        <div class="ios-card p-4 space-y-2.5 border border-blue-100 bg-white">
          <div class="flex items-center justify-between">
            <div>
              <h3 class="text-base font-extrabold text-blue-950">Item Paling Banyak Dijual</h3>
              <p class="text-[10px] text-slate-400">Kedudukan produk mengikut bilangan unit terjual &amp; keuntungan</p>
            </div>
            <i data-lucide="trending-up" class="w-4 h-4 text-blue-600"></i>
          </div>

          ${topItems.length === 0 ? `
            <p class="text-xs text-slate-400 text-center py-4">Tiada rekod jualan selesai bagi tempoh ini.</p>
          ` : `
            <div class="space-y-2">
              ${topItems.map((it, i) => `
                <div class="p-3 rounded-2xl bg-blue-50/50 border border-blue-100 space-y-1.5 text-xs">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-extrabold text-blue-950">#${i + 1} ${it.item} <span class="text-[10px] text-slate-500">(${it.sku})</span></span>
                    <span class="text-[10px] font-extrabold bg-blue-600 text-white px-2 py-0.5 rounded-full shrink-0">
                      ${it.unitsSold} Unit (${it.sharePct}%)
                    </span>
                  </div>
                  <div class="w-full h-1.5 bg-blue-100 rounded-full overflow-hidden">
                    <div class="h-full bg-blue-600 rounded-full" style="width: ${Math.min(100, it.sharePct)}%"></div>
                  </div>
                  <div class="flex items-center justify-between text-[10px] text-slate-600">
                    <span>Jualan: <strong>${formatRM(it.revenue)}</strong> • Kos: ${formatRM(it.cost)}</span>
                    <span class="font-extrabold text-emerald-700">Untung: ${formatRM(it.profit)}</span>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>

        <div class="ios-card p-4 space-y-2.5 border border-blue-100 bg-white">
          <div class="flex items-center justify-between">
            <h3 class="text-base font-extrabold text-blue-950">Rekod Transaksi (${histRecords.length})</h3>
            <span class="text-[10px] font-bold text-slate-400">Arkib Kekal</span>
          </div>

          ${histRecords.length === 0 ? `
            <p class="text-xs text-slate-400 text-center py-4">Tiada rekod sejarah jualan ditemui.</p>
          ` : `
            <div class="space-y-2">
              ${histRecords.map(r => `
                <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-[10px] font-extrabold bg-blue-900 text-white px-2 py-0.5 rounded-full">${r.orderNo}</span>
                    <span class="text-[10px] text-slate-500">${r.tarikhSelesai}</span>
                  </div>
                  <p class="font-extrabold text-blue-950">${r.item} (${r.sku}) — ${r.qty} unit</p>
                  <p class="text-[11px] text-slate-600">Pembeli: <strong>${r.namaPelajar}</strong> (${r.kelas} • ${r.dorm})</p>
                  <div class="flex items-center justify-between text-[10px] pt-1 border-t border-slate-200/70">
                    <span class="text-slate-600">Jualan: <strong>${formatRM(r.jumlahJualan)}</strong> (Kos: ${formatRM(r.jumlahKos)})</span>
                    <span class="font-extrabold text-emerald-700">Untung: ${formatRM(r.untungBersih)}</span>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      `;
    } else if (adminTab === 'IKLAN') {
      adminBodyHtml = `
        <div class="ios-card p-4 space-y-3 border border-blue-200 bg-white">
          <div>
            <h3 class="text-base font-extrabold text-blue-950">Urus Ruang Iklan Pembeli</h3>
            <p class="text-[10px] text-slate-400">Muat naik gambar atau pautan video/gambar dari Web atau Google Drive. Jika tiada iklan aktif, ruang iklan disembunyikan pada paparan pembeli.</p>
          </div>

          <div class="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-[10px] text-blue-900 space-y-0.5">
            <p class="font-extrabold">Panduan Saiz Media Iklan Optimum:</p>
            <p>• <strong>Gambar Upload Galeri:</strong> Dimensi disyorkan <strong>800 × 400 px</strong> (Nisbah <strong>2:1</strong> atau <strong>16:9</strong> melintang, auto-mampat &lt; 45 KB).</p>
            <p>• <strong>Link Web / Google Drive (Gambar atau Video):</strong> Tiada had saiz fail; pastikan tetapan kongsi Google Drive ialah <em>Anyone with the link</em>.</p>
          </div>

          <div class="space-y-2.5 bg-blue-50/50 p-3 rounded-2xl border border-blue-100">
            <div>
              <label class="text-[11px] font-bold text-slate-700 block mb-1">Tajuk Iklan / Promosi</label>
              <input id="admin-ad-title" type="text" placeholder="Cth: Promosi Set Cadar & Baju Asrama Baharu!" class="w-full bg-white px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold text-slate-800" />
            </div>

            <div>
              <label class="text-[11px] font-bold text-slate-700 block mb-1">Keterangan Ringkas Iklan</label>
              <textarea id="admin-ad-desc" rows="2" placeholder="Maklumat promosi atau tawaran istimewa..." class="w-full bg-white px-3 py-2 rounded-xl border border-blue-200 text-xs text-slate-800"></textarea>
            </div>

            <div>
              <label class="text-[11px] font-bold text-slate-700 block mb-1">Jenis Media Iklan</label>
              <select id="admin-ad-type" class="w-full bg-white px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold text-blue-950">
                <option value="IMAGE">Gambar (Upload 800×400 px / Link Web / Google Drive)</option>
                <option value="VIDEO">Video (Pautan Google Drive / Web Video)</option>
              </select>
            </div>

            <div>
              <label class="text-[11px] font-bold text-slate-700 block mb-1">Pilihan 1: Muat Naik Gambar (800×400 px • Nisbah 2:1)</label>
              <input type="file" accept="image/*" onchange="handleAdminAdImageSelect(this)" class="block w-full text-[11px] text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[11px] file:font-bold file:bg-blue-600 file:text-white" />
              <div id="admin-ad-preview-box" class="mt-1.5"></div>
            </div>

            <div>
              <label class="text-[11px] font-bold text-slate-700 block mb-1">Pilihan 2: Atau Tampal Pautan URL Web / Google Drive</label>
              <input id="admin-ad-url-input" type="url" placeholder="https://drive.google.com/file/d/... atau https://..." class="w-full bg-white px-3 py-2 rounded-xl border border-blue-200 text-xs text-slate-800" />
            </div>

            <button id="btn-save-ad" onclick="submitAdminSaveIklan()" class="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow flex items-center justify-center gap-1.5 active:scale-98 transition">
              <i data-lucide="megaphone" class="w-4 h-4"></i> Terbitkan Iklan
            </button>
          </div>

          <div class="space-y-2 pt-1">
            <p class="text-[11px] font-extrabold text-slate-700">Senarai Iklan Semasa (${ads.length}):</p>
            ${ads.length === 0 ? `
              <p class="text-xs text-slate-400 text-center py-4">Tiada iklan didaftarkan (ruang iklan pembeli disembunyikan).</p>
            ` : ads.map(ad => {
              const isAct = String(ad.status || '').toUpperCase() === 'AKTIF';
              return `
                <div class="p-3 rounded-2xl ${isAct ? 'bg-blue-50/60 border border-blue-200' : 'bg-slate-50 border border-slate-200'} space-y-2 text-xs">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-[10px] font-extrabold ${isAct ? 'bg-emerald-600 text-white' : 'bg-slate-400 text-white'} px-2 py-0.5 rounded-full">
                      ${ad.status} • ${ad.jenisMedia}
                    </span>
                    <span class="text-[10px] text-slate-400">${ad.tarikh}</span>
                  </div>
                  <p class="font-extrabold text-blue-950">${ad.tajuk}</p>
                  ${ad.penerangan && ad.penerangan !== '-' ? `<p class="text-[11px] text-slate-600">${ad.penerangan}</p>` : ''}

                  ${ad.previewUrl ? (
                    ad.jenisMedia === 'VIDEO'
                      ? `<iframe src="${ad.previewUrl}" class="w-full h-36 rounded-xl border border-blue-100 bg-black" allow="autoplay" allowfullscreen></iframe>`
                      : `<img src="${ad.previewUrl}" alt="Iklan" class="w-full max-h-36 object-cover rounded-xl border border-blue-100" />`
                  ) : ''}

                  <div class="grid grid-cols-2 gap-1.5 pt-1">
                    <button onclick="toggleAdminIklanStatus(${ad.rowNumber}, '${isAct ? 'OFF' : 'AKTIF'}')" class="py-1.5 px-2 ${isAct ? 'bg-amber-100 text-amber-900' : 'bg-emerald-600 text-white'} text-[11px] font-extrabold rounded-xl">
                      ${isAct ? 'Matikan (OFF)' : 'Aktifkan (ON)'}
                    </button>
                    <button onclick="deleteAdminIklan(${ad.rowNumber})" class="py-1.5 px-2 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-[11px] font-extrabold rounded-xl">
                      Padam Iklan
                    </button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="rounded-3xl bg-gradient-to-br from-blue-800 via-blue-900 to-blue-950 p-4 text-white shadow-md relative overflow-hidden">
        <div class="relative z-10 flex items-start justify-between gap-2">
          <div class="min-w-0">
            <span class="text-[9px] font-extrabold uppercase tracking-wider bg-amber-400 text-blue-950 px-2.5 py-0.5 rounded-full">
              MOD ADMIN JUALAN AKTIF
            </span>
            <h2 class="text-base font-extrabold mt-1.5 truncate">${state.jualanHeader.businessName || pageTitle}</h2>
            <p class="text-[11px] text-blue-100 mt-0.5 leading-snug">
              Paparan terpisah Pesanan, Stok, Sejarah &amp; Iklan.
            </p>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button onclick="fetchAdminJualanOrders()" class="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center transition" title="Segar Semula">
              <i data-lucide="refresh-cw" class="w-3.5 h-3.5 text-white"></i>
            </button>
            <button onclick="logoutJualanAdmin()" class="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-extrabold flex items-center gap-1 transition">
              <i data-lucide="lock" class="w-3.5 h-3.5"></i> Keluar
            </button>
          </div>
        </div>

        <div class="relative z-10 mt-3 grid grid-cols-2 gap-1.5">
          <button onclick="openDirectBarcodeScanModal()" class="py-2 px-2 bg-white text-blue-900 hover:bg-blue-50 font-extrabold text-[11px] rounded-xl shadow flex items-center justify-center gap-1 active:scale-98 transition">
            <i data-lucide="scan-barcode" class="w-3.5 h-3.5 shrink-0"></i> Scan Barcode
          </button>
          <button onclick="openAdminAddJualItemModal('', null)" class="py-2 px-2 bg-blue-500 text-white hover:bg-blue-400 font-extrabold text-[11px] rounded-xl shadow flex items-center justify-center gap-1 active:scale-98 transition">
            <i data-lucide="upload" class="w-3.5 h-3.5 shrink-0"></i> Upload Produk
          </button>
          <button onclick="openAdminTngQrModal()" class="py-2 px-2 bg-amber-400 text-blue-950 hover:bg-amber-300 font-extrabold text-[11px] rounded-xl flex items-center justify-center gap-1 active:scale-98 transition">
            <i data-lucide="qr-code" class="w-3.5 h-3.5 shrink-0"></i> ${hasTngQr ? 'QR TnG' : 'Upload QR TnG'}
          </button>
          <div class="grid grid-cols-2 gap-1">
            <button onclick="openAdminEditJualanHeaderModal()" class="py-2 px-1.5 bg-white/15 border border-white/25 text-white hover:bg-white/25 font-extrabold text-[10px] rounded-xl flex items-center justify-center gap-1 active:scale-98 transition" title="Info Perniagaan">
              <i data-lucide="briefcase" class="w-3.5 h-3.5 shrink-0"></i> Info
            </button>
            <button onclick="openAdminChangeJualanPasswordModal()" class="py-2 px-1.5 bg-white/15 border border-white/25 text-white hover:bg-white/25 font-extrabold text-[10px] rounded-xl flex items-center justify-center gap-1 active:scale-98 transition" title="Tukar Password Admin">
              <i data-lucide="key-round" class="w-3.5 h-3.5 shrink-0"></i> Pass
            </button>
          </div>
        </div>

        <div class="relative z-10 mt-2.5 grid grid-cols-4 gap-1 bg-white/10 p-1 rounded-2xl border border-white/15">
          <button onclick="setJualanAdminTab('PESANAN')" class="py-1.5 rounded-xl text-[10px] font-extrabold transition ${
            adminTab === 'PESANAN' ? 'bg-white text-blue-950 shadow-2xs' : 'text-blue-100 hover:text-white'
          }">
            Pesanan (${orders.length})
          </button>
          <button onclick="setJualanAdminTab('STOK')" class="py-1.5 rounded-xl text-[10px] font-extrabold transition ${
            adminTab === 'STOK' ? 'bg-white text-blue-950 shadow-2xs' : 'text-blue-100 hover:text-white'
          }">
            Stok (${items.length})
          </button>
          <button onclick="setJualanAdminTab('SEJARAH')" class="py-1.5 rounded-xl text-[10px] font-extrabold transition ${
            adminTab === 'SEJARAH' ? 'bg-white text-blue-950 shadow-2xs' : 'text-blue-100 hover:text-white'
          }">
            Sejarah
          </button>
          <button onclick="setJualanAdminTab('IKLAN')" class="py-1.5 rounded-xl text-[10px] font-extrabold transition ${
            adminTab === 'IKLAN' ? 'bg-white text-blue-950 shadow-2xs' : 'text-blue-100 hover:text-white'
          }">
            Iklan (${ads.length})
          </button>
        </div>
      </div>

      ${adminBodyHtml}
    `;
    return;
  }

  const activeAds = ads.filter(a => String(a.status || 'AKTIF').toUpperCase() === 'AKTIF');
  const adsBannerHtml = activeAds.length > 0 ? `
    <div class="space-y-2.5">
      ${activeAds.map(ad => `
        <div class="ios-card overflow-hidden border border-blue-200 bg-white shadow-xs">
          ${ad.previewUrl ? (
            ad.jenisMedia === 'VIDEO'
              ? `<div class="w-full bg-slate-900"><iframe src="${ad.previewUrl}" class="w-full h-44" allow="autoplay" allowfullscreen></iframe></div>`
              : `<div class="w-full max-h-44 overflow-hidden bg-blue-50"><img src="${ad.previewUrl}" alt="${String(ad.tajuk).replace(/"/g, '&quot;')}" class="w-full h-44 object-cover" /></div>`
          ) : ''}
          <div class="p-3 space-y-1">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[9px] font-extrabold uppercase tracking-wider bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                PROMOSI &amp; IKLAN
              </span>
            </div>
            <h3 class="text-xs font-extrabold text-blue-950">${ad.tajuk}</h3>
            ${ad.penerangan && ad.penerangan !== '-' ? `<p class="text-[11px] text-slate-600 leading-snug">${ad.penerangan}</p>` : ''}
          </div>
        </div>
      `).join('')}
    </div>
  ` : '';

  const cart = state.jualanCart || {};
  const activeCat = state.jualanCategoryFilter || 'SEMUA';
  const searchQ = (state.jualanSearchQuery || '').trim().toLowerCase();

  const categories = ['SEMUA', ...Array.from(new Set(items.map(i => i.katagori).filter(Boolean)))];

  const filtered = items.filter(item => {
    if (activeCat !== 'SEMUA' && item.katagori !== activeCat) return false;
    if (searchQ) {
      const hay = `${item.sku || ''} ${item.barcode || ''} ${item.item || ''} ${item.katagori || ''} ${item.penerangan || ''}`.toLowerCase();
      if (!hay.includes(searchQ)) return false;
    }
    return true;
  });

  const summary = getJualanTotalSummary();
  const userOrders = Array.isArray(state.userJualanOrders) ? state.userJualanOrders : [];
  const buyer = getAutoBuyerProfile();
  const subView = state.jualanSubView || 'KATALOG';

  const catalogSectionHtml = `
    ${adsBannerHtml}

    <div class="ios-card p-3 space-y-2 border border-blue-100">
      <div class="relative">
        <input
          type="text"
          value="${String(state.jualanSearchQuery || '').replace(/"/g, '&quot;')}"
          oninput="setJualanSearchQuery(this.value)"
          placeholder="Cari nama produk, SKU atau barcode..."
          class="w-full pl-9 pr-3 py-2 rounded-xl border border-blue-200 bg-blue-50/40 text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-600 focus:bg-white"
        />
        <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3 top-2.5"></i>
      </div>

      <div class="flex gap-1.5 overflow-x-auto pb-0.5">
        ${categories.map(cat => {
          const isSel = activeCat === cat;
          return `
            <button onclick="setJualanCategoryFilter('${String(cat).replace(/'/g, "\\'")}')" class="px-2.5 py-1 rounded-xl text-[10px] font-extrabold whitespace-nowrap transition ${
              isSel
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'bg-blue-50 text-blue-800 border border-blue-100 hover:bg-blue-100'
            }">
              ${cat}
            </button>
          `;
        }).join('')}
      </div>
    </div>

    ${filtered.length === 0 ? `
      <div class="ios-card p-6 text-center space-y-1 border border-blue-100">
        <p class="text-xs font-bold text-slate-600">
          ${items.length === 0 ? 'Belum ada item jualan dalam sJUAL.' : 'Tiada peralatan ditemui untuk carian atau katagori ini.'}
        </p>
        ${items.length > 0 ? `
          <button onclick="setJualanCategoryFilter('SEMUA'); setJualanSearchQuery('');" class="text-[11px] font-extrabold text-blue-600 hover:underline pt-1">
            Papar Semua Peralatan
          </button>
        ` : ''}
      </div>
    ` : `
      <div class="grid grid-cols-2 gap-2.5">
        ${filtered.map((item, idx) => {
          const itemKey = item.id || `${item.item}__${idx}`;
          const qtySelected = Math.max(0, parseInt(cart[itemKey] || 0, 10));
          const stockQty = Math.max(0, parseInt(item.qty || 0, 10));
          return `
            <div class="ios-card p-2.5 flex flex-col justify-between border ${qtySelected > 0 ? 'border-blue-500 ring-1 ring-blue-200' : 'border-blue-100'} space-y-2">
              <div class="space-y-1.5">
                <div class="relative w-full h-24 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center overflow-hidden">
                  ${item.gambar
                    ? `<img src="${item.gambar}" alt="${String(item.item).replace(/"/g, '&quot;')}" class="w-full h-full object-cover" />`
                    : `<i data-lucide="shopping-bag" class="w-7 h-7 text-blue-300"></i>`}
                  <span class="absolute top-1.5 left-1.5 text-[8px] font-extrabold px-1.5 py-0.5 rounded-md ${
                    stockQty > 0 ? 'bg-white/95 text-emerald-700 shadow-2xs' : 'bg-rose-600 text-white'
                  }">
                    ${stockQty > 0 ? `Stok: ${stockQty}` : 'Habis'}
                  </span>
                </div>

                <div>
                  <span class="text-[8px] font-extrabold uppercase text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                    ${item.katagori || 'UMUM'}
                  </span>
                  <h3 class="text-xs font-extrabold text-blue-950 leading-snug line-clamp-2 mt-1">${item.item}</h3>
                  <p class="text-[10px] text-slate-500 line-clamp-1 mt-0.5">${item.penerangan || '-'}</p>
                </div>
              </div>

              <div class="space-y-1.5 pt-1 border-t border-slate-100">
                <p class="text-xs font-extrabold text-blue-700">${formatRM(item.harga)}</p>

                ${qtySelected === 0 ? `
                  <button onclick="updateJualanQty('${String(itemKey).replace(/'/g, "\\'")}', 1, ${stockQty}, false)" ${stockQty <= 0 ? 'disabled' : ''} class="w-full py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-[11px] font-extrabold rounded-xl flex items-center justify-center gap-1 active:scale-95 transition">
                    <i data-lucide="shopping-cart" class="w-3.5 h-3.5"></i> + Troli
                  </button>
                ` : `
                  <div class="flex items-center justify-between bg-blue-50 rounded-xl p-1 border border-blue-200">
                    <button onclick="updateJualanQty('${String(itemKey).replace(/'/g, "\\'")}', -1, ${stockQty}, false)" class="w-6 h-6 rounded-lg bg-white text-blue-900 font-extrabold text-xs flex items-center justify-center shadow-2xs">
                      -
                    </button>
                    <span class="text-xs font-extrabold text-blue-950">${qtySelected}</span>
                    <button onclick="updateJualanQty('${String(itemKey).replace(/'/g, "\\'")}', 1, ${stockQty}, false)" class="w-6 h-6 rounded-lg bg-blue-600 text-white font-extrabold text-xs flex items-center justify-center">
                      +
                    </button>
                  </div>
                `}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `}
  `;

  const myOrdersSectionHtml = `
    <div class="ios-card p-4 space-y-3 border border-blue-100">
      <div class="flex items-center justify-between gap-2">
        <div>
          <h3 class="text-base font-extrabold text-blue-950">Pesanan Saya (sORDER)</h3>
          <p class="text-[10px] text-slate-400">Menunggu Bayaran boleh edit &amp; padam • Selesai auto-hide 5 hari</p>
        </div>
        <button onclick="fetchUserJualanOrders()" class="text-[11px] font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg flex items-center gap-1">
          <i data-lucide="refresh-cw" class="w-3 h-3"></i>
        </button>
      </div>

      ${!buyer.hasProfile ? `
        <div class="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-center space-y-2">
          <p class="text-xs font-bold text-amber-900">Sila log masuk Portal Pelajar atau Portal Penjaga untuk melihat rekod pesanan anda.</p>
          <div class="flex gap-2 justify-center">
            <button onclick="switchTab('pelajar')" class="px-3 py-1.5 bg-blue-600 text-white text-[11px] font-bold rounded-xl">Portal Pelajar</button>
            <button onclick="switchTab('penjaga')" class="px-3 py-1.5 bg-blue-800 text-white text-[11px] font-bold rounded-xl">Portal Penjaga</button>
          </div>
        </div>
      ` : userOrders.length === 0 ? `
        <div class="py-6 text-center space-y-2">
          <p class="text-xs font-bold text-slate-500">Tiada rekod pesanan ditemui atas nama ${buyer.nama}.</p>
          <button onclick="setJualanSubView('KATALOG')" class="text-xs font-extrabold text-blue-600 hover:underline">
            Ke Katalog Jualan
          </button>
        </div>
      ` : `
        <div class="space-y-2.5">
          ${userOrders.map(o => {
            const stUpper = String(o.status || 'MENUNGGU BAYARAN').toUpperCase();
            const badge = getOrderStatusBadgeInfo(stUpper);
            const canEditOrDelete = !o.resitBayaran && stUpper === 'MENUNGGU BAYARAN';
            const isProcessing = stUpper === 'ORDER DIPROSES';
            const isDone = stUpper === 'SELESAI';

            const sameOrderRows = userOrders.filter(x => x.orderNo === o.orderNo);
            const orderGroupTotal = sameOrderRows.reduce((acc, x) => acc + (Number(x.harga || 0) * Number(x.qty || 0)), 0);

            return `
              <div class="p-3 rounded-2xl ${badge.cardCls} text-xs space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[10px] font-extrabold bg-blue-900 text-white px-2 py-0.5 rounded-full">${o.orderNo}</span>
                  <span class="text-[9px] font-extrabold px-2 py-0.5 rounded-full ${badge.cls}">
                    ${badge.label}
                  </span>
                </div>
                <p class="font-extrabold text-blue-950">${o.item} <span class="text-[10px] font-semibold text-slate-500">(${o.sku})</span></p>
                <div class="flex items-center justify-between text-[11px] text-slate-700">
                  <span>QTY: <strong>${o.qty}</strong> × ${formatRM(o.harga)}</span>
                  <span class="font-extrabold text-blue-700">${formatRM(o.harga * o.qty)}</span>
                </div>
                <p class="text-[10px] text-slate-400">Tarikh Tempah: ${o.tarikhTempah || '-'}</p>
                ${isDone && o.daysRemaining !== null ? `
                  <p class="text-[10px] text-emerald-700 font-semibold">Auto-hide dalam ${o.daysRemaining} hari</p>
                ` : ''}

                ${canEditOrDelete ? `
                  <div class="space-y-1.5 pt-1">
                    <button onclick="openTngPaymentQrModal('${o.orderNo}', '${formatRM(orderGroupTotal)}', '${String(o.nama).replace(/'/g, "\\'")} (${o.kelas} • ${o.dorm})')" class="w-full py-1.5 px-2 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-extrabold rounded-xl flex items-center justify-center gap-1 transition">
                      <i data-lucide="qr-code" class="w-3.5 h-3.5"></i> QR TnG &amp; Upload Resit
                    </button>
                    <div class="grid grid-cols-2 gap-1.5">
                      <button onclick="openUserEditOrderItemModal(${o.rowNumber})" class="py-1.5 px-2 bg-white hover:bg-blue-50 text-blue-800 border border-blue-200 text-[11px] font-extrabold rounded-xl flex items-center justify-center gap-1 transition">
                        <i data-lucide="pencil" class="w-3.5 h-3.5"></i> Edit
                      </button>
                      <button onclick="confirmUserDeleteOrderItem(${o.rowNumber}, '${o.orderNo}', '${String(o.item).replace(/'/g, "\\'")}')" class="py-1.5 px-2 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-[11px] font-extrabold rounded-xl flex items-center justify-center gap-1 transition">
                        <i data-lucide="trash-2" class="w-3.5 h-3.5"></i> Delete
                      </button>
                    </div>
                  </div>
                ` : isProcessing ? `
                  <div class="grid grid-cols-2 gap-1.5 pt-1">
                    <button onclick="confirmUserOrderReceived('${o.orderNo}')" class="py-1.5 px-2 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold rounded-xl flex items-center justify-center gap-1">
                      <i data-lucide="package-check" class="w-3.5 h-3.5"></i> Terima Order
                    </button>
                    <button onclick="openUserEditOrderItemModal(${o.rowNumber})" class="py-1.5 px-2 bg-white border border-blue-200 text-blue-800 text-[11px] font-bold rounded-xl flex items-center justify-center gap-1">
                      <i data-lucide="eye" class="w-3.5 h-3.5"></i> Detail
                    </button>
                  </div>
                ` : `
                  <button onclick="openUserEditOrderItemModal(${o.rowNumber})" class="w-full py-1.5 bg-white border border-slate-200 text-slate-700 text-[11px] font-extrabold rounded-xl flex items-center justify-center gap-1 transition">
                    <i data-lucide="eye" class="w-3.5 h-3.5"></i> Lihat Detail Pesanan
                  </button>
                `}
              </div>
            `;
          }).join('')}
        </div>
      `}
    </div>
  `;

  container.innerHTML = `
    <div class="rounded-3xl bg-gradient-to-br from-blue-700 via-blue-800 to-blue-950 p-4 text-white shadow-md relative overflow-hidden">
      <div class="relative z-10 flex items-start justify-between gap-2">
        <div class="min-w-0">
          <span class="text-[9px] font-extrabold uppercase tracking-wider bg-white/15 border border-white/25 px-2.5 py-0.5 rounded-full">
            KEDAI PERALATAN ASRAMA
          </span>
          <h2 class="text-base font-extrabold mt-1.5">${pageTitle}</h2>
          <p class="text-[11px] text-blue-100 mt-0.5 leading-snug">
            ${pageSubtitle}
          </p>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button onclick="openJualanCartModal()" class="relative px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-blue-950 text-[10px] font-extrabold shadow-xs flex items-center gap-1 active:scale-95 transition">
            <i data-lucide="shopping-cart" class="w-3.5 h-3.5"></i>
            <span>Troli</span>
            ${summary.totalQty > 0 ? `
              <span class="bg-blue-950 text-white text-[9px] font-extrabold px-1.5 py-0.2 rounded-full">${summary.totalQty}</span>
            ` : ''}
          </button>

          <button onclick="openJualanAdminLoginModal()" class="px-2.5 py-1.5 rounded-xl bg-white text-blue-900 hover:bg-blue-50 text-[10px] font-extrabold shadow-xs flex items-center gap-1 active:scale-95 transition">
            <i data-lucide="shield" class="w-3.5 h-3.5"></i> Admin
          </button>
        </div>
      </div>

      <div class="relative z-10 mt-3 grid grid-cols-2 gap-1.5 bg-white/10 p-1 rounded-2xl border border-white/15">
        <button onclick="setJualanSubView('KATALOG')" class="py-1.5 rounded-xl text-[11px] font-extrabold transition ${
          subView === 'KATALOG' ? 'bg-white text-blue-900 shadow-2xs' : 'text-blue-100 hover:text-white'
        }">
          Katalog Produk (${items.length})
        </button>
        <button onclick="setJualanSubView('PESANAN_SAYA')" class="py-1.5 rounded-xl text-[11px] font-extrabold transition ${
          subView === 'PESANAN_SAYA' ? 'bg-white text-blue-900 shadow-2xs' : 'text-blue-100 hover:text-white'
        }">
          Pesanan Saya (${userOrders.length})
        </button>
      </div>
    </div>

    ${subView === 'PESANAN_SAYA' ? myOrdersSectionHtml : catalogSectionHtml}

    ${summary.totalQty > 0 ? `
      <div class="ios-card p-3.5 border border-blue-300 bg-blue-950 text-white flex items-center justify-between gap-2 shadow-lg">
        <div>
          <p class="text-[10px] font-bold text-blue-200">TROLI: ${summary.totalQty} ITEM</p>
          <p class="text-sm font-extrabold text-white">${formatRM(summary.totalAmount)}</p>
        </div>
        <div class="flex items-center gap-1.5">
          <button onclick="openJualanCartModal()" class="px-3 py-2 bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold rounded-xl flex items-center gap-1">
            <i data-lucide="shopping-cart" class="w-3.5 h-3.5"></i> Troli
          </button>
          <button onclick="openJualanCheckoutModal()" class="px-3.5 py-2 bg-blue-500 hover:bg-blue-400 text-white text-xs font-extrabold rounded-xl shadow flex items-center gap-1">
            Hantar Pesanan
          </button>
        </div>
      </div>
    ` : ''}
  `;
}
