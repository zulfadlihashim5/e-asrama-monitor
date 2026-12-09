// ============================================================
// MODUL BERASINGAN: JUALAN PERALATAN ASRAMA
// Fail: jualan.js
// ============================================================

state.jualanItems = JSON.parse(localStorage.getItem('easrama_jualan_items')) || [
  {
    id: 'EQ-01',
    nama: 'Cadar, Sarung Bantal & Selimut Asrama',
    kategori: 'Kelengkapan Tidur',
    harga: 45.00,
    stok: 'Tersedia',
    catatan: 'Set lengkap untuk katil asrama kolej kediaman.'
  },
  {
    id: 'EQ-02',
    nama: 'Baldi, Gayung & Penyangkut Baju',
    kategori: 'Keperluan Harian',
    harga: 22.00,
    stok: 'Tersedia',
    catatan: 'Sesuai untuk kegunaan bilik air dan ampaian dorm.'
  },
  {
    id: 'EQ-03',
    nama: 'Kunci Mangga (Padlock) Almari & Loker',
    kategori: 'Keselamatan',
    harga: 15.00,
    stok: 'Tersedia',
    catatan: 'Melindungi barangan peribadi dan dokumen pelajar di dorm.'
  },
  {
    id: 'EQ-04',
    nama: 'Lampu Meja Belajar & Extension Cable',
    kategori: 'Persediaan Kelas',
    harga: 38.00,
    stok: 'Terhad',
    catatan: 'Membantu sesi ulang kaji dan prep malam pelajar.'
  }
];

state.jualanCart = JSON.parse(sessionStorage.getItem('easrama_jualan_cart')) || {};
state.jualanCategoryFilter = state.jualanCategoryFilter || 'SEMUA';
state.jualanSearchQuery = state.jualanSearchQuery || '';

function formatRM(amount) {
  const num = Number(amount || 0);
  return 'RM ' + num.toFixed(2);
}

function getJualanTotalSummary() {
  const items = Array.isArray(state.jualanItems) ? state.jualanItems : [];
  const cart = state.jualanCart || {};
  let totalQty = 0;
  let totalAmount = 0;

  items.forEach(item => {
    const qty = Math.max(0, parseInt(cart[item.id] || 0, 10));
    if (qty > 0) {
      totalQty += qty;
      totalAmount += qty * Number(item.harga || 0);
    }
  });

  return { totalQty, totalAmount };
}

function setJualanCategoryFilter(cat) {
  state.jualanCategoryFilter = cat || 'SEMUA';
  renderCurrentTab();
}

function setJualanSearchQuery(q) {
  state.jualanSearchQuery = q || '';
  renderCurrentTab();
}

function updateJualanQty(itemId, delta) {
  if (!state.jualanCart) state.jualanCart = {};
  const current = Math.max(0, parseInt(state.jualanCart[itemId] || 0, 10));
  const next = Math.max(0, current + Number(delta || 0));

  if (next === 0) {
    delete state.jualanCart[itemId];
  } else {
    state.jualanCart[itemId] = next;
  }

  sessionStorage.setItem('easrama_jualan_cart', JSON.stringify(state.jualanCart));
  renderCurrentTab();
}

function clearJualanCart() {
  state.jualanCart = {};
  sessionStorage.removeItem('easrama_jualan_cart');
  renderCurrentTab();
  showToast("Senarai pilihan peralatan telah dikosongkan.");
}

function openJualanCheckoutModal() {
  const items = Array.isArray(state.jualanItems) ? state.jualanItems : [];
  const cart = state.jualanCart || {};
  const selectedRows = items
    .map(item => ({ ...item, qty: Math.max(0, parseInt(cart[item.id] || 0, 10)) }))
    .filter(row => row.qty > 0);

  if (selectedRows.length === 0) {
    showToast("Sila pilih sekurang-kurangnya satu peralatan asrama dahulu.");
    return;
  }

  const summary = getJualanTotalSummary();
  const defaultName =
    (state.studentData && state.studentData.profile && state.studentData.profile.nama) ||
    (state.guardianChildData && state.guardianChildData.profile && state.guardianChildData.profile.nama) ||
    '';
  const defaultDorm =
    (state.studentData && state.studentData.profile && state.studentData.profile.dorm) ||
    (state.guardianChildData && state.guardianChildData.profile && state.guardianChildData.profile.dorm) ||
    '';

  const ringkasanTeks = selectedRows
    .map(r => `- ${r.nama} (${r.qty}x @ ${formatRM(r.harga)}) = ${formatRM(r.qty * r.harga)}`)
    .join('\n');

  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-extrabold text-blue-950">Ringkasan Tempahan Peralatan</h3>
        <button onclick="closeModal()" class="text-slate-400 hover:text-slate-700"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>

      <div class="p-3 rounded-2xl bg-blue-50/70 border border-blue-100 space-y-1.5 text-xs">
        ${selectedRows.map(r => `
          <div class="flex items-center justify-between gap-2">
            <span class="font-bold text-slate-800">${r.nama} <span class="text-blue-700">(${r.qty}x)</span></span>
            <span class="font-extrabold text-blue-950 shrink-0">${formatRM(r.qty * r.harga)}</span>
          </div>
        `).join('')}
        <div class="pt-2 border-t border-blue-200/70 flex items-center justify-between text-xs font-extrabold text-blue-950">
          <span>Jumlah (${summary.totalQty} item)</span>
          <span class="text-blue-700">${formatRM(summary.totalAmount)}</span>
        </div>
      </div>

      <div class="space-y-2">
        <div>
          <label class="text-[11px] font-bold text-slate-700 block mb-1">Nama Pelajar / Penjaga</label>
          <input id="jualan-buyer-name" type="text" value="${String(defaultName).replace(/"/g, '&quot;')}" placeholder="Masukkan nama penuh" class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs font-medium focus:outline-none focus:border-blue-600" />
        </div>
        <div>
          <label class="text-[11px] font-bold text-slate-700 block mb-1">Dorm / No. Telefon</label>
          <input id="jualan-buyer-info" type="text" value="${String(defaultDorm).replace(/"/g, '&quot;')}" placeholder="Cth: Dorm D4 / 01x-xxxxxxx" class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs font-medium focus:outline-none focus:border-blue-600" />
        </div>
      </div>

      <button onclick="copyJualanOrderSummary(\`${ringkasanTeks.replace(/`/g, '')}\`, '${formatRM(summary.totalAmount)}')" class="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow flex items-center justify-center gap-1.5 active:scale-98 transition">
        <i data-lucide="copy" class="w-4 h-4"></i> Salin Butiran Tempahan
      </button>
    </div>
  `);
}

function copyJualanOrderSummary(itemsText, totalFormatted) {
  const buyerName = (document.getElementById('jualan-buyer-name')?.value || '').trim();
  const buyerInfo = (document.getElementById('jualan-buyer-info')?.value || '').trim();

  const fullText = [
    'TEMPAHAN JUALAN PERALATAN ASRAMA',
    buyerName ? `Nama: ${buyerName}` : '',
    buyerInfo ? `Dorm / Info: ${buyerInfo}` : '',
    'Senarai Item:',
    itemsText,
    `Jumlah Keseluruhan: ${totalFormatted}`
  ].filter(Boolean).join('\n');

  navigator.clipboard?.writeText(fullText);
  closeModal();
  showToast("Butiran tempahan peralatan asrama telah disalin!");
}

function renderJualan(container) {
  const items = Array.isArray(state.jualanItems) ? state.jualanItems : [];
  const cart = state.jualanCart || {};
  const activeCat = state.jualanCategoryFilter || 'SEMUA';
  const searchQ = (state.jualanSearchQuery || '').trim().toLowerCase();

  const categories = ['SEMUA', ...Array.from(new Set(items.map(i => i.kategori).filter(Boolean)))];

  const filtered = items.filter(item => {
    if (activeCat !== 'SEMUA' && item.kategori !== activeCat) return false;
    if (searchQ) {
      const hay = `${item.nama || ''} ${item.kategori || ''} ${item.catatan || ''}`.toLowerCase();
      if (!hay.includes(searchQ)) return false;
    }
    return true;
  });

  const summary = getJualanTotalSummary();

  container.innerHTML = `
    <div class="rounded-3xl bg-gradient-to-br from-blue-700 via-blue-800 to-blue-950 p-4 text-white shadow-md relative overflow-hidden">
      <div class="relative z-10 flex items-start justify-between gap-2">
        <div>
          <span class="text-[9px] font-extrabold uppercase tracking-wider bg-white/15 border border-white/25 px-2.5 py-0.5 rounded-full">
            KEDAI PERALATAN ASRAMA
          </span>
          <h2 class="text-base font-extrabold mt-1.5">Jualan Peralatan Asrama</h2>
          <p class="text-[11px] text-blue-100 mt-0.5">
            Senarai kelengkapan tidur, keperluan harian &amp; barangan asas penghuni asrama.
          </p>
        </div>
        <div class="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
          <i data-lucide="shopping-bag" class="w-5 h-5 text-white"></i>
        </div>
      </div>
      <i data-lucide="shopping-bag" class="w-24 h-24 text-white/10 absolute -right-3 -bottom-3"></i>
    </div>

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
          <p class="text-xs font-bold text-slate-600">Tiada peralatan ditemui untuk carian atau kategori ini.</p>
          <button onclick="setJualanCategoryFilter('SEMUA'); setJualanSearchQuery('');" class="text-[11px] font-extrabold text-blue-600 hover:underline pt-1">
            Papar Semua Peralatan
          </button>
        </div>
      ` : filtered.map(item => {
        const qty = Math.max(0, parseInt(cart[item.id] || 0, 10));
        const isTerhad = String(item.stok || '').toUpperCase() === 'TERHAD';
        return `
          <div class="ios-card p-4 space-y-2.5 border border-blue-100">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="text-[9px] font-extrabold bg-blue-50 text-blue-700 border border-blue-200/80 px-2 py-0.5 rounded-full">
                    ${item.kategori || 'Peralatan'}
                  </span>
                  <span class="text-[9px] font-extrabold px-2 py-0.5 rounded-full ${
                    isTerhad ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'
                  }">
                    ${item.stok || 'Tersedia'}
                  </span>
                </div>
                <h3 class="text-xs font-extrabold text-blue-950 mt-1.5">${item.nama}</h3>
                <p class="text-[11px] text-slate-500 mt-0.5 leading-snug">${item.catatan || ''}</p>
              </div>
              <span class="text-xs font-extrabold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-xl shrink-0">
                ${formatRM(item.harga)}
              </span>
            </div>

            <div class="flex items-center justify-between pt-2 border-t border-slate-100">
              <span class="text-[10px] font-bold text-slate-500">Kuantiti Pilihan:</span>
              <div class="flex items-center gap-2">
                <button onclick="updateJualanQty('${item.id}', -1)" class="w-7 h-7 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs flex items-center justify-center active:scale-95 transition">
                  -
                </button>
                <span class="min-w-[24px] text-center text-xs font-extrabold text-blue-950">${qty}</span>
                <button onclick="updateJualanQty('${item.id}', 1)" class="w-7 h-7 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs flex items-center justify-center active:scale-95 transition">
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
            <p class="text-[10px] font-bold text-slate-400">RINGKASAN PILIHAN (${summary.totalQty} ITEM)</p>
            <p class="text-sm font-extrabold text-blue-950">${formatRM(summary.totalAmount)}</p>
          </div>
          <button onclick="clearJualanCart()" class="text-[11px] font-bold text-rose-600 bg-rose-50 px-3 py-1.5 rounded-xl">
            Kosongkan
          </button>
        </div>
        <button onclick="openJualanCheckoutModal()" class="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow flex items-center justify-center gap-1.5 active:scale-98 transition">
          <i data-lucide="clipboard-check" class="w-4 h-4"></i> Semak &amp; Salin Tempahan
        </button>
      </div>
    ` : ''}
  `;
}
