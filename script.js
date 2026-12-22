import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  setDoc,
  getDoc,
  getDocs,
  query,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  writeBatch
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDlwXThND9l3GB-4aVXzoa3WxO7UjfkQuo",
  authDomain: "ledgerp2u.firebaseapp.com",
  projectId: "ledgerp2u",
  storageBucket: "ledgerp2u.firebasestorage.app",
  messagingSenderId: "953405633418",
  appId: "1:953405633418:web:5e8391330cc53c8d838e73"
};

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
// Cache lokal Firestore: data kas langsung tampil dari cache saat aplikasi
// dibuka lagi, sambil sinkronisasi berjalan di belakang.
let db;
try {
  db = initializeFirestore(firebaseApp, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
  });
} catch (e) {
  db = getFirestore(firebaseApp);
}

const STORAGE_KEY = "aplikasi_kas_transaksi_v2";
const LAST_UPDATE_KEY = "aplikasi_kas_last_update_v2";
const MIGRATED_KEY = "aplikasi_kas_firebase_migrated_v1";
const LOGIN_RECORDED_KEY = "aplikasi_kas_login_recorded_v4";
const IDLE_TIMEOUT_MS = 5 * 60 * 1000;
const LAST_ACTIVITY_KEY = "aplikasi_kas_last_activity_v1";

let daftarTransaksi = [];
let loginHistory = [];
let lastUpdateIso = getTodayIso();
let currentUser = null;
let selectedId = null;
let tampilSemuaTransaksi = false;
let barisTerakhir = [];
let unsubscribeTransactions = null;
let unsubscribeMeta = null;
let unsubscribeLoginHistory = null;
let idleCheckInterval = null;
let lastActivityWriteAt = 0;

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
const btnBukaPassword = document.getElementById("btnBukaPassword");
const adminToolbar = document.getElementById("adminToolbar");
const userNotice = document.getElementById("userNotice");
const adminHint = document.getElementById("adminHint");
const wibClockText = document.getElementById("wibClockText");

// Elemen Tabel & Aksi Admin
const tbodyKas = document.getElementById("tbodyKas");
const saldoAkhirEl = document.getElementById("saldoAkhir");
const totalSaldoMasukEl = document.getElementById("totalSaldoMasuk");
const totalSaldoKeluarEl = document.getElementById("totalSaldoKeluar");
const btnBukaTambah = document.getElementById("btnBukaTambah");
const btnBukaEdit = document.getElementById("btnBukaEdit");
const btnBukaHapus = document.getElementById("btnBukaHapus");
const btnLaporanPdf = document.getElementById("btnLaporanPdf");
const btnLaporanUser = document.getElementById("btnLaporanUser");
const filterBulan = document.getElementById("filterBulan");
const filterCari = document.getElementById("filterCari");
const filterKategori = document.getElementById("filterKategori");
const filterDari = document.getElementById("filterDari");
const filterSampai = document.getElementById("filterSampai");
filterDari.value = getTodayIso();
filterSampai.value = getTodayIso();
const kategoriSummary = document.getElementById("kategoriSummary");
const tanggalLihat = document.getElementById("tanggalLihat");
const perTanggalSummary = document.getElementById("perTanggalSummary");
const perTanggalList = document.getElementById("perTanggalList");
const kategoriDonut = document.getElementById("kategoriDonut");
const modalDiagram = document.getElementById("modalDiagram");
document.getElementById("btnDiagram").addEventListener("click",()=>{
  // Grafik hanya digambar saat modal Analisis dibuka, bukan tiap data berubah.
  renderMonthlyChart();
  renderDailyChart();
  renderKategoriSummary(getFilteredTransactionRows());
  modalDiagram.classList.remove("hidden");
});
document.getElementById("btnTutupDiagram").addEventListener("click",()=>modalDiagram.classList.add("hidden"));
modalDiagram.addEventListener("click",e=>{if(e.target===modalDiagram)modalDiagram.classList.add("hidden");});
const btnEksporCsv = document.getElementById("btnEksporCsv");
const btnRiwayatPerubahan = document.getElementById("btnRiwayatPerubahan");
const modalRiwayat = document.getElementById("modalRiwayat");
const auditList = document.getElementById("auditList");
const btnTutupRiwayat = document.getElementById("btnTutupRiwayat");
const btnBackup = document.getElementById("btnBackup");
const modalBackup = document.getElementById("modalBackup");
const backupStatus = document.getElementById("backupStatus");
const backupError = document.getElementById("backupError");
const inputRestoreBackup = document.getElementById("inputRestoreBackup");
const btnDownloadBackup = document.getElementById("btnDownloadBackup");
const btnPilihRestore = document.getElementById("btnPilihRestore");
const btnRestoreBackup = document.getElementById("btnRestoreBackup");
const btnTutupBackup = document.getElementById("btnTutupBackup");
const monthlyChart = document.getElementById("monthlyChart");
const monthlySummary = document.getElementById("monthlySummary");
const dailyChart = document.getElementById("dailyChart");
const dailySummary = document.getElementById("dailySummary");
let pendingRestore = null;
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
const inputKategori = document.getElementById("inputKategori");
const selectKategori = document.getElementById("selectKategori");
const inputDebit = document.getElementById("inputDebit");
const inputKredit = document.getElementById("inputKredit");
const errorTambah = document.getElementById("errorTambah");
const btnBatalTambah = document.getElementById("btnBatalTambah");

// Modal Edit
const modalEdit = document.getElementById("modalEdit");
const formEdit = document.getElementById("formEdit");
const selectEdit = document.getElementById("selectEdit");
const inputTanggalEdit = document.getElementById("inputTanggalEdit");
const inputKeteranganEdit = document.getElementById("inputKeteranganEdit");
const inputKategoriEdit = document.getElementById("inputKategoriEdit");
const selectKategoriEdit = document.getElementById("selectKategoriEdit");
const inputDebitEdit = document.getElementById("inputDebitEdit");
const inputKreditEdit = document.getElementById("inputKreditEdit");
const errorEdit = document.getElementById("errorEdit");
const btnBatalEdit = document.getElementById("btnBatalEdit");

// Modal Password
const modalPassword = document.getElementById("modalPassword");
const formPassword = document.getElementById("formPassword");
const inputPasswordLama = document.getElementById("inputPasswordLama");
const inputPasswordBaru = document.getElementById("inputPasswordBaru");
const inputPasswordKonfirmasi = document.getElementById("inputPasswordKonfirmasi");
const errorPassword = document.getElementById("errorPassword");
const pesanPassword = document.getElementById("pesanPassword");
const btnBatalPassword = document.getElementById("btnBatalPassword");

// Modal Hapus
const modalHapus = document.getElementById("modalHapus");
const selectHapus = document.getElementById("selectHapus");
const detailHapus = document.getElementById("detailHapus");
const btnKonfirmasiHapus = document.getElementById("btnKonfirmasiHapus");
const btnBatalHapus = document.getElementById("btnBatalHapus");

function isAdmin() {
  return currentUser && currentUser.role === "admin";
}

function markUserActivity() {
  if (!currentUser) return;
  const now = Date.now();
  if (now - lastActivityWriteAt < 5000) return;
  lastActivityWriteAt = now;
  localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
}

function stopIdleLogoutWatcher() {
  if (idleCheckInterval) {
    clearInterval(idleCheckInterval);
    idleCheckInterval = null;
  }
}

async function logoutDueIdle() {
  stopIdleLogoutWatcher();
  localStorage.removeItem(LAST_ACTIVITY_KEY);
  sessionStorage.removeItem(LOGIN_RECORDED_KEY);
  await signOut(auth);
  errorLogin.textContent = "Sesi berakhir karena tidak digunakan selama 5 menit.";
  errorLogin.classList.remove("hidden");
}

async function checkIdleLogout() {
  if (!currentUser) return;
  const lastActivity = Number(localStorage.getItem(LAST_ACTIVITY_KEY) || Date.now());
  if (Date.now() - lastActivity >= IDLE_TIMEOUT_MS) {
    await logoutDueIdle();
  }
}

async function startIdleLogoutWatcher() {
  stopIdleLogoutWatcher();
  const lastActivity = Number(localStorage.getItem(LAST_ACTIVITY_KEY) || 0);
  if (lastActivity && Date.now() - lastActivity >= IDLE_TIMEOUT_MS) {
    await logoutDueIdle();
    return;
  }
  lastActivityWriteAt = 0;
  markUserActivity();
  idleCheckInterval = setInterval(checkIdleLogout, 5000);
}

["pointerdown", "keydown", "touchstart", "input", "change"].forEach((eventName) => {
  window.addEventListener(eventName, markUserActivity, { passive: true });
});
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkIdleLogout(); });
window.addEventListener("focus", checkIdleLogout);

function getTodayIso() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function loadLastUpdate() {
  return lastUpdateIso || getTodayIso();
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

function emailForUsername(username) {
  return `${username}@ledgerp2u.app`;
}

async function loadUserProfile(firebaseUser) {
  const roleSnap = await getDoc(doc(db, "roles", firebaseUser.uid));
  if (!roleSnap.exists()) return null;
  const data = roleSnap.data();
  if (!data || typeof data.username !== "string" || typeof data.name !== "string") return null;
  if (data.role !== "admin" && data.role !== "user") return null;
  return {
    uid: firebaseUser.uid,
    username: data.username,
    name: data.name,
    role: data.role
  };
}

function detectBrowserName(userAgent) {
  const ua = String(userAgent || "");
  if (/SamsungBrowser/i.test(ua)) return "Samsung Internet";
  if (/Edg\//i.test(ua)) return "Microsoft Edge";
  if (/OPR\/|Opera/i.test(ua)) return "Opera";
  if (/Firefox\//i.test(ua)) return "Firefox";
  if (/CriOS\//i.test(ua)) return "Chrome";
  if (/Chrome\//i.test(ua)) return "Chrome";
  if (/Safari\//i.test(ua)) return "Safari";
  return "Browser lain";
}

function detectDeviceType(userAgent) {
  if (navigator.userAgentData && typeof navigator.userAgentData.mobile === "boolean") {
    return navigator.userAgentData.mobile ? "HP" : "PC";
  }
  return /Android|iPhone|iPad|iPod|Mobile|Windows Phone|BlackBerry|Tablet/i.test(String(userAgent || "")) ? "HP" : "PC";
}

async function fetchJsonWithTimeout(url, timeoutMs = 3500) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) return null;
    return await response.json();
  } finally {
    clearTimeout(timeoutId);
  }
}

async function getLoginContext() {
  const userAgent = navigator.userAgent || "";
  const context = {
    ip: "-",
    browser: detectBrowserName(userAgent),
    deviceType: detectDeviceType(userAgent),
    location: "-",
    userAgent
  };

  try {
    if (navigator.brave && await navigator.brave.isBrave()) {
      context.browser = "Brave";
    }
  } catch (e) {
    // Deteksi Brave bersifat opsional.
  }

  try {
    const data = await fetchJsonWithTimeout("https://ipapi.co/json/");
    if (data) {
      context.ip = data.ip || context.ip;
      const locationParts = [data.city, data.region, data.country_name].filter(Boolean);
      if (locationParts.length > 0) {
        context.location = locationParts.join(", ");
      }
    }
  } catch (e) {
    // Lokasi dari IP bersifat perkiraan dan boleh gagal tanpa menghalangi login.
  }

  if (context.ip === "-" || context.location === "-") {
    try {
      const data = await fetchJsonWithTimeout("https://ipwho.is/");
      if (data && data.success !== false) {
        context.ip = data.ip || context.ip;
        const locationParts = [data.city, data.region, data.country].filter(Boolean);
        if (locationParts.length > 0) {
          context.location = locationParts.join(", ");
        }
      }
    } catch (e) {
      // Layanan lokasi cadangan bersifat opsional.
    }
  }

  if (context.ip === "-") {
    try {
      const ipData = await fetchJsonWithTimeout("https://api64.ipify.org?format=json");
      if (ipData && ipData.ip) {
        context.ip = ipData.ip;
      }
    } catch (e) {
      // IP tetap "-" jika layanan IP tidak terjangkau.
    }
  }

  return context;
}

async function recordLoginHistory(user) {
  if (!user) return;
  const loginContext = await getLoginContext();
  await addDoc(collection(db, "loginHistory"), {
    username: user.username,
    name: user.name,
    role: user.role,
    ip: String(loginContext.ip || "-").slice(0, 64),
    browser: String(loginContext.browser || "Browser lain").slice(0, 64),
    deviceType: loginContext.deviceType === "HP" ? "HP" : "PC",
    location: String(loginContext.location || "-").slice(0, 128),
    userAgent: String(loginContext.userAgent || "-").slice(0, 512),
    loginAt: new Date().toISOString(),
    createdAt: serverTimestamp()
  });
}

function stopFirestoreListeners() {
  if (unsubscribeTransactions) unsubscribeTransactions();
  if (unsubscribeMeta) unsubscribeMeta();
  if (unsubscribeLoginHistory) unsubscribeLoginHistory();
  unsubscribeTransactions = null;
  unsubscribeMeta = null;
  unsubscribeLoginHistory = null;
}

function startFirestoreListeners() {
  stopFirestoreListeners();

  unsubscribeTransactions = onSnapshot(
    query(collection(db, "transactions"), orderBy("tanggal", "asc")),
    (snapshot) => {
      daftarTransaksi = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
      daftarTransaksi.sort((a, b) => {
        const tanggalCompare = String(a.tanggal || "").localeCompare(String(b.tanggal || ""));
        if (tanggalCompare !== 0) return tanggalCompare;
        return String(a.createdAtIso || "").localeCompare(String(b.createdAtIso || ""));
      });
      renderTabel();
      updateUserNotice();
    },
    () => {
      daftarTransaksi = [];
      renderTabel();
    }
  );

  unsubscribeMeta = onSnapshot(doc(db, "meta", "app"), (docSnap) => {
    const data = docSnap.exists() ? docSnap.data() : {};
    if (/^\d{4}-\d{2}-\d{2}$/.test(data.lastUpdate || "")) {
      lastUpdateIso = data.lastUpdate;
    }
    updateUserNotice();
  });

  if (isAdmin()) {
    unsubscribeLoginHistory = onSnapshot(
      query(collection(db, "loginHistory"), orderBy("loginAt", "desc"), limit(50)),
      (snapshot) => {
        loginHistory = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
      },
      () => {
        loginHistory = [];
      }
    );
  }
}

async function migrateLocalTransactionsIfNeeded() {
  if (!isAdmin() || localStorage.getItem(MIGRATED_KEY) === "1") return;

  const existing = await getDocs(query(collection(db, "transactions"), limit(1)));
  if (!existing.empty) {
    localStorage.setItem(MIGRATED_KEY, "1");
    return;
  }

  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return;

  let localTransaksi = [];
  try {
    const parsed = JSON.parse(saved);
    localTransaksi = Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return;
  }
  if (localTransaksi.length === 0) return;

  const batch = writeBatch(db);
  const baseTime = Date.now();
  localTransaksi.forEach((item, index) => {
    const ref = doc(collection(db, "transactions"));
    batch.set(ref, {
      tanggal: item.tanggal,
      keterangan: item.keterangan,
      debit: Number(item.debit) || 0,
      kredit: Number(item.kredit) || 0,
      createdAtIso: new Date(baseTime + index).toISOString(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  });

  const savedLastUpdate = localStorage.getItem(LAST_UPDATE_KEY);
  batch.set(doc(db, "meta", "app"), {
    lastUpdate: /^\d{4}-\d{2}-\d{2}$/.test(savedLastUpdate || "") ? savedLastUpdate : getTodayIso(),
    updatedAt: serverTimestamp()
  }, { merge: true });

  await batch.commit();
  localStorage.setItem(MIGRATED_KEY, "1");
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

function hasLoginContext(item) {
  return [item.ip, item.browser, item.deviceType, item.location].some((value) => value && value !== "-");
}

function formatLoginContextDetail(item) {
  if (!hasLoginContext(item)) {
    return "Detail perangkat: belum tercatat (login sebelum fitur IP/perangkat aktif)";
  }
  return `IP: ${item.ip || "-"} | Browser: ${item.browser || "-"} | Perangkat: ${item.deviceType || "-"} | Lokasi: ${item.location || "-"}`;
}

const formatTanggalWib = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric"
});
const formatJamWib = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false
});
function updateWibClock() {
  if (!wibClockText || document.hidden) return;
  const now = new Date();
  wibClockText.textContent = `${formatTanggalWib.format(now)} • ${formatJamWib.format(now).replace(/\./g, ":")} WIB`;
}

updateWibClock();
setInterval(updateWibClock, 1000);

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
  reportPreview.textContent = "";
  if (currentReportPdf) {
    URL.revokeObjectURL(currentReportPdf.url);
    currentReportPdf = null;
  }
}

function openReportMenu(filename, lines, title) {
  if (!currentUser) return;
  if (currentReportPdf) {
    URL.revokeObjectURL(currentReportPdf.url);
  }
  const blob = new Blob([buildPdf(lines)], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  currentReportPdf = { filename, blob, url, title };
  judulLaporan.textContent = title;
  reportFileName.textContent = filename;
  reportPreview.textContent = lines.map((line) => line.text || "").join("\n");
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
  const history = loginHistory;
  const lines = [
    { text: "KAS P2U PAM 1", font: "F2", size: 16, gap: 22 },
    { text: "Laporan User - Riwayat Login", font: "F2", size: 12, gap: 18 },
    { text: `Tanggal cetak: ${formatLoginTime(new Date().toISOString())}`, size: 10, gap: 16 },
    { text: ["No".padStart(4), "User".padEnd(24), "Waktu".padEnd(28), "IP".padEnd(18)].join(" | "), font: "F3", size: 7.5 },
    { text: "-".repeat(89), font: "F3", size: 7.5 }
  ];

  if (history.length === 0) {
    lines.push({ text: "Belum ada riwayat login tercatat.", font: "F3", size: 7.5 });
    return lines;
  }

  history.forEach((item, index) => {
    lines.push({
      text: [
        String(index + 1).padStart(4),
        String(item.name || item.username || "-").slice(0, 24).padEnd(24),
        formatLoginTime(item.loginAt).slice(0, 28).padEnd(28),
        String(item.ip || "-").slice(0, 18).padEnd(18)
      ].join(" | "),
      font: "F3",
      size: 7.5
    });
  });

  return lines;
}
function updateAuthView() {
  if (!currentUser) {
    loginView.classList.remove("hidden");
    appView.classList.add("hidden");
    modalTambah.classList.add("hidden");
    modalEdit.classList.add("hidden");
    modalPassword.classList.add("hidden");
    modalHapus.classList.add("hidden");
    modalLaporan.classList.add("hidden");
    modalBackup.classList.add("hidden");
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
    btnRiwayatPerubahan.classList.remove("hidden");
    btnBackup.classList.remove("hidden");
    adminHint.classList.remove("hidden");
    userNotice.classList.add("hidden");
  } else {
    roleBadge.textContent = "Menu User";
    roleBadge.className = "role-badge user";
    welcomeText.textContent = `Masuk sebagai ${currentUser.name} (Hanya Lihat)`;
    adminToolbar.classList.add("hidden");
    btnRiwayatPerubahan.classList.add("hidden");
    btnBackup.classList.add("hidden");
    adminHint.classList.add("hidden");
    updateUserNotice();
    userNotice.classList.remove("hidden");
    selectedId = null;
  }

  renderTabel();
}

formLogin.addEventListener("submit", async (e) => {
  e.preventDefault();
  localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
  const usernameInput = loginUsername.value.trim().toLowerCase();
  const passwordInput = loginPassword.value;
  const email = emailForUsername(usernameInput);

  try {
    await signInWithEmailAndPassword(auth, email, passwordInput);
    errorLogin.classList.add("hidden");
    formLogin.reset();
    return;
  } catch (signInError) {
    // Lanjut ke pesan error umum di bawah.
  }

  errorLogin.textContent = "Username atau password salah. Silakan coba lagi.";
  errorLogin.classList.remove("hidden");
});

btnLogout.addEventListener("click", async () => {
  sessionStorage.removeItem(LOGIN_RECORDED_KEY);
  await signOut(auth);
});


btnBukaPassword.addEventListener("click", () => {
  if (!currentUser) return;
  formPassword.reset();
  errorPassword.classList.add("hidden");
  pesanPassword.classList.add("hidden");
  modalPassword.classList.remove("hidden");
  inputPasswordLama.focus();
});

btnBatalPassword.addEventListener("click", () => {
  modalPassword.classList.add("hidden");
});

formPassword.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!auth.currentUser) return;

  const passwordLama = inputPasswordLama.value;
  const passwordBaru = inputPasswordBaru.value;
  const passwordKonfirmasi = inputPasswordKonfirmasi.value;

  errorPassword.classList.add("hidden");
  pesanPassword.classList.add("hidden");

  if (passwordBaru.length < 6) {
    errorPassword.textContent = "Password baru minimal 6 karakter.";
    errorPassword.classList.remove("hidden");
    return;
  }

  if (passwordBaru !== passwordKonfirmasi) {
    errorPassword.textContent = "Password baru dan ulangannya tidak sama.";
    errorPassword.classList.remove("hidden");
    return;
  }

  if (passwordBaru === passwordLama) {
    errorPassword.textContent = "Password baru harus berbeda dari password lama.";
    errorPassword.classList.remove("hidden");
    return;
  }

  try {
    const credential = EmailAuthProvider.credential(auth.currentUser.email, passwordLama);
    await reauthenticateWithCredential(auth.currentUser, credential);
    await updatePassword(auth.currentUser, passwordBaru);
    formPassword.reset();
    pesanPassword.textContent = "Password berhasil diganti.";
    pesanPassword.classList.remove("hidden");
    setTimeout(() => modalPassword.classList.add("hidden"), 900);
  } catch (error) {
    errorPassword.textContent = "Gagal mengganti password. Periksa password lama lalu coba lagi.";
    errorPassword.classList.remove("hidden");
  }
});


btnLaporanPdf.addEventListener("click", () => {
  openReportMenu(`laporan-keuangan-buku-kas-${getTodayIso().replace(/-/g, "")}.pdf`, buildFinancialReportLines(), "Laporan Keuangan PDF");
});
btnLaporanUser.addEventListener("click", async () => {
  try {
    const snapshot = await getDocs(query(collection(db, "loginHistory"), orderBy("loginAt", "desc"), limit(50)));
    loginHistory = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
  } catch (error) {
    // Gunakan data riwayat terakhir yang sudah dimuat jika pengambilan ulang gagal.
  }
  openReportMenu(`laporan-user-p2u-pam-1-${getTodayIso().replace(/-/g, "")}.pdf`, buildUserReportLines(), "Laporan User PDF");
});

btnShareReport.addEventListener("click", shareCurrentReport);
btnCloseReport.addEventListener("click", closeReportMenu);
modalLaporan.addEventListener("click", (e) => {
  if (e.target === modalLaporan) closeReportMenu();
});

// --- Render Tabel Kas ---
function getTransactionRowsWithSaldo() {
  let saldo = 0;
  return daftarTransaksi.map((item, index) => {
    const debit = Number(item.debit) || 0;
    const kredit = Number(item.kredit) || 0;
    saldo += debit - kredit;
    return { item, index, debit, kredit, saldo };
  });
}

function getKategori(item) { return String(item.kategori || "Umum").trim() || "Umum"; }
function getFilteredTransactionRows() {
  const bulan = filterBulan.value;
  const dari = filterDari.value;
  const sampai = filterSampai.value;
  const kategori = filterKategori.value;
  const cari = filterCari.value.trim().toLowerCase();
  return getTransactionRowsWithSaldo().filter(({ item }) => {
    if (bulan && !String(item.tanggal || "").startsWith(bulan)) return false;
    if (dari && String(item.tanggal || "") < dari) return false;
    if (sampai && String(item.tanggal || "") > sampai) return false;
    if (kategori && getKategori(item) !== kategori) return false;
    if (cari && !`${item.keterangan || ""} ${getKategori(item)}`.toLowerCase().includes(cari)) return false;
    return true;
  });
}
function kategoriOptionsHtml(cats) {
  return cats.map(c=>`<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("") + '<option value="__baru__">➕ Ketik kategori baru…</option>';
}
function syncKategoriInput(select, input) {
  const baru = select.value === "__baru__";
  input.classList.toggle("hidden", !baru);
  if (baru) input.focus();
}
function getKategoriValue(select, input) {
  return (select.value === "__baru__" ? input.value.trim() : select.value).slice(0,80) || "Umum";
}
function updateKategoriDatalist() {
  const cats = [...new Set(daftarTransaksi.map(getKategori))].sort((a,b)=>a.localeCompare(b,"id"));
  if (!cats.length) cats.push("Umum");
  [[selectKategori,inputKategori],[selectKategoriEdit,inputKategoriEdit]].forEach(([select,input])=>{
    if (!select) return;
    const current = select.value;
    select.innerHTML = kategoriOptionsHtml(cats);
    select.value = cats.includes(current) || current === "__baru__" ? current : cats[0];
    syncKategoriInput(select, input);
  });
}
selectKategori.addEventListener("change", ()=>syncKategoriInput(selectKategori, inputKategori));
selectKategoriEdit.addEventListener("change", ()=>syncKategoriInput(selectKategoriEdit, inputKategoriEdit));
function updateFilterKategoriOptions() {
  const current = filterKategori.value;
  const cats = [...new Set(daftarTransaksi.map(getKategori))].sort((a,b)=>a.localeCompare(b,"id"));
  filterKategori.innerHTML = '<option value="">Semua Kategori</option>' + cats.map(c=>`<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
  filterKategori.value = cats.includes(current) ? current : "";
}
function renderKategoriSummary(rows) {
  const map = new Map();
  rows.forEach(({item,debit,kredit})=>{ const k=getKategori(item); const v=map.get(k)||{masuk:0,keluar:0,jumlah:0}; v.masuk+=debit; v.keluar+=kredit; v.jumlah++; map.set(k,v); });
  if (!map.size) { kategoriDonut.innerHTML=""; kategoriSummary.innerHTML = '<span>Belum ada kategori.</span>'; return; }
  const entries=[...map.entries()].sort((a,b)=>(b[1].masuk+b[1].keluar)-(a[1].masuk+a[1].keluar));
  const total=entries.reduce((t,[,v])=>t+v.masuk+v.keluar,0);
  const colors=["#d4af37","#22c55e","#38bdf8","#f472b6","#a78bfa","#fb923c","#f87171","#2dd4bf","#e2e8f0"];
  let acc=0; const segs=entries.map(([k,v],i)=>{const p=total?(v.masuk+v.keluar)/total*100:0; const seg=`${colors[i%colors.length]} ${acc}% ${acc+p}%`; acc+=p; return seg;});
  kategoriDonut.innerHTML = total ? `<div class="donut" style="background:conic-gradient(${segs.join(",")})"><div class="donut-hole"><strong>${formatRupiah(total)}</strong><span>Total</span></div></div><div class="donut-legend">${entries.map(([k,v],i)=>`<span><i style="background:${colors[i%colors.length]}"></i>${escapeHtml(k)} ${total?Math.round((v.masuk+v.keluar)/total*100):0}%</span>`).join("")}</div>` : "";
  const body = entries.sort((a,b)=>(b[1].masuk+b[1].keluar)-(a[1].masuk+a[1].keluar)).map(([k,v])=>`<tr class="kategori-row" data-kategori="${escapeHtml(k)}" title="Klik untuk filter kategori ini"><td><span class="kategori-badge">${escapeHtml(k)}</span></td><td class="col-angka">${v.jumlah}</td><td class="col-angka text-debit">${formatRupiah(v.masuk)}</td><td class="col-angka text-kredit">${formatRupiah(v.keluar)}</td></tr>`).join("");
  kategoriSummary.innerHTML = `<div class="table-wrapper kategori-table-wrap"><table class="kategori-table"><thead><tr><th>Kategori</th><th class="col-angka">Trx</th><th class="col-angka">D</th><th class="col-angka">K</th></tr></thead><tbody>${body}</tbody></table></div>`;
  kategoriSummary.querySelectorAll(".kategori-row").forEach(row=>row.addEventListener("click",()=>{ filterKategori.value = filterKategori.value===row.dataset.kategori ? "" : row.dataset.kategori; renderTabel(); }));
}

function updateFilterBulanOptions() {
  const current = filterBulan.value;
  const months = [...new Set(daftarTransaksi.map((item) => String(item.tanggal || "").slice(0, 7)).filter((m) => /^\d{4}-\d{2}$/.test(m)))].sort().reverse();
  filterBulan.innerHTML = '<option value="">Semua Bulan</option>' + months.map((month) => {
    const label = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(`${month}-01T00:00:00+07:00`));
    return `<option value="${month}">${escapeHtml(label)}</option>`;
  }).join("");
  filterBulan.value = months.includes(current) ? current : "";
}

async function recordAudit(action, transactionId, data) {
  if (!currentUser) return;
  try {
    await addDoc(collection(db, "auditLog"), {
      action,
      username: currentUser.username,
      name: currentUser.name,
      role: currentUser.role,
      transactionId: String(transactionId || "-").slice(0, 128),
      tanggal: String(data.tanggal || "-").slice(0, 32),
      keterangan: String(data.keterangan || "-").slice(0, 500),
      debit: Number(data.debit) || 0,
      kredit: Number(data.kredit) || 0,
      atIso: new Date().toISOString(),
      createdAt: serverTimestamp()
    });
  } catch (error) {
    // Riwayat perubahan gagal dicatat tidak menghalangi transaksi utama.
  }
}

function exportTransactionsCsv() {
  const rows = getFilteredTransactionRows();
  const escapeCsv = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const lines = [
    ["No", "Tanggal", "Keterangan", "Kategori", "Debit", "Kredit", "Saldo"].join(","),
    ...rows.map(({ item, index, debit, kredit, saldo }) => [
      index + 1,
      item.tanggal || "",
      escapeCsv(item.keterangan || ""),
      escapeCsv(getKategori(item)),
      debit,
      kredit,
      saldo
    ].join(","))
  ];
  const blob = new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `kas-p2u-pam-1-${getTodayIso().replace(/-/g, "")}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function openAuditHistory() {
  if (!isAdmin()) return;
  auditList.textContent = "Memuat riwayat...";
  modalRiwayat.classList.remove("hidden");
  try {
    const snapshot = await getDocs(query(collection(db, "auditLog"), orderBy("atIso", "desc"), limit(50)));
    if (snapshot.empty) {
      auditList.textContent = "Belum ada riwayat perubahan tercatat.";
      return;
    }
    auditList.innerHTML = snapshot.docs.map((docSnap) => {
      const item = docSnap.data();
      const actionLabel = item.action === "tambah" ? "Tambah" : item.action === "edit" ? "Edit" : "Hapus";
      const nominal = Number(item.debit) > 0 ? `Debit ${formatRupiah(item.debit)}` : `Kredit ${formatRupiah(item.kredit)}`;
      return `<div class="audit-item"><strong>${actionLabel}</strong> oleh ${escapeHtml(item.name || item.username || "-")}<br><span>${escapeHtml(formatLoginTime(item.atIso))}</span><br><span>${escapeHtml(item.keterangan || "-")} (${nominal})</span></div>`;
    }).join("");
  } catch (error) {
    auditList.textContent = "Riwayat perubahan belum dapat dimuat.";
  }
}


function setBackupError(message) {
  backupError.textContent = message || "";
  backupError.classList.toggle("hidden", !message);
}

function openBackupModal() {
  if (!isAdmin()) return;
  pendingRestore = null;
  inputRestoreBackup.value = "";
  btnRestoreBackup.disabled = true;
  backupStatus.textContent = `Data saat ini: ${daftarTransaksi.length} transaksi. Belum ada file restore dipilih.`;
  setBackupError("");
  modalBackup.classList.remove("hidden");
}

async function downloadBackupJson() {
  if (!isAdmin()) return;
  try {
    const snapshot = await getDocs(collection(db, "transactions"));
    const transactions = snapshot.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        tanggal: data.tanggal || "",
        keterangan: data.keterangan || "",
        kategori: data.kategori || "Umum",
        debit: Number(data.debit) || 0,
        kredit: Number(data.kredit) || 0,
        createdAtIso: data.createdAtIso || ""
      };
    }).sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)) || String(a.createdAtIso).localeCompare(String(b.createdAtIso)));
    const backup = {
      app: "KAS P2U PAM 1",
      version: 1,
      exportedAt: new Date().toISOString(),
      meta: { lastUpdate: lastUpdateIso },
      transactions
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `kas-p2u-pam-1-backup-${getTodayIso().replace(/-/g, "")}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    backupStatus.textContent = `Backup ${transactions.length} transaksi berhasil diunduh.`;
    setBackupError("");
  } catch (error) {
    setBackupError("Gagal membuat backup. Periksa koneksi lalu coba lagi.");
  }
}

function normalizeBackupTransactions(rawTransactions) {
  if (!Array.isArray(rawTransactions)) throw new Error("Format backup tidak valid.");
  return rawTransactions.map((item, index) => {
    const tanggal = String(item.tanggal || "");
    const keterangan = String(item.keterangan || "").trim();
    const debit = Number(item.debit) || 0;
    const kredit = Number(item.kredit) || 0;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal) || !keterangan || debit < 0 || kredit < 0 || (debit > 0 && kredit > 0) || (debit === 0 && kredit === 0)) {
      throw new Error(`Transaksi backup ke-${index + 1} tidak valid.`);
    }
    return {
      tanggal,
      keterangan: keterangan.slice(0, 500),
      kategori: String(item.kategori || "Umum").trim().slice(0, 80) || "Umum",
      debit,
      kredit,
      createdAtIso: /^\d{4}-\d{2}-\d{2}T/.test(item.createdAtIso || "") ? item.createdAtIso : new Date(Date.now() + index).toISOString()
    };
  });
}

async function handleRestoreFile(event) {
  const file = event.target.files && event.target.files[0];
  pendingRestore = null;
  btnRestoreBackup.disabled = true;
  setBackupError("");
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const rawTransactions = Array.isArray(parsed) ? parsed : parsed.transactions;
    const transactions = normalizeBackupTransactions(rawTransactions);
    const lastUpdate = parsed && parsed.meta && /^\d{4}-\d{2}-\d{2}$/.test(parsed.meta.lastUpdate || "") ? parsed.meta.lastUpdate : getTodayIso();
    pendingRestore = { transactions, lastUpdate, fileName: file.name };
    backupStatus.textContent = `File ${file.name} berisi ${transactions.length} transaksi. Restore akan mengganti ${daftarTransaksi.length} transaksi saat ini.`;
    btnRestoreBackup.disabled = false;
  } catch (error) {
    backupStatus.textContent = "File restore belum dapat digunakan.";
    setBackupError(error.message || "File backup tidak valid.");
  }
}

async function restoreBackup() {
  if (!isAdmin() || !pendingRestore) return;
  btnRestoreBackup.disabled = true;
  btnDownloadBackup.disabled = true;
  btnPilihRestore.disabled = true;
  backupStatus.textContent = "Memulihkan backup...";
  setBackupError("");
  try {
    const currentSnapshot = await getDocs(collection(db, "transactions"));
    const operations = [];
    currentSnapshot.docs.forEach((docSnap) => operations.push({ type: "delete", ref: docSnap.ref }));
    pendingRestore.transactions.forEach((item) => {
      operations.push({
        type: "set",
        ref: doc(collection(db, "transactions")),
        data: { ...item, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }
      });
    });
    operations.push({
      type: "set",
      ref: doc(db, "meta", "app"),
      data: { lastUpdate: pendingRestore.lastUpdate, updatedAt: serverTimestamp() },
      merge: true
    });
    for (let i = 0; i < operations.length; i += 450) {
      const batch = writeBatch(db);
      operations.slice(i, i + 450).forEach((op) => {
        if (op.type === "delete") batch.delete(op.ref);
        else batch.set(op.ref, op.data, op.merge ? { merge: true } : undefined);
      });
      await batch.commit();
    }
    selectedId = null;
    backupStatus.textContent = `Restore selesai: ${pendingRestore.transactions.length} transaksi dipulihkan.`;
    pendingRestore = null;
    inputRestoreBackup.value = "";
  } catch (error) {
    backupStatus.textContent = "Restore belum selesai.";
    setBackupError("Gagal memulihkan backup. Periksa koneksi lalu coba lagi.");
    btnRestoreBackup.disabled = false;
  } finally {
    btnDownloadBackup.disabled = false;
    btnPilihRestore.disabled = false;
  }
}

const modalWaktu = document.getElementById("modalWaktu");
const btnFilterWaktu = document.getElementById("btnFilterWaktu");
function labelFilterWaktu() {
  if (filterDari.value || filterSampai.value) {
    const f = (v)=> v ? new Intl.DateTimeFormat("id-ID",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Jakarta"}).format(new Date(`${v}T00:00:00+07:00`)) : "…";
    btnFilterWaktu.textContent = filterDari.value && filterDari.value===filterSampai.value ? `${f(filterDari.value)} ▾` : `${f(filterDari.value)} – ${f(filterSampai.value)} ▾`;
  } else if (filterBulan.value) {
    btnFilterWaktu.textContent = `${new Intl.DateTimeFormat("id-ID",{month:"long",year:"numeric",timeZone:"Asia/Jakarta"}).format(new Date(`${filterBulan.value}-01T00:00:00+07:00`))} ▾`;
  } else btnFilterWaktu.textContent = "Semua Bulan ▾";
}
labelFilterWaktu();
btnFilterWaktu.addEventListener("click", ()=>modalWaktu.classList.remove("hidden"));
modalWaktu.addEventListener("click", (e)=>{ if(e.target===modalWaktu) modalWaktu.classList.add("hidden"); });
filterBulan.addEventListener("change", ()=>{ filterDari.value=""; filterSampai.value=""; });
document.getElementById("btnTerapkanWaktu").addEventListener("click", ()=>{ modalWaktu.classList.add("hidden"); tampilSemuaTransaksi = false; labelFilterWaktu(); renderTabel(); });
filterKategori.addEventListener("change", ()=>{ tampilSemuaTransaksi = false; renderTabel(); });
filterDari.addEventListener("change", ()=>{ filterBulan.value=""; });
filterSampai.addEventListener("change", ()=>{ filterBulan.value=""; });
document.getElementById("btnResetTanggal").addEventListener("click", ()=>{ filterDari.value=""; filterSampai.value=""; filterBulan.value=""; tampilSemuaTransaksi = false; labelFilterWaktu(); renderTabel(); });
let cariTimer = null;
filterCari.addEventListener("input", () => {
  tampilSemuaTransaksi = false;
  clearTimeout(cariTimer);
  cariTimer = setTimeout(renderTabel, 200);
});

document.getElementById("btnLaporanWa").addEventListener("click", () => {
  const hariIni = getTodayIso();
  const rowsHari = daftarTransaksi.filter(item => item.tanggal === hariIni);
  const masukHari = rowsHari.reduce((t,i)=>t+(Number(i.debit)||0),0);
  const keluarHari = rowsHari.reduce((t,i)=>t+(Number(i.kredit)||0),0);
  const saldoAkhir = daftarTransaksi.reduce((t,i)=>t+(Number(i.debit)||0)-(Number(i.kredit)||0),0);
  const tgl = new Intl.DateTimeFormat("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"Asia/Jakarta"}).format(new Date());
  const teks = [
    "📒 *LAPORAN ARUS KAS BUKU KAS*",
    tgl,
    "",
    "📅 *Laporan Hari Ini*",
    `Masuk: ${formatRupiah(masukHari)}`,
    `Keluar: ${formatRupiah(keluarHari)}`,
    `Selisih: ${formatRupiah(masukHari-keluarHari)}`,
    "",
    `💰 *Saldo Akhir: ${formatRupiah(saldoAkhir)}*`
  ].join("\n");
  window.open(`https://wa.me/?text=${encodeURIComponent(teks)}`, "_blank");
});

function buildFinancialReportLines() {
  const rows = getFilteredTransactionRows();
  const masuk = rows.reduce((t,r)=>t+r.debit,0);
  const keluar = rows.reduce((t,r)=>t+r.kredit,0);
  const saldoAkhir = daftarTransaksi.reduce((t,i)=>t+(Number(i.debit)||0)-(Number(i.kredit)||0),0);
  const periode = btnFilterWaktu.textContent.replace(" ▾","");
  const kat = new Map();
  rows.forEach(({item,debit,kredit})=>{ const k=getKategori(item); const v=kat.get(k)||{masuk:0,keluar:0,jumlah:0}; v.masuk+=debit; v.keluar+=kredit; v.jumlah++; kat.set(k,v); });
  const bulanMap = new Map();
  rows.forEach(({item,debit,kredit})=>{ const k=String(item.tanggal||"").slice(0,7); const v=bulanMap.get(k)||{masuk:0,keluar:0}; v.masuk+=debit; v.keluar+=kredit; bulanMap.set(k,v); });
  const terbesarMasuk = rows.reduce((m,r)=>r.debit>(m?m.debit:0)?r:m,null);
  const terbesarKeluar = rows.reduce((m,r)=>r.kredit>(m?m.kredit:0)?r:m,null);
  const rasioKeluar = masuk>0 ? (keluar/masuk*100) : 0;
  const lines = [
    { text: "BUKU KAS", font: "F2", size: 16, gap: 22 },
    { text: "Laporan Keuangan", font: "F2", size: 12, gap: 18 },
    { text: `Periode: ${periode}`, size: 10 },
    { text: `Tanggal cetak: ${formatLoginTime(new Date().toISOString())}`, size: 10, gap: 16 },
    { text: "RINGKASAN", font: "F2", size: 11, gap: 16 },
    { text: `Total Pemasukan: ${formatRupiah(masuk)}`, size: 10 },
    { text: `Total Pengeluaran: ${formatRupiah(keluar)}`, size: 10 },
    { text: `Selisih (Surplus/Defisit): ${formatRupiah(masuk-keluar)}`, size: 10 },
    { text: `Saldo Akhir Keseluruhan: ${formatRupiah(saldoAkhir)}`, size: 10 },
    { text: `Jumlah Transaksi: ${rows.length}`, size: 10, gap: 16 },
    { text: "ANALISIS", font: "F2", size: 11, gap: 16 },
    { text: `Rasio pengeluaran terhadap pemasukan: ${rasioKeluar.toFixed(1)}%`, size: 10 },
    { text: `Rata-rata pemasukan per transaksi: ${formatRupiah(rows.length?Math.round(masuk/rows.length):0)}`, size: 10 },
    { text: terbesarMasuk ? `Pemasukan terbesar: ${terbesarMasuk.item.keterangan} ${formatRupiah(terbesarMasuk.debit)} (${formatTanggal(terbesarMasuk.item.tanggal)})` : "Pemasukan terbesar: -", size: 10 },
    { text: terbesarKeluar ? `Pengeluaran terbesar: ${terbesarKeluar.item.keterangan} ${formatRupiah(terbesarKeluar.kredit)} (${formatTanggal(terbesarKeluar.item.tanggal)})` : "Pengeluaran terbesar: -", size: 10, gap: 16 },
    { text: "Per Kategori:", font: "F2", size: 10 }
  ];
  [...kat.entries()].sort((a,b)=>(b[1].masuk+b[1].keluar)-(a[1].masuk+a[1].keluar)).forEach(([k,v])=>{
    lines.push({ text: `- ${k}: ${v.jumlah} transaksi | Masuk ${formatRupiah(v.masuk)} | Keluar ${formatRupiah(v.keluar)} | Selisih ${formatRupiah(v.masuk-v.keluar)}`, size: 10 });
  });
  lines.push({ text: "Per Bulan:", font: "F2", size: 10, gap: 16 });
  [...bulanMap.entries()].sort().forEach(([k,v])=>{
    const label = new Intl.DateTimeFormat("id-ID",{month:"long",year:"numeric",timeZone:"Asia/Jakarta"}).format(new Date(`${k}-01T00:00:00+07:00`));
    lines.push({ text: `- ${label}: Masuk ${formatRupiah(v.masuk)} | Keluar ${formatRupiah(v.keluar)} | Selisih ${formatRupiah(v.masuk-v.keluar)}`, size: 10 });
  });
  lines.push({ text: "Kesimpulan:", font: "F2", size: 10, gap: 16 });
  lines.push({ text: masuk>=keluar ? `Kas surplus ${formatRupiah(masuk-keluar)} pada periode ini, pengeluaran ${rasioKeluar.toFixed(1)}% dari pemasukan.` : `Kas defisit ${formatRupiah(keluar-masuk)} pada periode ini, pengeluaran melebihi pemasukan.`, size: 10, gap: 20 });

  lines.push({ text: "DIAGRAM", font: "F2", size: 11, gap: 16 });
  const bar = (v,max)=>"#".repeat(max>0?Math.max(v>0?1:0,Math.round(v/max*28)):0);
  const maxKat = Math.max(0,...[...kat.values()].map(v=>v.masuk+v.keluar));
  lines.push({ text: "Diagram per Kategori (total masuk+keluar):", font: "F2", size: 10 });
  [...kat.entries()].sort((a,b)=>(b[1].masuk+b[1].keluar)-(a[1].masuk+a[1].keluar)).forEach(([k,v])=>{
    const total=v.masuk+v.keluar; const persen=(masuk+keluar)>0?Math.round(total/(masuk+keluar)*100):0;
    lines.push({ text: `${k.padEnd(12)} |${bar(total,maxKat).padEnd(28)}| ${persen}% ${formatRupiah(total)}`, font: "F3", size: 7.5 });
  });
  const maxBulan = Math.max(0,...[...bulanMap.values()].flatMap(v=>[v.masuk,v.keluar]));
  lines.push({ text: "Diagram Bulanan (M=Masuk, K=Keluar):", font: "F2", size: 10, gap: 16 });
  [...bulanMap.entries()].sort().forEach(([k,v])=>{
    const label = new Intl.DateTimeFormat("id-ID",{month:"short",year:"2-digit",timeZone:"Asia/Jakarta"}).format(new Date(`${k}-01T00:00:00+07:00`));
    lines.push({ text: `${label.padEnd(8)} M |${bar(v.masuk,maxBulan).padEnd(28)}| ${formatRupiah(v.masuk)}`, font: "F3", size: 7.5 });
    lines.push({ text: `${"".padEnd(8)} K |${bar(v.keluar,maxBulan).padEnd(28)}| ${formatRupiah(v.keluar)}`, font: "F3", size: 7.5 });
  });
  lines.push({ text: "Diagram Masuk vs Keluar:", font: "F2", size: 10, gap: 16 });
  const maxMK=Math.max(masuk,keluar);
  lines.push({ text: `Masuk  |${bar(masuk,maxMK).padEnd(28)}| ${formatRupiah(masuk)}`, font: "F3", size: 7.5 });
  lines.push({ text: `Keluar |${bar(keluar,maxMK).padEnd(28)}| ${formatRupiah(keluar)}`, font: "F3", size: 7.5, gap: 20 });
  lines.push({ text: "TRANSAKSI", font: "F2", size: 11, gap: 16 });
  lines.push({ text: ["No".padStart(3), "Tanggal".padEnd(10), "Keterangan".padEnd(24), "Kategori".padEnd(12), "Debit".padStart(13), "Kredit".padStart(13), "Saldo".padStart(13)].join(" "), font: "F3", size: 7 });
  lines.push({ text: "-".repeat(96), font: "F3", size: 7 });
  if (!rows.length) lines.push({ text: "Tidak ada transaksi pada periode ini.", font: "F3", size: 7.5 });
  rows.forEach(({item,debit,kredit,saldo},i)=>{
    lines.push({ text: [String(i+1).padStart(3), formatTanggal(item.tanggal).padEnd(10), String(item.keterangan||"-").slice(0,24).padEnd(24), getKategori(item).slice(0,12).padEnd(12), formatRupiah(debit).padStart(13), formatRupiah(kredit).padStart(13), formatRupiah(saldo).padStart(13)].join(" "), font: "F3", size: 7 });
  });
  return lines;
}

btnEksporCsv.addEventListener("click", exportTransactionsCsv);
btnRiwayatPerubahan.addEventListener("click", openAuditHistory);
btnTutupRiwayat.addEventListener("click", () => modalRiwayat.classList.add("hidden"));
modalRiwayat.addEventListener("click", (e) => {
  if (e.target === modalRiwayat) modalRiwayat.classList.add("hidden");
});
btnBackup.addEventListener("click", openBackupModal);
btnDownloadBackup.addEventListener("click", downloadBackupJson);
btnPilihRestore.addEventListener("click", () => inputRestoreBackup.click());
inputRestoreBackup.addEventListener("change", handleRestoreFile);
btnRestoreBackup.addEventListener("click", restoreBackup);
btnTutupBackup.addEventListener("click", () => modalBackup.classList.add("hidden"));
modalBackup.addEventListener("click", (e) => {
  if (e.target === modalBackup) modalBackup.classList.add("hidden");
});


function renderMonthlyChart() {
  if (!monthlyChart || !monthlySummary) return;
  const byMonth = new Map();
  let runningSaldo = 0;
  daftarTransaksi.forEach((item) => {
    const month = String(item.tanggal || "").slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(month)) return;
    const debit = Number(item.debit) || 0;
    const kredit = Number(item.kredit) || 0;
    runningSaldo += debit - kredit;
    const current = byMonth.get(month) || { month, masuk: 0, keluar: 0, saldoAkhir: 0 };
    current.masuk += debit;
    current.keluar += kredit;
    current.saldoAkhir = runningSaldo;
    byMonth.set(month, current);
  });
  const months = [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month)).slice(-12);
  if (months.length === 0) {
    monthlyChart.innerHTML = '<div class="chart-empty">Belum ada data untuk grafik bulanan.</div>';
    monthlySummary.innerHTML = "";
    return;
  }
  const maxValue = Math.max(...months.flatMap((m) => [m.masuk, m.keluar]), 1);
  monthlyChart.innerHTML = months.map((m) => {
    const label = new Intl.DateTimeFormat("id-ID", { month: "short", year: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(`${m.month}-01T00:00:00+07:00`));
    const masukHeight = Math.max(3, Math.round((m.masuk / maxValue) * 120));
    const keluarHeight = Math.max(3, Math.round((m.keluar / maxValue) * 120));
    return `<div class="month-group" title="${escapeHtml(label)}: Masuk ${formatRupiah(m.masuk)}, Keluar ${formatRupiah(m.keluar)}, Saldo ${formatRupiah(m.saldoAkhir)}"><div class="month-bars"><div class="month-bar masuk" style="height:${masukHeight}px"></div><div class="month-bar keluar" style="height:${keluarHeight}px"></div></div><div class="month-label">${escapeHtml(label)}</div><div class="month-values">${formatRupiah(m.masuk)}<br>${formatRupiah(m.keluar)}</div></div>`;
  }).join("");
  const latest = months[months.length - 1];
  const latestLabel = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(`${latest.month}-01T00:00:00+07:00`));
  monthlySummary.innerHTML = `<div><span>${escapeHtml(latestLabel)} Masuk</span><strong>${formatRupiah(latest.masuk)}</strong></div><div><span>${escapeHtml(latestLabel)} Keluar</span><strong>${formatRupiah(latest.keluar)}</strong></div><div><span>Saldo Akhir Bulan</span><strong>${formatRupiah(latest.saldoAkhir)}</strong></div>`;
}

function renderDailyChart() {
  if (!dailyChart || !dailySummary) return;
  const byDay = new Map();
  daftarTransaksi.forEach((item) => {
    const day = String(item.tanggal || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
    const cur = byDay.get(day) || { day, masuk: 0, keluar: 0 };
    cur.masuk += Number(item.debit) || 0;
    cur.keluar += Number(item.kredit) || 0;
    byDay.set(day, cur);
  });
  const days = [...byDay.values()].sort((a,b)=>a.day.localeCompare(b.day)).slice(-14);
  if (!days.length) { dailyChart.innerHTML = '<div class="chart-empty">Belum ada data untuk grafik harian.</div>'; dailySummary.innerHTML=""; return; }
  const maxValue = Math.max(...days.flatMap(d=>[d.masuk,d.keluar]),1);
  dailyChart.innerHTML = days.map(d=>{
    const label = new Intl.DateTimeFormat("id-ID",{day:"2-digit",month:"short",timeZone:"Asia/Jakarta"}).format(new Date(`${d.day}T00:00:00+07:00`));
    const mh=Math.max(3,Math.round(d.masuk/maxValue*120)), kh=Math.max(3,Math.round(d.keluar/maxValue*120));
    return `<div class="month-group" title="${escapeHtml(label)}: Masuk ${formatRupiah(d.masuk)}, Keluar ${formatRupiah(d.keluar)}"><div class="month-bars"><div class="month-bar masuk" style="height:${mh}px"></div><div class="month-bar keluar" style="height:${kh}px"></div></div><div class="month-label">${escapeHtml(label)}</div><div class="month-values">${formatRupiah(d.masuk)}<br>${formatRupiah(d.keluar)}</div></div>`;
  }).join("");
  const latest=days[days.length-1];
  const latestLabel=new Intl.DateTimeFormat("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"Asia/Jakarta"}).format(new Date(`${latest.day}T00:00:00+07:00`));
  dailySummary.innerHTML=`<div><span>${escapeHtml(latestLabel)} Masuk</span><strong>${formatRupiah(latest.masuk)}</strong></div><div><span>${escapeHtml(latestLabel)} Keluar</span><strong>${formatRupiah(latest.keluar)}</strong></div><div><span>Selisih Hari Terakhir</span><strong>${formatRupiah(latest.masuk-latest.keluar)}</strong></div>`;
}

function renderPerTanggal() {
  if (!tanggalLihat) return;
  if (!tanggalLihat.value) tanggalLihat.value = getTodayIso();
  const tgl = tanggalLihat.value;
  const rows = daftarTransaksi.filter(item => item.tanggal === tgl);
  const masuk = rows.reduce((t,i)=>t+(Number(i.debit)||0),0);
  const keluar = rows.reduce((t,i)=>t+(Number(i.kredit)||0),0);
  const label = new Intl.DateTimeFormat("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"Asia/Jakarta"}).format(new Date(`${tgl}T00:00:00+07:00`));
  perTanggalSummary.innerHTML = `<div><span>${escapeHtml(label)}</span><strong>${rows.length} transaksi</strong></div><div><span>Masuk</span><strong>${formatRupiah(masuk)}</strong></div><div><span>Keluar</span><strong>${formatRupiah(keluar)}</strong></div><div><span>Selisih</span><strong>${formatRupiah(masuk-keluar)}</strong></div>`;
  perTanggalList.innerHTML = rows.length ? rows.map(item=>`<div class="per-tanggal-row"><span>${escapeHtml(item.keterangan)} <span class="kategori-badge">${escapeHtml(getKategori(item))}</span></span><strong class="${Number(item.debit)>0?"text-debit":"text-kredit"}">${Number(item.debit)>0?"+":"-"}${formatRupiah(Number(item.debit)||Number(item.kredit)||0)}</strong></div>`).join("") : '<div class="per-tanggal-empty">Tidak ada transaksi pada tanggal ini.</div>';
}
if (tanggalLihat) tanggalLihat.addEventListener("change", renderPerTanggal);

function renderRekapHarian() {
  const el = document.getElementById("rekapHarian");
  if (!el) return;
  const map = new Map();
  daftarTransaksi.forEach(item=>{
    const v = map.get(item.tanggal) || {masuk:0,keluar:0,jumlah:0};
    v.masuk += Number(item.debit)||0; v.keluar += Number(item.kredit)||0; v.jumlah++;
    map.set(item.tanggal, v);
  });
  const days=[...map.entries()].sort((a,b)=>b[0].localeCompare(a[0])).slice(0,14);
  el.innerHTML = days.length ? `<div class="table-wrapper kategori-table-wrap"><table class="kategori-table"><thead><tr><th>Tanggal</th><th class="col-angka">Masuk</th><th class="col-angka">Keluar</th><th class="col-angka">Selisih</th></tr></thead><tbody>${days.map(([tgl,v])=>`<tr><td>${escapeHtml(new Intl.DateTimeFormat("id-ID",{weekday:"short",day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Jakarta"}).format(new Date(`${tgl}T00:00:00+07:00`)))}</td><td class="col-angka">${v.jumlah}</td><td class="col-angka text-debit">${formatRupiah(v.masuk)}</td><td class="col-angka text-kredit">${formatRupiah(v.keluar)}</td></tr>`).join("")}</tbody></table></div>` : '<div class="per-tanggal-empty">Belum ada transaksi.</div>';
}

function renderRekapHariIni() {
  const hariIni = getTodayIso();
  const rows = daftarTransaksi.filter(item => item.tanggal === hariIni);
  const masuk = rows.reduce((t,i)=>t+(Number(i.debit)||0),0);
  const keluar = rows.reduce((t,i)=>t+(Number(i.kredit)||0),0);

  const tglUpdate = new Intl.DateTimeFormat("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"Asia/Jakarta"}).format(new Date(`${lastUpdateIso}T00:00:00+07:00`));
  document.getElementById("runningText").textContent = `Update terbaru aplikasi: ${tglUpdate}  •  Masuk hari ini ${formatRupiah(masuk)}  •  Keluar hari ini ${formatRupiah(keluar)}  •  Selisih hari ini ${formatRupiah(masuk-keluar)}`;
}

function renderRekapPeriode() {
  const dariEl = document.getElementById("rekapDari");
  const sampaiEl = document.getElementById("rekapSampai");
  if (!dariEl.value) dariEl.value = getTodayIso();
  if (!sampaiEl.value) sampaiEl.value = getTodayIso();
  const rows = daftarTransaksi.filter(i => i.tanggal >= dariEl.value && i.tanggal <= sampaiEl.value);
  const rpMasuk = rows.reduce((t,i)=>t+(Number(i.debit)||0),0);
  const rpKeluar = rows.reduce((t,i)=>t+(Number(i.kredit)||0),0);
  const fmt = (v)=>new Intl.DateTimeFormat("id-ID",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Jakarta"}).format(new Date(`${v}T00:00:00+07:00`));
  const judul = dariEl.value === sampaiEl.value ? fmt(dariEl.value) : `${fmt(dariEl.value)} – ${fmt(sampaiEl.value)}`;
  document.getElementById("rekapPeriode").innerHTML =
    `<div class="rekap-periode-judul" style="margin-bottom:6px">Rekap ${judul}</div>` +
    `<div class="summary-cards">` +
    `<div class="saldo-card masuk"><span class="saldo-label">Masuk</span><strong class="saldo-value">${formatRupiah(rpMasuk)}</strong></div>` +
    `<div class="saldo-card keluar"><span class="saldo-label">Keluar</span><strong class="saldo-value">${formatRupiah(rpKeluar)}</strong></div>` +
    `<div class="saldo-card akhir"><span class="saldo-label">Selisih</span><strong class="saldo-value">${formatRupiah(rpMasuk-rpKeluar)}</strong></div>` +
    `</div>` + topKategoriKeluarHtml(rows);
}
function topKategoriKeluarHtml(rows) {
  const map = new Map();
  rows.forEach(i => {
    const k = Number(i.kredit) || 0;
    if (k > 0) map.set(getKategori(i), (map.get(getKategori(i)) || 0) + k);
  });
  const top = [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  if (!top.length) return "";
  return `<div style="margin-top:8px;font-size:.82rem;color:#e8c766"><strong>Pengeluaran terbesar:</strong> ` +
    top.map(([nama, total]) => `${escapeHtml(nama)} ${formatRupiah(total)}`).join(" &bull; ") + `</div>`;
}

function kirimRekapWhatsApp() {
  const dariEl = document.getElementById("rekapDari");
  const sampaiEl = document.getElementById("rekapSampai");
  if (!dariEl.value) dariEl.value = getTodayIso();
  if (!sampaiEl.value) sampaiEl.value = getTodayIso();
  const rows = daftarTransaksi.filter(i => i.tanggal >= dariEl.value && i.tanggal <= sampaiEl.value);
  const masuk = rows.reduce((t, i) => t + (Number(i.debit) || 0), 0);
  const keluar = rows.reduce((t, i) => t + (Number(i.kredit) || 0), 0);
  const saldoAkhir = daftarTransaksi.reduce((t, i) => t + (Number(i.debit) || 0) - (Number(i.kredit) || 0), 0);
  const fmt = (v) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(`${v}T00:00:00+07:00`));
  const periode = dariEl.value === sampaiEl.value ? fmt(dariEl.value) : `${fmt(dariEl.value)} - ${fmt(sampaiEl.value)}`;
  const teks = [
    "*REKAP KAS PER PIKETAN*",
    `Periode piket: ${periode} (Piket Siang s.d. Malam)`,
    `Masuk: ${formatRupiah(masuk)}`,
    `Keluar: ${formatRupiah(keluar)}`,
    `Selisih: ${formatRupiah(masuk - keluar)}`,
    `Saldo akhir: ${formatRupiah(saldoAkhir)}`
  ].join("\n");
  window.open(`https://wa.me/?text=${encodeURIComponent(teks)}`, "_blank");
}
document.getElementById("btnKirimWaRekap").addEventListener("click", kirimRekapWhatsApp);

// Indikator offline: tampil saat koneksi putus, sembunyi saat online lagi.
function perbaruiIndikatorOffline() {
  document.getElementById("indikatorOffline").classList.toggle("hidden", navigator.onLine);
}
window.addEventListener("online", perbaruiIndikatorOffline);
window.addEventListener("offline", perbaruiIndikatorOffline);
perbaruiIndikatorOffline();

// Pilihan tanggal rekap langsung tampil: kiri tanggal mulai, kanan sampai dengan.
["rekapDari", "rekapSampai"].forEach((id) => {
  document.getElementById(id).addEventListener("change", () => {
    const dariEl = document.getElementById("rekapDari");
    const sampaiEl = document.getElementById("rekapSampai");
    if (dariEl.value && sampaiEl.value && dariEl.value > sampaiEl.value) {
      const tukar = dariEl.value;
      dariEl.value = sampaiEl.value;
      sampaiEl.value = tukar;
    }
    renderRekapPeriode();
  });
});

function renderTabel() {
  renderRekapHariIni();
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
        <td colspan="7" class="empty-state">${emptyMsg}</td>
      </tr>
    `;
    saldoAkhirEl.textContent = formatRupiah(0);
    totalSaldoMasukEl.textContent = formatRupiah(0);
    totalSaldoKeluarEl.textContent = formatRupiah(0);
    barisTerakhir = [];
    btnBukaEdit.disabled = true;
    btnBukaHapus.disabled = true;
    selectedId = null;
    return;
  }

  btnBukaEdit.disabled = false;
  btnBukaHapus.disabled = false;
  updateFilterBulanOptions();
  updateFilterKategoriOptions();
  updateKategoriDatalist();

  const allRows = getTransactionRowsWithSaldo();
  allRows.forEach(({ debit, kredit }) => {
    totalSaldoMasuk += debit;
    totalSaldoKeluar += kredit;
  });
  saldoBerjalan = allRows.length ? allRows[allRows.length - 1].saldo : 0;

  const filteredRows = getFilteredTransactionRows();
  barisTerakhir = filteredRows;
  renderRekapPeriode();
  if (filteredRows.length === 0) {
    tbodyKas.innerHTML = `
      <tr>
        <td colspan="7" class="empty-state">Tidak ada transaksi sesuai filter.</td>
      </tr>
    `;
  }

  if (filteredRows.length) {
    // Gambar tabel sekali jalan. Bila transaksi banyak, tampilkan 100 terbaru
    // dulu supaya HP tidak berat; sisanya lewat tombol "Tampilkan semua".
    // Total dan saldo tetap dihitung dari seluruh transaksi.
    const BATAS_BARIS = 100;
    const mulai = tampilSemuaTransaksi ? 0 : Math.max(0, filteredRows.length - BATAS_BARIS);
    const admin = isAdmin();
    let html = "";
    if (mulai > 0) {
      html += `<tr class="baris-tampil-semua"><td colspan="7"><button type="button" class="btn btn-outline" data-tampil-semua="1">Tampilkan ${mulai} transaksi sebelumnya (total ${filteredRows.length})</button></td></tr>`;
    }
    for (let i = mulai; i < filteredRows.length; i++) {
      const { item, debit, kredit, saldo } = filteredRows[i];
      const kelas = admin ? ` class="clickable${item.id === selectedId ? " selected" : ""}"` : "";
      html += `<tr${kelas} data-idx="${i}">
      <td class="col-no">${i + 1}</td>
      <td class="col-tanggal">${formatTanggal(item.tanggal)}</td>
      <td>${escapeHtml(item.keterangan)}</td>
      <td><span class="kategori-badge">${escapeHtml(getKategori(item))}</span></td>
      <td class="col-angka text-debit">${debit > 0 ? formatRupiah(debit) : "-"}</td>
      <td class="col-angka text-kredit">${kredit > 0 ? formatRupiah(kredit) : "-"}</td>
      <td class="col-angka text-saldo">${formatRupiah(saldo)}</td>
    </tr>`;
    }
    tbodyKas.innerHTML = html;
  }

  saldoAkhirEl.textContent = formatRupiah(saldoBerjalan);
  totalSaldoMasukEl.textContent = formatRupiah(totalSaldoMasuk);
  totalSaldoKeluarEl.textContent = formatRupiah(totalSaldoKeluar);
}

// Klik baris tabel (delegasi, dipasang sekali): pilih transaksi tanpa
// menggambar ulang seluruh tabel.
tbodyKas.addEventListener("click", (e) => {
  if (e.target.closest("[data-tampil-semua]")) {
    tampilSemuaTransaksi = true;
    renderTabel();
    return;
  }
  if (!isAdmin()) return;
  const tr = e.target.closest("tr[data-idx]");
  if (!tr) return;
  const baris = barisTerakhir[Number(tr.dataset.idx)];
  if (!baris) return;
  selectedId = selectedId === baris.item.id ? null : baris.item.id;
  tbodyKas.querySelectorAll("tr.selected").forEach((el) => el.classList.remove("selected"));
  if (selectedId) tr.classList.add("selected");
});

// --- Alur Tambah Transaksi (Khusus Admin) ---
btnBukaTambah.addEventListener("click", () => {
  if (!isAdmin()) return;
  formTambah.reset();
  inputTanggal.value = getTodayIso();
  errorTambah.classList.add("hidden");
  modalTambah.classList.remove("hidden");
  inputKeterangan.focus();
});

btnBatalTambah.addEventListener("click", () => {
  modalTambah.classList.add("hidden");
});

formTambah.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!isAdmin()) return;

  const tanggal = inputTanggal.value;
  const keterangan = inputKeterangan.value.trim();
  const kategori = getKategoriValue(selectKategori, inputKategori);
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

  try {
    const newDoc = await addDoc(collection(db, "transactions"), {
      tanggal,
      keterangan,
      kategori,
      debit,
      kredit,
      createdAtIso: new Date().toISOString(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    await recordAudit("tambah", newDoc.id, { tanggal, keterangan, debit, kredit });
    await setDoc(doc(db, "meta", "app"), {
      lastUpdate: getTodayIso(),
      updatedAt: serverTimestamp()
    }, { merge: true });
    selectedId = null;
    modalTambah.classList.add("hidden");
  } catch (error) {
    tampilkanError("Gagal menyimpan transaksi. Periksa koneksi lalu coba lagi.");
  }
});

function tampilkanError(pesan) {
  errorTambah.textContent = pesan;
  errorTambah.classList.remove("hidden");
}


// --- Alur Edit Transaksi (Khusus Admin) ---
function tampilkanErrorEdit(pesan) {
  errorEdit.textContent = pesan;
  errorEdit.classList.remove("hidden");
}

function isiFormEdit() {
  const item = daftarTransaksi.find((t) => String(t.id) === selectEdit.value);
  if (!item) return;
  inputTanggalEdit.value = item.tanggal || "";
  inputKeteranganEdit.value = item.keterangan || "";
  updateKategoriDatalist();
  selectKategoriEdit.value = getKategori(item);
  if (selectKategoriEdit.value !== getKategori(item)) { selectKategoriEdit.value = "__baru__"; inputKategoriEdit.value = getKategori(item); }
  syncKategoriInput(selectKategoriEdit, inputKategoriEdit);
  inputDebitEdit.value = Number(item.debit) || 0;
  inputKreditEdit.value = Number(item.kredit) || 0;
  errorEdit.classList.add("hidden");
}

btnBukaEdit.addEventListener("click", () => {
  if (!isAdmin() || daftarTransaksi.length === 0) return;

  selectEdit.innerHTML = "";
  daftarTransaksi.forEach((item, index) => {
    const option = document.createElement("option");
    option.value = item.id;
    const nominal = item.debit > 0
      ? `Debit ${formatRupiah(item.debit)}`
      : `Kredit ${formatRupiah(item.kredit)}`;
    option.textContent = `No. ${index + 1} - ${formatTanggal(item.tanggal)} - ${item.keterangan} (${nominal})`;
    selectEdit.appendChild(option);
  });

  if (selectedId && daftarTransaksi.some((t) => String(t.id) === String(selectedId))) {
    selectEdit.value = String(selectedId);
  }

  isiFormEdit();
  modalEdit.classList.remove("hidden");
  inputKeteranganEdit.focus();
});

selectEdit.addEventListener("change", isiFormEdit);

btnBatalEdit.addEventListener("click", () => {
  modalEdit.classList.add("hidden");
});

formEdit.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!isAdmin()) return;

  const idDipilih = selectEdit.value;
  const tanggal = inputTanggalEdit.value;
  const keterangan = inputKeteranganEdit.value.trim();
  const kategori = getKategoriValue(selectKategoriEdit, inputKategoriEdit);
  const debit = Number(inputDebitEdit.value) || 0;
  const kredit = Number(inputKreditEdit.value) || 0;

  if (!idDipilih || !tanggal || !keterangan) {
    tampilkanErrorEdit("Transaksi, tanggal, dan keterangan wajib diisi.");
    return;
  }

  if (debit <= 0 && kredit <= 0) {
    tampilkanErrorEdit("Isi nominal Debit atau Kredit lebih dari 0.");
    return;
  }

  if (debit > 0 && kredit > 0) {
    tampilkanErrorEdit("Isi salah satu saja: Debit (Kas Masuk) atau Kredit (Kas Keluar).");
    return;
  }

  try {
    await updateDoc(doc(db, "transactions", idDipilih), {
      tanggal,
      keterangan,
      kategori,
      debit,
      kredit,
      updatedAt: serverTimestamp()
    });
    await recordAudit("edit", idDipilih, { tanggal, keterangan, debit, kredit });
    await setDoc(doc(db, "meta", "app"), {
      lastUpdate: getTodayIso(),
      updatedAt: serverTimestamp()
    }, { merge: true });
    selectedId = idDipilih;
    modalEdit.classList.add("hidden");
  } catch (error) {
    tampilkanErrorEdit("Gagal menyimpan perubahan. Periksa koneksi lalu coba lagi.");
  }
});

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
  const idDipilih = selectHapus.value;
  const idx = daftarTransaksi.findIndex((t) => String(t.id) === idDipilih);
  if (idx === -1) return;

  const item = daftarTransaksi[idx];
  detailHapus.innerHTML = `
    Yakin ingin menghapus transaksi <strong>No. ${idx + 1}</strong>?<br />
    <span>Tanggal: <strong>${formatTanggal(item.tanggal)}</strong></span><br />
    <span>Keterangan: <strong>${escapeHtml(item.keterangan)}</strong></span><br />
    <span>Debit: <strong>${formatRupiah(item.debit)}</strong> | Kredit: <strong>${formatRupiah(item.kredit)}</strong></span>
  `;
}

btnKonfirmasiHapus.addEventListener("click", async () => {
  if (!isAdmin()) return;
  const idDipilih = selectHapus.value;
  const itemDihapus = daftarTransaksi.find((t) => String(t.id) === idDipilih) || {};
  try {
    await deleteDoc(doc(db, "transactions", idDipilih));
    await recordAudit("hapus", idDipilih, itemDihapus);
    await setDoc(doc(db, "meta", "app"), {
      lastUpdate: getTodayIso(),
      updatedAt: serverTimestamp()
    }, { merge: true });
    if (String(selectedId) === idDipilih) {
      selectedId = null;
    }
    modalHapus.classList.add("hidden");
  } catch (error) {
    updateDetailHapus();
  }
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

modalEdit.addEventListener("click", (e) => {
  if (e.target === modalEdit) modalEdit.classList.add("hidden");
});

modalPassword.addEventListener("click", (e) => {
  if (e.target === modalPassword) modalPassword.classList.add("hidden");
});

// Inisialisasi tampilan saat halaman dibuka
onAuthStateChanged(auth, async (firebaseUser) => {
  if (!firebaseUser) {
    currentUser = null;
    daftarTransaksi = [];
    loginHistory = [];
    stopIdleLogoutWatcher();
    stopFirestoreListeners();
    updateAuthView();
    return;
  }

  const profile = await loadUserProfile(firebaseUser);
  if (!profile) {
    currentUser = null;
    daftarTransaksi = [];
    loginHistory = [];
    stopIdleLogoutWatcher();
    stopFirestoreListeners();
    updateAuthView();
    errorLogin.textContent = "Akun ini belum diberi akses.";
    errorLogin.classList.remove("hidden");
    await signOut(auth);
    return;
  }

  currentUser = profile;
  updateAuthView();
  startFirestoreListeners();
  startIdleLogoutWatcher();

  if (sessionStorage.getItem(LOGIN_RECORDED_KEY) !== firebaseUser.uid) {
    try {
      await recordLoginHistory(currentUser);
      sessionStorage.setItem(LOGIN_RECORDED_KEY, firebaseUser.uid);
    } catch (error) {
      // Riwayat login gagal dicatat tidak menghalangi akses aplikasi.
    }
  }

  if (isAdmin()) {
    try {
      await migrateLocalTransactionsIfNeeded();
    } catch (error) {
      // Migrasi data lokal gagal tidak menghalangi akses aplikasi.
    }
  }
});

updateAuthView();

// PWA: service worker + tombol instal
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
      reg.update();
      setInterval(() => reg.update(), 60 * 60 * 1000);
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return; refreshing = true; window.location.reload();
      });
    } catch (e) {}
  });
}
let deferredInstall = null;
const installBtn = document.getElementById('installBtn');
const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); deferredInstall = e;
  if (installBtn && !isStandalone) installBtn.hidden = false;
});
if (installBtn && isIOS && !isStandalone) installBtn.hidden = false;
if (installBtn) installBtn.addEventListener('click', async () => {
  if (deferredInstall) {
    deferredInstall.prompt();
    const choice = await deferredInstall.userChoice;
    if (choice.outcome === 'accepted') installBtn.hidden = true;
    deferredInstall = null;
  } else if (isIOS) {
    alert('Untuk instal di iPhone/iPad:\n1. Ketuk tombol Bagikan (Share) di Safari\n2. Pilih "Tambahkan ke Layar Utama"\n3. Ketuk "Tambah"');
  }
});
window.addEventListener('appinstalled', () => { if (installBtn) installBtn.hidden = true; });

// Tombol Refresh: cek update lalu muat ulang aplikasi
const btnRefresh = document.getElementById("btnRefresh");
const btnRefreshLogin = document.getElementById("btnRefreshLogin");
if (btnRefreshLogin) btnRefreshLogin.addEventListener("click", async () => {
  btnRefreshLogin.disabled = true;
  btnRefreshLogin.textContent = "🔄 Memuat…";
  try {
    if ("serviceWorker" in navigator) { const reg = await navigator.serviceWorker.getRegistration(); if (reg) await reg.update(); }
    if (window.caches) { const keys = await caches.keys(); await Promise.all(keys.map(k => caches.delete(k))); }
  } catch (e) {}
  window.location.reload();
});
if (btnRefresh) btnRefresh.addEventListener("click", async () => {
  btnRefresh.disabled = true;
  btnRefresh.textContent = "🔄 Memuat…";
  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) await reg.update();
    }
    if (window.caches) {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
    }
  } catch (e) {}
  window.location.reload();
});
