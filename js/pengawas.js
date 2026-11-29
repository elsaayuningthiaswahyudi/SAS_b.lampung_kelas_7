// Panel Pengawas / Guru Controller
(function () {
  const STORAGE_SUBMISSIONS_KEY = "sas_lampung_submissions";
  const STORAGE_CONFIG_KEY = "sas_lampung_config";
  const SESSION_AUTH_KEY = "sas_pengawas_auth";
  const PROCTOR_PIN_HASH = "7ecd877ee832f0dd6af73c1b9066cf494b2e3aec33bdaeaee040f7570d5d5039";

  let submissions = [];
  let cameraBundles = [];
  let activeSpreadsheetUrl = window.EXAM_METADATA?.spreadsheetWebhookUrl || "";
  let refreshTimer = null;
  let autoSyncInProgress = false;
  let cameraBridge = null;

  const pinGate = document.getElementById("pinGate");
  const dashboardContent = document.getElementById("dashboardContent");
  const pinForm = document.getElementById("pinForm");
  const pinInput = document.getElementById("pinInput");
  const btnTogglePin = document.getElementById("btnTogglePin");
  const pinError = document.getElementById("pinError");
  const btnLockPanel = document.getElementById("btnLockPanel");

  const kpiTotal = document.getElementById("kpiTotal");
  const kpiAvg = document.getElementById("kpiAvg");
  const kpiAuto = document.getElementById("kpiAuto");
  const submissionsBody = document.getElementById("submissionsBody");
  const syncSourceInfo = document.getElementById("syncSourceInfo");

  const configForm = document.getElementById("configForm");
  const cfgAccessCode = document.getElementById("cfgAccessCode");
  const cfgDuration = document.getElementById("cfgDuration");
  const cfgShowScore = document.getElementById("cfgShowScore");
  const cfgSpreadsheetUrl = document.getElementById("cfgSpreadsheetUrl");
  const cfgSavedMsg = document.getElementById("cfgSavedMsg");
  const sheetStatusMsg = document.getElementById("sheetStatusMsg");
  const btnTestSheet = document.getElementById("btnTestSheet");
  const btnSyncToSheet = document.getElementById("btnSyncToSheet");
  const btnCopyStudentLink = document.getElementById("btnCopyStudentLink");
  const btnOpenSpreadsheet = document.getElementById("btnOpenSpreadsheet");
  const btnCopyAppsScript = document.getElementById("btnCopyAppsScript");
  const btnOpenTutorial = document.getElementById("btnOpenTutorial");
  const tutorialModal = document.getElementById("tutorialModal");
  const btnCloseTutorial = document.getElementById("btnCloseTutorial");

  const btnRefreshData = document.getElementById("btnRefreshData");
  const btnExportCsv = document.getElementById("btnExportCsv");
  const btnClearData = document.getElementById("btnClearData");
  const btnToggleBank = document.getElementById("btnToggleBank");
  const questionBankList = document.getElementById("questionBankList");

  const detailModal = document.getElementById("detailModal");
  const detailTitle = document.getElementById("detailTitle");
  const detailSubtitle = document.getElementById("detailSubtitle");
  const detailLogs = document.getElementById("detailLogs");
  const detailAnswers = document.getElementById("detailAnswers");
  const detailSnapshots = document.getElementById("detailSnapshots");
  const btnCloseDetail = document.getElementById("btnCloseDetail");

  const cameraBridgeStatus = document.getElementById("cameraBridgeStatus");
  const cameraGalleryGrid = document.getElementById("cameraGalleryGrid");
  const btnClearCamera = document.getElementById("btnClearCamera");

  function showSheetStatus(type, msg) {
    sheetStatusMsg.className = `alert-box alert-${type}`;
    sheetStatusMsg.innerHTML = `<span>${type === "success" ? "✅" : type === "danger" ? "❌" : "ℹ️"}</span><span>${escapeHtml(msg)}</span>`;
    sheetStatusMsg.classList.remove("hidden");
  }

  function getSpreadsheetUrl() {
    return (cfgSpreadsheetUrl.value || activeSpreadsheetUrl || window.EXAM_METADATA?.spreadsheetWebhookUrl || "").trim();
  }

  function updateOpenSpreadsheetLink(sheetWebUrl) {
    if (!btnOpenSpreadsheet) return;
    if (sheetWebUrl && /^https?:\/\//i.test(sheetWebUrl)) {
      btnOpenSpreadsheet.href = sheetWebUrl;
      btnOpenSpreadsheet.classList.remove("hidden");
    }
  }

  function mergeConfigSafely(target, incoming) {
    if (!incoming || typeof incoming !== "object") return;
    if (incoming.accessCode) target.accessCode = incoming.accessCode;
    if (incoming.durationMinutes) target.durationMinutes = incoming.durationMinutes;
    if (typeof incoming.showScoreToStudent === "boolean") {
      target.showScoreToStudent = incoming.showScoreToStudent;
    }
    if (incoming.spreadsheetUrl && String(incoming.spreadsheetUrl).trim()) {
      target.spreadsheetUrl = String(incoming.spreadsheetUrl).trim();
    }
  }

  async function loadConfig() {
    let cfg = {
      accessCode: window.EXAM_METADATA?.defaultAccessCode || "SASLAMPUNG7",
      durationMinutes: window.EXAM_METADATA?.durationMinutes || 90,
      showScoreToStudent: true,
      spreadsheetUrl: window.EXAM_METADATA?.spreadsheetWebhookUrl || ""
    };
    try {
      const local = JSON.parse(localStorage.getItem(STORAGE_CONFIG_KEY) || "null");
      mergeConfigSafely(cfg, local);
    } catch (_) {}

    if (location.protocol.startsWith("http")) {
      try {
        const res = await fetch("/api/config", { cache: "no-store" });
        if (res.ok) mergeConfigSafely(cfg, await res.json());
      } catch (_) {}
    }

    activeSpreadsheetUrl = (cfg.spreadsheetUrl || window.EXAM_METADATA?.spreadsheetWebhookUrl || "").trim();
    cfgAccessCode.value = cfg.accessCode;
    cfgDuration.value = cfg.durationMinutes;
    cfgShowScore.value = String(cfg.showScoreToStudent !== false);
    cfgSpreadsheetUrl.value = activeSpreadsheetUrl;
  }

  configForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    activeSpreadsheetUrl = cfgSpreadsheetUrl.value.trim();
    const cfg = {
      accessCode: cfgAccessCode.value.trim().toUpperCase() || "SASLAMPUNG7",
      durationMinutes: Math.max(5, parseInt(cfgDuration.value, 10) || 90),
      showScoreToStudent: cfgShowScore.value === "true",
      spreadsheetUrl: activeSpreadsheetUrl
    };
    localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(cfg));
    if (location.protocol.startsWith("http")) {
      try {
        await fetch("/api/config", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(cfg)
        });
      } catch (_) {}
    }
    cfgSavedMsg.classList.remove("hidden");
    setTimeout(() => cfgSavedMsg.classList.add("hidden"), 2500);
    if (
      activeSpreadsheetUrl &&
      location.hostname.endsWith("github.io") &&
      !(window.EXAM_METADATA?.spreadsheetWebhookUrl || "").trim()
    ) {
      showSheetStatus(
        "info",
        "Pengaturan tersimpan di browser ini. Karena berjalan di GitHub Pages, bagikan ujian ke siswa lewat tombol '🔗 Salin Link Ujian Siswa' ATAU isi spreadsheetWebhookUrl di js/questions.js lalu push ke GitHub."
      );
    }
    if (cameraBridge) cameraBridge.restartIfCodeChanged();
    loadSubmissions();
  });

  function mergeRecord(existing, incoming) {
    if (!existing) return incoming;
    return Object.assign({}, existing, incoming, {
      snapshots:
        Array.isArray(existing.snapshots) && existing.snapshots.length > 0
          ? existing.snapshots
          : incoming.snapshots || [],
      violations:
        Array.isArray(existing.violations) && existing.violations.length >= (incoming.violations || []).length
          ? existing.violations
          : incoming.violations || [],
      answers:
        existing.answers && Object.keys(existing.answers).length >= Object.keys(incoming.answers || {}).length
          ? existing.answers
          : incoming.answers || {}
    });
  }

  function stripSnapshotsForSheet(rec) {
    const clean = Object.assign({}, rec);
    delete clean.snapshots;
    delete clean.snapshotCountFromSheet;
    return clean;
  }

  function validateSpreadsheetUrl(url) {
    if (!url) return "Masukkan URL Web App Google Spreadsheet (/exec) terlebih dahulu.";
    if (!/^https?:\/\//i.test(url)) return "URL Spreadsheet harus diawali https://";
    if (url.includes("/dev")) {
      return "URL masih berakhiran /dev (mode uji). Gunakan URL deployment yang berakhiran /exec.";
    }
    return null;
  }

  async function pushRecordsToSheet(url, records) {
    if (!url || !records || records.length === 0) return 0;
    const payloads = records.map(stripSnapshotsForSheet);
    // Try batch sync first (supported by updated Code.gs)
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "syncBatch", submissions: payloads })
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.ok && typeof data.synced === "number") {
          return data.synced;
        }
      }
    } catch (_) {}

    // Fallback to one-by-one sync
    let sent = 0;
    for (const payload of payloads) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (!data || data.ok) sent++;
        }
      } catch (_) {}
    }
    return sent;
  }

  async function loadSubmissions() {
    const mergedMap = new Map();
    const sources = ["Lokal"];

    try {
      const localList = JSON.parse(localStorage.getItem(STORAGE_SUBMISSIONS_KEY) || "[]");
      if (Array.isArray(localList)) {
        localList.forEach((s) => {
          if (s && s.id) mergedMap.set(s.id, mergeRecord(mergedMap.get(s.id), s));
        });
      }
    } catch (_) {}

    if (location.protocol.startsWith("http")) {
      try {
        const res = await fetch("/api/submissions", { cache: "no-store" });
        if (res.ok) {
          sources.push("Server Lokal");
          const serverList = await res.json();
          if (Array.isArray(serverList)) {
            serverList.forEach((s) => {
              if (s && s.id) mergedMap.set(s.id, mergeRecord(mergedMap.get(s.id), s));
            });
          }
        }
      } catch (_) {}
    }

    const sheetUrl = getSpreadsheetUrl();
    const sheetIds = new Set();
    let sheetReadSuccess = false;

    if (sheetUrl) {
      try {
        const sep = sheetUrl.includes("?") ? "&" : "?";
        const res = await fetch(`${sheetUrl}${sep}action=list&_t=${Date.now()}`, { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (data && data.ok && Array.isArray(data.submissions)) {
            sheetReadSuccess = true;
            updateOpenSpreadsheetLink(data.spreadsheetUrl);
            sources.push(`Google Spreadsheet ✓ (${data.submissions.length} data)`);
            data.submissions.forEach((s) => {
              if (s && s.id) {
                sheetIds.add(s.id);
                mergedMap.set(s.id, mergeRecord(mergedMap.get(s.id), s));
              }
            });
          } else {
            sources.push(`Google Spreadsheet (error: ${data?.error || "respon tidak valid"})`);
          }
        } else {
          sources.push(`Google Spreadsheet (HTTP ${res.status})`);
        }
      } catch (_) {
        sources.push("Google Spreadsheet (gagal baca — cek deploy 'Anyone' & URL /exec)");
      }
    }

    // Automatically push any local/server submissions that are not yet in Google Spreadsheet
    if (sheetReadSuccess && !autoSyncInProgress) {
      const unsynced = Array.from(mergedMap.values()).filter((s) => s && s.id && !sheetIds.has(s.id));
      if (unsynced.length > 0) {
        autoSyncInProgress = true;
        try {
          const syncedCount = await pushRecordsToSheet(sheetUrl, unsynced);
          if (syncedCount > 0) {
            unsynced.forEach((s) => {
              s.fromSpreadsheet = true;
            });
            sources.push(`Auto-simpan ${syncedCount} data baru ke Spreadsheet ✓`);
          }
        } finally {
          autoSyncInProgress = false;
        }
      }
    }

    if (syncSourceInfo) {
      syncSourceInfo.textContent = `Sumber aktif: ${sources.join(" + ")} • Pembaruan otomatis tiap 15 detik (${new Date().toLocaleTimeString("id-ID")})`;
    }

    if (cameraBridge) {
      cameraBundles = await cameraBridge.loadAllBundles();
      attachCameraToSubmissions(mergedMap, cameraBundles);
    }

    submissions = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
    );
    renderSubmissions();
    renderCameraGallery();
  }

  function attachCameraToSubmissions(mergedMap, bundles) {
    if (!window.CameraBridge || !Array.isArray(bundles)) return;
    const bySubId = new Map();
    const byStudentKey = new Map();
    bundles.forEach((b) => {
      if (b.submissionId) {
        const prev = bySubId.get(b.submissionId);
        bySubId.set(
          b.submissionId,
          prev ? window.CameraBridge.mergeSnapshots(prev, b.snapshots || []) : b.snapshots || []
        );
      }
      const sk = window.CameraBridge.makeStudentKey(b.studentName, b.studentClass);
      if (sk) {
        const prevSk = byStudentKey.get(sk);
        byStudentKey.set(
          sk,
          prevSk ? window.CameraBridge.mergeSnapshots(prevSk, b.snapshots || []) : b.snapshots || []
        );
      }
    });

    mergedMap.forEach((sub) => {
      const snapsById = bySubId.get(sub.id) || [];
      const snapsByStudent =
        byStudentKey.get(window.CameraBridge.makeStudentKey(sub.studentName, sub.studentClass)) || [];
      const combined = window.CameraBridge.mergeSnapshots(
        sub.snapshots || [],
        window.CameraBridge.mergeSnapshots(snapsById, snapsByStudent)
      );
      if (combined.length > 0) {
        sub.snapshots = combined;
      }
    });
  }

  function renderCameraGallery() {
    if (!cameraGalleryGrid) return;
    if (!cameraBundles || cameraBundles.length === 0) {
      cameraGalleryGrid.innerHTML = `<p style="color: var(--slate-500); font-size: 0.9rem; grid-column: 1 / -1;">Belum ada bukti foto kamera siswa yang masuk ke Portal Pengawas.</p>`;
      return;
    }

    // Consolidate bundles per studentKey so live + submitted snapshots appear together without duplicate cards
    const consolidatedMap = new Map();
    cameraBundles.forEach((b) => {
      const sk = window.CameraBridge
        ? window.CameraBridge.makeStudentKey(b.studentName, b.studentClass)
        : `${b.studentName}_${b.studentClass}`;
      const prev = consolidatedMap.get(sk);
      if (!prev) {
        consolidatedMap.set(sk, Object.assign({}, b));
      } else {
        consolidatedMap.set(
          sk,
          Object.assign({}, prev, b, {
            submissionId: b.submissionId || prev.submissionId,
            snapshots: window.CameraBridge
              ? window.CameraBridge.mergeSnapshots(prev.snapshots || [], b.snapshots || [])
              : [...(prev.snapshots || []), ...(b.snapshots || [])]
          })
        );
      }
    });

    cameraGalleryGrid.innerHTML = "";
    consolidatedMap.forEach((b) => {
      const snaps = b.snapshots || [];
      const latest = snaps[snaps.length - 1];
      if (!latest || !latest.image) return;
      const card = document.createElement("div");
      card.className = "snap-item";
      card.style.cursor = "pointer";
      card.innerHTML = `
        <img src="${latest.image}" alt="Kamera ${escapeHtml(b.studentName)}" />
        <div class="cap" style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
          <span><strong>${escapeHtml(b.studentName || "Siswa")}</strong> (${escapeHtml(b.studentClass || "-")})</span>
          <span class="badge badge-ok" style="font-size:0.7rem;">${snaps.length} foto</span>
        </div>
        <div style="padding: 0 8px 8px; font-size:0.72rem; color: var(--slate-500);">
          Terakhir: ${escapeHtml(latest.tag || "foto")} • ${latest.time ? new Date(latest.time).toLocaleTimeString("id-ID") : ""}
        </div>
      `;
      card.addEventListener("click", () => {
        const matchedSub = submissions.find(
          (s) =>
            s.id === b.submissionId ||
            (window.CameraBridge &&
              window.CameraBridge.makeStudentKey(s.studentName, s.studentClass) ===
                window.CameraBridge.makeStudentKey(b.studentName, b.studentClass))
        );
        if (matchedSub) {
          openDetailModal(matchedSub);
        } else {
          openCameraOnlyModal(b);
        }
      });
      cameraGalleryGrid.appendChild(card);
    });
  }

  function openCameraOnlyModal(bundle) {
    detailTitle.textContent = `${bundle.studentName || "Siswa"} — Kelas ${bundle.studentClass || "-"}`;
    detailSubtitle.textContent = `Bukti Kamera Langsung (${(bundle.snapshots || []).length} foto • siswa masih mengerjakan / belum submit)`;
    detailLogs.innerHTML = `<div class="alert-box alert-info"><span>📡</span><span>Foto diterima langsung oleh Portal Pengawas saat ujian berlangsung.</span></div>`;
    detailAnswers.innerHTML = `<p style="color: var(--slate-500); font-size: 0.9rem;">Jawaban &amp; skor akan muncul setelah siswa menekan Selesai &amp; Kirim.</p>`;
    renderSnapshotsIntoModal(bundle.snapshots || []);
    detailModal.classList.remove("hidden");
  }

  function renderSnapshotsIntoModal(snaps) {
    if (!snaps || snaps.length === 0) {
      detailSnapshots.innerHTML = `<p style="color: var(--slate-500); font-size: 0.9rem;">Belum ada tangkapan kamera tersimpan di Portal Pengawas untuk peserta ini.</p>`;
      return;
    }
    detailSnapshots.innerHTML = snaps
      .map(
        (snap) => `
        <div class="snap-item">
          <img src="${snap.image}" alt="Snapshot ${escapeHtml(snap.tag)}" />
          <div class="cap">${escapeHtml(snap.tag)} • ${new Date(snap.time).toLocaleTimeString("id-ID")}</div>
        </div>`
      )
      .join("");
  }

  function renderSubmissions() {
    kpiTotal.textContent = String(submissions.length);
    if (submissions.length === 0) {
      kpiAvg.textContent = "0";
      kpiAuto.textContent = "0";
      submissionsBody.innerHTML = `<tr><td colspan="9" style="text-align:center; color: var(--slate-500); padding: 24px;">Belum ada peserta yang mengumpulkan jawaban.</td></tr>`;
      return;
    }

    const avg = submissions.reduce((acc, s) => acc + (Number(s.score) || 0), 0) / submissions.length;
    const auto3 = submissions.filter((s) => s.autoSubmitted && (s.exitViolationCount || 0) >= 3).length;
    kpiAvg.textContent = avg.toFixed(1);
    kpiAuto.textContent = String(auto3);

    submissionsBody.innerHTML = "";
    submissions.forEach((s, idx) => {
      const tr = document.createElement("tr");
      const vCount = s.exitViolationCount || 0;
      const vBadge =
        vCount === 0
          ? `<span class="badge badge-ok">0/3 Aman</span>`
          : vCount < 3
          ? `<span class="badge badge-warn">${vCount}/3 Peringatan</span>`
          : `<span class="badge badge-bad">3/3 Curang</span>`;

      const statusBadge = s.autoSubmitted
        ? `<span class="badge badge-bad">${vCount >= 3 ? "Auto-Submit (3x)" : "Waktu Habis"}</span>`
        : `<span class="badge badge-ok">Normal</span>`;

      const timeStr = new Date(s.submittedAt).toLocaleString("id-ID", {
        dateStyle: "short",
        timeStyle: "medium"
      });

      const snapLabelCount = (s.snapshots && s.snapshots.length) || 0;
      tr.innerHTML = `
        <td>${idx + 1}</td>
        <td><strong>${escapeHtml(s.studentName)}</strong></td>
        <td>${escapeHtml(s.studentClass)}</td>
        <td><strong style="color: var(--primary); font-size:1rem;">${s.score}</strong></td>
        <td>${s.correctCount} / ${s.totalQuestions || 50}</td>
        <td>${vBadge}</td>
        <td>${statusBadge}</td>
        <td>${timeStr}</td>
        <td><button type="button" class="btn btn-outline btn-sm btn-detail">📋 Jawaban, Foto (${snapLabelCount}) &amp; Log</button></td>
      `;
      tr.querySelector(".btn-detail").addEventListener("click", () => openDetailModal(s));
      submissionsBody.appendChild(tr);
    });
  }

  function openDetailModal(s) {
    detailTitle.textContent = `${s.studentName} — Kelas ${s.studentClass}`;
    detailSubtitle.textContent = `Skor: ${s.score} (${s.correctCount}/50 benar) • ${s.submitReason || ""}`;

    const violations = s.violations || [];
    if (violations.length === 0) {
      detailLogs.innerHTML = `<div class="alert-box alert-success"><span>✅</span><span>Tidak ada pelanggaran atau gangguan kamera yang tercatat.</span></div>`;
    } else {
      detailLogs.innerHTML = `
        <ul style="padding-left: 18px; color: #991b1b; font-size: 0.9rem;">
          ${violations
            .map(
              (v) =>
                `<li><strong>[${new Date(v.timestamp).toLocaleTimeString("id-ID")}]</strong> ${
                  v.type === "exit" ? `Pelanggaran Keluar #${v.strike}` : "Peringatan Kamera"
                }: ${escapeHtml(v.reason)}</li>`
            )
            .join("")}
        </ul>
      `;
    }

    const answersObj = s.answers || {};
    const ansGrid = window.EXAM_QUESTIONS.map((q) => {
      const chosen = answersObj[q.id] || answersObj[String(q.id)] || "-";
      const ok = chosen === q.answer;
      const bg = chosen === "-" ? "#f1f5f9" : ok ? "#dcfce7" : "#fee2e2";
      const fg = chosen === "-" ? "#64748b" : ok ? "#166534" : "#991b1b";
      return `<div style="padding:5px 7px; border-radius:6px; background:${bg}; color:${fg}; font-size:0.78rem; font-weight:700; text-align:center;">${q.id}: ${escapeHtml(chosen)}</div>`;
    }).join("");
    detailAnswers.innerHTML = `<div style="display:grid; grid-template-columns: repeat(auto-fill, minmax(62px, 1fr)); gap:6px;">${ansGrid}</div>`;

    const snaps = s.snapshots || [];
    renderSnapshotsIntoModal(snaps);

    detailModal.classList.remove("hidden");
  }

  btnCloseDetail.addEventListener("click", () => detailModal.classList.add("hidden"));
  btnRefreshData.addEventListener("click", loadSubmissions);

  btnExportCsv.addEventListener("click", () => {
    if (submissions.length === 0) {
      alert("Belum ada data untuk diekspor.");
      return;
    }
    const headers = [
      "No",
      "Nama Siswa",
      "Kelas",
      "Skor",
      "Benar",
      "Terjawab",
      "Pelanggaran Keluar",
      "Auto Submit",
      "Alasan Submit",
      "Waktu Selesai"
    ];
    for (let qn = 1; qn <= 50; qn++) headers.push(`No.${qn}`);

    const rows = submissions.map((s, i) => {
      const ans = s.answers || {};
      const baseRow = [
        i + 1,
        `"${(s.studentName || "").replace(/"/g, '""')}"`,
        `"${(s.studentClass || "").replace(/"/g, '""')}"`,
        s.score,
        s.correctCount,
        s.answeredCount,
        s.exitViolationCount || 0,
        s.autoSubmitted ? "Ya" : "Tidak",
        `"${(s.submitReason || "").replace(/"/g, '""')}"`,
        `"${new Date(s.submittedAt).toLocaleString("id-ID")}"`
      ];
      for (let qn = 1; qn <= 50; qn++) {
        baseRow.push(ans[qn] || ans[String(qn)] || "-");
      }
      return baseRow;
    });
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Rekap_SAS_Bahasa_Lampung_Kelas7_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  });

  btnClearData.addEventListener("click", async () => {
    if (
      !confirm(
        "Hapus data hasil ujian di penyimpanan lokal & server lokal? (Data yang sudah tersimpan di Google Spreadsheet tetap aman)"
      )
    ) {
      return;
    }
    localStorage.removeItem(STORAGE_SUBMISSIONS_KEY);
    if (location.protocol.startsWith("http")) {
      try {
        await fetch("/api/submissions", { method: "DELETE" });
      } catch (_) {}
    }
    loadSubmissions();
  });

  // Render Question Bank Preview
  let bankBuilt = false;
  btnToggleBank.addEventListener("click", () => {
    questionBankList.classList.toggle("hidden");
    if (!bankBuilt) {
      bankBuilt = true;
      questionBankList.innerHTML = window.EXAM_QUESTIONS.map((q) => {
        const opts = ["A", "B", "C", "D"]
          .map((k) => {
            const isKey = q.answer === k;
            return `<li style="${isKey ? "font-weight:700; color:var(--success);" : ""}">${k}. ${escapeHtml(
              q.options[k]
            )} ${isKey ? "✓" : ""}</li>`;
          })
          .join("");
        const imgHtml = q.image
          ? `<img src="${q.image}" alt="Soal ${q.id}" style="width:220px; border-radius:8px; border:1px solid var(--slate-200); background:#fff;" />`
          : "";
        return `
          <div style="border:1px solid var(--slate-200); border-radius:12px; padding:14px; margin-bottom:12px; background: var(--slate-50);">
            <div style="display:flex; gap:14px; flex-wrap:wrap; align-items:flex-start;">
              ${imgHtml}
              <div style="flex:1; min-width:260px;">
                <span class="q-bab-tag">${q.bab}</span>
                <p style="font-weight:700; margin:6px 0;">${q.id}. ${escapeHtml(q.question)}</p>
                <ul style="list-style:none; margin-bottom:8px;">${opts}</ul>
                <p style="font-size:0.85rem; color: var(--primary-dark); background:#fff; padding:8px 10px; border-radius:8px; border:1px solid var(--slate-200);">
                  <strong>Kunci: ${q.answer}</strong> — ${escapeHtml(q.explanation)}
                </p>
              </div>
            </div>
          </div>
        `;
      }).join("");
    }
  });

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function sha256Hex(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    const mathPow = Math.pow;
    const maxWord = mathPow(2, 32);
    let result = "";
    const words = [];
    const asciiBitLength = ascii.length * 8;
    const hash = [];
    const k = [];
    let primeCounter = 0;
    const isComposite = {};
    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += "\x80";
    while ((ascii.length % 64) - 56) ascii += "\x00";
    for (let i = 0; i < ascii.length; i++) {
      const j = ascii.charCodeAt(i);
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;
    for (let j = 0; j < words.length; ) {
      const w = words.slice(j, (j += 16));
      const oldHash = hash.slice(0);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = hash[0], e = hash[4];
        const temp1 =
          hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ (~e & hash[6])) +
          k[i] +
          (w[i] =
            i < 16
              ? w[i]
              : (w[i - 16] +
                  (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                  w[i - 7] +
                  (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
                0);
        const temp2 =
          (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash.unshift((temp1 + temp2) | 0);
        hash[4] = (hash[4] + temp1) | 0;
        hash.pop();
      }
      for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (let i = 0; i < 8; i++) {
      for (let j = 3; j + 1; j--) {
        const b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? "0" : "") + b.toString(16);
      }
    }
    return result;
  }

  async function verifyPin(rawPin) {
    const pin = String(rawPin || "").trim().toUpperCase();
    if (location.protocol.startsWith("http")) {
      try {
        const res = await fetch("/api/verify-pin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pin })
        });
        if (res.ok) {
          const data = await res.json();
          return Boolean(data.valid);
        }
      } catch (_) {}
    }
    return sha256Hex(pin) === PROCTOR_PIN_HASH;
  }

  btnOpenTutorial.addEventListener("click", () => tutorialModal.classList.remove("hidden"));
  btnCloseTutorial.addEventListener("click", () => tutorialModal.classList.add("hidden"));

  btnCopyAppsScript.addEventListener("click", async () => {
    try {
      const res = await fetch("google-apps-script/Code.gs", { cache: "no-store" });
      if (!res.ok) throw new Error("Gagal membaca Code.gs");
      const codeText = await res.text();
      await navigator.clipboard.writeText(codeText);
      showSheetStatus("success", "Kode Google Apps Script (Code.gs) berhasil disalin ke clipboard! Silakan tempel di Ekstensi → Apps Script.");
    } catch (_) {
      showSheetStatus("info", "Silakan buka file google-apps-script/Code.gs di folder aplikasi dan salin seluruh isinya.");
    }
  });

  btnTestSheet.addEventListener("click", async () => {
    const url = getSpreadsheetUrl();
    const errMsg = validateSpreadsheetUrl(url);
    if (errMsg) {
      showSheetStatus("danger", errMsg);
      return;
    }
    showSheetStatus("info", "Menguji koneksi ke Google Spreadsheet...");
    try {
      const sep = url.includes("?") ? "&" : "?";
      const res = await fetch(`${url}${sep}action=ping&_t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data && data.ok) {
        updateOpenSpreadsheetLink(data.spreadsheetUrl);
        const sheetNameInfo = data.spreadsheetName ? ` (${data.spreadsheetName})` : "";
        showSheetStatus("success", `${data.message || "Koneksi Google Spreadsheet berhasil!"}${sheetNameInfo}`);
      } else {
        showSheetStatus("danger", data?.error || "Respon Spreadsheet tidak valid.");
      }
    } catch (err) {
      showSheetStatus("danger", "Gagal terhubung. Pastikan URL berakhiran /exec dan akses deployment diatur ke 'Siapa saja (Anyone)'.");
    }
  });

  btnSyncToSheet.addEventListener("click", async () => {
    const url = getSpreadsheetUrl();
    const errMsg = validateSpreadsheetUrl(url);
    if (errMsg) {
      showSheetStatus("danger", errMsg);
      return;
    }
    const localSubs = submissions.filter((s) => !s.fromSpreadsheet);
    if (localSubs.length === 0) {
      showSheetStatus("info", "Semua data yang ada sudah tersimpan di Google Spreadsheet.");
      return;
    }
    showSheetStatus("info", `Mengirim ${localSubs.length} data peserta ke Google Spreadsheet...`);
    const sent = await pushRecordsToSheet(url, localSubs);
    if (sent > 0) {
      showSheetStatus("success", `Selesai! ${sent} dari ${localSubs.length} data peserta berhasil dikirim ke Google Spreadsheet.`);
    } else {
      showSheetStatus("danger", "Gagal mengirim ke Spreadsheet. Periksa koneksi internet dan izin deployment 'Siapa saja (Anyone)'.");
    }
    loadSubmissions();
  });

  if (btnCopyStudentLink) {
    btnCopyStudentLink.addEventListener("click", async () => {
      const url = getSpreadsheetUrl();
      const errMsg = validateSpreadsheetUrl(url);
      if (errMsg) {
        showSheetStatus("danger", errMsg);
        return;
      }
      if (!location.protocol.startsWith("http")) {
        showSheetStatus(
          "info",
          "Anda membuka file langsung dari folder (file://). Untuk dibagikan ke HP/laptop siswa, jalankan server.py (Wi-Fi lokal) atau unggah ke GitHub Pages dan isi spreadsheetWebhookUrl di js/questions.js."
        );
        return;
      }
      const studentUrl = new URL("index.html", window.location.href);
      studentUrl.searchParams.set("sheet", url);
      const codeVal = (cfgAccessCode.value || "").trim().toUpperCase();
      if (codeVal) studentUrl.searchParams.set("code", codeVal);

      try {
        await navigator.clipboard.writeText(studentUrl.toString());
        showSheetStatus(
          "success",
          "Link ujian siswa (sudah terhubung otomatis ke Google Spreadsheet & kode masuk) berhasil disalin! Bagikan link ini ke peserta didik."
        );
      } catch (_) {
        showSheetStatus("info", `Salin link ujian siswa berikut: ${studentUrl.toString()}`);
      }
    });
  }

  function initCameraBridge() {
    if (!window.CameraBridge || cameraBridge) return;
    cameraBridge = new window.CameraBridge.ProctorCameraBridge({
      getAccessCode: () => cfgAccessCode.value || window.EXAM_METADATA?.defaultAccessCode || "SASLAMPUNG7",
      onStatusChange: (status, msg) => {
        if (!cameraBridgeStatus) return;
        const cls =
          status === "online"
            ? "alert-success"
            : status === "connecting"
            ? "alert-info"
            : "alert-warning";
        const icon = status === "online" ? "📡" : status === "connecting" ? "⏳" : "ℹ️";
        cameraBridgeStatus.className = `alert-box ${cls}`;
        cameraBridgeStatus.innerHTML = `<span>${icon}</span><span>${escapeHtml(msg)}</span>`;
      },
      onBundleReceived: async () => {
        if (!cameraBridge) return;
        cameraBundles = await cameraBridge.loadAllBundles();
        const map = new Map(submissions.map((s) => [s.id, s]));
        attachCameraToSubmissions(map, cameraBundles);
        renderSubmissions();
        renderCameraGallery();
      }
    });
    cameraBridge.start();
  }

  if (btnClearCamera) {
    btnClearCamera.addEventListener("click", async () => {
      if (!confirm("Hapus seluruh bukti foto kamera yang tersimpan di Portal Pengawas?")) return;
      if (window.CameraBridge) await window.CameraBridge.clearAllCameraBundles();
      if (location.protocol.startsWith("http")) {
        try {
          await fetch("/api/snapshots", { method: "DELETE" });
        } catch (_) {}
      }
      cameraBundles = [];
      submissions.forEach((s) => {
        s.snapshots = [];
      });
      renderSubmissions();
      renderCameraGallery();
    });
  }

  function unlockDashboard() {
    sessionStorage.setItem(SESSION_AUTH_KEY, "1");
    pinGate.classList.add("hidden");
    dashboardContent.classList.remove("hidden");
    pinError.classList.add("hidden");
    loadConfig().then(() => {
      initCameraBridge();
      loadSubmissions();
    });
    if (refreshTimer) clearInterval(refreshTimer);
    refreshTimer = window.setInterval(loadSubmissions, 15000);
  }

  function lockDashboard() {
    sessionStorage.removeItem(SESSION_AUTH_KEY);
    if (refreshTimer) {
      clearInterval(refreshTimer);
      refreshTimer = null;
    }
    if (cameraBridge) {
      cameraBridge.stop();
      cameraBridge = null;
    }
    dashboardContent.classList.add("hidden");
    pinGate.classList.remove("hidden");
    pinForm.reset();
    pinInput.focus();
  }

  pinForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    pinError.classList.add("hidden");
    const ok = await verifyPin(pinInput.value);
    if (ok) {
      unlockDashboard();
    } else {
      pinError.textContent = "PIN Pengawas salah. Silakan coba lagi.";
      pinError.classList.remove("hidden");
      pinInput.select();
    }
  });

  if (btnTogglePin) {
    btnTogglePin.addEventListener("click", () => {
      const isPwd = pinInput.type === "password";
      pinInput.type = isPwd ? "text" : "password";
      btnTogglePin.textContent = isPwd ? "🙈" : "👁️";
      pinInput.focus();
    });
  }

  btnLockPanel.addEventListener("click", lockDashboard);

  if (sessionStorage.getItem(SESSION_AUTH_KEY) === "1") {
    unlockDashboard();
  }
})();
