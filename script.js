const STORAGE_KEY = "aplikasi_kas_transaksi_v2";
const SESSION_KEY = "aplikasi_kas_session_v2";
const LAST_UPDATE_KEY = "aplikasi_kas_last_update_v2";
const LOGIN_HISTORY_KEY = "aplikasi_kas_login_history_v2";
const LOGIN_RECORDED_KEY = "aplikasi_kas_login_recorded_v2";

// Daftar akun pengguna dan hak akses (role)
const ACCOUNTS = [
  {
    username: "admin",
    password: "persiB1933",
    name: "Administrator",
    role: "admin" // Dapat mengelola: Lihat, Tambah, Hapus transaksi
  },
  {
    username: "user",
    password: "user123",
    name: "User Pengamat",
    role: "user" // Hanya dapat melihat tabel transaksi & saldo
  },
  {
    username: "arya",
    password: "Arya123",
    name: "Arya",
    role: "user" // Hanya dapat melihat tabel transaksi & saldo
  },
  {
    username: "widhi",
    password: "Widhi123",
    name: "Widhi",
    role: "user" // Hanya dapat melihat tabel transaksi & saldo
  },
  {
    username: "wildan",
    password: "Wildan123",
    name: "Wildan",
    role: "user" // Hanya dapat melihat tabel transaksi & saldo
  }
];

// Data awal contoh jika localStorage masih kosong
const defaultTransaksi = [
  {
    id: 1,
    tanggal: "2026-12-01",
    keterangan: "Saldo Awal Kas",
    debit: 1500000,
    kredit: 0
  },
  {
    id: 2,
    tanggal: "2026-12-02",
    keterangan: "Pembelian Alat Tulis Kantor",
    debit: 0,
    kredit: 250000
  }
];

let daftarTransaksi = loadTransaksi();
let currentUser = loadSession();
let selectedId = null;

// Elemen Login
const loginView = document.getElementById("loginView");
const appView = document.getElementById("appView");
const formLogin = document.getElementById("formLogin");
const loginUsername = document.getElementById("loginUsername");
const loginPassword = document.getElementById("loginPassword");
const errorLogin = document.getElementById("errorLogin");

// Elemen Header & Role UI
const roleBadge = document.getElementById("roleBadge");
const welcomeText = document.getElementById("welcomeText");
const btnLogout = document.getElementById("btnLogout");
const adminToolbar = document.getElementById("adminToolbar");
const userNotice = document.getElementById("userNotice");
const adminHint = document.getElementById("adminHint");
const loginTicker = document.getElementById("loginTicker");
const loginTickerText = document.getElementById("loginTickerText");

// Elemen Tabel & Aksi Admin
const tbodyKas = document.getElementById("tbodyKas");
const saldoAkhirEl = document.getElementById("saldoAkhir");
const totalSaldoMasukEl = document.getElementById("totalSaldoMasuk");
const totalSaldoKeluarEl = document.getElementById("totalSaldoKeluar");
const btnBukaTambah = document.getElementById("btnBukaTambah");
const btnBukaHapus = document.getElementById("btnBukaHapus");
const btnLaporanPdf = document.getElementById("btnLaporanPdf");
const btnLaporanUser = document.getElementById("btnLaporanUser");
const modalLaporan = document.getElementById("modalLaporan");
const judulLaporan = document.getElementById("judulLaporan");
const reportFileName = document.getElementById("reportFileName");
const reportPreview = document.getElementById("reportPreview");
const reportShareNote = document.getElementById("reportShareNote");
const btnDownloadReport = document.getElementById("btnDownloadReport");
const btnShareReport = document.getElementById("btnShareReport");
const btnCloseReport = document.getElementById("btnCloseReport");
let currentReportPdf = null;

// Modal Tambah
const modalTambah = document.getElementById("modalTambah");
const formTambah = document.getElementById("formTambah");
const inputTanggal = document.getElementById("inputTanggal");
const inputKeterangan = document.getElementById("inputKeterangan");
const inputDebit = document.getElementById("inputDebit");
const inputKredit = document.getElementById("inputKredit");
const errorTambah = document.getElementById("errorTambah");
const btnBatalTambah = document.getElementById("btnBatalTambah");

// Modal Hapus
const modalHapus = document.getElementById("modalHapus");
const selectHapus = document.getElementById("selectHapus");
const detailHapus = document.getElementById("detailHapus");
const btnKonfirmasiHapus = document.getElementById("btnKonfirmasiHapus");
const btnBatalHapus = document.getElementById("btnBatalHapus");

function isAdmin() {
  return currentUser && currentUser.role === "admin";
}

function loadSession() {
  const saved = sessionStorage.getItem(SESSION_KEY);
  if (!saved) return null;
  try {
    return JSON.parse(saved);
  } catch (e) {
    return null;
  }
}

function saveSession(user) {
  currentUser = user;
  if (user) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
  } else {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(LOGIN_RECORDED_KEY);
  }
}

function loadTransaksi() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch (e) {
      return [...defaultTransaksi];
    }
  }
  return [...defaultTransaksi];
}

function getTodayIso() {
  const now = new Date();
  const tahun = now.getFullYear();
  const bulan = String(now.getMonth() + 1).padStart(2, "0");
  const hari = String(now.getDate()).padStart(2, "0");
  return `${tahun}-${bulan}-${hari}`;
}

function saveTransaksi() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(daftarTransaksi));
  localStorage.setItem(LAST_UPDATE_KEY, getTodayIso());
}

function loadLastUpdate() {
  const saved = localStorage.getItem(LAST_UPDATE_KEY);
  if (/^\d{4}-\d{2}-\d{2}$/.test(saved || "")) return saved;

  const tanggalTerbaru = daftarTransaksi
    .map((item) => item.tanggal)
    .filter((tanggal) => /^\d{4}-\d{2}-\d{2}$/.test(tanggal || ""))
    .sort()
    .pop();
  return tanggalTerbaru || getTodayIso();
}

function formatRupiah(angka) {
  return "Rp " + Number(angka || 0).toLocaleString("id-ID");
}

function formatTanggal(isoDate) {
  if (!isoDate) return "-";
  const [tahun, bulan, hari] = isoDate.split("-");
  return `${hari}/${bulan}/${tahun}`;
}

function formatTanggalPanjang(isoDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate || "")) return "-";
  const namaBulan = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  const [tahun, bulan, hari] = isoDate.split("-").map(Number);
  return `${hari} ${namaBulan[bulan - 1]} ${tahun}`;
}

function updateUserNotice() {
  if (!currentUser || isAdmin()) return;
  userNotice.innerHTML = `Selamat datang <strong>${escapeHtml(currentUser.name)}</strong>, berikut data kas per ${formatTanggalPanjang(getTodayIso())}. Data terakhir diperbarui pada ${formatTanggalPanjang(loadLastUpdate())}.`;
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function loadLoginHistory() {
  const saved = localStorage.getItem(LOGIN_HISTORY_KEY);
  if (!saved) return [];
  try {
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function recordLoginHistory(user) {
  if (!user) return;
  const history = loadLoginHistory();
  history.unshift({
    username: user.username,
    name: user.name,
    role: user.role,
    loginAt: new Date().toISOString()
  });
  localStorage.setItem(LOGIN_HISTORY_KEY, JSON.stringify(history.slice(0, 50)));
  sessionStorage.setItem(LOGIN_RECORDED_KEY, user.username);
}

function ensureCurrentSessionRecorded() {
  if (currentUser && sessionStorage.getItem(LOGIN_RECORDED_KEY) !== currentUser.username) {
    recordLoginHistory(currentUser);
  }
}

function formatLoginTime(isoDateTime) {
  const date = new Date(isoDateTime);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function renderLoginTicker() {
  const history = loadLoginHistory().slice(0, 10);
  if (history.length === 0) {
    loginTickerText.textContent = "Riwayat Login: belum ada riwayat login tercatat.";
    return;
  }

  const items = history.map((item) => {
    const name = item.name || item.username || "-";
    const username = item.username ? ` (@${item.username})` : "";
    return `${name}${username} masuk ${formatLoginTime(item.loginAt)}`;
  });
  loginTickerText.textContent = `Riwayat Login: ${items.join(" • ")}`;
}

function sanitizePdfText(text) {
  return String(text || "")
    .replace(/•/g, "-")
    .replace(/[^\x20-\x7E]/g, "");
}

function escapePdfText(text) {
  return sanitizePdfText(text)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapText(text, width) {
  const words = sanitizePdfText(text).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines = [];
  let current = "";
  words.forEach((word) => {
    if (word.length > width) {
      if (current) lines.push(current);
      for (let i = 0; i < word.length; i += width) {
        lines.push(word.slice(i, i + width));
      }
      current = "";
      return;
    }
    const next = current ? `${current} ${word}` : word;
    if (next.length > width) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  });
  if (current) lines.push(current);
  return lines;
}

function buildPdf(lines) {
  const pages = [];
  let page = [];
  let y = 800;
  lines.forEach((line) => {
    const size = line.size || 10;
    const gap = line.gap || size + 6;
    if (y < 50) {
      pages.push(page);
      page = [];
      y = 800;
    }
    page.push({ text: line.text || "", font: line.font || "F1", size, y });
    y -= gap;
  });
  pages.push(page);

  const pageObjectIds = [];
  const contentObjectIds = [];
  let nextId = 6;
  pages.forEach(() => {
    pageObjectIds.push(nextId++);
    contentObjectIds.push(nextId++);
  });

  const objects = new Map();
  objects.set(1, "<< /Type /Catalog /Pages 2 0 R >>");
  objects.set(2, `<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`);
  objects.set(3, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  objects.set(4, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
  objects.set(5, "<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>");

  pages.forEach((pageLines, index) => {
    const content = pageLines
      .map((line) => `BT /${line.font} ${line.size} Tf 36 ${line.y} Td (${escapePdfText(line.text)}) Tj ET`)
      .join("\n");
    objects.set(pageObjectIds[index], `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${contentObjectIds[index]} 0 R >>`);
    objects.set(contentObjectIds[index], `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  });

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  const maxId = nextId - 1;
  for (let id = 1; id <= maxId; id++) {
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${objects.get(id)}\nendobj\n`;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${maxId + 1}\n0000000000 65535 f \n`;
  for (let id = 1; id <= maxId; id++) {
    pdf += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${maxId + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return pdf;
}

function closeReportMenu() {
  modalLaporan.classList.add("hidden");
  reportPreview.removeAttribute("src");
  if (currentReportPdf) {
    URL.revokeObjectURL(currentReportPdf.url);
    currentReportPdf = null;
  }
}

function openReportMenu(filename, lines, title) {
  if (!isAdmin()) return;
  if (currentReportPdf) {
    URL.revokeObjectURL(currentReportPdf.url);
  }
  const blob = new Blob([buildPdf(lines)], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  currentReportPdf = { filename, blob, url, title };
  judulLaporan.textContent = title;
  reportFileName.textContent = filename;
  reportPreview.src = url;
  reportShareNote.textContent = "Pilih Download PDF untuk menyimpan file, atau Share / Email untuk mengirim PDF.";
  btnDownloadReport.href = url;
  btnDownloadReport.download = filename;
  modalLaporan.classList.remove("hidden");
}

async function shareCurrentReport() {
  if (!currentReportPdf) return;
  const { filename, blob, title } = currentReportPdf;
  const file = new File([blob], filename, { type: "application/pdf" });
  const shareData = {
    title,
    text: `${title} KAS P2U PAM 1`,
    files: [file]
  };

  if (navigator.canShare && navigator.canShare(shareData)) {
    try {
      await navigator.share(shareData);
      return;
    } catch (error) {
      if (error && error.name === "AbortError") return;
    }
  }

  reportShareNote.textContent = "Browser ini tidak mendukung kirim lampiran langsung. PDF akan diunduh, lalu aplikasi email dibuka; lampirkan file PDF yang baru diunduh.";
  btnDownloadReport.click();
  const subject = encodeURIComponent(`${title} KAS P2U PAM 1`);
  const body = encodeURIComponent(`Terlampir ${title} KAS P2U PAM 1. Jika lampiran belum otomatis terpasang, lampirkan file ${filename} yang baru diunduh.`);
  setTimeout(() => {
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  }, 400);
}

function buildCashReportLines() {
  let saldoBerjalan = 0;
  let totalSaldoMasuk = 0;
  let totalSaldoKeluar = 0;
  const rows = [];

  daftarTransaksi.forEach((item, index) => {
    const debit = Number(item.debit) || 0;
    const kredit = Number(item.kredit) || 0;
    totalSaldoMasuk += debit;
    totalSaldoKeluar += kredit;
    saldoBerjalan += debit - kredit;
    const keteranganLines = wrapText(item.keterangan || "-", 30);
    keteranganLines.forEach((keterangan, lineIndex) => {
      rows.push([
        lineIndex === 0 ? String(index + 1).padStart(3) : "   ",
        lineIndex === 0 ? formatTanggal(item.tanggal).padEnd(10) : " ".repeat(10),
        keterangan.padEnd(30),
        lineIndex === 0 ? formatRupiah(debit).padStart(14) : " ".repeat(14),
        lineIndex === 0 ? formatRupiah(kredit).padStart(14) : " ".repeat(14),
        lineIndex === 0 ? formatRupiah(saldoBerjalan).padStart(14) : " ".repeat(14)
      ].join(" "));
    });
  });

  const lines = [
    { text: "KAS P2U PAM 1", font: "F2", size: 16, gap: 22 },
    { text: "Laporan Kas", font: "F2", size: 12, gap: 18 },
    { text: `Tanggal cetak: ${formatLoginTime(new Date().toISOString())}`, size: 10, gap: 16 },
    { text: `Total Saldo Masuk: ${formatRupiah(totalSaldoMasuk)}`, size: 10 },
    { text: `Total Saldo Keluar: ${formatRupiah(totalSaldoKeluar)}`, size: 10 },
    { text: `Saldo Akhir: ${formatRupiah(saldoBerjalan)}`, size: 10, gap: 20 },
    { text: ["No".padStart(3), "Tanggal".padEnd(10), "Keterangan".padEnd(30), "Debit".padStart(14), "Kredit".padStart(14), "Saldo".padStart(14)].join(" "), font: "F3", size: 7.5 },
    { text: "-".repeat(90), font: "F3", size: 7.5 }
  ];

  if (rows.length === 0) {
    lines.push({ text: "Belum ada data transaksi kas.", font: "F3", size: 7.5 });
  } else {
    rows.forEach((row) => lines.push({ text: row, font: "F3", size: 7.5 }));
  }
  return lines;
}

function buildUserReportLines() {
  const history = loadLoginHistory();
  const lines = [
    { text: "KAS P2U PAM 1", font: "F2", size: 16, gap: 22 },
    { text: "Laporan User - Riwayat Login", font: "F2", size: 12, gap: 18 },
    { text: `Tanggal cetak: ${formatLoginTime(new Date().toISOString())}`, size: 10, gap: 20 },
    { text: ["No".padStart(3), "Nama".padEnd(22), "Username".padEnd(16), "Role".padEnd(14), "Waktu Login".padEnd(30)].join(" "), font: "F3", size: 7.5 },
    { text: "-".repeat(89), font: "F3", size: 7.5 }
  ];

  if (history.length === 0) {
    lines.push({ text: "Belum ada riwayat login tercatat.", font: "F3", size: 7.5 });
    return lines;
  }

  history.forEach((item, index) => {
    const roleLabel = item.role === "admin" ? "Administrator" : "User";
    const nameLines = wrapText(item.name || item.username || "-", 22);
    nameLines.forEach((name, lineIndex) => {
      lines.push({
        text: [
          lineIndex === 0 ? String(index + 1).padStart(3) : "   ",
          name.padEnd(22),
          lineIndex === 0 ? String(item.username || "-").slice(0, 16).padEnd(16) : " ".repeat(16),
          lineIndex === 0 ? roleLabel.padEnd(14) : " ".repeat(14),
          lineIndex === 0 ? formatLoginTime(item.loginAt).slice(0, 30).padEnd(30) : " ".repeat(30)
        ].join(" "),
        font: "F3",
        size: 7.5
      });
    });
  });
  return lines;
}

// --- Logika Autentikasi & Tampilan Per Role ---
function updateAuthView() {
  if (!currentUser) {
    loginView.classList.remove("hidden");
    appView.classList.add("hidden");
    modalTambah.classList.add("hidden");
    modalHapus.classList.add("hidden");
    loginTicker.classList.add("hidden");
    selectedId = null;
    return;
  }

  loginView.classList.add("hidden");
  appView.classList.remove("hidden");

  if (isAdmin()) {
    roleBadge.textContent = "Menu Admin";
    roleBadge.className = "role-badge admin";
    welcomeText.textContent = `Masuk sebagai ${currentUser.name} (Kelola Data)`;
    adminToolbar.classList.remove("hidden");
    adminHint.classList.remove("hidden");
    loginTicker.classList.remove("hidden");
    renderLoginTicker();
    userNotice.classList.add("hidden");
  } else {
    roleBadge.textContent = "Menu User";
    roleBadge.className = "role-badge user";
    welcomeText.textContent = `Masuk sebagai ${currentUser.name} (Hanya Lihat)`;
    adminToolbar.classList.add("hidden");
    adminHint.classList.add("hidden");
    loginTicker.classList.add("hidden");
    updateUserNotice();
    userNotice.classList.remove("hidden");
    selectedId = null;
  }

  renderTabel();
}

formLogin.addEventListener("submit", (e) => {
  e.preventDefault();
  const usernameInput = loginUsername.value.trim().toLowerCase();
  const passwordInput = loginPassword.value;

  const matchedUser = ACCOUNTS.find(
    (acc) => acc.username.toLowerCase() === usernameInput && acc.password === passwordInput
  );

  if (!matchedUser) {
    errorLogin.textContent = "Username atau password salah. Silakan coba lagi.";
    errorLogin.classList.remove("hidden");
    return;
  }

  errorLogin.classList.add("hidden");
  formLogin.reset();
  const sessionUser = {
    username: matchedUser.username,
    name: matchedUser.name,
    role: matchedUser.role
  };
  saveSession(sessionUser);
  recordLoginHistory(sessionUser);
  updateAuthView();
});

btnLogout.addEventListener("click", () => {
  saveSession(null);
  updateAuthView();
});

btnLaporanPdf.addEventListener("click", () => {
  openReportMenu(`laporan-kas-p2u-pam-1-${getTodayIso().replace(/-/g, "")}.pdf`, buildCashReportLines(), "Laporan Kas PDF");
});

btnLaporanUser.addEventListener("click", () => {
  openReportMenu(`laporan-user-p2u-pam-1-${getTodayIso().replace(/-/g, "")}.pdf`, buildUserReportLines(), "Laporan User PDF");
});

btnShareReport.addEventListener("click", shareCurrentReport);
btnCloseReport.addEventListener("click", closeReportMenu);
modalLaporan.addEventListener("click", (e) => {
  if (e.target === modalLaporan) closeReportMenu();
});

// --- Render Tabel Kas ---
function renderTabel() {
  tbodyKas.innerHTML = "";
  let saldoBerjalan = 0;
  let totalSaldoMasuk = 0;
  let totalSaldoKeluar = 0;

  if (daftarTransaksi.length === 0) {
    const emptyMsg = isAdmin()
      ? "Belum ada data transaksi kas. Klik <strong>+ Tambah Transaksi</strong> untuk memulai."
      : "Belum ada data transaksi kas yang tercatat.";
    tbodyKas.innerHTML = `
      <tr>
        <td colspan="6" class="empty-state">${emptyMsg}</td>
      </tr>
    `;
    saldoAkhirEl.textContent = formatRupiah(0);
    totalSaldoMasukEl.textContent = formatRupiah(0);
    totalSaldoKeluarEl.textContent = formatRupiah(0);
    btnBukaHapus.disabled = true;
    selectedId = null;
    return;
  }

  btnBukaHapus.disabled = false;

  daftarTransaksi.forEach((item, index) => {
    const debit = Number(item.debit) || 0;
    const kredit = Number(item.kredit) || 0;
    totalSaldoMasuk += debit;
    totalSaldoKeluar += kredit;
    saldoBerjalan += debit - kredit;

    const tr = document.createElement("tr");
    if (isAdmin()) {
      tr.classList.add("clickable");
      if (item.id === selectedId) {
        tr.classList.add("selected");
      }
      tr.addEventListener("click", () => {
        selectedId = selectedId === item.id ? null : item.id;
        renderTabel();
      });
    }

    tr.innerHTML = `
      <td class="col-no">${index + 1}</td>
      <td class="col-tanggal">${formatTanggal(item.tanggal)}</td>
      <td>${escapeHtml(item.keterangan)}</td>
      <td class="col-angka text-debit">${debit > 0 ? formatRupiah(debit) : "-"}</td>
      <td class="col-angka text-kredit">${kredit > 0 ? formatRupiah(kredit) : "-"}</td>
      <td class="col-angka text-saldo">${formatRupiah(saldoBerjalan)}</td>
    `;

    tbodyKas.appendChild(tr);
  });

  saldoAkhirEl.textContent = formatRupiah(saldoBerjalan);
  totalSaldoMasukEl.textContent = formatRupiah(totalSaldoMasuk);
  totalSaldoKeluarEl.textContent = formatRupiah(totalSaldoKeluar);
}

// --- Alur Tambah Transaksi (Khusus Admin) ---
btnBukaTambah.addEventListener("click", () => {
  if (!isAdmin()) return;
  formTambah.reset();
  inputTanggal.value = new Date().toISOString().split("T")[0];
  errorTambah.classList.add("hidden");
  modalTambah.classList.remove("hidden");
  inputKeterangan.focus();
});

btnBatalTambah.addEventListener("click", () => {
  modalTambah.classList.add("hidden");
});

formTambah.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!isAdmin()) return;

  const tanggal = inputTanggal.value;
  const keterangan = inputKeterangan.value.trim();
  const debit = Number(inputDebit.value) || 0;
  const kredit = Number(inputKredit.value) || 0;

  if (!tanggal || !keterangan) {
    tampilkanError("Tanggal dan keterangan wajib diisi.");
    return;
  }

  if (debit <= 0 && kredit <= 0) {
    tampilkanError("Isi nominal Debit atau Kredit lebih dari 0.");
    return;
  }

  if (debit > 0 && kredit > 0) {
    tampilkanError("Isi salah satu saja: Debit (Kas Masuk) atau Kredit (Kas Keluar).");
    return;
  }

  const transaksiBaru = {
    id: Date.now(),
    tanggal,
    keterangan,
    debit,
    kredit
  };

  daftarTransaksi.push(transaksiBaru);
  saveTransaksi();
  selectedId = null;
  renderTabel();
  modalTambah.classList.add("hidden");
});

function tampilkanError(pesan) {
  errorTambah.textContent = pesan;
  errorTambah.classList.remove("hidden");
}

// --- Alur Hapus Transaksi (Khusus Admin) ---
btnBukaHapus.addEventListener("click", () => {
  if (!isAdmin() || daftarTransaksi.length === 0) return;

  selectHapus.innerHTML = "";
  daftarTransaksi.forEach((item, index) => {
    const option = document.createElement("option");
    option.value = item.id;
    const nominal = item.debit > 0
      ? `Debit ${formatRupiah(item.debit)}`
      : `Kredit ${formatRupiah(item.kredit)}`;
    option.textContent = `No. ${index + 1} - ${formatTanggal(item.tanggal)} - ${item.keterangan} (${nominal})`;
    selectHapus.appendChild(option);
  });

  if (selectedId && daftarTransaksi.some((t) => t.id === selectedId)) {
    selectHapus.value = String(selectedId);
  }

  updateDetailHapus();
  modalHapus.classList.remove("hidden");
});

selectHapus.addEventListener("change", updateDetailHapus);

function updateDetailHapus() {
  const idDipilih = Number(selectHapus.value);
  const idx = daftarTransaksi.findIndex((t) => t.id === idDipilih);
  if (idx === -1) return;

  const item = daftarTransaksi[idx];
  detailHapus.innerHTML = `
    Yakin ingin menghapus transaksi <strong>No. ${idx + 1}</strong>?<br />
    <span>Tanggal: <strong>${formatTanggal(item.tanggal)}</strong></span><br />
    <span>Keterangan: <strong>${escapeHtml(item.keterangan)}</strong></span><br />
    <span>Debit: <strong>${formatRupiah(item.debit)}</strong> | Kredit: <strong>${formatRupiah(item.kredit)}</strong></span>
  `;
}

btnKonfirmasiHapus.addEventListener("click", () => {
  if (!isAdmin()) return;
  const idDipilih = Number(selectHapus.value);
  daftarTransaksi = daftarTransaksi.filter((t) => t.id !== idDipilih);
  if (selectedId === idDipilih) {
    selectedId = null;
  }
  saveTransaksi();
  renderTabel();
  modalHapus.classList.add("hidden");
});

btnBatalHapus.addEventListener("click", () => {
  modalHapus.classList.add("hidden");
});

// Tutup modal jika klik di luar kartu modal
modalTambah.addEventListener("click", (e) => {
  if (e.target === modalTambah) modalTambah.classList.add("hidden");
});

modalHapus.addEventListener("click", (e) => {
  if (e.target === modalHapus) modalHapus.classList.add("hidden");
});

// Inisialisasi tampilan saat halaman dibuka
ensureCurrentSessionRecorded();
updateAuthView();
