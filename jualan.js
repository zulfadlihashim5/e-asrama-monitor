// ============================================================
// MODUL BERASINGAN: JUALAN PERALATAN ASRAMA (sJUAL & sORDER)
// Fail: jualan.js (Log Masuk Admin Jualan Khusus: 12345)
// ============================================================

const DEFAULT_JUALAN_PAGE_TITLE = "Jualan Peralatan Asrama";
const DEFAULT_JUALAN_PAGE_SUBTITLE = "Pilih peralatan asrama dan hantar pesanan terus ke rekod sORDER.";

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
      subtitle: DEFAULT_JUALAN_PAGE_SUBTITLE
    };
  }
  if (!Array.isArray(state.jualanItems)) {
    state.jualanItems = JSON.parse(sessionStorage.getItem('easrama_jualan_items')) || [];
  }
  if (!Array.isArray(state.jualanOrders)) {
    state.jualanOrders = JSON.parse(sessionStorage.getItem('easrama_jualan_orders')) || [];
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
  if (state.jualanCatalogLoaded === undefined) {
    state.jualanCatalogLoaded = false;
  }
}

function formatRM(amount) {
  const num = Number(amount || 0);
  return 'RM ' + num.toFixed(2);
}

function getActiveJualanAdminPass() {
  ensureJualanState();
  return state.jualanAdminPass || state.adminPass || null;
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

async function fetchJualanCatalog(forceRefresh) {
  ensureJualanState();
  if (!forceRefresh && state.jualanCatalogLoaded && Array.isArray(state.jualanItems) && state.jualanItems.length > 0) {
    return;
  }
  const res = await callApi({ action: 'getJualanCatalog' });
  state.jualanCatalogLoaded = true;
  if (res && res.status === 'success') {
    if (res.header) {
      state.jualanHeader = {
        title: res.header.title || DEFAULT_JUALAN_PAGE_TITLE,
        subtitle: res.header.subtitle || DEFAULT_JUALAN_PAGE_SUBTITLE
      };
      localStorage.setItem('easrama_jualan_header', JSON.stringify(state.jualanHeader));
    }
    if (Array.isArray(res.items)) {
      state.jualanItems = res.items;
      sessionStorage.setItem('easrama_jualan_items', JSON.stringify(state.jualanItems));
    }
    if (state.currentTab === 'jualan') renderCurrentTab();
  }
  const activePass = getActiveJualanAdminPass();
  if (activePass) {
    fetchAdminJualanOrders();
  }
}

async function fetchAdminJualanOrders() {
  ensureJualanState();
  const activePass = getActiveJualanAdminPass();
  if (!activePass) return;
  const res = await callApi({ action: 'adminGetOrders', adminPass: activePass });
  if (res && res.status === 'success') {
    if (res.header) {
      state.jualanHeader = {
        title: res.header.title || DEFAULT_JUALAN_PAGE_TITLE,
        subtitle: res.header.subtitle || DEFAULT_JUALAN_PAGE_SUBTITLE
      };
      localStorage.setItem('easrama_jualan_header', JSON.stringify(state.jualanHeader));
    }
    if (Array.isArray(res.items)) {
      state.jualanItems = res.items;
      sessionStorage.setItem('easrama_jualan_items', JSON.stringify(state.jualanItems));
    }
    if (Array.isArray(res.orders)) {
      state.jualanOrders = res.orders;
      sessionStorage.setItem('easrama_jualan_orders', JSON.stringify(state.jualanOrders));
    }
    if (state.currentTab === 'jualan') renderCurrentTab();
  }
}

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
        <p class="text-xs text-slate-500 mt-1">Masukkan kata laluan Admin Jualan untuk memuat naik item ke pangkalan data <strong>sJUAL</strong> dan mengedit paparan jualan.</p>
      </div>

      <input
        id="jualan-admin-pass-input"
        type="password"
        onkeydown="if(event.key==='Enter') submitJualanAdminLogin()"
        placeholder="Masukkan kata laluan Admin Jualan"
        class="w-full px-3.5 py-2.5 rounded-xl border border-blue-200 text-xs text-center font-bold focus:outline-none focus:border-blue-600"
      />

      <button id="btn-login-jualan-admin" onclick="submitJualanAdminLogin()" class="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow flex items-center justify-center gap-1.5 active:scale-98 transition">
        <i data-lucide="log-in" class="w-4 h-4"></i> Buka Database Jualan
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
    if (res.header) {
      state.jualanHeader = {
        title: res.header.title || DEFAULT_JUALAN_PAGE_TITLE,
        subtitle: res.header.subtitle || DEFAULT_JUALAN_PAGE_SUBTITLE
      };
      localStorage.setItem('easrama_jualan_header', JSON.stringify(state.jualanHeader));
    }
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
    showToast("Log masuk Admin Jualan berjaya!");
  } else {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="log-in" class="w-4 h-4"></i> Buka Database Jualan`;
      lucide.createIcons();
    }
    showToast(res?.message || "Kata laluan Admin Jualan salah!");
  }
}

function logoutJualanAdmin() {
  ensureJualanState();
  state.jualanAdminPass = null;
  sessionStorage.removeItem('easrama_jualan_admin_pass');
  renderCurrentTab();
  showToast("Sesi Admin Jualan telah dikunci.");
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

  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-blue-950">Edit Tajuk &amp; Penerangan Jualan</h3>
        <button onclick="closeModal()" class="text-slate-400 hover:text-slate-700"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>

      <div class="space-y-2.5">
        <div>
          <label class="text-[11px] font-bold text-slate-700 block mb-1">Tajuk Utama Jualan</label>
          <input id="jual-edit-title" type="text" value="${String(curTitle).replace(/"/g, '&quot;')}" class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600" />
        </div>

        <div>
          <label class="text-[11px] font-bold text-slate-700 block mb-1">Penerangan Jualan</label>
          <textarea id="jual-edit-subtitle" rows="3" class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs text-slate-800 focus:outline-none focus:border-blue-600">${String(curSubtitle)}</textarea>
        </div>

        <button id="btn-save-jual-header" onclick="submitAdminSaveJualanHeader()" class="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow flex items-center justify-center gap-1.5 active:scale-98 transition">
          <i data-lucide="save" class="w-4 h-4"></i> Simpan Perubahan Teks
        </button>
      </div>
    </div>
  `);
}

async function submitAdminSaveJualanHeader() {
  ensureJualanState();
  const activePass = getActiveJualanAdminPass();
  if (!activePass) return;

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
    title,
    subtitle
  });

  if (res && res.status === 'success') {
    state.jualanHeader = res.header || { title, subtitle };
    localStorage.setItem('easrama_jualan_header', JSON.stringify(state.jualanHeader));
    closeModal();
    renderCurrentTab();
    showToast(res.message || "Teks paparan jualan dikemas kini.");
  } else {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="save" class="w-4 h-4"></i> Simpan Perubahan Teks`;
      lucide.createIcons();
    }
    showToast(res?.message || "Gagal menyimpan perubahan.");
  }
}

function openAdminAddJualItemModal() {
  const activePass = getActiveJualanAdminPass();
  if (!activePass) {
    openJualanAdminLoginModal();
    return;
  }

  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-blue-950">Upload Item / Produk (sJUAL)</h3>
        <button onclick="closeModal()" class="text-slate-400 hover:text-slate-700"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>

      <div class="space-y-2.5">
        <div>
          <label class="text-[11px] font-bold text-slate-700 block mb-1">ITEM</label>
          <input id="jual-add-item" type="text" placeholder="Cth: Set Cadar Asrama" class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600" />
        </div>

        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="text-[11px] font-bold text-slate-700 block mb-1">HARGA (RM)</label>
            <input id="jual-add-harga" type="number" step="0.01" min="0" placeholder="0.00" class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600" />
          </div>
          <div>
            <label class="text-[11px] font-bold text-slate-700 block mb-1">QTY</label>
            <input id="jual-add-qty" type="number" min="0" placeholder="10" class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600" />
          </div>
        </div>

        <div>
          <label class="text-[11px] font-bold text-slate-700 block mb-1">KATAGORI</label>
          <input id="jual-add-katagori" type="text" placeholder="Cth: KELENGKAPAN TIDUR" class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600" />
        </div>

        <div>
          <label class="text-[11px] font-bold text-slate-700 block mb-1">PENERANGAN</label>
          <textarea id="jual-add-penerangan" rows="2" placeholder="Penerangan ringkas item..." class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs text-slate-800 focus:outline-none focus:border-blue-600"></textarea>
        </div>

        <button id="btn-submit-jual-item" onclick="submitAdminAddJualItem()" class="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow flex items-center justify-center gap-1.5 active:scale-98 transition">
          <i data-lucide="upload" class="w-4 h-4"></i> Muat Naik ke sJUAL
        </button>
      </div>
    </div>
  `);
}

async function submitAdminAddJualItem() {
  ensureJualanState();
  const activePass = getActiveJualanAdminPass();
  if (!activePass) {
    openJualanAdminLoginModal();
    return;
  }

  const item = (document.getElementById('jual-add-item')?.value || '').trim();
  const harga = (document.getElementById('jual-add-harga')?.value || '').trim();
  const qty = (document.getElementById('jual-add-qty')?.value || '').trim();
  const katagori = (document.getElementById('jual-add-katagori')?.value || '').trim();
  const penerangan = (document.getElementById('jual-add-penerangan')?.value || '').trim();

  if (!item || harga === '' || qty === '') {
    showToast("Sila isi ITEM, HARGA, dan QTY.");
    return;
  }

  const btn = document.getElementById('btn-submit-jual-item');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `${getSpinnerSvg("w-4 h-4 text-white")} <span>Memuat naik ke sJUAL...</span>`;
  }

  const res = await callApi({
    action: 'adminAddJualItem',
    adminPass: activePass,
    item,
    harga,
    qty,
    katagori: katagori || 'UMUM',
    penerangan: penerangan || '-'
  });

  if (res && res.status === 'success') {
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
    showToast(res.message || "Item berjaya dimuat naik ke sJUAL.");
  } else {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="upload" class="w-4 h-4"></i> Muat Naik ke sJUAL`;
      lucide.createIcons();
    }
    showToast(res?.message || "Gagal memuat naik item ke sJUAL.");
  }
}

async function deleteAdminJualItem(rowNumber) {
  ensureJualanState();
  const activePass = getActiveJualanAdminPass();
  if (!activePass) return;
  showToast("Memadam item dari sJUAL...");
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
    renderCurrentTab();
    showToast(res.message || "Item dipadam.");
  } else {
    showToast(res?.message || "Gagal memadam item.");
  }
}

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

function updateJualanQty(itemKey, delta, maxQty) {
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
}

function clearJualanCart() {
  ensureJualanState();
  state.jualanCart = {};
  sessionStorage.removeItem('easrama_jualan_cart');
  renderCurrentTab();
  showToast("Senarai pilihan peralatan telah dikosongkan.");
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
          Untuk mengisi <strong>NAMA</strong>, <strong>DORM</strong>, dan <strong>KELAS</strong> secara automatik, sila log masuk melalui <strong>Portal Pelajar</strong> atau pautkan akaun anak di <strong>Portal Penjaga</strong> terlebih dahulu.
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

      <!-- MAKLUMAT PELAJAR DIISI AUTOMATIK (SEMAKAN SAHAJA) -->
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
        <i data-lucide="credit-card" class="w-4 h-4"></i> Sahkan &amp; Buat Bayaran
      </button>
    </div>
  `);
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
    btn.innerHTML = `${getSpinnerSvg("w-4 h-4 text-white")} <span>Memproses Pesanan &amp; Bayaran...</span>`;
  }

  const res = await callApi({
    action: 'submitJualanOrder',
    nama: buyer.nama,
    dorm: buyer.dorm || '-',
    kelas: buyer.kelas || '-',
    orders
  });

  if (res && res.status === 'success') {
    if (Array.isArray(res.items)) {
      state.jualanItems = res.items;
      sessionStorage.setItem('easrama_jualan_items', JSON.stringify(state.jualanItems));
    }
    if (Array.isArray(res.orders)) {
      state.jualanOrders = res.orders;
      sessionStorage.setItem('easrama_jualan_orders', JSON.stringify(state.jualanOrders));
    }
    state.jualanCart = {};
    sessionStorage.removeItem('easrama_jualan_cart');
    renderCurrentTab();

    // Paparkan resit ringkas pengesahan & arahan bayaran selepas pesanan disahkan
    openModal(`
      <div class="space-y-3 text-center">
        <div class="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
          <i data-lucide="check-circle-2" class="w-6 h-6"></i>
        </div>
        <div>
          <span class="text-[10px] font-extrabold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">PESANAN DISAHKAN</span>
          <h3 class="text-base font-extrabold text-blue-950 mt-1.5">Sedia Untuk Bayaran</h3>
          <p class="text-xs text-slate-600 mt-1 leading-relaxed">
            Pesanan bagi <strong>${buyer.nama}</strong> (${buyer.kelas} • ${buyer.dorm}) berjumlah <strong>${formatRM(summary.totalAmount)}</strong> telah direkodkan.
          </p>
        </div>

        <div class="p-3 rounded-2xl bg-blue-50 border border-blue-100 text-left text-xs space-y-1">
          ${orders.map(o => `
            <div class="flex justify-between gap-2">
              <span class="text-slate-700">${o.item} (${o.qty}x)</span>
              <span class="font-bold text-blue-950">${formatRM(o.harga * o.qty)}</span>
            </div>
          `).join('')}
          <div class="pt-1.5 border-t border-blue-200 flex justify-between font-extrabold text-blue-950">
            <span>Jumlah Perlu Dibayar</span>
            <span class="text-blue-700">${formatRM(summary.totalAmount)}</span>
          </div>
        </div>

        <p class="text-[11px] text-slate-500 leading-snug">
          Sila selesaikan bayaran berjumlah <strong>${formatRM(summary.totalAmount)}</strong> kepada pihak koperasi / warden asrama dengan merujuk nama pelajar di atas.
        </p>

        <button onclick="closeModal()" class="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow">
          Selesai
        </button>
      </div>
    `);
  } else {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="credit-card" class="w-4 h-4"></i> Sahkan &amp; Buat Bayaran`;
      lucide.createIcons();
    }
    showToast(res?.message || "Gagal memproses pesanan.");
  }
}

function renderJualan(container) {
  ensureJualanState();
  const items = Array.isArray(state.jualanItems) ? state.jualanItems : [];
  const cart = state.jualanCart || {};
  const activeCat = state.jualanCategoryFilter || 'SEMUA';
  const searchQ = (state.jualanSearchQuery || '').trim().toLowerCase();

  const categories = ['SEMUA', ...Array.from(new Set(items.map(i => i.katagori).filter(Boolean)))];

  const filtered = items.filter(item => {
    if (activeCat !== 'SEMUA' && item.katagori !== activeCat) return false;
    if (searchQ) {
      const hay = `${item.item || ''} ${item.katagori || ''} ${item.penerangan || ''}`.toLowerCase();
      if (!hay.includes(searchQ)) return false;
    }
    return true;
  });

  const summary = getJualanTotalSummary();
  const isJualanAdmin = Boolean(getActiveJualanAdminPass());
  const orders = Array.isArray(state.jualanOrders) ? state.jualanOrders : [];
  const pageTitle = state.jualanHeader.title || DEFAULT_JUALAN_PAGE_TITLE;
  const pageSubtitle = state.jualanHeader.subtitle || DEFAULT_JUALAN_PAGE_SUBTITLE;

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
          ${isJualanAdmin ? `
            <button onclick="logoutJualanAdmin()" class="px-2.5 py-1.5 rounded-xl bg-rose-500/90 hover:bg-rose-600 text-white text-[10px] font-extrabold flex items-center gap-1 transition" title="Kunci Admin Jualan">
              <i data-lucide="lock" class="w-3.5 h-3.5"></i> Kunci
            </button>
          ` : `
            <button onclick="openJualanAdminLoginModal()" class="px-2.5 py-1.5 rounded-xl bg-white text-blue-900 hover:bg-blue-50 text-[10px] font-extrabold shadow-xs flex items-center gap-1 active:scale-95 transition">
              <i data-lucide="shield" class="w-3.5 h-3.5"></i> Admin Jualan
            </button>
          `}
          <button onclick="fetchJualanCatalog(true)" class="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center transition" title="Segar Semula">
            <i data-lucide="refresh-cw" class="w-3.5 h-3.5 text-white"></i>
          </button>
        </div>
      </div>

      ${isJualanAdmin ? `
        <div class="relative z-10 mt-3 grid grid-cols-2 gap-2">
          <button onclick="openAdminAddJualItemModal()" class="py-2.5 px-3 bg-white text-blue-900 hover:bg-blue-50 font-extrabold text-xs rounded-xl shadow flex items-center justify-center gap-1.5 active:scale-98 transition">
            <i data-lucide="upload" class="w-4 h-4"></i> Upload Item (sJUAL)
          </button>
          <button onclick="openAdminEditJualanHeaderModal()" class="py-2.5 px-3 bg-blue-500/40 border border-white/30 text-white hover:bg-blue-500/60 font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 active:scale-98 transition">
            <i data-lucide="pencil" class="w-4 h-4"></i> Edit Tajuk &amp; Info
          </button>
        </div>
      ` : ''}
      <i data-lucide="shopping-bag" class="w-24 h-24 text-white/10 absolute -right-3 -bottom-3"></i>
    </div>

    ${isJualanAdmin ? `
      <div class="ios-card p-4 space-y-3 border border-blue-200 bg-white">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <div class="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
              <i data-lucide="database" class="w-4 h-4"></i>
            </div>
            <div>
              <h3 class="text-base font-extrabold text-blue-950">Database Produk (sJUAL)</h3>
              <p class="text-[10px] text-slate-400">Senarai item yang dimuat naik dalam Google Sheet eASRAMA</p>
            </div>
          </div>
          <button onclick="openAdminAddJualItemModal()" class="text-[11px] font-extrabold bg-blue-600 text-white px-3 py-1.5 rounded-xl shadow-2xs flex items-center gap-1 active:scale-95 transition shrink-0">
            <i data-lucide="plus" class="w-3.5 h-3.5"></i> Tambah
          </button>
        </div>

        ${items.length === 0 ? `
          <div class="p-4 rounded-2xl bg-blue-50/50 border border-blue-100 text-center space-y-2">
            <p class="text-xs font-bold text-slate-600">Database sJUAL masih kosong.</p>
            <button onclick="openAdminAddJualItemModal()" class="text-xs font-extrabold text-blue-600 hover:underline">
              + Muat Naik Item / Produk Pertama Sekarang
            </button>
          </div>
        ` : `
          <div class="space-y-2">
            ${items.map(dbItem => `
              <div class="p-3 rounded-2xl bg-blue-50/40 border border-blue-100 flex items-start justify-between gap-2 text-xs">
                <div class="min-w-0 space-y-0.5">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="text-[9px] font-extrabold bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full">BIL #${dbItem.bil} • ${dbItem.katagori}</span>
                    <span class="text-[9px] font-extrabold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">QTY: ${dbItem.qty}</span>
                  </div>
                  <p class="font-extrabold text-blue-950">${dbItem.item} — <span class="text-blue-700">${formatRM(dbItem.harga)}</span></p>
                  <p class="text-[11px] text-slate-500">${dbItem.penerangan || '-'}</p>
                </div>
                ${dbItem.rowNumber ? `
                  <button onclick="deleteAdminJualItem(${dbItem.rowNumber})" class="p-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl shrink-0 active:scale-95 transition" title="Padam dari sJUAL">
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                  </button>
                ` : ''}
              </div>
            `).join('')}
          </div>
        `}
      </div>
    ` : ''}

    <div class="ios-card p-3.5 space-y-2.5 border border-blue-100">
      <div class="relative">
        <input
          type="text"
          value="${String(state.jualanSearchQuery || '').replace(/"/g, '&quot;')}"
          oninput="setJualanSearchQuery(this.value)"
          placeholder="Cari peralatan (cth: cadar, kunci, baldi)..."
          class="w-full pl-9 pr-3 py-2 rounded-xl border border-blue-200 bg-blue-50/40 text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-600 focus:bg-white"
        />
        <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3 top-2.5"></i>
      </div>

      <div class="flex gap-1.5 overflow-x-auto pb-1">
        ${categories.map(cat => {
          const isSel = activeCat === cat;
          return `
            <button onclick="setJualanCategoryFilter('${String(cat).replace(/'/g, "\\'")}')" class="px-3 py-1.5 rounded-xl text-[10px] font-extrabold whitespace-nowrap transition ${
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

    <div class="space-y-2.5">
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
      ` : filtered.map((item, idx) => {
        const itemKey = item.id || `${item.item}__${idx}`;
        const qtySelected = Math.max(0, parseInt(cart[itemKey] || 0, 10));
        const stockQty = Math.max(0, parseInt(item.qty || 0, 10));
        return `
          <div class="ios-card p-4 space-y-2.5 border border-blue-100">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="text-[9px] font-extrabold bg-blue-50 text-blue-700 border border-blue-200/80 px-2 py-0.5 rounded-full">
                    ${item.katagori || 'UMUM'}
                  </span>
                  <span class="text-[9px] font-extrabold px-2 py-0.5 rounded-full ${
                    stockQty > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                  }">
                    QTY: ${stockQty}
                  </span>
                </div>
                <h3 class="text-xs font-extrabold text-blue-950 mt-1.5">${item.item}</h3>
                <p class="text-[11px] text-slate-500 mt-0.5 leading-snug">${item.penerangan || '-'}</p>
              </div>
              <span class="text-xs font-extrabold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-xl shrink-0">
                ${formatRM(item.harga)}
              </span>
            </div>

            <div class="flex items-center justify-between pt-2 border-t border-slate-100">
              <span class="text-[10px] font-bold text-slate-500">Tempah QTY:</span>
              <div class="flex items-center gap-2">
                <button onclick="updateJualanQty('${String(itemKey).replace(/'/g, "\\'")}', -1, ${stockQty})" class="w-7 h-7 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs flex items-center justify-center active:scale-95 transition">
                  -
                </button>
                <span class="min-w-[24px] text-center text-xs font-extrabold text-blue-950">${qtySelected}</span>
                <button onclick="updateJualanQty('${String(itemKey).replace(/'/g, "\\'")}', 1, ${stockQty})" ${stockQty <= 0 ? 'disabled' : ''} class="w-7 h-7 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-extrabold text-xs flex items-center justify-center active:scale-95 transition">
                  +
                </button>
              </div>
            </div>
          </div>
        `;
      }).join('')}
    </div>

    ${summary.totalQty > 0 ? `
      <div class="ios-card p-4 border border-blue-200 bg-white space-y-2.5">
        <div class="flex items-center justify-between">
          <div>
            <p class="text-[10px] font-bold text-slate-400">RINGKASAN PESANAN (${summary.totalQty} ITEM)</p>
            <p class="text-sm font-extrabold text-blue-950">${formatRM(summary.totalAmount)}</p>
          </div>
          <button onclick="clearJualanCart()" class="text-[11px] font-bold text-rose-600 bg-rose-50 px-3 py-1.5 rounded-xl">
            Kosongkan
          </button>
        </div>
        <button onclick="openJualanCheckoutModal()" class="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow flex items-center justify-center gap-1.5 active:scale-98 transition">
          <i data-lucide="clipboard-check" class="w-4 h-4"></i> Hantar Pesanan
        </button>
      </div>
    ` : ''}

    ${isJualanAdmin ? `
      <div class="ios-card p-4 space-y-2.5 border border-blue-100">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-extrabold text-blue-950">Database Pesanan (sORDER)</h3>
          <span class="text-[10px] font-extrabold bg-blue-50 text-blue-700 px-2.5 py-0.5 rounded-full">
            ${orders.length} Rekod
          </span>
        </div>
        ${orders.length === 0 ? `
          <p class="text-xs text-slate-400 text-center py-3">Belum ada rekod dalam sORDER.</p>
        ` : orders.map(o => `
          <div class="p-3 rounded-2xl bg-blue-50/50 border border-blue-100 text-xs space-y-1">
            <div class="flex items-center justify-between">
              <span class="text-[10px] font-extrabold text-blue-800">BIL #${o.bil} • ${o.katagori}</span>
              <span class="text-[10px] font-extrabold text-blue-950">${formatRM(o.harga * o.qty)}</span>
            </div>
            <p class="font-extrabold text-blue-950">${o.nama} <span class="text-[11px] font-semibold text-slate-500">(${o.dorm} • ${o.kelas})</span></p>
            <p class="text-[11px] text-slate-700"><strong>${o.item}</strong> — QTY: <strong>${o.qty}</strong> (${formatRM(o.harga)}/unit)</p>
            <p class="text-[10px] text-slate-500">${o.penerangan}</p>
          </div>
        `).join('')}
      </div>
    ` : ''}
  `;
}
