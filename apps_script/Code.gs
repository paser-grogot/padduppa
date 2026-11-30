/**
 * PADDUPPA Marketplace v4.0
 * Pembaruan v4.0: rating bintang berbasis kode unik (kode muncul saat pembeli menekan "Hubungi penjual"),
 * doGet boleh disematkan di bingkai (untuk pembungkus PWA), banner beranda, perbaikan layar login saat detail terbuka.
 *
 * PADDUPPA Marketplace v3.9
 * Pembaruan v3.9: jumlah stok barang per iklan (tidak memengaruhi biaya), jatah promo harga/gratis
 * ditampilkan ke penjual, perbaikan warna tombol/menu, ikon mata kata sandi, Lupa kata sandi lebih terlihat.
 *
 * PADDUPPA Marketplace v3.8
 * Pembaruan v3.8:
 * - Kecepatan: data publik di-cache server, bukti bayar/foto dihapus paralel, tulisan sheet dikurangi.
 * - Pembaruan otomatis: nomor versi data (getDataVersion) dicek ringan oleh browser; ada perubahan -> daftar diperbarui.
 * - Promo harga iklan (harga per iklan sementara) + potongan grosir bertingkat (diatur admin).
 * - Hapus iklan oleh penjual = langsung terhapus permanen (baris + foto di Drive).
 * - Login hanya berlaku 24 jam.
 *
 * PADDUPPA Marketplace v3.7
 * Pembaruan v3.7:
 * 1. Perbaikan verifikasi barang: data baru disimpan sesuai urutan kolom sheet yang sebenarnya
 *    (sebelumnya kolom bergeser sehingga status tidak pernah PENDING_REVIEW). Baris lama diperbaiki otomatis.
 * 2. Verifikasi akun dihapus (akun langsung aktif). Ditambah Lupa Kata Sandi lewat WhatsApp / Email untuk semua akun.
 * 3. Admin dapat mengatur harga per iklan, masa tayang, kuota gratis, dan jadwal promo iklan gratis.
 *    Penjual melihat total biaya semua iklan yang belum dibayar, unggah satu bukti bayar, lalu admin verifikasi.
 */
const VER = "4.4";
const SHEETS = {
  PRODUCTS: "PRODUCTS",
  CATEGORIES: "CATEGORIES",
  LOCATIONS: "LOCATIONS",
  SETTINGS: "SETTINGS",
  ACTIVITY_LOG: "ACTIVITY_LOG",
  USERS: "USERS",
  SESSIONS: "SESSIONS",
  FAVORITES: "FAVORITES",
  REPORTS: "REPORTS",
  PROMOS: "PROMOS",
  INVOICES: "INVOICES",
  PASSWORD_RESETS: "PASSWORD_RESETS",
  WHOLESALE: "WHOLESALE",
  CONTACT_CODES: "CONTACT_CODES",
  RATINGS: "RATINGS"
};

const HEADERS = {
  PRODUCTS: [
    "product_id", "created_at", "published_at", "expires_at", "seller_name", "phone",
    "manage_code_hash", "title", "category", "description", "price", "condition",
    "district", "delivery_method", "photo_ids", "payment_type", "payment_status",
    "payment_proof_id", "status", "renewed_at", "cleanup_after", "photo_deleted_at",
    "availability", "listing_tier", "fee", "seller_id", "rejection_reason", "promo_id", "invoice_id", "stock",
    "renew_status", "renew_fee", "renew_requested_at"
  ],
  CATEGORIES: ["category", "active"],
  LOCATIONS: ["district", "active"],
  SETTINGS: ["key", "value"],
  ACTIVITY_LOG: ["timestamp", "actor", "action", "product_id", "details"],
  USERS: [
    "user_id", "created_at", "name", "phone", "password_salt", "password_hash",
    "role", "shop_name", "district", "status", "last_login", "rejection_reason", "email"
  ],
  SESSIONS: ["token_hash", "user_id", "created_at", "expires_at"],
  FAVORITES: ["user_id", "product_id", "created_at"],
  REPORTS: ["report_id", "created_at", "product_id", "product_title", "reporter_id", "reason", "status"],
  PROMOS: ["promo_id", "name", "start_date", "end_date", "active", "max_free_per_user", "created_at", "type", "promo_price"],
  WHOLESALE: ["tier_id", "min_ads", "discount_percent", "active", "created_at"],
  CONTACT_CODES: ["code", "created_at", "product_id", "product_title", "seller_id", "seller_name", "buyer_id", "rated", "note"],
  RATINGS: ["rating_id", "created_at", "code", "product_id", "product_title", "seller_id", "buyer_id", "buyer_name", "stars", "comment", "updated_at"],
  INVOICES: [
    "invoice_id", "created_at", "seller_id", "product_ids", "item_count", "total", "status",
    "payment_proof_id", "uploaded_at", "rejection_reason", "verified_at", "verified_by",
    "subtotal", "discount_percent", "discount_amount"
  ],
  PASSWORD_RESETS: ["reset_id", "user_id", "phone", "channel", "code_hash", "status", "created_at", "expires_at", "attempts"]
};

const DEFAULT_SETTINGS = [
  ["ADMIN_WHATSAPP", "628xxxxxxxxxx"],
  ["PAYMENT_INFO", "Transfer sesuai total tagihan ke rekening / QRIS yang tertera, lalu unggah bukti bayar di menu Toko saya."],
  ["FREE_SLOT_LIMIT", "1"],
  ["LISTING_DAYS", "30"],
  ["POST_FEE", "1000"],
  ["WA_GATEWAY_TOKEN", ""],
  ["AUTO_REFRESH_SECONDS", "45"],
  ["PWA_URL", ""],
  ["RENEW_FEE", ""],
  ["RENEW_DAYS", ""]
];
const SESSION_HOURS = 24;

/* ---------- Web App ---------- */
function doGet() {
  return HtmlService.createTemplateFromFile("Index").evaluate()
    .setTitle("PADDUPPA — Semua Kebutuhan, Satu Aplikasi")
    .addMetaTag("viewport", "width=device-width, initial-scale=1")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL); // izinkan ditanam di bingkai (pembungkus PWA)
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/* ---------- Setup ---------- */
function ensureSetup_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error("Script belum terikat ke Google Sheets PADDUPPA. Buka Apps Script lewat Extensions di Google Sheets.");
  Object.keys(HEADERS).forEach(function(key) {
    let sh = ss.getSheetByName(SHEETS[key]);
    if (!sh) sh = ss.insertSheet(SHEETS[key]);
    const want = HEADERS[key];
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, want.length).setValues([want]);
      sh.setFrozenRows(1);
    } else {
      const have = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
      want.forEach(function(h) {
        if (have.indexOf(h) < 0) sh.getRange(1, sh.getLastColumn() + 1).setValue(h);
      });
    }
    sh.getRange(1, 1, 1, sh.getLastColumn()).setBackground("#0C6A33").setFontColor("#FFFFFF").setFontWeight("bold");
  });

  [
    ["USERS", ["phone", "password_salt", "password_hash"]],
    ["PRODUCTS", ["phone", "manage_code_hash"]],
    ["SESSIONS", ["token_hash"]]
  ].forEach(function(x) {
    const sh = ss.getSheetByName(SHEETS[x[0]]);
    x[1].forEach(function(name) {
      const c = col_(sh, name);
      if (c) sh.getRange(2, c, Math.max(1, sh.getMaxRows() - 1), 1).setNumberFormat("@");
    });
  });

  seedIfEmpty_(ss.getSheetByName(SHEETS.CATEGORIES), [
    ["Fashion", true], ["Kuliner", true], ["Rumah Tangga", true], ["Elektronik", true], ["Pertanian", true], ["Lainnya", true]
  ]);
  seedIfEmpty_(ss.getSheetByName(SHEETS.LOCATIONS), [
    ["Lalabata", true], ["Marioriwawo", true], ["Liliriaja", true], ["Lilirilau", true], ["Marioriawa", true], ["Donri-Donri", true], ["Ganra", true], ["Citta", true]
  ]);

  const st = ss.getSheetByName(SHEETS.SETTINGS);
  const have = readObjects_(st).map(function(x) { return x.key; });
  DEFAULT_SETTINGS.forEach(function(r) { if (have.indexOf(r[0]) < 0) st.appendRow(r); });

  migrateV37_(ss);
  PropertiesService.getScriptProperties().setProperty("SETUP_VER", VER);
  return ss;
}

function ensureReady_() {
  if (PropertiesService.getScriptProperties().getProperty("SETUP_VER") !== VER) ensureSetup_();
}

function setupPadduppa() {
  ensureSetup_();
  const folder = getOrCreatePhotoFolder_();
  installDailyTrigger_();
  try {
    SpreadsheetApp.getUi().alert(
      "PADDUPPA v" + VER + " siap.\n\nFolder foto: " + folder.getName() +
      "\n\nFitur v3.7:\n1. Verifikasi barang diperbaiki (kolom lama dirapikan).\n2. Lupa kata sandi lewat WhatsApp/Email.\n3. Harga iklan & jadwal promo gratis diatur dari Panel Admin."
    );
  } catch (e) {
    Logger.log("Setup v" + VER + " selesai. Folder foto: " + folder.getName());
  }
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu("PADDUPPA Admin")
    .addItem("Buat / jadikan admin", "menuBuatAdmin")
    .addItem("Buat / jadikan staf admin (tanpa akses harga)", "menuBuatStaf")
    .addItem("Setujui iklan terpilih", "approveSelectedProduct")
    .addItem("Tandai laku & hapus (baris terpilih)", "markSelectedSold")
    .addItem("Jalankan pembersihan sekarang", "dailyMaintenance")
    .addItem("Perbaiki susunan kolom PRODUCTS", "repairProductsMenu")
    .addToUi();
}

// Menu Sheet: buat akun admin baru, atau jadikan akun yang sudah ada sebagai admin.
function menuBuatAdmin() { buatAkunPeran_("ADMIN"); }
function menuBuatStaf() { buatAkunPeran_("STAFF"); }

// Admin Utama = akses penuh. Staf Admin = semua kecuali harga, promo, gratis, grosir, perpanjangan.
function buatAkunPeran_(role) {
  const label = role === "STAFF" ? "staf admin" : "admin";
  const ui = SpreadsheetApp.getUi(); // hanya jalan dari Google Sheet, tidak dari halaman web
  ensureReady_();
  const p1 = ui.prompt("Buat / jadikan " + label, "Nomor WhatsApp " + label + " (contoh 08123456789):", ui.ButtonSet.OK_CANCEL);
  if (p1.getSelectedButton() !== ui.Button.OK) return;
  const phone = normalizePhone_(p1.getResponseText());
  if (!/^62\d{8,13}$/.test(phone)) { ui.alert("Nomor WhatsApp tidak valid."); return; }

  const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.USERS);
  const row = findRow_(sh, "phone", phone);
  const set = function(r, n, v) { sh.getRange(r, col_(sh, n)).setValue(v); };

  if (row) {
    const u = getRowObject_(sh, row);
    if (role === "STAFF" && String(u.role || "").toUpperCase() === "ADMIN") {
      const nAdmin = readObjects_(sh).filter(function(x) { return String(x.role || "").toUpperCase() === "ADMIN"; }).length;
      if (nAdmin < 2) { ui.alert("Ini satu-satunya Admin Utama, tidak bisa diturunkan menjadi staf."); return; }
    }
    const ok = ui.alert("Akun sudah ada", "Jadikan \"" + u.name + "\" (" + phone + ") sebagai " + role + "?", ui.ButtonSet.YES_NO);
    if (ok !== ui.Button.YES) return;
    set(row, "role", role);
    set(row, "status", "ACTIVE");
    set(row, "rejection_reason", "");
    log_("SHEET", "MAKE_" + role, u.user_id, "Peran " + role + " dari Sheets");
    ui.alert("Selesai. " + u.name + " sekarang " + label + ". Masuk lewat tombol Admin di aplikasi dengan kata sandi akun ini.");
    return;
  }

  const p2 = ui.prompt("Nama admin", "Nama lengkap admin:", ui.ButtonSet.OK_CANCEL);
  if (p2.getSelectedButton() !== ui.Button.OK) return;
  const name = String(p2.getResponseText() || "").trim();
  if (name.length < 2 || name.length > 60) { ui.alert("Nama harus 2-60 karakter."); return; }
  const p3 = ui.prompt("Kata sandi admin", "Kata sandi (minimal 6 karakter):", ui.ButtonSet.OK_CANCEL);
  if (p3.getSelectedButton() !== ui.Button.OK) return;
  const pw = String(p3.getResponseText() || "");
  if (pw.length < 6) { ui.alert("Kata sandi minimal 6 karakter."); return; }

  const id = "USR-" + Utilities.getUuid().slice(0, 8).toUpperCase();
  const salt = Utilities.getUuid();
  const now = new Date();
  appendRow_(sh, HEADERS.USERS, {
    user_id: id, created_at: now, name: name, phone: phone,
    password_salt: salt, password_hash: hashPw_(salt, pw),
    role: role, shop_name: "", district: "",
    status: "ACTIVE", last_login: "", rejection_reason: "", email: ""
  });
  log_("SHEET", "CREATE_" + role, id, "Akun " + label + " dibuat dari Sheets");
  ui.alert(label.charAt(0).toUpperCase() + label.slice(1) + " dibuat.\n\nMasuk lewat tombol Admin di aplikasi dengan nomor " + phone + " dan kata sandi yang baru Anda isi.");
}

function approveSelectedProduct() {
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.PRODUCTS);
  const row = sh.getActiveRange().getRow();
  if (row < 2) return;
  const d = getRowObject_(sh, row);
  if (d.payment_type === "PAID" && d.payment_status !== "VERIFIED") {
    SpreadsheetApp.getUi().alert("Pembayaran belum diverifikasi. Ubah payment_status menjadi VERIFIED.");
    return;
  }
  approveRow_(sh, row);
  log_("ADMIN", "APPROVE", d.product_id, "Disetujui dari Sheets");
}

function markSelectedSold() {
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.PRODUCTS);
  const row = sh.getActiveRange().getRow();
  if (row < 2) return;
  const pid = getRowObject_(sh, row).product_id;
  deleteSoldProductRow_(sh, row);
  log_("ADMIN", "MARK_SOLD_DELETE", pid, "Ditandai laku & otomatis dihapus");
}

/* ---------- Akun ---------- */
function register(form) {
  form = form || {};
  const name = String(form.name || "").trim();
  const phone = normalizePhone_(form.phone);
  const pw = String(form.password || "");
  const shopName = String(form.shopName || "").trim().slice(0, 60);
  const email = String(form.email || "").trim().toLowerCase();
  if (name.length < 2 || name.length > 60) throw new Error("Nama harus 2–60 karakter.");
  if (!/^62\d{8,13}$/.test(phone)) throw new Error("Nomor WhatsApp tidak valid. Contoh: 08123456789.");
  if (pw.length < 6) throw new Error("Kata sandi minimal 6 karakter.");
  if (!email) throw new Error("Email wajib diisi untuk keperluan reset kata sandi.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error("Format email tidak valid.");
  ensureReady_();

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.USERS);
    const existingRow = findRow_(sh, "phone", phone);
    if (existingRow) {
      const ex = getRowObject_(sh, existingRow);
      if (String(ex.status).toUpperCase() === "REJECTED") {
        // Akun lama yang pernah ditolak: aktifkan kembali dengan data baru
        const salt = Utilities.getUuid();
        const set = function(n, v) { sh.getRange(existingRow, col_(sh, n)).setValue(v); };
        set("created_at", new Date());
        set("name", name);
        set("password_salt", salt);
        set("password_hash", hashPw_(salt, pw));
        set("shop_name", shopName);
        set("district", String(form.district || ""));
        set("email", email);
        set("status", "ACTIVE");
        set("rejection_reason", "");
        log_("PUBLIC", "RE_REGISTER", ex.user_id, "Daftar ulang");
        return startSession_(ex.user_id);
      }
      throw new Error("Nomor WhatsApp ini sudah terdaftar. Silakan masuk, atau pakai 'Lupa kata sandi'.");
    }

    const id = "USR-" + Utilities.getUuid().slice(0, 8).toUpperCase();
    const salt = Utilities.getUuid();
    const now = new Date();
    appendRow_(sh, HEADERS.USERS, {
      user_id: id, created_at: now, name: name, phone: phone,
      password_salt: salt, password_hash: hashPw_(salt, pw),
      role: "USER", shop_name: shopName, district: String(form.district || ""),
      status: "ACTIVE", last_login: now, rejection_reason: "", email: email
    });
    log_("PUBLIC", "REGISTER", id, "Akun baru");
    return startSession_(id);
  } finally {
    lock.releaseLock();
  }
}

function login(phoneRaw, password) {
  ensureReady_();
  const phone = normalizePhone_(phoneRaw);
  const cache = CacheService.getScriptCache();
  const key = "lf_" + phone;
  if (Number(cache.get(key) || 0) >= 5) throw new Error("Terlalu banyak percobaan. Coba lagi dalam 10 menit.");

  const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.USERS);
  const row = phone ? findRow_(sh, "phone", phone) : 0;
  const u = row ? getRowObject_(sh, row) : null;

  if (!u || hashPw_(String(u.password_salt), String(password || "")) !== String(u.password_hash)) {
    cache.put(key, String(Number(cache.get(key) || 0) + 1), 600);
    throw new Error("Nomor WhatsApp atau kata sandi salah. Lupa kata sandi? Gunakan tombol 'Lupa kata sandi'.");
  }

  let st = String(u.status || "ACTIVE").toUpperCase();
  if (st === "PENDING_VERIFICATION" || st === "REJECTED") {
    sh.getRange(row, col_(sh, "status")).setValue("ACTIVE");
    st = "ACTIVE";
  }
  if (st !== "ACTIVE") {
    const reason = String(u.rejection_reason || "").trim();
    throw new Error("Akun Anda sedang dibekukan (SUSPENDED)." + (reason ? " Catatan Admin: " + reason : " Hubungi admin PADDUPPA."));
  }

  cache.remove(key);
  sh.getRange(row, col_(sh, "last_login")).setValue(new Date());
  return startSession_(u.user_id);
}

// Login khusus admin: hanya akun berperan ADMIN yang diterima.
function adminLogin(phoneRaw, password) {
  const r = login(phoneRaw, password);
  const role = r && r.me ? String(r.me.role || "").toUpperCase() : "";
  if (role !== "ADMIN" && role !== "STAFF") {
    if (r && r.token) logout(r.token);
    throw new Error("Akun ini bukan admin. Gunakan tombol Masuk biasa.");
  }
  return r;
}

function logout(token) {
  try {
    const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.SESSIONS);
    const row = findRow_(sh, "token_hash", hash_(token));
    if (row) sh.deleteRow(row);
  } catch (e) {}
  return { success: true };
}

function updateProfile_impl_(token, f) {
  const u = auth_(token);
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.USERS);
  const row = findRow_(sh, "user_id", u.user_id);
  const name = String(f.name || "").trim();
  if (name.length < 2 || name.length > 60) throw new Error("Nama harus 2–60 karakter.");
  const email = String(f.email || "").trim().toLowerCase();
  if (!email) throw new Error("Email wajib diisi untuk keperluan reset kata sandi.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error("Format email tidak valid.");
  const oldEmail = String(u.email || "").trim().toLowerCase();
  if (email !== oldEmail && hashPw_(String(u.password_salt), String(f.currentPassword || "")) !== String(u.password_hash)) {
    throw new Error("Untuk mengisi atau mengganti email, isi kata sandi Anda saat ini dengan benar.");
  }
  sh.getRange(row, col_(sh, "name")).setValue(name);
  sh.getRange(row, col_(sh, "shop_name")).setValue(String(f.shopName || "").trim().slice(0, 60));
  sh.getRange(row, col_(sh, "district")).setValue(String(f.district || ""));
  sh.getRange(row, col_(sh, "email")).setValue(email);
  if (email !== oldEmail) log_("USER:" + u.user_id, "CHANGE_EMAIL", u.user_id, "Email profil diubah");
  return { message: "Profil disimpan.", me: meObj_(getRowObject_(sh, row)) };
}

function changePassword(token, oldPw, newPw) {
  const u = auth_(token);
  if (String(newPw || "").length < 6) throw new Error("Kata sandi baru minimal 6 karakter.");
  if (hashPw_(String(u.password_salt), String(oldPw || "")) !== String(u.password_hash)) {
    throw new Error("Kata sandi lama salah.");
  }
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.USERS);
  const row = findRow_(sh, "user_id", u.user_id);
  const salt = Utilities.getUuid();
  sh.getRange(row, col_(sh, "password_salt")).setValue(salt);
  sh.getRange(row, col_(sh, "password_hash")).setValue(hashPw_(salt, String(newPw)));
  return { message: "Kata sandi diganti." };
}

function startSession_(userId) {
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "");
  const now = new Date();
  appendRow_(SpreadsheetApp.getActive().getSheetByName(SHEETS.SESSIONS), HEADERS.SESSIONS, {
    token_hash: hash_(token), user_id: userId, created_at: now, expires_at: new Date(now.getTime() + SESSION_HOURS * 3600000)
  });
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.USERS);
  return {
    token: token,
    expiresAt: new Date(now.getTime() + SESSION_HOURS * 3600000).toISOString(),
    me: meObj_(getRowObject_(sh, findRow_(sh, "user_id", userId)))
  };
}

function sessionInfo_(token) {
  if (!token) return null;
  const ss = SpreadsheetApp.getActive();
  const ssh = ss.getSheetByName(SHEETS.SESSIONS);
  const r = findRow_(ssh, "token_hash", hash_(token));
  if (!r) return null;
  const s = getRowObject_(ssh, r);
  // Login maksimal 24 jam sejak dibuat (berlaku juga untuk sesi lama berumur 30 hari)
  const exp = new Date(Math.min(new Date(s.expires_at).getTime(), new Date(s.created_at).getTime() + SESSION_HOURS * 3600000));
  if (exp < new Date()) {
    try { ssh.deleteRow(r); } catch (e) {}
    return null;
  }
  const ush = ss.getSheetByName(SHEETS.USERS);
  const ur = findRow_(ush, "user_id", s.user_id);
  if (!ur) return null;
  const u = getRowObject_(ush, ur);
  return String(u.status).toUpperCase() === "ACTIVE" ? { user: u, expires: exp } : null;
}

function session_(token) {
  const i = sessionInfo_(token);
  return i ? i.user : null;
}

function auth_(token) {
  const u = session_(token);
  if (!u) throw new Error("SESSION_EXPIRED: Sesi berakhir, silakan masuk lagi.");
  return u;
}

function meObj_(u) {
  return {
    id: u.user_id, name: u.name, phone: String(u.phone), role: String(u.role || "USER").toUpperCase(),
    shopName: u.shop_name || "", district: u.district || "", email: u.email || "", since: iso_(u.created_at)
  };
}

function hashPw_(salt, pw) {
  let h = salt + "|" + pw;
  for (let i = 0; i < 400; i++) h = hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + salt));
  return h;
}

/* ---------- Cache & versi data ---------- */
const CACHE_CHUNK = 30000;

function cachePutBig_(key, obj, ttl) {
  try {
    const str = JSON.stringify(obj);
    const map = {};
    let n = 0;
    for (let i = 0; i < str.length; i += CACHE_CHUNK) map[key + "_" + (n++)] = str.slice(i, i + CACHE_CHUNK);
    map[key + "_meta"] = String(n);
    CacheService.getScriptCache().putAll(map, ttl);
  } catch (e) {}
}

function cacheGetBig_(key) {
  try {
    const c = CacheService.getScriptCache();
    const n = Number(c.get(key + "_meta") || 0);
    if (!n) return null;
    const keys = [];
    for (let i = 0; i < n; i++) keys.push(key + "_" + i);
    const got = c.getAll(keys);
    let str = "";
    for (let i = 0; i < n; i++) {
      if (got[key + "_" + i] === undefined) return null;
      str += got[key + "_" + i];
    }
    return JSON.parse(str);
  } catch (e) { return null; }
}

function dataVersion_() {
  const c = CacheService.getScriptCache();
  let v = c.get("DV");
  if (!v) { v = Date.now() + "-" + Utilities.getUuid().slice(0, 4); c.put("DV", v, 21600); }
  return v;
}

// Dipanggil setelah setiap perubahan data: buang cache publik & naikkan nomor versi.
function touch_() {
  try {
    SpreadsheetApp.flush();
    const c = CacheService.getScriptCache();
    c.remove("pub_meta");
    c.put("DV", Date.now() + "-" + Utilities.getUuid().slice(0, 4), 21600);
  } catch (e) {}
}

function withTouch_(fn, args) {
  const r = fn.apply(null, args);
  touch_();
  return r;
}

// Dipanggil browser secara berkala; sangat ringan (hanya membaca cache).
function getDataVersion() { return dataVersion_(); }

/* ---------- Data Publik ---------- */
function publicData_() {
  const hit = cacheGetBig_("pub");
  if (hit) return hit;
  const ss = SpreadsheetApp.getActive();
  const settings = settings_();
  const rank = { PRIORITAS: 0, UNGGULAN: 1, REGULER: 2 };
  const users = {};
  readObjects_(ss.getSheetByName(SHEETS.USERS)).forEach(function(u) { users[u.user_id] = u; });

  const rByProd = {}, rBySeller = {};
  readObjects_(ss.getSheetByName(SHEETS.RATINGS)).forEach(function(r) {
    const n = Number(r.stars) || 0;
    if (!n) return;
    [[rByProd, r.product_id], [rBySeller, r.seller_id]].forEach(function(x) {
      const o = x[0][x[1]] || (x[0][x[1]] = { sum: 0, n: 0 });
      o.sum += n; o.n++;
      if (x[0] === rBySeller) { o.prods = o.prods || {}; o.prods[r.product_id] = 1; }
    });
  });
  const agg = function(o) { return o ? { avg: Math.round(o.sum / o.n * 10) / 10, count: o.n, products: o.prods ? Object.keys(o.prods).length : 0 } : { avg: 0, count: 0, products: 0 }; };

  const now = new Date();
  const products = readObjects_(ss.getSheetByName(SHEETS.PRODUCTS))
    .filter(function(p) {
      const seller = users[p.seller_id];
      const sellerOk = !seller || String(seller.status).toUpperCase() === "ACTIVE";
      const notSold = String(p.availability || "Tersedia") !== "Laku" && p.status !== "SOLD";
      const notExpired = p.expires_at && new Date(p.expires_at) > now;
      return sellerOk && p.status === "ACTIVE" && notSold && notExpired;
    })
    .map(function(p) {
      const s = users[p.seller_id];
      return {
        id: p.product_id,
        title: p.title,
        category: p.category,
        description: p.description,
        phone: normalizePhone_(p.phone),
        sellerId: p.seller_id,
        price: Number(p.price || 0),
        stock: num_(p.stock, 1),
        condition: p.condition,
        district: p.district,
        delivery: p.delivery_method || "COD / Ketemuan",
        availability: p.availability || "Tersedia",
        tier: p.listing_tier || "REGULER",
        seller: s ? (s.shop_name || s.name) : p.seller_name,
        sellerSince: s ? iso_(s.created_at) : "",
        sellerDistrict: s ? String(s.district || "") : "",
        rating: agg(rByProd[p.product_id]),
        sellerRating: agg(rBySeller[p.seller_id]),
        photos: String(p.photo_ids || "").split(",").filter(Boolean).map(function(id) {
          return "https://drive.google.com/thumbnail?id=" + encodeURIComponent(id) + "&sz=w800";
        }),
        publishedAt: iso_(p.published_at),
        expiresAt: iso_(p.expires_at)
      };
    })
    .reverse()
    .sort(function(a, b) {
      return (rank[a.tier] !== undefined ? rank[a.tier] : 2) - (rank[b.tier] !== undefined ? rank[b.tier] : 2);
    });

  const adsBy = {};
  products.forEach(function(p) { adsBy[p.sellerId] = (adsBy[p.sellerId] || 0) + 1; });
  products.forEach(function(p) { p.sellerAds = adsBy[p.sellerId]; });

  const on = function(v) { return String(v).toLowerCase() === "true"; };
  const d = {
    products: products,
    categories: readObjects_(ss.getSheetByName(SHEETS.CATEGORIES)).filter(function(x) { return on(x.active); }).map(function(x) { return x.category; }),
    locations: readObjects_(ss.getSheetByName(SHEETS.LOCATIONS)).filter(function(x) { return on(x.active); }).map(function(x) { return x.district; }),
    promo: publicPromo_(),
    waAuto: !!String(settings.WA_GATEWAY_TOKEN || "").trim(),
    renewFee: renewFee_(settings),
    renewDays: renewDays_(settings),
    renewWindow: RENEW_WINDOW_DAYS,
    wholesale: activeTiers_().map(function(t) { return { minAds: t.minAds, percent: t.percent }; }),
    freeSlotLimit: num_(settings.FREE_SLOT_LIMIT, 1),
    fees: { post: num_(settings.POST_FEE, 1000) },
    listingDays: num_(settings.LISTING_DAYS, 30),
    adminWhatsapp: String(settings.ADMIN_WHATSAPP || "").replace(/\D/g, ""),
    paymentInfo: settings.PAYMENT_INFO || "",
    autoRefreshSeconds: Math.max(0, num_(settings.AUTO_REFRESH_SECONDS, 45)),
    appUrl: String(settings.PWA_URL || "").trim() || ScriptApp.getService().getUrl()
  };
  cachePutBig_("pub", d, 120);
  return d;
}

function getAppData(token) {
  ensureReady_();
  const pub = publicData_();
  const sess = sessionInfo_(token);
  const me = sess ? sess.user : null;
  const nowIso = new Date().toISOString();

  const products = pub.products
    .filter(function(p) { return !p.expiresAt || p.expiresAt > nowIso; })
    .map(function(p) {
      const o = {};
      Object.keys(p).forEach(function(k) { o[k] = p[k]; });
      o.mine = !!(me && p.sellerId === me.user_id);
      if (!me) o.phone = "";
      delete o.sellerId;
      return o;
    });

  let favorites = [];
  if (me) {
    favorites = readObjects_(SpreadsheetApp.getActive().getSheetByName(SHEETS.FAVORITES))
      .filter(function(f) { return f.user_id === me.user_id; })
      .map(function(f) { return f.product_id; });
  }

  return {
    ver: VER,
    dataVersion: dataVersion_(),
    products: products,
    favorites: favorites,
    me: me ? meObj_(me) : null,
    sessionExpiresAt: sess ? sess.expires.toISOString() : "",
    categories: pub.categories,
    locations: pub.locations,
    promo: pub.promo,
    wholesale: pub.wholesale,
    waAuto: pub.waAuto,
    renewFee: pub.renewFee,
    renewDays: pub.renewDays,
    renewWindow: pub.renewWindow,
    freeSlotLimit: pub.freeSlotLimit,
    fees: pub.fees,
    listingDays: pub.listingDays,
    adminWhatsapp: pub.adminWhatsapp,
    paymentInfo: pub.paymentInfo,
    autoRefreshSeconds: pub.autoRefreshSeconds,
    appUrl: pub.appUrl
  };
}

/* ---------- Jual & Kelola Iklan ---------- */
function submitListing_impl_(token, form) {
  const u = auth_(token);
  form = form || {};
  validateListing_(form);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActive();
    const sh = ss.getSheetByName(SHEETS.PRODUCTS);
    const st = settings_();
    const freeLimit = Math.max(0, num_(st.FREE_SLOT_LIMIT, 1));
    const listingDays = num_(st.LISTING_DAYS, 30);
    const baseFee = Math.max(0, num_(st.POST_FEE, 1000));
    const actor = "USER:" + u.user_id;

    const myLogs = readObjects_(ss.getSheetByName(SHEETS.ACTIVITY_LOG)).filter(function(l) {
      return l.actor === actor && l.action === "SUBMIT";
    });
    const countLogs = function(prefix) {
      return myLogs.filter(function(l) { return String(l.details || "").indexOf(prefix) === 0; }).length;
    };
    const promos = allPromos_();

    // 1) promo iklan gratis (jika masih ada kuota per penjual)
    const promo = promos.filter(function(p) {
      return p.type === "FREE" && p.running && (p.maxFreePerUser === 0 || countLogs("Gratis-PROMO:" + p.id) < p.maxFreePerUser);
    })[0];
    // 2) kuota gratis per akun
    const slotFree = !promo && countLogs("Gratis-SLOT") < freeLimit;
    // 3) promo harga: pakai harga promo terendah yang masih berlaku
    const pricePromo = promos.filter(function(p) {
      return p.type === "PRICE" && p.running && p.promoPrice < baseFee &&
        (p.maxFreePerUser === 0 || countLogs("Promo-HARGA:" + p.id) < p.maxFreePerUser);
    }).sort(function(a, b) { return a.promoPrice - b.promoPrice; })[0];
    const unitFee = pricePromo ? pricePromo.promoPrice : baseFee;

    const isFree = !!promo || slotFree || unitFee === 0;
    const fee = isFree ? 0 : unitFee;
    const id = "PSR-" + Utilities.getUuid().slice(0, 8).toUpperCase();
    const photoIds = savePhotos_(form.photos || [], id);

    appendRow_(sh, HEADERS.PRODUCTS, {
      product_id: id,
      created_at: new Date(),
      seller_name: u.shop_name || u.name,
      phone: normalizePhone_(u.phone),
      title: String(form.title).trim(),
      category: String(form.category),
      description: String(form.description).trim(),
      price: Number(form.price),
      condition: String(form.condition),
      district: String(form.district),
      delivery_method: String(form.delivery || "COD / Ketemuan"),
      photo_ids: photoIds.join(","),
      payment_type: isFree ? "FREE" : "PAID",
      payment_status: isFree ? "NOT_REQUIRED" : "UNVERIFIED",
      payment_proof_id: "",
      status: isFree ? "PENDING_REVIEW" : "PENDING_PAYMENT",
      availability: "Tersedia",
      listing_tier: "REGULER",
      fee: fee,
      seller_id: u.user_id,
      rejection_reason: "",
      promo_id: promo ? promo.id : (pricePromo && !isFree ? pricePromo.id : ""),
      invoice_id: "",
      stock: normStock_(form.stock)
    });

    log_(actor, "SUBMIT", id,
      promo ? "Gratis-PROMO:" + promo.id + " (" + promo.name + ")"
      : slotFree ? "Gratis-SLOT"
      : isFree ? "Gratis (harga Rp0)"
      : (pricePromo ? "Promo-HARGA:" + pricePromo.id + " " : "") + "Berbayar Rp" + fee + " / " + listingDays + " hari");

    const billing = unpaidSummary_(u.user_id);
    return {
      success: true,
      productId: id,
      fee: fee,
      unitFee: unitFee,
      baseFee: baseFee,
      pricePromo: pricePromo && !isFree ? pricePromo.name : "",
      listingDays: listingDays,
      paymentType: isFree ? "FREE" : "PAID",
      freeReason: promo ? "Promo: " + promo.name : (slotFree ? "Kuota iklan gratis" : ""),
      billing: billing,
      paymentInfo: st.PAYMENT_INFO || "",
      adminWhatsapp: String(st.ADMIN_WHATSAPP || "").replace(/\D/g, ""),
      message: isFree
        ? "Iklan terkirim (gratis" + (promo ? " — " + promo.name : "") + ") dan menunggu verifikasi admin."
        : "Iklan diterima (" + listingDays + " hari). Biaya iklan ini Rp" + fee.toLocaleString("id-ID") + (pricePromo ? " (harga promo)" : "") + "."
    };
  } finally {
    lock.releaseLock();
  }
}

function editListing_impl_(token, productId, form) {
  const u = auth_(token);
  if (!form) throw new Error("Data perubahan kosong.");
  const title = String(form.title || "").trim();
  const category = String(form.category || "").trim();
  const condition = String(form.condition || "").trim();
  const district = String(form.district || "").trim();
  const delivery = String(form.delivery || "COD / Ketemuan").trim();
  const description = String(form.description || "").trim();
  const price = Number(form.price);
  const stock = normStock_(form.stock);

  if (!title || !category || !condition || !district || !description) {
    throw new Error("Mohon lengkapi semua kolom wajib.");
  }
  if (!Number.isFinite(price) || price < 0) throw new Error("Harga tidak valid.");
  if (title.length > 90 || description.length > 1500) {
    throw new Error("Judul atau deskripsi terlalu panjang.");
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.PRODUCTS);
    const row = findProductRow_(sh, productId);
    if (!row) throw new Error("Iklan tidak ditemukan.");
    const p = getRowObject_(sh, row);
    if (p.seller_id !== u.user_id) throw new Error("Ini bukan iklan Anda.");
    if (["SOLD", "REMOVED"].indexOf(p.status) >= 0) {
      throw new Error("Iklan yang sudah laku atau dihapus tidak dapat diedit.");
    }

    const set = function(colName, val) { sh.getRange(row, col_(sh, colName)).setValue(val); };
    set("title", title);
    set("category", category);
    set("price", price);
    set("condition", condition);
    set("district", district);
    set("delivery_method", delivery);
    set("description", description);
    set("stock", stock);

    // Jika sebelumnya ditolak, ajukan ulang ke antrean verifikasi admin setelah diperbaiki
    if (p.status === "REJECTED") {
      const nextStatus = (p.payment_type === "PAID" && p.payment_status !== "VERIFIED")
        ? "PENDING_PAYMENT"
        : "PENDING_REVIEW";
      set("status", nextStatus);
      set("rejection_reason", "");
      sh.getRange(row, col_(sh, "cleanup_after")).clearContent();
      log_("USER:" + u.user_id, "RESUBMIT", productId, "Ajukan ulang setelah perbaikan");
      return { message: "Perubahan disimpan dan iklan diajukan ulang untuk verifikasi admin." };
    }

    log_("USER:" + u.user_id, "EDIT", productId, "Perbarui detail iklan");
    return { message: "Perubahan iklan berhasil disimpan." };
  } finally {
    lock.releaseLock();
  }
}

function getMyQuota(token) {
  const u = auth_(token);
  const actor = "USER:" + u.user_id;
  const logs = readObjects_(SpreadsheetApp.getActive().getSheetByName(SHEETS.ACTIVITY_LOG)).filter(function(l) {
    return l.actor === actor && (l.action === "SUBMIT" || l.action === "RENEW");
  });
  const cnt = function(prefix) {
    return logs.filter(function(l) { return String(l.details || "").indexOf(prefix) === 0; }).length;
  };
  return {
    slotUsed: cnt("Gratis-SLOT"),
    promos: allPromos_().filter(function(p) { return p.running; }).map(function(p) {
      return { id: p.id, type: p.type, max: p.maxFreePerUser, used: cnt((p.type === "PRICE" ? "Promo-HARGA:" : (p.type === "RENEWFREE" ? "Perpanjang-GRATIS:" : "Gratis-PROMO:")) + p.id) };
    })
  };
}

function getMyListings(token) {
  const u = auth_(token);
  return readObjects_(SpreadsheetApp.getActive().getSheetByName(SHEETS.PRODUCTS))
    .filter(function(p) { return p.seller_id === u.user_id && p.status !== "REMOVED" && p.status !== "SOLD"; })
    .reverse()
    .map(listingView_);
}

function listingView_(p) {
  return {
    id: p.product_id,
    title: p.title,
    price: Number(p.price || 0),
    category: p.category,
    condition: p.condition || "Bekas - baik",
    district: p.district,
    delivery: p.delivery_method || "COD / Ketemuan",
    description: p.description || "",
    status: p.status,
    availability: p.availability || "Tersedia",
    tier: p.listing_tier || "REGULER",
    fee: Number(p.fee || 0),
    stock: num_(p.stock, 1),
    renewStatus: String(p.renew_status || ""),
    renewFee: Number(p.renew_fee || 0),
    paymentType: p.payment_type || "FREE",
    paymentStatus: p.payment_status || "NOT_REQUIRED",
    paymentProof: p.payment_proof_id ? "https://drive.google.com/thumbnail?id=" + encodeURIComponent(p.payment_proof_id) + "&sz=w800" : "",
    rejectionReason: String(p.rejection_reason || ""),
    sellerName: p.seller_name,
    phone: String(p.phone || ""),
    expiresAt: iso_(p.expires_at),
    createdAt: iso_(p.created_at),
    photo: String(p.photo_ids || "").split(",").filter(Boolean).map(function(id) {
      return "https://drive.google.com/thumbnail?id=" + encodeURIComponent(id) + "&sz=w400";
    })[0] || ""
  };
}

function sellerAction_impl_(token, productId, action, value) {
  const u = auth_(token);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.PRODUCTS);
    const row = findProductRow_(sh, productId);
    if (!row) throw new Error("Iklan tidak ditemukan atau sudah terhapus.");
    const p = getRowObject_(sh, row);
    if (p.seller_id !== u.user_id) throw new Error("Ini bukan iklan Anda.");

    const done = ["SOLD", "REMOVED"].indexOf(p.status) >= 0;
    const set = function(n, v) { sh.getRange(row, col_(sh, n)).setValue(v); };

    if (action === "available" || action === "negotiating") {
      if (done || p.status === "EXPIRED" || p.status === "REJECTED") throw new Error("Status iklan ini tidak dapat diubah.");
      set("availability", action === "available" ? "Tersedia" : "Dalam negosiasi");
      return { message: "Status ketersediaan diubah." };
    }
    if (action === "price") {
      const n = Number(value);
      if (done || !Number.isFinite(n) || n < 0) throw new Error("Harga tidak valid.");
      set("price", n);
      return { message: "Harga diperbarui." };
    }
    if (action === "stock") {
      if (done) throw new Error("Iklan ini sudah selesai.");
      const n = Number(value);
      if (!Number.isFinite(n) || n < 0 || n > 9999 || Math.floor(n) !== n) throw new Error("Stok harus bilangan bulat 0–9999.");
      if (n === 0) {
        if (payLocked_(p)) throw new Error("Iklan ini sedang dalam verifikasi pembayaran. Tunggu admin memprosesnya.");
        deleteSoldProductRow_(sh, row);
        log_("USER:" + u.user_id, "STOCK_ZERO_DELETE", productId, "Stok habis -> iklan dihapus");
        return { message: "Stok habis, iklan beserta fotonya dihapus." };
      }
      set("stock", n);
      return { message: "Stok diperbarui menjadi " + n + "." };
    }
    if (action === "sold1") {
      if (done) throw new Error("Iklan ini sudah selesai.");
      const cur = num_(p.stock, 1);
      if (cur <= 1) {
        if (payLocked_(p)) throw new Error("Iklan ini sedang dalam verifikasi pembayaran. Tunggu admin memprosesnya.");
        deleteSoldProductRow_(sh, row);
        log_("USER:" + u.user_id, "SOLD_AUTO_DELETE", productId, "Stok terakhir terjual -> otomatis dihapus");
        return { message: "Stok terakhir terjual, iklan otomatis dihapus." };
      }
      set("stock", cur - 1);
      return { message: "Terjual 1. Sisa stok: " + (cur - 1) + "." };
    }
    if (action === "renew") {
      if (["ACTIVE", "EXPIRED"].indexOf(p.status) < 0 || !p.published_at) throw new Error("Iklan ini belum bisa diperpanjang.");
      if (p.photo_deleted_at || !p.photo_ids) throw new Error("Foto sudah dihapus. Silakan buat iklan baru.");
      if (String(p.renew_status || "") === "UNPAID") throw new Error("Perpanjangan sudah diajukan. Selesaikan pembayaran di kotak Tagihan iklan.");
      if (String(p.renew_status || "") === "PROOF") throw new Error("Bukti bayar perpanjangan sedang diverifikasi admin.");
      const exp = p.expires_at ? new Date(p.expires_at) : null;
      const left = exp ? (exp.getTime() - Date.now()) / 86400000 : 0;
      if (p.status === "ACTIVE" && left > RENEW_WINDOW_DAYS) {
        throw new Error("Perpanjangan dibuka saat sisa masa tayang " + RENEW_WINDOW_DAYS + " hari atau kurang (sisa " + Math.ceil(left) + " hari).");
      }
      const st = settings_();
      const days = renewDays_(st), fee = renewFee_(st);
      const actor = "USER:" + u.user_id;
      const rlogs = readObjects_(SpreadsheetApp.getActive().getSheetByName(SHEETS.ACTIVITY_LOG)).filter(function(l) {
        return l.actor === actor && l.action === "RENEW";
      });
      const promo = allPromos_().filter(function(pr) {
        if (pr.type !== "RENEWFREE" || !pr.running) return false;
        if (pr.maxFreePerUser === 0) return true;
        const used = rlogs.filter(function(l) { return String(l.details || "").indexOf("Perpanjang-GRATIS:" + pr.id) === 0; }).length;
        return used < pr.maxFreePerUser;
      })[0];
      if (promo || fee === 0) {
        applyRenewal_(sh, row, days);
        log_(actor, "RENEW", productId, promo ? "Perpanjang-GRATIS:" + promo.id + " (" + promo.name + ")" : "Perpanjang-GRATIS:HARGA0");
        return { message: "Iklan diperpanjang " + days + " hari (gratis" + (promo ? " - " + promo.name : "") + ")." };
      }
      set("renew_status", "UNPAID");
      set("renew_fee", fee);
      set("renew_requested_at", new Date());
      log_(actor, "RENEW_REQUEST", productId, "Perpanjang berbayar Rp" + fee);
      const bill = unpaidSummary_(u.user_id);
      return {
        needsPayment: true, billing: bill,
        message: "Perpanjangan diajukan: biaya Rp" + fee.toLocaleString("id-ID") + " masuk Tagihan iklan (total tagihan Rp" + bill.total.toLocaleString("id-ID") + "). Bayar dan unggah bukti agar iklan diperpanjang " + days + " hari."
      };
    }
    if (action === "renew_cancel") {
      if (String(p.renew_status || "") !== "UNPAID") throw new Error("Tidak ada permintaan perpanjangan yang dapat dibatalkan.");
      set("renew_status", "");
      set("renew_fee", "");
      set("renew_requested_at", "");
      log_("USER:" + u.user_id, "RENEW_CANCEL", productId, "Dibatalkan penjual");
      return { message: "Permintaan perpanjangan dibatalkan." };
    }
    const payLocked = payLocked_(p);
    if (action === "sold") {
      if (done) throw new Error("Iklan sudah terjual/dihapus.");
      if (payLocked) throw new Error("Iklan ini sedang dalam verifikasi pembayaran. Tunggu admin memprosesnya.");
      deleteSoldProductRow_(sh, row);
      log_("USER:" + u.user_id, "SOLD_AUTO_DELETE", productId, "Stok terjual -> otomatis dihapus");
      return { message: "Barang ditandai terjual dan postingan otomatis dihapus." };
    }
    if (action === "remove") {
      if (payLocked) throw new Error("Iklan ini sedang dalam verifikasi pembayaran. Tunggu admin memprosesnya.");
      // Hapus permanen: baris di sheet + semua foto di Drive
      deleteSoldProductRow_(sh, row);
      log_("USER:" + u.user_id, "REMOVE_DELETE", productId, "Dihapus penjual (baris & foto dihapus permanen)");
      return { message: "Iklan beserta fotonya sudah dihapus permanen." };
    }
    throw new Error("Aksi tidak dikenal.");
  } finally {
    lock.releaseLock();
  }
}

function deleteSoldProductRow_(sh, row) {
  const p = getRowObject_(sh, row);
  cleanupProductMedia_(p);
  sh.deleteRow(row);
}

function deleteDriveFiles_(ids) {
  ids = (ids || []).map(function(x) { return String(x || "").trim(); }).filter(Boolean);
  if (!ids.length) return;
  const token = ScriptApp.getOAuthToken();
  const reqs = ids.map(function(id) {
    return {
      url: "https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(id),
      method: "delete", headers: { Authorization: "Bearer " + token }, muteHttpExceptions: true
    };
  });
  try {
    UrlFetchApp.fetchAll(reqs); // paralel: jauh lebih cepat dibanding satu per satu
  } catch (e) {
    ids.forEach(function(id) { try { permanentlyDeleteDriveFile_(id); } catch (e2) {} });
  }
}

function cleanupProductMedia_(p) {
  if (!p) return;
  const ids = String(p.photo_ids || "").split(",");
  // Bukti bayar milik tagihan (invoice) dihapus oleh pembersihan tagihan, bukan saat iklan dihapus.
  if (p.payment_proof_id && !p.invoice_id) ids.push(p.payment_proof_id);
  deleteDriveFiles_(ids);
}

function toggleFavorite(token, productId) {
  const u = auth_(token);
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.FAVORITES);
  const hit = readObjectsWithRows_(sh).filter(function(x) {
    return x.data.user_id === u.user_id && x.data.product_id === productId;
  })[0];
  if (hit) sh.deleteRow(hit.row);
  else appendRow_(sh, HEADERS.FAVORITES, { user_id: u.user_id, product_id: productId, created_at: new Date() });
  return {
    favorites: readObjects_(sh).filter(function(f) { return f.user_id === u.user_id; }).map(function(f) { return f.product_id; })
  };
}

function reportListing(token, productId, reason) {
  const u = auth_(token);
  const cleanReason = String(reason || "").trim().slice(0, 300);
  if (cleanReason.length < 5) throw new Error("Tuliskan alasan laporan minimal 5 karakter.");

  const ss = SpreadsheetApp.getActive();
  const psh = ss.getSheetByName(SHEETS.PRODUCTS);
  const row = findProductRow_(psh, productId);
  if (!row) throw new Error("Iklan tidak ditemukan.");
  const p = getRowObject_(psh, row);
  if (p.seller_id === u.user_id) throw new Error("Tidak dapat melaporkan iklan sendiri.");

  const rsh = ss.getSheetByName(SHEETS.REPORTS);
  const rid = "RPT-" + Utilities.getUuid().slice(0, 8).toUpperCase();
  appendRow_(rsh, HEADERS.REPORTS, {
    report_id: rid,
    created_at: new Date(),
    product_id: productId,
    product_title: p.title,
    reporter_id: u.user_id,
    reason: cleanReason,
    status: "OPEN"
  });

  log_("USER:" + u.user_id, "REPORT", productId, cleanReason);
  return { message: "Laporan terkirim. Terima kasih telah menjaga keamanan PADDUPPA." };
}

/* ---------- Panel Admin ---------- */
// Admin Utama (ADMIN) dan Staf Admin (STAFF) boleh verifikasi, pembayaran, laporan, penilaian, reset sandi, pengguna.
function admin_(token) {
  const u = auth_(token);
  const r = String(u.role || "").toUpperCase();
  if (r !== "ADMIN" && r !== "STAFF") throw new Error("Hanya admin.");
  return u;
}

// Khusus Admin Utama: harga, promo, gratis, grosir, perpanjangan.
function owner_(token, msg) {
  const u = auth_(token);
  if (String(u.role || "").toUpperCase() !== "ADMIN") throw new Error(msg || "Hanya Admin Utama yang boleh mengatur harga, promo, dan gratis.");
  return u;
}

// Jumlah pekerjaan yang menunggu tindakan (untuk titik merah). Pembayaran hanya dihitung untuk Admin Utama.
function adminBadges(token) {
  const a = admin_(token);
  const ss = SpreadsheetApp.getActive();
  const out = {
    products: readObjects_(ss.getSheetByName(SHEETS.PRODUCTS)).filter(function(p) { return p.status === "PENDING_REVIEW"; }).length,
    reports: readObjects_(ss.getSheetByName(SHEETS.REPORTS)).filter(function(r) { return r.status === "OPEN"; }).length,
    resets: adminResetRequests_().length
  };
  if (String(a.role || "").toUpperCase() === "ADMIN") {
    out.pay = readObjects_(ss.getSheetByName(SHEETS.INVOICES)).filter(function(i) { return i.status === "PROOF_UPLOADED"; }).length;
  }
  return out;
}

function adminDashboard(token) {
  const adm = admin_(token);
  const isOwnerUser = String(adm.role || "").toUpperCase() === "ADMIN";
  const ss = SpreadsheetApp.getActive();
  const byId = productsById_();
  const pendingListings = readObjects_(ss.getSheetByName(SHEETS.PRODUCTS))
    .filter(function(p) { return p.status === "PENDING_REVIEW"; })
    .reverse()
    .map(listingView_);

  const users = readObjects_(ss.getSheetByName(SHEETS.USERS));
  const usersById = {};
  users.forEach(function(x) { usersById[x.user_id] = x; });

  const invoices = !isOwnerUser ? [] : readObjects_(ss.getSheetByName(SHEETS.INVOICES))
    .filter(function(i) { return i.status === "PROOF_UPLOADED"; })
    .reverse()
    .map(function(i) {
      const v = invoiceView_(i, byId);
      const s = usersById[i.seller_id] || {};
      v.sellerName = s.shop_name || s.name || i.seller_id;
      v.phone = String(s.phone || "");
      return v;
    });

  const openReports = readObjects_(ss.getSheetByName(SHEETS.REPORTS))
    .filter(function(r) { return r.status === "OPEN"; })
    .reverse()
    .map(function(r) {
      return {
        id: r.report_id, productId: r.product_id, productTitle: r.product_title,
        reporterId: r.reporter_id, reason: r.reason, createdAt: iso_(r.created_at)
      };
    });

  const userList = users.slice().reverse().map(function(x) {
    return {
      id: x.user_id, name: x.name, phone: String(x.phone || ""), shopName: x.shop_name || "",
      district: x.district || "", role: String(x.role || "USER").toUpperCase(),
      status: String(x.status || "ACTIVE").toUpperCase(), rejectionReason: String(x.rejection_reason || ""),
      since: iso_(x.created_at)
    };
  });

  const ratingsList = readObjects_(ss.getSheetByName(SHEETS.RATINGS)).reverse().slice(0, 100).map(function(r) {
    const sl = usersById[r.seller_id] || {}, by = usersById[r.buyer_id] || {};
    return {
      id: r.rating_id, code: String(r.code), productTitle: r.product_title,
      sellerName: sl.shop_name || sl.name || r.seller_id, buyerName: r.buyer_name, buyerPhone: String(by.phone || ""),
      stars: Number(r.stars) || 0, comment: String(r.comment || ""), date: iso_(r.updated_at || r.created_at), updated: !!r.updated_at
    };
  });
  return { listings: pendingListings, invoices: invoices, reports: openReports, ratings: ratingsList, resets: adminResetRequests_(), users: userList };
}

function adminAction_impl_(token, productId, action, feedback) {
  const a = admin_(token);
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.PRODUCTS);
  const row = findProductRow_(sh, productId);
  if (!row) throw new Error("Iklan tidak ditemukan.");
  const p = getRowObject_(sh, row);

  if (action === "reject") {
    const cleanFeedback = String(feedback || "").trim().slice(0, 500);
    if (cleanFeedback.length < 5) {
      throw new Error("Alasan/feedback penolakan iklan wajib diisi minimal 5 karakter.");
    }
    sh.getRange(row, col_(sh, "status")).setValue("REJECTED");
    sh.getRange(row, col_(sh, "rejection_reason")).setValue(cleanFeedback);
    sh.getRange(row, col_(sh, "cleanup_after")).setValue(addDays_(new Date(), 14));
    log_("ADMIN:" + a.user_id, "REJECT_PRODUCT", productId, cleanFeedback);
    return { message: "Postingan barang ditolak dan feedback telah dikirim ke penjual." };
  }
  if (p.status !== "PENDING_REVIEW") throw new Error("Iklan ini tidak sedang menunggu verifikasi (status: " + p.status + ").");
  if (p.payment_type === "PAID" && p.payment_status !== "VERIFIED") {
    throw new Error("Pembayaran iklan ini belum diverifikasi. Proses di tab Pembayaran.");
  }

  sh.getRange(row, col_(sh, "rejection_reason")).setValue("");
  sh.getRange(row, col_(sh, "cleanup_after")).clearContent();
  approveRow_(sh, row);
  log_("ADMIN:" + a.user_id, "APPROVE_PRODUCT", productId, action);
  return { message: "Postingan barang terverifikasi & tayang selama " + num_(settings_().LISTING_DAYS, 30) + " hari." };
}

function adminUserAction_impl_(token, targetUserId, action, feedback) {
  const a = admin_(token);
  if (a.user_id === targetUserId) throw new Error("Tidak dapat mengubah status akun admin sendiri.");
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.USERS);
  const row = findRow_(sh, "user_id", targetUserId);
  if (!row) throw new Error("Pengguna tidak ditemukan.");
  const u = getRowObject_(sh, row);
  if (["ADMIN", "STAFF"].indexOf(String(u.role || "").toUpperCase()) >= 0) throw new Error("Tidak dapat mengubah status akun admin/staf.");

  const cleanFeedback = String(feedback || "").trim().slice(0, 500);

  if (action === "approve") {
    sh.getRange(row, col_(sh, "status")).setValue("ACTIVE");
    sh.getRange(row, col_(sh, "rejection_reason")).setValue("");
    log_("ADMIN:" + a.user_id, "VERIFY_USER", targetUserId, "Akun disetujui");
    return { message: "Akun pengguna berhasil diverifikasi & diaktifkan." };
  }

  if (action === "reject") {
    if (cleanFeedback.length < 5) {
      throw new Error("Alasan/feedback penolakan akun wajib diisi minimal 5 karakter.");
    }
    sh.getRange(row, col_(sh, "status")).setValue("REJECTED");
    sh.getRange(row, col_(sh, "rejection_reason")).setValue(cleanFeedback);
    log_("ADMIN:" + a.user_id, "REJECT_USER", targetUserId, cleanFeedback);
    return { message: "Akun pengguna ditolak dan feedback telah dicatat." };
  }

  if (action === "suspend") {
    sh.getRange(row, col_(sh, "status")).setValue("SUSPENDED");
    if (cleanFeedback) sh.getRange(row, col_(sh, "rejection_reason")).setValue(cleanFeedback);
    log_("ADMIN:" + a.user_id, "SUSPEND_USER", targetUserId, cleanFeedback || "Dibekukan");
    return { message: "Akun pengguna dibekukan (SUSPENDED)." };
  }

  throw new Error("Aksi pengguna tidak dikenal.");
}

function adminReportAction_impl_(token, reportId, action) {
  const a = admin_(token);
  const ss = SpreadsheetApp.getActive();
  const rsh = ss.getSheetByName(SHEETS.REPORTS);
  const rRow = findRow_(rsh, "report_id", reportId);
  if (!rRow) throw new Error("Laporan tidak ditemukan.");
  const rep = getRowObject_(rsh, rRow);

  if (action === "takedown") {
    const psh = ss.getSheetByName(SHEETS.PRODUCTS);
    const pRow = findProductRow_(psh, rep.product_id);
    if (pRow) {
      psh.getRange(pRow, col_(psh, "status")).setValue("REJECTED");
      psh.getRange(pRow, col_(psh, "rejection_reason")).setValue("Iklan diturunkan admin karena laporan pengguna. Perbaiki iklan lalu ajukan ulang, atau hapus.");
      psh.getRange(pRow, col_(psh, "cleanup_after")).setValue(addDays_(new Date(), 14));
    }
    rsh.getRange(rRow, col_(rsh, "status")).setValue("RESOLVED_TAKEDOWN");
    log_("ADMIN:" + a.user_id, "REPORT_TAKEDOWN", rep.product_id, reportId);
    return { message: "Iklan diturunkan dan laporan ditutup." };
  }

  rsh.getRange(rRow, col_(rsh, "status")).setValue("DISMISSED");
  log_("ADMIN:" + a.user_id, "REPORT_DISMISS", rep.product_id, reportId);
  return { message: "Laporan diabaikan." };
}

/* ---------- Pemeliharaan ---------- */
function approveRow_(sh, row) {
  sh.getRange(row, col_(sh, "status")).setValue("ACTIVE");
  sh.getRange(row, col_(sh, "published_at")).setValue(new Date());
  sh.getRange(row, col_(sh, "expires_at")).setValue(addDays_(new Date(), num_(settings_().LISTING_DAYS, 30)));
}

function dailyMaintenance_impl_() {
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getSheetByName(SHEETS.PRODUCTS);
  const now = new Date();
  readObjectsWithRows_(sh).reverse().forEach(function(item) {
    const p = item.data;
    const r = item.row;
    if (String(p.availability || "") === "Laku" || p.status === "SOLD" || p.status === "REMOVED") {
      deleteSoldProductRow_(sh, r);
      log_("SYSTEM", "CLEANUP_SOLD", p.product_id, "Stok terjual dihapus");
      return;
    }
    if (p.status === "ACTIVE" && p.expires_at && new Date(p.expires_at) < now) {
      sh.getRange(r, col_(sh, "status")).setValue("EXPIRED");
      sh.getRange(r, col_(sh, "cleanup_after")).setValue(addDays_(now, 3));
      log_("SYSTEM", "EXPIRE", p.product_id, "Masa tayang 1 bulan berakhir");
    }
    if (String(p.renew_status || "") === "UNPAID" && p.renew_requested_at && now.getTime() - new Date(p.renew_requested_at).getTime() > 7 * 86400000) {
      sh.getRange(r, col_(sh, "renew_status")).setValue("");
      sh.getRange(r, col_(sh, "renew_fee")).setValue("");
      sh.getRange(r, col_(sh, "renew_requested_at")).setValue("");
      log_("SYSTEM", "RENEW_CANCEL_AUTO", p.product_id, "Perpanjangan tidak dibayar 7 hari");
    }
    const u = getRowObject_(sh, r);
    if (["EXPIRED", "REMOVED", "REJECTED"].indexOf(u.status) >= 0 && u.cleanup_after && new Date(u.cleanup_after) <= now && !u.photo_deleted_at && u.photo_ids && !String(u.renew_status || "")) {
      cleanupProductMedia_(u);
      sh.getRange(r, col_(sh, "photo_ids")).setValue("");
      sh.getRange(r, col_(sh, "photo_deleted_at")).setValue(new Date());
      log_("SYSTEM", "DELETE_PHOTOS", u.product_id, "Foto dihapus permanen");
    }
  });
  try { cleanupResets_(); } catch (e) {}
  try { cleanupInvoices_(); } catch (e) {}
  const ssh = ss.getSheetByName(SHEETS.SESSIONS);
  readObjectsWithRows_(ssh).reverse().forEach(function(x) {
    if (new Date(x.data.expires_at) < now) ssh.deleteRow(x.row);
  });
}

function installDailyTrigger_() {
  ScriptApp.getProjectTriggers()
    .filter(function(t) { return t.getHandlerFunction() === "dailyMaintenance"; })
    .forEach(function(t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("dailyMaintenance").timeBased().everyDays(1).atHour(3).create();
}

function permanentlyDeleteDriveFile_(fileId) {
  if (!fileId) return;
  const res = UrlFetchApp.fetch("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(fileId), {
    method: "delete",
    headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true
  });
  if ([200, 204, 404].indexOf(res.getResponseCode()) < 0) {
    throw new Error("Penghapusan foto gagal (HTTP " + res.getResponseCode() + ").");
  }
}

function savePhotos_(photos, productId) {
  const fid = PropertiesService.getScriptProperties().getProperty("PADDUPPA_PHOTO_FOLDER_ID");
  const folder = fid ? DriveApp.getFolderById(fid) : getOrCreatePhotoFolder_();
  const ids = [];
  (photos || []).slice(0, 4).forEach(function(ph) {
    if (!ph || !ph.data || !ph.mimeType) return;
    const bytes = Utilities.base64Decode(ph.data);
    if (bytes.length > 2 * 1024 * 1024) throw new Error("Setiap foto maksimal 2 MB.");
    if (["image/jpeg", "image/png", "image/webp"].indexOf(ph.mimeType) < 0) {
      throw new Error("Format foto harus JPG, PNG, atau WEBP.");
    }
    const file = folder.createFile(Utilities.newBlob(bytes, ph.mimeType, productId + "_" + ids.length));
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    ids.push(file.getId());
  });
  return ids;
}

function getOrCreatePhotoFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("PADDUPPA_PHOTO_FOLDER_ID");
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const folder = DriveApp.createFolder("PADDUPPA_FOTO_PRODUK");
  props.setProperty("PADDUPPA_PHOTO_FOLDER_ID", folder.getId());
  return folder;
}

function normStock_(v) {
  if (v === undefined || v === null || v === "") return 1;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 1 || n > 9999 || Math.floor(n) !== n) throw new Error("Jumlah stok harus bilangan bulat 1–9999.");
  return n;
}

function validateListing_(f) {
  normStock_(f.stock);
  if (!f) throw new Error("Data iklan kosong.");
  ["title", "category", "description", "condition", "district"].forEach(function(k) {
    if (!String(f[k] || "").trim()) throw new Error("Mohon lengkapi semua kolom wajib.");
  });
  if (!Number.isFinite(Number(f.price)) || Number(f.price) < 0) throw new Error("Harga tidak valid.");
  if (String(f.title).length > 90 || String(f.description).length > 1500) {
    throw new Error("Judul atau deskripsi terlalu panjang.");
  }
  if (!f.photos || !f.photos.length) throw new Error("Unggah minimal satu foto barang.");
}

/* ---------- Helper ---------- */
function seedIfEmpty_(sh, values) {
  if (sh.getLastRow() === 1) sh.getRange(2, 1, values.length, values[0].length).setValues(values);
}

function settings_() {
  const out = {};
  readObjects_(SpreadsheetApp.getActive().getSheetByName(SHEETS.SETTINGS)).forEach(function(x) { out[x.key] = x.value; });
  return out;
}

function num_(v, d) {
  const n = Number(v);
  return (String(v) !== "" && Number.isFinite(n)) ? n : d;
}

function iso_(v) {
  return v instanceof Date ? v.toISOString() : "";
}

function readObjects_(sh) {
  if (!sh || sh.getLastRow() < 2) return [];
  const values = sh.getDataRange().getValues();
  const headers = values.shift();
  return values.filter(function(r) { return r.some(function(v) { return v !== ""; }); }).map(function(r) {
    const obj = {};
    headers.forEach(function(h, i) { obj[h] = r[i]; });
    return obj;
  });
}

function readObjectsWithRows_(sh) {
  if (!sh || sh.getLastRow() < 2) return [];
  const values = sh.getDataRange().getValues();
  const headers = values.shift();
  const out = [];
  values.forEach(function(r, i) {
    if (r.some(function(v) { return v !== ""; })) {
      const obj = {};
      headers.forEach(function(h, j) { obj[h] = r[j]; });
      out.push({ data: obj, row: i + 2 });
    }
  });
  return out;
}

function appendRow_(sh, headers, obj) {
  // Ikuti urutan kolom yang sebenarnya di sheet (bukan urutan di kode) agar data tidak bergeser.
  const actual = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
  sh.appendRow(actual.map(function(h) { return obj[h] === undefined ? "" : obj[h]; }));
}

function getRowObject_(sh, row) {
  const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  const vals = sh.getRange(row, 1, 1, headers.length).getValues()[0];
  const obj = {};
  headers.forEach(function(h, i) { obj[h] = vals[i]; });
  return obj;
}

function col_(sh, name) {
  return sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].indexOf(name) + 1;
}

function findRow_(sh, colName, value) {
  if (!value || sh.getLastRow() < 2) return 0;
  const c = col_(sh, colName);
  if (!c) return 0;
  const f = sh.getRange(2, c, sh.getLastRow() - 1, 1).createTextFinder(String(value)).matchEntireCell(true).findNext();
  return f ? f.getRow() : 0;
}

function findProductRow_(sh, id) {
  return findRow_(sh, "product_id", id);
}

function normalizePhone_(v) {
  let s = String(v || "").replace(/\D/g, "");
  if (s.indexOf("0") === 0) s = "62" + s.slice(1);
  else if (s.indexOf("8") === 0) s = "62" + s;
  return s;
}

function hex_(bytes) {
  return bytes.map(function(b) { return (b + 256).toString(16).slice(-2); }).join("");
}

function hash_(s) {
  return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s)));
}

function addDays_(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function log_(actor, action, id, details) {
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.ACTIVITY_LOG);
  if (sh) sh.appendRow([new Date(), actor, action, id, details]);
}

/* =====================================================================
 * v3.7 — HARGA & PROMO IKLAN
 * ===================================================================== */
function on_(v) { return String(v).toLowerCase() === "true"; }

function parseDay_(s, endOfDay) {
  if (!s) return "";
  const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) throw new Error("Format tanggal tidak valid.");
  return endOfDay
    ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59)
    : new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, 0, 0);
}

function dayStr_(d) {
  return d instanceof Date ? Utilities.formatDate(d, Session.getScriptTimeZone(), "yyyy-MM-dd") : "";
}

const RENEW_WINDOW_DAYS = 7;

function renewFee_(st) {
  st = st || settings_();
  const raw = String(st.RENEW_FEE === undefined ? "" : st.RENEW_FEE).trim();
  const base = Math.max(0, num_(st.POST_FEE, 1000));
  if (raw === "") return base; // kosong = sama dengan harga dasar
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : base;
}

function renewDays_(st) {
  st = st || settings_();
  const raw = String(st.RENEW_DAYS === undefined ? "" : st.RENEW_DAYS).trim();
  const n = Number(raw);
  return raw !== "" && Number.isFinite(n) && n >= 1 && n <= 365 ? Math.round(n) : num_(st.LISTING_DAYS, 30);
}

// Perpanjang: masa tayang dihitung dari tanggal berakhir (sisa hari tidak hilang); iklan kedaluwarsa tayang lagi.
function applyRenewal_(sh, row, days) {
  const p = getRowObject_(sh, row);
  const base = Math.max(Date.now(), p.expires_at ? new Date(p.expires_at).getTime() : 0);
  const set = function(n, v) { sh.getRange(row, col_(sh, n)).setValue(v); };
  set("status", "ACTIVE");
  set("expires_at", addDays_(new Date(base), days));
  set("renewed_at", new Date());
  set("renew_status", "");
  set("renew_fee", "");
  set("renew_requested_at", "");
  sh.getRange(row, col_(sh, "cleanup_after")).clearContent();
}

function itemFee_(p) {
  const rs = String(p.renew_status || "");
  return (rs === "UNPAID" || rs === "PROOF") ? Number(p.renew_fee || 0) : Number(p.fee || 0);
}

function payLocked_(p) {
  return (p.status === "PENDING_PAYMENT" && p.payment_status === "PROOF_UPLOADED") || String(p.renew_status || "") === "PROOF";
}

function promoView_(p, now) {
  const start = p.start_date instanceof Date ? p.start_date : null;
  const end = p.end_date instanceof Date ? p.end_date : null;
  const active = on_(p.active);
  return {
    id: String(p.promo_id),
    type: (function(t) { return t === "PRICE" ? "PRICE" : (t === "RENEWFREE" ? "RENEWFREE" : "FREE"); })(String(p.type || "FREE").toUpperCase()),
    name: String(p.name || ""),
    start: dayStr_(start),
    end: dayStr_(end),
    active: active,
    maxFreePerUser: num_(p.max_free_per_user, 0),
    promoPrice: num_(p.promo_price, 0),
    running: active && (!start || start <= now) && (!end || end >= now),
    upcoming: active && !!start && start > now
  };
}

function allPromos_() {
  const now = new Date();
  return readObjects_(SpreadsheetApp.getActive().getSheetByName(SHEETS.PROMOS)).map(function(p) { return promoView_(p, now); });
}

function publicPromo_() {
  const list = allPromos_();
  const first = function(type, key) {
    return list.filter(function(p) { return p.type === type && p[key]; })
      .sort(function(a, b) { return a.start < b.start ? -1 : 1; })[0];
  };
  const run = first("FREE", "running"), next = first("FREE", "upcoming");
  const pRun = list.filter(function(p) { return p.type === "PRICE" && p.running; })
    .sort(function(a, b) { return a.promoPrice - b.promoPrice; })[0];
  const pNext = first("PRICE", "upcoming");
  const rRun = first("RENEWFREE", "running"), rNext = first("RENEWFREE", "upcoming");
  return {
    running: run ? { id: run.id, name: run.name, end: run.end, max: run.maxFreePerUser } : null,
    next: next ? { name: next.name, start: next.start, max: next.maxFreePerUser } : null,
    price: pRun ? { id: pRun.id, name: pRun.name, price: pRun.promoPrice, end: pRun.end, max: pRun.maxFreePerUser } : null,
    renewFree: rRun ? { id: rRun.id, name: rRun.name, end: rRun.end, max: rRun.maxFreePerUser } : null,
    nextRenewFree: rNext ? { name: rNext.name, start: rNext.start, max: rNext.maxFreePerUser } : null,
    nextPrice: pNext ? { name: pNext.name, price: pNext.promoPrice, start: pNext.start, max: pNext.maxFreePerUser } : null
  };
}

/* ---------- Potongan grosir ---------- */
function allWholesale_() {
  return readObjects_(SpreadsheetApp.getActive().getSheetByName(SHEETS.WHOLESALE)).map(function(t) {
    return { id: String(t.tier_id), minAds: num_(t.min_ads, 0), percent: num_(t.discount_percent, 0), active: on_(t.active) };
  });
}

function activeTiers_() {
  return allWholesale_().filter(function(t) { return t.active && t.minAds > 0 && t.percent > 0; })
    .sort(function(a, b) { return a.minAds - b.minAds; });
}

function setSetting_(key, value) {
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.SETTINGS);
  const row = findRow_(sh, "key", key);
  if (row) {
    const c = sh.getRange(row, 2);
    c.setNumberFormat("@");
    c.setValue(String(value));
  } else {
    sh.appendRow([key, String(value)]);
    sh.getRange(sh.getLastRow(), 2).setNumberFormat("@");
  }
}

function adminGetPricing(token) {
  owner_(token);
  const st = settings_();
  return {
    settings: {
      postFee: num_(st.POST_FEE, 1000),
      listingDays: num_(st.LISTING_DAYS, 30),
      freeSlotLimit: num_(st.FREE_SLOT_LIMIT, 1),
      paymentInfo: String(st.PAYMENT_INFO || ""),
      adminWhatsapp: String(st.ADMIN_WHATSAPP || "").replace(/\D/g, ""),
      autoRefreshSeconds: Math.max(0, num_(st.AUTO_REFRESH_SECONDS, 45)),
      renewFee: String(st.RENEW_FEE === undefined ? "" : st.RENEW_FEE).trim(),
      renewDays: String(st.RENEW_DAYS === undefined ? "" : st.RENEW_DAYS).trim(),
      effRenewFee: renewFee_(st),
      effRenewDays: renewDays_(st),
      waGateway: !!String(st.WA_GATEWAY_TOKEN || "").trim()
    },
    promos: allPromos_(),
    wholesale: allWholesale_()
  };
}

function adminSavePricing_impl_(token, f) {
  const a = owner_(token);
  f = f || {};
  const fee = Number(f.postFee), days = Number(f.listingDays), slots = Number(f.freeSlotLimit);
  const auto = f.autoRefreshSeconds === undefined || f.autoRefreshSeconds === "" ? 45 : Number(f.autoRefreshSeconds);
  if (!Number.isFinite(fee) || fee < 0) throw new Error("Harga per iklan tidak valid.");
  if (!Number.isFinite(days) || days < 1 || days > 365) throw new Error("Masa tayang harus 1–365 hari.");
  if (!Number.isFinite(slots) || slots < 0) throw new Error("Kuota iklan gratis tidak valid.");
  if (!Number.isFinite(auto) || (auto !== 0 && (auto < 15 || auto > 600))) throw new Error("Pembaruan otomatis: isi 0 (mati) atau 15–600 detik.");
  const wa = normalizePhone_(f.adminWhatsapp);
  if (wa && !/^62\d{8,13}$/.test(wa)) throw new Error("Nomor WhatsApp admin tidak valid.");
  setSetting_("POST_FEE", Math.round(fee));
  setSetting_("LISTING_DAYS", Math.round(days));
  setSetting_("FREE_SLOT_LIMIT", Math.round(slots));
  setSetting_("PAYMENT_INFO", String(f.paymentInfo || "").slice(0, 500));
  setSetting_("ADMIN_WHATSAPP", wa);
  setSetting_("AUTO_REFRESH_SECONDS", Math.round(auto));
  log_("ADMIN:" + a.user_id, "SAVE_PRICING", "", "Harga/iklan Rp" + fee + ", " + days + " hari, kuota gratis " + slots);
  return { message: "Pengaturan disimpan. Harga berlaku untuk iklan yang diunggah mulai sekarang.", data: adminGetPricing(token) };
}

function adminSavePromo_impl_(token, p) {
  const a = owner_(token);
  p = p || {};
  const type = (function(t) { return t === "PRICE" ? "PRICE" : (t === "RENEWFREE" ? "RENEWFREE" : "FREE"); })(String(p.type || "FREE").toUpperCase());
  const name = String(p.name || "").trim().slice(0, 80);
  if (name.length < 3) throw new Error("Nama promo minimal 3 karakter.");
  if (!p.start) throw new Error("Tanggal mulai promo wajib diisi.");
  const start = parseDay_(p.start, false);
  const end = p.end ? parseDay_(p.end, true) : "";
  if (end && end < start) throw new Error("Tanggal selesai tidak boleh sebelum tanggal mulai.");
  const maxFree = Math.max(0, Math.floor(Number(p.maxFreePerUser || 0)));
  if (!Number.isFinite(maxFree)) throw new Error("Batas per penjual tidak valid.");
  let promoPrice = 0;
  if (type === "PRICE") {
    promoPrice = Number(p.promoPrice);
    if (p.promoPrice === "" || p.promoPrice === undefined || !Number.isFinite(promoPrice) || promoPrice < 0) {
      throw new Error("Harga promo per iklan wajib diisi (angka, boleh 0).");
    }
    promoPrice = Math.round(promoPrice);
  }

  const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.PROMOS);
  const row = p.id ? findRow_(sh, "promo_id", p.id) : 0;
  const data = {
    name: name, start_date: start, end_date: end, type: type, promo_price: promoPrice,
    active: p.active === false || String(p.active) === "false" ? false : true,
    max_free_per_user: maxFree
  };
  if (row) {
    Object.keys(data).forEach(function(k) { sh.getRange(row, col_(sh, k)).setValue(data[k]); });
    log_("ADMIN:" + a.user_id, "EDIT_PROMO", p.id, name);
  } else {
    data.promo_id = "PRM-" + Utilities.getUuid().slice(0, 6).toUpperCase();
    data.created_at = new Date();
    appendRow_(sh, HEADERS.PROMOS, data);
    log_("ADMIN:" + a.user_id, "ADD_PROMO", data.promo_id, name);
  }
  return { message: "Promo disimpan.", data: adminGetPricing(token) };
}

function adminSaveWholesale_impl_(token, t) {
  const a = owner_(token);
  t = t || {};
  const minAds = Math.floor(Number(t.minAds)), pct = Number(t.percent);
  if (!Number.isFinite(minAds) || minAds < 2 || minAds > 1000) throw new Error("Minimal jumlah iklan harus 2–1000.");
  if (!Number.isFinite(pct) || pct <= 0 || pct > 90) throw new Error("Potongan harus lebih dari 0 dan maksimal 90 persen.");
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.WHOLESALE);
  const dup = allWholesale_().filter(function(x) { return x.minAds === minAds && x.id !== String(t.id || ""); })[0];
  if (dup) throw new Error("Sudah ada tingkat potongan untuk minimal " + minAds + " iklan. Edit yang itu.");
  const active = !(t.active === false || String(t.active) === "false");
  const row = t.id ? findRow_(sh, "tier_id", t.id) : 0;
  if (row) {
    sh.getRange(row, col_(sh, "min_ads")).setValue(minAds);
    sh.getRange(row, col_(sh, "discount_percent")).setValue(pct);
    sh.getRange(row, col_(sh, "active")).setValue(active);
  } else {
    appendRow_(sh, HEADERS.WHOLESALE, { tier_id: "WHL-" + Utilities.getUuid().slice(0, 6).toUpperCase(), min_ads: minAds, discount_percent: pct, active: active, created_at: new Date() });
  }
  log_("ADMIN:" + a.user_id, "SAVE_WHOLESALE", "", "Min " + minAds + " iklan = " + pct + "%");
  return { message: "Potongan grosir disimpan.", data: adminGetPricing(token) };
}

function adminWholesaleAction_impl_(token, tierId, action) {
  const a = owner_(token);
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.WHOLESALE);
  const row = findRow_(sh, "tier_id", tierId);
  if (!row) throw new Error("Tingkat potongan tidak ditemukan.");
  if (action === "delete") {
    sh.deleteRow(row);
    log_("ADMIN:" + a.user_id, "DELETE_WHOLESALE", tierId, "");
    return { message: "Tingkat potongan dihapus.", data: adminGetPricing(token) };
  }
  if (action === "toggle") {
    const c = col_(sh, "active");
    const now = on_(sh.getRange(row, c).getValue());
    sh.getRange(row, c).setValue(!now);
    return { message: now ? "Potongan dinonaktifkan." : "Potongan diaktifkan.", data: adminGetPricing(token) };
  }
  throw new Error("Aksi tidak dikenal.");
}

function adminPromoAction_impl_(token, promoId, action) {
  const a = owner_(token);
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.PROMOS);
  const row = findRow_(sh, "promo_id", promoId);
  if (!row) throw new Error("Promo tidak ditemukan.");
  if (action === "delete") {
    sh.deleteRow(row);
    log_("ADMIN:" + a.user_id, "DELETE_PROMO", promoId, "");
    return { message: "Promo dihapus.", data: adminGetPricing(token) };
  }
  if (action === "toggle") {
    const c = col_(sh, "active");
    const now = on_(sh.getRange(row, c).getValue());
    sh.getRange(row, c).setValue(!now);
    log_("ADMIN:" + a.user_id, "TOGGLE_PROMO", promoId, now ? "Nonaktif" : "Aktif");
    return { message: now ? "Promo dinonaktifkan." : "Promo diaktifkan.", data: adminGetPricing(token) };
  }
  throw new Error("Aksi promo tidak dikenal.");
}

/* ---------- Tagihan (invoice) penjual ---------- */
function unpaidListings_(userId) {
  return readObjects_(SpreadsheetApp.getActive().getSheetByName(SHEETS.PRODUCTS)).filter(function(p) {
    if (p.seller_id !== userId) return false;
    const newAd = p.status === "PENDING_PAYMENT" && p.payment_type === "PAID" &&
      String(p.payment_status || "UNVERIFIED") === "UNVERIFIED";
    return newAd || String(p.renew_status || "") === "UNPAID"; // iklan baru atau perpanjangan berbayar
  });
}

function calcInvoice_(items) {
  const count = items.length;
  const subtotal = items.reduce(function(s, p) { return s + itemFee_(p); }, 0);
  const tiers = activeTiers_();
  let tier = null;
  tiers.forEach(function(t) { if (count >= t.minAds) tier = t; });
  const percent = tier ? tier.percent : 0;
  const discount = Math.round(subtotal * percent / 100);
  const next = tiers.filter(function(t) { return t.minAds > count; })[0];
  return {
    count: count, subtotal: subtotal, percent: percent, discount: discount, total: subtotal - discount,
    nextTier: next && subtotal > 0 ? { minAds: next.minAds, percent: next.percent, need: next.minAds - count } : null
  };
}

function unpaidSummary_(userId) {
  return calcInvoice_(unpaidListings_(userId));
}

// Menjaga satu tagihan terbuka per penjual yang memuat semua iklan belum dibayar (plus potongan grosir).
function syncInvoiceFull_(userId) {
  const ss = SpreadsheetApp.getActive();
  const ish = ss.getSheetByName(SHEETS.INVOICES);
  const psh = ss.getSheetByName(SHEETS.PRODUCTS);
  const unpaid = unpaidListings_(userId);
  const opens = readObjectsWithRows_(ish).filter(function(x) {
    return x.data.seller_id === userId && ["UNPAID", "REJECTED"].indexOf(String(x.data.status)) >= 0;
  });
  const open = opens.filter(function(x) { return x.data.status === "REJECTED"; })[0] || opens[opens.length - 1];
  opens.forEach(function(x) {
    if (x !== open || !unpaid.length) ish.getRange(x.row, col_(ish, "status")).setValue("VOID");
  });
  if (!unpaid.length) return null;

  const calc = calcInvoice_(unpaid);
  const ids = unpaid.map(function(p) { return p.product_id; });
  const fields = {
    product_ids: ids.join(","), item_count: ids.length, total: calc.total,
    subtotal: calc.subtotal, discount_percent: calc.percent, discount_amount: calc.discount
  };
  let invId;
  if (open) {
    invId = open.data.invoice_id;
    Object.keys(fields).forEach(function(k) {
      if (String(open.data[k]) !== String(fields[k])) ish.getRange(open.row, col_(ish, k)).setValue(fields[k]);
    });
  } else {
    invId = "INV-" + Utilities.getUuid().slice(0, 8).toUpperCase();
    fields.invoice_id = invId; fields.created_at = new Date(); fields.seller_id = userId; fields.status = "UNPAID";
    appendRow_(ish, HEADERS.INVOICES, fields);
  }
  unpaid.forEach(function(p) {
    if (String(p.invoice_id || "") === invId) return;
    const r = findProductRow_(psh, p.product_id);
    if (r) psh.getRange(r, col_(psh, "invoice_id")).setValue(invId);
  });
  return { id: invId, calc: calc };
}

function syncInvoice_(userId) {
  const r = syncInvoiceFull_(userId);
  return r ? r.id : null;
}

function invoiceView_(inv, productsById) {
  const ids = String(inv.product_ids || "").split(",").filter(Boolean);
  const total = Number(inv.total || 0);
  return {
    id: inv.invoice_id,
    sellerId: inv.seller_id,
    status: String(inv.status),
    total: total,
    subtotal: inv.subtotal === "" || inv.subtotal === undefined ? total : Number(inv.subtotal),
    discountPercent: Number(inv.discount_percent || 0),
    discountAmount: Number(inv.discount_amount || 0),
    count: Number(inv.item_count || ids.length),
    rejectionReason: String(inv.rejection_reason || ""),
    createdAt: iso_(inv.created_at),
    uploadedAt: iso_(inv.uploaded_at),
    proof: inv.payment_proof_id ? "https://drive.google.com/thumbnail?id=" + encodeURIComponent(inv.payment_proof_id) + "&sz=w800" : "",
    items: ids.map(function(id) {
      const p = productsById[id];
      const rn = p && String(p.renew_status || "") !== "";
      return { id: id, kind: rn ? "renew" : "new", title: p ? (rn ? "Perpanjang: " : "") + p.title : "(iklan sudah dihapus)", fee: p ? itemFee_(p) : 0 };
    })
  };
}

function productsById_() {
  const map = {};
  readObjects_(SpreadsheetApp.getActive().getSheetByName(SHEETS.PRODUCTS)).forEach(function(p) { map[p.product_id] = p; });
  return map;
}

function getMyBilling(token) {
  const u = auth_(token);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const st = settings_();
    const sync = syncInvoiceFull_(u.user_id);
    const invId = sync ? sync.id : null;
    const byId = productsById_();
    const mine = readObjects_(SpreadsheetApp.getActive().getSheetByName(SHEETS.INVOICES))
      .filter(function(i) { return i.seller_id === u.user_id; });
    const open = invId ? mine.filter(function(i) { return i.invoice_id === invId; })[0] : null;
    return {
      invoice: open ? invoiceView_(open, byId) : null,
      nextTier: sync ? sync.calc.nextTier : null,
      waiting: mine.filter(function(i) { return i.status === "PROOF_UPLOADED"; }).map(function(i) { return invoiceView_(i, byId); }),
      unitFee: num_(st.POST_FEE, 1000),
      listingDays: num_(st.LISTING_DAYS, 30),
      paymentInfo: String(st.PAYMENT_INFO || ""),
      adminWhatsapp: String(st.ADMIN_WHATSAPP || "").replace(/\D/g, "")
    };
  } finally {
    lock.releaseLock();
  }
}

function uploadInvoiceProof(token, invoiceId, photo) {
  const u = auth_(token);
  if (!photo || !photo.data || !photo.mimeType) throw new Error("Pilih foto bukti pembayaran terlebih dahulu.");
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActive();
    const ish = ss.getSheetByName(SHEETS.INVOICES);
    const psh = ss.getSheetByName(SHEETS.PRODUCTS);
    const currentId = syncInvoice_(u.user_id);
    if (!currentId || currentId !== invoiceId) throw new Error("Tagihan berubah atau sudah tidak berlaku. Muat ulang menu Toko saya.");
    const row = findRow_(ish, "invoice_id", invoiceId);
    const inv = getRowObject_(ish, row);
    if (inv.seller_id !== u.user_id) throw new Error("Ini bukan tagihan Anda.");

    const ids = savePhotos_([photo], invoiceId + "_PROOF");
    if (!ids.length) throw new Error("Gagal menyimpan bukti pembayaran.");
    if (inv.payment_proof_id) { try { permanentlyDeleteDriveFile_(inv.payment_proof_id); } catch (e) {} }

    const set = function(n, v) { ish.getRange(row, col_(ish, n)).setValue(v); };
    set("payment_proof_id", ids[0]);
    set("status", "PROOF_UPLOADED");
    set("uploaded_at", new Date());
    set("rejection_reason", "");
    String(inv.product_ids).split(",").filter(Boolean).forEach(function(pid) {
      const r = findProductRow_(psh, pid);
      if (!r) return;
      const pp = getRowObject_(psh, r);
      if (String(pp.renew_status || "") === "UNPAID") {
        psh.getRange(r, col_(psh, "renew_status")).setValue("PROOF");
        return;
      }
      psh.getRange(r, col_(psh, "payment_status")).setValue("PROOF_UPLOADED");
      psh.getRange(r, col_(psh, "payment_proof_id")).setValue(ids[0]);
    });
    log_("USER:" + u.user_id, "INVOICE_PROOF", invoiceId, "Total Rp" + inv.total);
    return { message: "Bukti pembayaran terkirim! Admin akan memverifikasi tagihan Rp" + Number(inv.total).toLocaleString("id-ID") + "." };
  } finally {
    lock.releaseLock();
  }
}

function adminInvoiceAction_impl_(token, invoiceId, action, feedback) {
  const a = owner_(token, "Hanya Admin Utama yang boleh memverifikasi pembayaran.");
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActive();
    const ish = ss.getSheetByName(SHEETS.INVOICES);
    const psh = ss.getSheetByName(SHEETS.PRODUCTS);
    const row = findRow_(ish, "invoice_id", invoiceId);
    if (!row) throw new Error("Tagihan tidak ditemukan.");
    const inv = getRowObject_(ish, row);
    if (inv.status !== "PROOF_UPLOADED") throw new Error("Tagihan ini tidak sedang menunggu verifikasi.");
    const ids = String(inv.product_ids).split(",").filter(Boolean);
    const set = function(n, v) { ish.getRange(row, col_(ish, n)).setValue(v); };

    if (action === "reject") {
      const reason = String(feedback || "").trim().slice(0, 500);
      if (reason.length < 5) throw new Error("Alasan penolakan pembayaran wajib diisi minimal 5 karakter.");
      set("status", "REJECTED");
      set("rejection_reason", reason);
      ids.forEach(function(pid) {
        const r = findProductRow_(psh, pid);
        if (!r) return;
        const pp = getRowObject_(psh, r);
        if (String(pp.renew_status || "") === "PROOF") psh.getRange(r, col_(psh, "renew_status")).setValue("UNPAID");
        else psh.getRange(r, col_(psh, "payment_status")).setValue("UNVERIFIED");
      });
      log_("ADMIN:" + a.user_id, "REJECT_INVOICE", invoiceId, reason);
      return { message: "Pembayaran ditolak. Penjual dapat mengunggah ulang bukti bayar." };
    }

    if (action !== "verify" && action !== "verify_publish") throw new Error("Aksi tidak dikenal.");
    let n = 0, nRenew = 0;
    const rDays = renewDays_();
    ids.forEach(function(pid) {
      const r = findProductRow_(psh, pid);
      if (!r) return;
      const p = getRowObject_(psh, r);
      if (String(p.renew_status || "") === "PROOF") { // perpanjangan berbayar: langsung diperpanjang
        applyRenewal_(psh, r, rDays);
        log_("ADMIN:" + a.user_id, "RENEW_PAID", pid, "Perpanjang " + rDays + " hari (tagihan " + invoiceId + ")");
        nRenew++;
        return;
      }
      if (p.status !== "PENDING_PAYMENT") return;
      psh.getRange(r, col_(psh, "payment_status")).setValue("VERIFIED");
      psh.getRange(r, col_(psh, "rejection_reason")).setValue("");
      if (action === "verify_publish") {
        psh.getRange(r, col_(psh, "cleanup_after")).clearContent();
        approveRow_(psh, r);
      } else {
        psh.getRange(r, col_(psh, "status")).setValue("PENDING_REVIEW");
      }
      n++;
    });
    set("status", "VERIFIED");
    set("verified_at", new Date());
    set("verified_by", a.user_id);
    log_("ADMIN:" + a.user_id, "VERIFY_INVOICE", invoiceId, action + " (" + n + " iklan, " + nRenew + " perpanjangan)");
    const parts = [];
    if (n) parts.push(action === "verify_publish" ? n + " iklan baru langsung tayang" : n + " iklan baru masuk antrean Verifikasi Barang");
    if (nRenew) parts.push(nRenew + " iklan diperpanjang");
    return { message: "Pembayaran terverifikasi" + (parts.length ? ": " + parts.join(", ") : "") + "." };
  } finally {
    lock.releaseLock();
  }
}

/* =====================================================================
 * v3.7 — LUPA KATA SANDI (WhatsApp / Email)
 * ===================================================================== */
const RESET_MINUTES = 15;
const RESET_MINUTES_MANUAL = 60;

function genCode_() {
  const n = parseInt(Utilities.getUuid().replace(/-/g, "").slice(0, 8), 16);
  return String(100000 + (n % 900000));
}

function codeHash_(resetId, code) { return hash_(resetId + ":" + code); }

function sendWa_(phone, text) {
  const tok = String(settings_().WA_GATEWAY_TOKEN || "").trim();
  if (!tok) return false;
  try {
    const res = UrlFetchApp.fetch("https://api.fonnte.com/send", {
      method: "post", headers: { Authorization: tok },
      payload: { target: phone, message: text }, muteHttpExceptions: true
    });
    if (res.getResponseCode() !== 200) return false;
    return JSON.parse(res.getContentText()).status === true;
  } catch (e) { return false; }
}

function requestPasswordReset(phoneRaw, channel, emailRaw) {
  ensureReady_();
  const phone = normalizePhone_(phoneRaw);
  channel = String(channel || "WA").toUpperCase() === "EMAIL" ? "EMAIL" : "WA";
  if (!/^62\d{8,13}$/.test(phone)) throw new Error("Nomor WhatsApp tidak valid. Contoh: 08123456789.");
  const emailIn = String(emailRaw || "").trim().toLowerCase();
  if (channel === "EMAIL" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailIn)) throw new Error("Masukkan email yang terdaftar di profil akun Anda.");

  const cache = CacheService.getScriptCache();
  const key = "rs_" + phone;
  if (Number(cache.get(key) || 0) >= 3) throw new Error("Terlalu banyak permintaan. Coba lagi dalam 1 jam.");
  cache.put(key, String(Number(cache.get(key) || 0) + 1), 3600);

  const ss = SpreadsheetApp.getActive();
  const ush = ss.getSheetByName(SHEETS.USERS);
  const ur = findRow_(ush, "phone", phone);
  const u = ur ? getRowObject_(ush, ur) : null;
  const ok = u && String(u.status || "ACTIVE").toUpperCase() === "ACTIVE";
  const adminWa = String(settings_().ADMIN_WHATSAPP || "").replace(/\D/g, "");
  const generic = "Jika nomor terdaftar, kode reset sudah dikirim. Kode berlaku " + RESET_MINUTES + " menit.";
  const emailMatch = !!(ok && u.email && String(u.email).trim().toLowerCase() === emailIn);
  const rsh = ss.getSheetByName(SHEETS.PASSWORD_RESETS);

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    if (channel === "EMAIL" ? emailMatch : ok) {
      readObjectsWithRows_(rsh).forEach(function(x) {
        if (x.data.user_id === u.user_id && ["SENT", "WAITING_ADMIN"].indexOf(String(x.data.status)) >= 0) {
          rsh.getRange(x.row, col_(rsh, "status")).setValue("CANCELLED");
        }
      });
    }

    if (channel === "EMAIL") {
      if (emailMatch && MailApp.getRemainingDailyQuota() < 2) {
        log_("SYSTEM", "RESET_EMAIL_QUOTA", u.user_id, "Kuota email harian habis");
      } else if (emailMatch) {
        const code = genCode_();
        const rid = "RST-" + Utilities.getUuid().slice(0, 8).toUpperCase();
        try {
          MailApp.sendEmail({
            to: String(u.email),
            subject: "Kode reset kata sandi PADDUPPA",
            body: "Halo " + u.name + ",\n\nKode reset kata sandi PADDUPPA Anda: " + code +
              "\nBerlaku " + RESET_MINUTES + " menit. Jangan bagikan kode ini kepada siapa pun.\n\n" +
              "Jika Anda tidak meminta reset, abaikan email ini."
          });
          appendRow_(rsh, HEADERS.PASSWORD_RESETS, {
            reset_id: rid, user_id: u.user_id, phone: phone, channel: "EMAIL",
            code_hash: codeHash_(rid, code), status: "SENT",
            created_at: new Date(), expires_at: new Date(Date.now() + RESET_MINUTES * 60000), attempts: 0
          });
          log_("PUBLIC", "RESET_REQUEST", u.user_id, "Email");
        } catch (e) { log_("SYSTEM", "RESET_EMAIL_FAIL", u.user_id, String(e)); }
      }
      return { mode: "auto", message: "Jika nomor dan email cocok dengan akun yang terdaftar, kode reset 6 angka sudah dikirim ke email tersebut. Kode berlaku " + RESET_MINUTES + " menit. Periksa juga folder spam. Jika email belum diisi di profil, pilih WhatsApp (lewat admin)." };
    }

    // channel WA
    if (ok) {
      const code = genCode_();
      const rid = "RST-" + Utilities.getUuid().slice(0, 8).toUpperCase();
      const sent = sendWa_(phone, "PADDUPPA: kode reset kata sandi Anda " + code + ". Berlaku " + RESET_MINUTES + " menit. Jangan bagikan kode ini.");
      if (sent) {
        appendRow_(rsh, HEADERS.PASSWORD_RESETS, {
          reset_id: rid, user_id: u.user_id, phone: phone, channel: "WA",
          code_hash: codeHash_(rid, code), status: "SENT",
          created_at: new Date(), expires_at: new Date(Date.now() + RESET_MINUTES * 60000), attempts: 0
        });
        log_("PUBLIC", "RESET_REQUEST", u.user_id, "WA gateway");
        return { mode: "auto", message: generic };
      }
      appendRow_(rsh, HEADERS.PASSWORD_RESETS, {
        reset_id: rid, user_id: u.user_id, phone: phone, channel: "WA_ADMIN",
        code_hash: "", status: "WAITING_ADMIN",
        created_at: new Date(), expires_at: new Date(Date.now() + 24 * 3600000), attempts: 0
      });
      log_("PUBLIC", "RESET_REQUEST", u.user_id, "Menunggu admin (WA manual)");
    }
    // Respons manual sama untuk nomor terdaftar / tidak (tidak membocorkan data akun)
    return {
      mode: "manual",
      adminWhatsapp: adminWa,
      waLink: adminWa ? "https://wa.me/" + adminWa + "?text=" + encodeURIComponent("Halo Admin PADDUPPA, saya lupa kata sandi. Nomor akun saya: " + phone + ". Mohon kirimkan kode reset.") : "",
      message: "Permintaan reset dicatat. Admin akan mengirim kode ke WhatsApp Anda. Kirim pesan ke admin agar diproses lebih cepat."
    };
  } finally {
    lock.releaseLock();
  }
}

function resetPassword(phoneRaw, code, newPw) {
  ensureReady_();
  const phone = normalizePhone_(phoneRaw);
  code = String(code || "").replace(/\D/g, "");
  if (String(newPw || "").length < 6) throw new Error("Kata sandi baru minimal 6 karakter.");
  if (code.length !== 6) throw new Error("Kode reset terdiri dari 6 angka.");
  const bad = "Kode salah atau sudah kedaluwarsa. Minta kode baru.";

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActive();
    const ush = ss.getSheetByName(SHEETS.USERS);
    const rsh = ss.getSheetByName(SHEETS.PASSWORD_RESETS);
    const ur = findRow_(ush, "phone", phone);
    if (!ur) throw new Error(bad);
    const u = getRowObject_(ush, ur);
    const hit = readObjectsWithRows_(rsh).filter(function(x) {
      return x.data.user_id === u.user_id && x.data.status === "SENT";
    }).pop();
    if (!hit) throw new Error(bad);
    const set = function(n, v) { rsh.getRange(hit.row, col_(rsh, n)).setValue(v); };
    if (new Date(hit.data.expires_at) < new Date()) { set("status", "EXPIRED"); throw new Error(bad); }
    const attempts = Number(hit.data.attempts || 0);
    if (attempts >= 5) { set("status", "EXPIRED"); throw new Error(bad); }
    if (codeHash_(hit.data.reset_id, code) !== String(hit.data.code_hash)) {
      set("attempts", attempts + 1);
      if (attempts + 1 >= 5) set("status", "EXPIRED");
      throw new Error(bad);
    }

    const salt = Utilities.getUuid();
    ush.getRange(ur, col_(ush, "password_salt")).setValue(salt);
    ush.getRange(ur, col_(ush, "password_hash")).setValue(hashPw_(salt, String(newPw)));
    set("status", "USED");
    // keluarkan semua sesi lama akun ini
    const ssh = ss.getSheetByName(SHEETS.SESSIONS);
    readObjectsWithRows_(ssh).reverse().forEach(function(x) {
      if (x.data.user_id === u.user_id) ssh.deleteRow(x.row);
    });
    CacheService.getScriptCache().remove("lf_" + phone);
    log_("PUBLIC", "RESET_PASSWORD", u.user_id, "Kata sandi diganti lewat kode");
    return { message: "Kata sandi berhasil diganti. Silakan masuk dengan kata sandi baru." };
  } finally {
    lock.releaseLock();
  }
}

function adminResetRequests_() {
  const ss = SpreadsheetApp.getActive();
  const users = {};
  readObjects_(ss.getSheetByName(SHEETS.USERS)).forEach(function(u) { users[u.user_id] = u; });
  const now = new Date();
  return readObjects_(ss.getSheetByName(SHEETS.PASSWORD_RESETS))
    .filter(function(r) { return r.status === "WAITING_ADMIN" && new Date(r.expires_at) > now; })
    .reverse()
    .map(function(r) {
      const u = users[r.user_id] || {};
      return { id: r.reset_id, userName: u.name || "", shopName: u.shop_name || "", phone: String(r.phone || ""), createdAt: iso_(r.created_at) };
    });
}

function adminResetAction(token, resetId, action) {
  const a = admin_(token);
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.PASSWORD_RESETS);
  const row = findRow_(sh, "reset_id", resetId);
  if (!row) throw new Error("Permintaan tidak ditemukan.");
  const r = getRowObject_(sh, row);
  if (r.status !== "WAITING_ADMIN") throw new Error("Permintaan ini sudah diproses.");
  if (action === "cancel") {
    sh.getRange(row, col_(sh, "status")).setValue("CANCELLED");
    return { message: "Permintaan dibatalkan." };
  }
  if (action !== "issue") throw new Error("Aksi tidak dikenal.");
  if (String(a.role || "").toUpperCase() !== "ADMIN") {
    const ush = SpreadsheetApp.getActive().getSheetByName(SHEETS.USERS);
    const ur = findRow_(ush, "user_id", r.user_id);
    const tr = ur ? String(getRowObject_(ush, ur).role || "").toUpperCase() : "";
    if (tr === "ADMIN" || tr === "STAFF") throw new Error("Reset sandi akun admin/staf hanya oleh Admin Utama.");
  }
  const code = genCode_();
  sh.getRange(row, col_(sh, "code_hash")).setValue(codeHash_(resetId, code));
  sh.getRange(row, col_(sh, "status")).setValue("SENT");
  sh.getRange(row, col_(sh, "expires_at")).setValue(new Date(Date.now() + RESET_MINUTES_MANUAL * 60000));
  sh.getRange(row, col_(sh, "attempts")).setValue(0);
  log_("ADMIN:" + a.user_id, "ISSUE_RESET_CODE", r.user_id, "Kode dikirim manual via WA");
  const phone = String(r.phone);
  return {
    message: "Kode dibuat. Kirim ke pengguna lewat WhatsApp.",
    code: code,
    phone: phone,
    waLink: "https://wa.me/" + phone + "?text=" + encodeURIComponent("PADDUPPA: kode reset kata sandi Anda " + code + ". Berlaku " + RESET_MINUTES_MANUAL + " menit. Jangan bagikan kode ini.")
  };
}

function cleanupInvoices_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.INVOICES);
  const now = Date.now();
  readObjectsWithRows_(sh).reverse().forEach(function(x) {
    const age = now - new Date(x.data.created_at).getTime();
    const st = String(x.data.status);
    if ((st === "VERIFIED" && age > 60 * 86400000) || (st === "VOID" && age > 7 * 86400000)) {
      if (x.data.payment_proof_id) deleteDriveFiles_([x.data.payment_proof_id]);
      sh.deleteRow(x.row);
    }
  });
}

function cleanupResets_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.PASSWORD_RESETS);
  const limit = Date.now() - 7 * 24 * 3600000;
  readObjectsWithRows_(sh).reverse().forEach(function(x) {
    if (new Date(x.data.created_at).getTime() < limit) sh.deleteRow(x.row);
  });
}

/* =====================================================================
 * v3.7 — MIGRASI & PERBAIKAN DATA
 * ===================================================================== */
// Memperbaiki baris PRODUCTS lama yang kolomnya bergeser (penyebab antrean verifikasi barang kosong).
function repairProductRows_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.PRODUCTS);
  if (!sh || sh.getLastRow() < 2) return 0;
  const OLD = [
    "product_id", "created_at", "published_at", "expires_at", "seller_name", "phone",
    "manage_code_hash", "title", "category", "description", "price", "condition",
    "district", "delivery_method", "photo_ids", "payment_type", "payment_status",
    "payment_proof_id", "status", "renewed_at", "cleanup_after", "photo_deleted_at",
    "availability", "listing_tier", "fee", "seller_id", "rejection_reason"
  ];
  const VALID = ["PENDING_REVIEW", "PENDING_PAYMENT", "ACTIVE", "EXPIRED", "REJECTED", "SOLD", "REMOVED"];
  const lastCol = sh.getLastColumn();
  const headers = sh.getRange(1, 1, 1, lastCol).getValues()[0];
  const sCol = headers.indexOf("status");
  const oldS = OLD.indexOf("status");
  const data = sh.getRange(2, 1, sh.getLastRow() - 1, lastCol).getValues();
  let fixed = 0;
  data.forEach(function(r, i) {
    if (!r[0]) return;
    if (VALID.indexOf(String(r[sCol])) >= 0) return;
    if (VALID.indexOf(String(r[oldS])) < 0) return;
    const out = headers.map(function(h) {
      const k = OLD.indexOf(h);
      return (k >= 0 && k < r.length) ? r[k] : "";
    });
    sh.getRange(i + 2, 1, 1, lastCol).setValues([out]);
    fixed++;
  });
  if (fixed) log_("SYSTEM", "REPAIR_PRODUCTS", "", fixed + " baris diperbaiki");
  return fixed;
}

function migrateV37_(ss) {
  // 1. Verifikasi akun dihapus: aktifkan semua akun yang masih menunggu.
  const ush = ss.getSheetByName(SHEETS.USERS);
  readObjectsWithRows_(ush).forEach(function(x) {
    if (String(x.data.status).toUpperCase() === "PENDING_VERIFICATION") {
      ush.getRange(x.row, col_(ush, "status")).setValue("ACTIVE");
    }
  });
  // 2. Mode FREE_TRIAL lama -> jadwal promo tanpa tanggal akhir (admin bisa mengubahnya).
  const st = settings_();
  if (String(st.LAUNCH_MODE || "").toUpperCase() === "FREE_TRIAL") {
    const psh = ss.getSheetByName(SHEETS.PROMOS);
    appendRow_(psh, HEADERS.PROMOS, {
      promo_id: "PRM-" + Utilities.getUuid().slice(0, 6).toUpperCase(),
      name: "Promo iklan gratis (dari mode FREE_TRIAL)",
      start_date: new Date(), end_date: "", active: true, max_free_per_user: 0, created_at: new Date()
    });
    setSetting_("LAUNCH_MODE", "PAID");
  }
  // 3. Perbaiki baris produk yang bergeser.
  repairProductRows_();
  // 4. v3.8: iklan berstatus REMOVED (dihapus penjual) dihapus permanen beserta fotonya.
  const psh2 = ss.getSheetByName(SHEETS.PRODUCTS);
  readObjectsWithRows_(psh2).reverse().forEach(function(x) {
    if (x.data.status === "REMOVED") {
      cleanupProductMedia_(x.data);
      psh2.deleteRow(x.row);
    }
  });
  // 5. v3.8: sesi login lebih dari 24 jam dibuang.
  const ssh2 = ss.getSheetByName(SHEETS.SESSIONS);
  const cutoff = Date.now() - SESSION_HOURS * 3600000;
  readObjectsWithRows_(ssh2).reverse().forEach(function(x) {
    if (new Date(x.data.created_at).getTime() < cutoff) ssh2.deleteRow(x.row);
  });
  // 6. v3.8: promo lama tanpa tipe dianggap promo gratis.
  const prsh = ss.getSheetByName(SHEETS.PROMOS);
  readObjectsWithRows_(prsh).forEach(function(x) {
    if (!x.data.type) prsh.getRange(x.row, col_(prsh, "type")).setValue("FREE");
  });
}

function repairProductsMenu() {
  const n = repairProductRows_();
  SpreadsheetApp.getUi().alert(n ? n + " baris produk diperbaiki." : "Tidak ada baris produk yang perlu diperbaiki.");
}

/* ---------- Pembungkus: setiap perubahan data menaikkan nomor versi (pembaruan otomatis) ---------- */
function submitListing() { return withTouch_(submitListing_impl_, arguments); }
function editListing() { return withTouch_(editListing_impl_, arguments); }
function sellerAction() { return withTouch_(sellerAction_impl_, arguments); }
function adminAction() { return withTouch_(adminAction_impl_, arguments); }
function adminInvoiceAction() { return withTouch_(adminInvoiceAction_impl_, arguments); }
function adminReportAction() { return withTouch_(adminReportAction_impl_, arguments); }
function adminUserAction() { return withTouch_(adminUserAction_impl_, arguments); }
function adminSavePricing() { return withTouch_(adminSavePricing_impl_, arguments); }
function adminSavePromo() { return withTouch_(adminSavePromo_impl_, arguments); }
function adminPromoAction() { return withTouch_(adminPromoAction_impl_, arguments); }
function adminSaveWholesale() { return withTouch_(adminSaveWholesale_impl_, arguments); }
function adminWholesaleAction() { return withTouch_(adminWholesaleAction_impl_, arguments); }
function dailyMaintenance() { return withTouch_(dailyMaintenance_impl_, arguments); }
function updateProfile() { return withTouch_(updateProfile_impl_, arguments); }

/* =====================================================================
 * v4.0 — RATING BINTANG DENGAN KODE UNIK
 * Kode unik (per pembeli per produk) baru muncul ketika pembeli menekan "Hubungi penjual".
 * Kode dipakai pembeli untuk memberi bintang (1x per kode). Penjual tidak bisa menilai produknya sendiri.
 * ===================================================================== */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function genRateCode_(csh) {
  for (let t = 0; t < 20; t++) {
    const hex = Utilities.getUuid().replace(/-/g, "");
    let c = "RT-";
    for (let i = 0; i < 6; i++) c += CODE_ALPHABET.charAt(parseInt(hex.slice(i * 2, i * 2 + 2), 16) % CODE_ALPHABET.length);
    if (!findRow_(csh, "code", c)) return c;
  }
  throw new Error("Gagal membuat kode unik. Coba lagi.");
}

function getContactCode(token, productId) {
  const u = auth_(token);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = SpreadsheetApp.getActive();
    const psh = ss.getSheetByName(SHEETS.PRODUCTS);
    const csh = ss.getSheetByName(SHEETS.CONTACT_CODES);
    const row = findProductRow_(psh, String(productId || ""));
    if (!row) throw new Error("Iklan tidak ditemukan atau sudah tidak tayang.");
    const p = getRowObject_(psh, row);
    if (p.status !== "ACTIVE") throw new Error("Iklan ini sudah tidak tayang.");
    if (p.seller_id === u.user_id) throw new Error("Ini iklan Anda sendiri.");

    const mine = readObjects_(csh).filter(function(c) { return c.buyer_id === u.user_id; });
    const ex = mine.filter(function(c) { return c.product_id === p.product_id; })[0];
    if (ex) return { code: String(ex.code), rated: on_(ex.rated), blocked: String(ex.rated).toUpperCase() === "BLOCKED", isNew: false };

    const dayAgo = Date.now() - 86400000;
    const today = mine.filter(function(c) { return new Date(c.created_at).getTime() > dayAgo; }).length;
    if (today >= 30) throw new Error("Batas 30 kode baru per hari tercapai. Coba lagi besok.");

    const seller = readObjects_(ss.getSheetByName(SHEETS.USERS)).filter(function(x) { return x.user_id === p.seller_id; })[0] || {};
    const code = genRateCode_(csh);
    appendRow_(csh, HEADERS.CONTACT_CODES, {
      code: code, created_at: new Date(), product_id: p.product_id, product_title: p.title,
      seller_id: p.seller_id, seller_name: seller.shop_name || seller.name || p.seller_name,
      buyer_id: u.user_id, rated: false
    });
    log_("USER:" + u.user_id, "CONTACT_CODE", p.product_id, code);
    return { code: code, rated: false, isNew: true };
  } finally {
    lock.releaseLock();
  }
}

function getMyCodes(token) {
  const u = auth_(token);
  const ss = SpreadsheetApp.getActive();
  const rated = {};
  readObjects_(ss.getSheetByName(SHEETS.RATINGS)).forEach(function(r) {
    if (r.buyer_id === u.user_id) rated[String(r.code)] = { stars: Number(r.stars) || 0, comment: String(r.comment || "") };
  });
  return readObjects_(ss.getSheetByName(SHEETS.CONTACT_CODES))
    .filter(function(c) { return c.buyer_id === u.user_id; })
    .reverse().slice(0, 100)
    .map(function(c) {
      const r = rated[String(c.code)];
      return {
        code: String(c.code), productId: c.product_id, title: c.product_title, sellerName: c.seller_name,
        createdAt: iso_(c.created_at), rated: !!r || on_(c.rated), blocked: String(c.rated).toUpperCase() === "BLOCKED", note: String(c.note || ""), stars: r ? r.stars : 0, comment: r ? r.comment : ""
      };
    });
}

function rateByCode_impl_(token, code, stars, comment) {
  const u = auth_(token);
  code = String(code || "").toUpperCase().replace(/\s/g, "");
  if (!/^RT-[A-Z0-9]{6}$/.test(code)) throw new Error("Format kode tidak valid. Contoh: RT-7K3M9Q.");
  const n = Math.round(Number(stars));
  if (!Number.isFinite(n) || n < 1 || n > 5) throw new Error("Pilih jumlah bintang 1 sampai 5.");
  const text = String(comment || "").trim().slice(0, 200);

  const cache = CacheService.getScriptCache();
  const fk = "rf_" + u.user_id;
  if (Number(cache.get(fk) || 0) >= 10) throw new Error("Terlalu banyak kode salah. Coba lagi dalam 1 jam.");

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = SpreadsheetApp.getActive();
    const csh = ss.getSheetByName(SHEETS.CONTACT_CODES);
    const row = findRow_(csh, "code", code);
    const c = row ? getRowObject_(csh, row) : null;
    if (!c || c.buyer_id !== u.user_id) {
      cache.put(fk, String(Number(cache.get(fk) || 0) + 1), 3600);
      throw new Error("Kode tidak ditemukan atau bukan milik akun Anda.");
    }
    if (c.seller_id === u.user_id) throw new Error("Anda tidak dapat menilai produk sendiri.");
    if (String(c.rated).toUpperCase() === "BLOCKED") throw new Error("Kode ini diblokir admin karena penilaian sebelumnya melanggar ketentuan.");
    const rsh = ss.getSheetByName(SHEETS.RATINGS);
    const rrow = findRow_(rsh, "code", code);
    if (rrow) {
      // Satu pembeli = satu penilaian per produk, tetapi boleh diperbarui (jumlah penilaian tidak bertambah)
      rsh.getRange(rrow, col_(rsh, "stars")).setValue(n);
      rsh.getRange(rrow, col_(rsh, "comment")).setValue(text);
      rsh.getRange(rrow, col_(rsh, "updated_at")).setValue(new Date());
      csh.getRange(row, col_(csh, "rated")).setValue(true);
      log_("USER:" + u.user_id, "RATE_UPDATE", c.product_id, n + " bintang (" + code + ")");
      return { updated: true, message: "Penilaian Anda untuk \"" + c.product_title + "\" diperbarui menjadi " + n + " bintang." };
    }

    appendRow_(rsh, HEADERS.RATINGS, {
      rating_id: "RTG-" + Utilities.getUuid().slice(0, 8).toUpperCase(), created_at: new Date(), code: code,
      product_id: c.product_id, product_title: c.product_title, seller_id: c.seller_id,
      buyer_id: u.user_id, buyer_name: u.name, stars: n, comment: text
    });
    csh.getRange(row, col_(csh, "rated")).setValue(true);
    csh.getRange(row, col_(csh, "note")).setValue("");
    log_("USER:" + u.user_id, "RATE", c.product_id, n + " bintang (" + code + ")");
    return { message: "Terima kasih! Penilaian " + n + " bintang untuk \"" + c.product_title + "\" tersimpan." };
  } finally {
    lock.releaseLock();
  }
}
function rateByCode() { return withTouch_(rateByCode_impl_, arguments); }

// Publik: ulasan terbaru satu produk (nama pembeli disamarkan)
function getProductReviews(productId) {
  const rows = readObjects_(SpreadsheetApp.getActive().getSheetByName(SHEETS.RATINGS))
    .filter(function(r) { return r.product_id === String(productId || ""); });
  let sum = 0;
  rows.forEach(function(r) { sum += Number(r.stars) || 0; });
  return {
    count: rows.length,
    avg: rows.length ? Math.round(sum / rows.length * 10) / 10 : 0,
    reviews: rows.slice().reverse().slice(0, 10).map(function(r) {
      const nm = String(r.buyer_name || "Pembeli").trim();
      return { name: (nm.charAt(0) || "P").toUpperCase() + "***", stars: Number(r.stars) || 0, comment: String(r.comment || ""), date: iso_(r.updated_at || r.created_at), updated: !!r.updated_at };
    })
  };
}

/* =====================================================================
 * v4.4 — PERPANJANGAN (berbayar / gratis), PERPANJANGAN MASSAL, MODERASI PENILAIAN
 * ===================================================================== */
function adminSaveRenewSettings_impl_(token, f) {
  const a = owner_(token);
  f = f || {};
  const feeRaw = String(f.renewFee === undefined || f.renewFee === null ? "" : f.renewFee).trim();
  const daysRaw = String(f.renewDays === undefined || f.renewDays === null ? "" : f.renewDays).trim();
  if (feeRaw !== "") {
    const n = Number(feeRaw);
    if (!Number.isFinite(n) || n < 0) throw new Error("Harga perpanjangan tidak valid (angka 0 atau lebih, atau kosongkan).");
  }
  if (daysRaw !== "") {
    const d = Number(daysRaw);
    if (!Number.isFinite(d) || d < 1 || d > 365) throw new Error("Lama perpanjangan harus 1–365 hari (atau kosongkan = sama dengan masa tayang).");
  }
  setSetting_("RENEW_FEE", feeRaw === "" ? "" : Math.round(Number(feeRaw)));
  setSetting_("RENEW_DAYS", daysRaw === "" ? "" : Math.round(Number(daysRaw)));
  log_("ADMIN:" + a.user_id, "SAVE_RENEW_SETTINGS", "", "Harga perpanjangan " + (feeRaw === "" ? "= harga dasar" : "Rp" + feeRaw) + ", lama " + (daysRaw === "" ? "= masa tayang" : daysRaw + " hari"));
  return { message: "Pengaturan perpanjangan disimpan.", data: adminGetPricing(token) };
}

// Bonus perpanjangan gratis untuk semua iklan sekaligus
function adminBulkExtend_impl_(token, days, scope) {
  const a = owner_(token);
  const d = Math.floor(Number(days));
  if (!Number.isFinite(d) || d < 1 || d > 365) throw new Error("Jumlah hari harus 1–365.");
  const includeExpired = String(scope) === "all";
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.PRODUCTS);
    const now = Date.now();
    let nActive = 0, nExpired = 0;
    readObjectsWithRows_(sh).forEach(function(x) {
      const p = x.data;
      if (!p.published_at) return;
      const exp = p.expires_at ? new Date(p.expires_at).getTime() : 0;
      if (p.status === "ACTIVE") {
        sh.getRange(x.row, col_(sh, "expires_at")).setValue(addDays_(new Date(Math.max(now, exp)), d));
        nActive++;
      } else if (includeExpired && p.status === "EXPIRED" && p.photo_ids && !p.photo_deleted_at) {
        sh.getRange(x.row, col_(sh, "expires_at")).setValue(addDays_(new Date(now), d));
        sh.getRange(x.row, col_(sh, "status")).setValue("ACTIVE");
        sh.getRange(x.row, col_(sh, "cleanup_after")).clearContent();
        nExpired++;
      }
    });
    log_("ADMIN:" + a.user_id, "BULK_EXTEND", "", "+" + d + " hari: " + nActive + " aktif, " + nExpired + " kedaluwarsa dihidupkan");
    return { message: "Masa tayang ditambah " + d + " hari (gratis) untuk " + nActive + " iklan aktif" + (includeExpired ? " dan " + nExpired + " iklan kedaluwarsa dihidupkan kembali." : ".") };
  } finally {
    lock.releaseLock();
  }
}

// Moderasi penilaian: hapus (opsional blokir kode agar pembeli tidak bisa menilai ulang)
function adminDeleteRating_impl_(token, ratingId, reason, block) {
  const a = admin_(token);
  const why = String(reason || "").trim().slice(0, 300);
  if (why.length < 5) throw new Error("Alasan penghapusan wajib diisi minimal 5 karakter.");
  const ss = SpreadsheetApp.getActive();
  const rsh = ss.getSheetByName(SHEETS.RATINGS);
  const row = findRow_(rsh, "rating_id", String(ratingId || ""));
  if (!row) throw new Error("Penilaian tidak ditemukan (mungkin sudah dihapus).");
  const r = getRowObject_(rsh, row);
  rsh.deleteRow(row);
  const csh = ss.getSheetByName(SHEETS.CONTACT_CODES);
  const crow = findRow_(csh, "code", String(r.code));
  const doBlock = block === true || String(block) === "true";
  if (crow) {
    csh.getRange(crow, col_(csh, "rated")).setValue(doBlock ? "BLOCKED" : false);
    csh.getRange(crow, col_(csh, "note")).setValue("Penilaian dihapus admin: " + why);
  }
  log_("ADMIN:" + a.user_id, "DELETE_RATING", r.product_id, (doBlock ? "[kode diblokir] " : "") + why + " (" + r.rating_id + ")");
  return { message: doBlock ? "Penilaian dihapus dan kode diblokir." : "Penilaian dihapus. Pembeli masih dapat menilai ulang dengan kodenya." };
}

function adminSaveRenewSettings() { return withTouch_(adminSaveRenewSettings_impl_, arguments); }
function adminBulkExtend() { return withTouch_(adminBulkExtend_impl_, arguments); }
function adminDeleteRating() { return withTouch_(adminDeleteRating_impl_, arguments); }
