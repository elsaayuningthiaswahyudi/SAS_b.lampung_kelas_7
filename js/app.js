// Main Student Exam Application Controller
(function () {
  const STORAGE_SUBMISSIONS_KEY = "sas_lampung_submissions";
  const STORAGE_CONFIG_KEY = "sas_lampung_config";
  const STORAGE_SESSION_KEY = "sas_lampung_active_session";
  const STORAGE_PENDING_SHEET_KEY = "sas_lampung_pending_sheet_sync";

  const state = {
    studentName: "",
    studentClass: "",
    accessCode: "",
    currentIndex: 0,
    answers: {}, // { questionId: "A"|"B"|"C"|"D" }
    flagged: {}, // { questionId: true }
    remainingSeconds: (window.EXAM_METADATA?.durationMinutes || 90) * 60,
    timerInterval: null,
    submitted: false,
    startedAt: null,
    config: {
      accessCode: window.EXAM_METADATA?.defaultAccessCode || "SASLAMPUNG7",
      durationMinutes: window.EXAM_METADATA?.durationMinutes || 90,
      showScoreToStudent: true,
      spreadsheetUrl: window.EXAM_METADATA?.spreadsheetWebhookUrl || ""
    }
  };

  // DOM References
  const loginScreen = document.getElementById("loginScreen");
  const examScreen = document.getElementById("examScreen");
  const resultScreen = document.getElementById("resultScreen");

  const loginForm = document.getElementById("loginForm");
  const studentNameInput = document.getElementById("studentName");
  const studentClassSelect = document.getElementById("studentClass");
  const accessCodeInput = document.getElementById("accessCode");
  const loginError = document.getElementById("loginError");

  const loginCameraVideo = document.getElementById("loginCameraVideo");
  const loginCamPlaceholder = document.getElementById("loginCamPlaceholder");
  const loginCamBadge = document.getElementById("loginCamBadge");
  const cameraMsg = document.getElementById("cameraMsg");
  const btnEnableCamera = document.getElementById("btnEnableCamera");
  const btnTestAlarm = document.getElementById("btnTestAlarm");

  const topStudentName = document.getElementById("topStudentName");
  const topStudentClass = document.getElementById("topStudentClass");
  const avatarInitial = document.getElementById("avatarInitial");
  const timerPill = document.getElementById("timerPill");
  const timerText = document.getElementById("timerText");
  const strikePill = document.getElementById("strikePill");
  const strikeCountText = document.getElementById("strikeCountText");

  const qNumberTitle = document.getElementById("qNumberTitle");
  const qBabBadge = document.getElementById("qBabBadge");
  const btnFlagQuestion = document.getElementById("btnFlagQuestion");
  const passageContainer = document.getElementById("passageContainer");
  const questionImageWrap = document.getElementById("questionImageWrap");
  const questionImage = document.getElementById("questionImage");
  const questionText = document.getElementById("questionText");
  const optionsContainer = document.getElementById("optionsContainer");
  const btnPrevQ = document.getElementById("btnPrevQ");
  const btnNextQ = document.getElementById("btnNextQ");
  const progressSummary = document.getElementById("progressSummary");

  const examCameraVideo = document.getElementById("examCameraVideo");
  const examVideoWrap = document.getElementById("examVideoWrap");
  const examCamStatus = document.getElementById("examCamStatus");
  const examCamDot = document.getElementById("examCamDot");
  const liveSnapCount = document.getElementById("liveSnapCount");
  const questionNavGrid = document.getElementById("questionNavGrid");
  const navAnsweredBadge = document.getElementById("navAnsweredBadge");

  const violationModal = document.getElementById("violationModal");
  const modalViolationTitle = document.getElementById("modalViolationTitle");
  const modalViolationReason = document.getElementById("modalViolationReason");
  const modalViolationWarn = document.getElementById("modalViolationWarn");
  const btnAckViolation = document.getElementById("btnAckViolation");

  const confirmSubmitModal = document.getElementById("confirmSubmitModal");
  const confirmSubmitText = document.getElementById("confirmSubmitText");
  const btnCancelSubmit = document.getElementById("btnCancelSubmit");
  const btnConfirmSubmit = document.getElementById("btnConfirmSubmit");
  const btnFinishTop = document.getElementById("btnFinishTop");

  const resultStatusBadge = document.getElementById("resultStatusBadge");
  const resultHeading = document.getElementById("resultHeading");
  const resultSubheading = document.getElementById("resultSubheading");
  const resultScore = document.getElementById("resultScore");
  const resStudentInfo = document.getElementById("resStudentInfo");
  const resCorrectCount = document.getElementById("resCorrectCount");
  const resViolationCount = document.getElementById("resViolationCount");
  const resSyncStatus = document.getElementById("resSyncStatus");
  const btnBackLogin = document.getElementById("btnBackLogin");

  const cameraBridge = window.CameraBridge
    ? new window.CameraBridge.StudentCameraBridge(() => state.config.accessCode || "SASLAMPUNG7")
    : null;

  // Initialize Proctor
  const proctor = new window.ExamProctor({
    maxViolations: window.EXAM_METADATA?.maxViolations || 3,
    onCameraStatus: (status, message) => {
      if (status === "active") {
        loginCamPlaceholder.classList.add("hidden");
        loginCamBadge.classList.remove("hidden");
        cameraMsg.className = "alert-box alert-success";
        cameraMsg.innerHTML = `<span>✅</span><span>${message}</span>`;

        examVideoWrap.classList.remove("alert-cam");
        examCamStatus.className = "cam-status-text";
        examCamStatus.textContent = "● " + message;
        examCamDot.className = "dot-live";
      } else if (status === "dark") {
        examVideoWrap.classList.add("alert-cam");
        examCamStatus.className = "cam-status-text warn";
        examCamStatus.textContent = "⚠️ " + message;
        examCamDot.className = "dot-live dot-warn";
      } else if (status === "error") {
        loginCamBadge.classList.add("hidden");
        cameraMsg.className = "alert-box alert-danger";
        cameraMsg.innerHTML = `<span>❌</span><span>${message}</span>`;

        examVideoWrap.classList.add("alert-cam");
        examCamStatus.className = "cam-status-text warn";
        examCamStatus.textContent = "❌ " + message;
        examCamDot.className = "dot-live dot-warn";
      }
    },
    onSnapshotCaptured: (entry) => {
      liveSnapCount.textContent = `Snapshot: ${proctor.snapshots.length}`;
      if (!state.submitted && cameraBridge && entry && state.studentName) {
        cameraBridge.sendBundle({
          studentName: state.studentName,
          studentClass: state.studentClass,
          snapshots: [entry]
        });
      }
    },
    onViolation: (strike, maxStrikes, reason) => {
      updateStrikeBadge(strike, maxStrikes);
      saveActiveSession();

      if (strike < maxStrikes) {
        modalViolationTitle.textContent = `PERINGATAN PELANGGARAN ${strike}/${maxStrikes}`;
        modalViolationReason.textContent = `Terdeteksi: ${reason}.`;
        modalViolationWarn.innerHTML =
          strike === maxStrikes - 1
            ? `<span>🚨</span><span><strong>PERINGATAN TERAKHIR!</strong> 1 kali lagi Anda keluar dari aplikasi, jawaban ujian akan <strong>OTOMATIS TERKIRIM</strong>!</span>`
            : `<span>⚠️</span><span>Alarm berbunyi otomatis. Jika pelanggaran mencapai <strong>${maxStrikes}x</strong>, jawaban Anda otomatis terkirim.</span>`;
        violationModal.classList.remove("hidden");
      }
    },
    onAutoSubmit: (reason) => {
      violationModal.classList.add("hidden");
      confirmSubmitModal.classList.add("hidden");
      submitExam(true, reason);
    }
  });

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

  function getActiveSpreadsheetUrl() {
    return (state.config.spreadsheetUrl || window.EXAM_METADATA?.spreadsheetWebhookUrl || "").trim();
  }

  function stripSnapshotsForStorage(rec) {
    return Object.assign({}, rec, {
      snapshots: (rec.snapshots || []).map((s) => ({ time: s.time, tag: s.tag }))
    });
  }

  function saveSubmissionLocally(submissionRecord) {
    let existing = [];
    try {
      existing = JSON.parse(localStorage.getItem(STORAGE_SUBMISSIONS_KEY) || "[]");
      if (!Array.isArray(existing)) existing = [];
    } catch (_) {
      existing = [];
    }
    existing = existing.filter((s) => s && s.id !== submissionRecord.id);
    existing.unshift(submissionRecord);

    try {
      localStorage.setItem(STORAGE_SUBMISSIONS_KEY, JSON.stringify(existing.slice(0, 150)));
      return;
    } catch (_) {}

    // Fallback 1: strip heavy base64 images from older records so answers are never dropped on QuotaExceededError
    try {
      const compactOlder = existing.slice(0, 150).map((rec, idx) => (idx < 3 ? rec : stripSnapshotsForStorage(rec)));
      localStorage.setItem(STORAGE_SUBMISSIONS_KEY, JSON.stringify(compactOlder));
      return;
    } catch (_) {}

    // Fallback 2: strip base64 images from all local cache copies (answers, score, & violations stay intact)
    try {
      const compactAll = existing.slice(0, 150).map(stripSnapshotsForStorage);
      localStorage.setItem(STORAGE_SUBMISSIONS_KEY, JSON.stringify(compactAll));
    } catch (_) {}
  }

  function queuePendingSheetSync(payload) {
    try {
      const queue = JSON.parse(localStorage.getItem(STORAGE_PENDING_SHEET_KEY) || "[]");
      const list = Array.isArray(queue) ? queue.filter((p) => p && p.id !== payload.id) : [];
      list.push(payload);
      localStorage.setItem(STORAGE_PENDING_SHEET_KEY, JSON.stringify(list.slice(-100)));
    } catch (_) {}
  }

  async function postPayloadToSpreadsheet(sheetUrl, payload) {
    try {
      const res = await fetch(sheetUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        try {
          const data = await res.json();
          if (data && data.ok) return { ok: true, verified: true };
          return { ok: false, error: data?.error || "Respon Spreadsheet tidak valid" };
        } catch (_) {
          return { ok: true, verified: true };
        }
      }
      return { ok: false, error: `HTTP ${res.status}` };
    } catch (_) {
      try {
        await fetch(sheetUrl, {
          method: "POST",
          mode: "no-cors",
          body: JSON.stringify(payload)
        });
        return { ok: true, verified: false };
      } catch (__) {
        return { ok: false, error: "Gagal menjangkau Google Spreadsheet" };
      }
    }
  }

  async function flushPendingSheetSync() {
    const sheetUrl = getActiveSpreadsheetUrl();
    if (!sheetUrl) return;
    let queue = [];
    try {
      queue = JSON.parse(localStorage.getItem(STORAGE_PENDING_SHEET_KEY) || "[]");
      if (!Array.isArray(queue) || queue.length === 0) return;
    } catch (_) {
      return;
    }
    const remaining = [];
    for (const item of queue) {
      const result = await postPayloadToSpreadsheet(sheetUrl, item);
      if (!result.ok) remaining.push(item);
    }
    try {
      if (remaining.length === 0) localStorage.removeItem(STORAGE_PENDING_SHEET_KEY);
      else localStorage.setItem(STORAGE_PENDING_SHEET_KEY, JSON.stringify(remaining));
    } catch (_) {}
  }

  async function loadConfig() {
    try {
      const localCfg = JSON.parse(localStorage.getItem(STORAGE_CONFIG_KEY) || "null");
      mergeConfigSafely(state.config, localCfg);
    } catch (_) {}

    // Try fetching live config from local server.py if running
    if (location.protocol.startsWith("http")) {
      try {
        const res = await fetch("/api/config", { cache: "no-store" });
        if (res.ok) {
          const serverCfg = await res.json();
          mergeConfigSafely(state.config, serverCfg);
          localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(state.config));
        }
      } catch (_) {}
    }

    // Allow teacher-shared link (?sheet=https://script.google.com/...&code=...) to auto-connect students
    try {
      const params = new URLSearchParams(window.location.search);
      const sheetParam = (params.get("sheet") || "").trim();
      const codeParam = (params.get("code") || "").trim().toUpperCase();
      let updatedFromUrl = false;
      if (sheetParam && /^https?:\/\//i.test(sheetParam)) {
        state.config.spreadsheetUrl = sheetParam;
        updatedFromUrl = true;
      }
      if (codeParam) {
        state.config.accessCode = codeParam;
        updatedFromUrl = true;
      }
      if (updatedFromUrl) {
        localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(state.config));
      }
    } catch (_) {}

    flushPendingSheetSync();
    if (cameraBridge) cameraBridge.flushPending();
  }

  function showLoginError(msg) {
    loginError.textContent = msg;
    loginError.classList.remove("hidden");
  }

  function hideLoginError() {
    loginError.classList.add("hidden");
  }

  function updateStrikeBadge(strike, max = 3) {
    strikeCountText.textContent = String(strike);
    strikePill.classList.remove("warn", "danger");
    if (strike === 1) strikePill.classList.add("warn");
    else if (strike >= 2) strikePill.classList.add("danger");
  }

  function saveActiveSession() {
    if (state.submitted) return;
    try {
      const payload = {
        studentName: state.studentName,
        studentClass: state.studentClass,
        accessCode: state.accessCode,
        answers: state.answers,
        flagged: state.flagged,
        currentIndex: state.currentIndex,
        remainingSeconds: state.remainingSeconds,
        startedAt: state.startedAt,
        violations: proctor.violations
      };
      localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(payload));
    } catch (_) {}
  }

  function clearActiveSession() {
    try {
      localStorage.removeItem(STORAGE_SESSION_KEY);
    } catch (_) {}
  }

  // Camera & Alarm Test Buttons on Login
  btnEnableCamera.addEventListener("click", async () => {
    window.NaturalAlarm.unlock();
    const ok = await proctor.startCamera(loginCameraVideo);
    if (ok) {
      btnEnableCamera.textContent = "✅ Kamera Aktif";
      btnEnableCamera.classList.remove("btn-gold");
      btnEnableCamera.classList.add("btn-success");
    }
  });

  btnTestAlarm.addEventListener("click", () => {
    window.NaturalAlarm.playTest();
  });

  // Login Submit
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideLoginError();
    window.NaturalAlarm.unlock();

    const name = studentNameInput.value.trim();
    const cls = studentClassSelect.value.trim();
    const code = accessCodeInput.value.trim().toUpperCase();
    const expectedCode = (state.config.accessCode || "SASLAMPUNG7").trim().toUpperCase();

    if (name.length < 2) {
      showLoginError("Masukkan Nama Lengkap siswa terlebih dahulu.");
      return;
    }
    if (!cls) {
      showLoginError("Pilih Kelas siswa terlebih dahulu.");
      return;
    }
    if (code !== expectedCode) {
      showLoginError(`Kode masuk salah! Pastikan kode sesuai instruksi guru/pengawas.`);
      return;
    }

    // Ensure camera is active before entering exam
    if (!proctor.stream || !proctor.stream.active) {
      const camOk = await proctor.startCamera(loginCameraVideo);
      if (!camOk) {
        showLoginError("Kamera wajib aktif sebelum memulai ujian untuk pengawasan anti-curang.");
        return;
      }
    }

    // Check if restoring a previous unfinished session for the same student (prevents refresh cheating)
    let restored = null;
    try {
      const prev = JSON.parse(localStorage.getItem(STORAGE_SESSION_KEY) || "null");
      if (
        prev &&
        prev.studentName?.toLowerCase() === name.toLowerCase() &&
        prev.studentClass === cls
      ) {
        restored = prev;
      }
    } catch (_) {}

    state.studentName = name;
    state.studentClass = cls;
    state.accessCode = code;
    state.submitted = false;

    if (restored) {
      state.answers = restored.answers || {};
      state.flagged = restored.flagged || {};
      state.currentIndex = restored.currentIndex || 0;
      state.remainingSeconds = restored.remainingSeconds || state.config.durationMinutes * 60;
      state.startedAt = restored.startedAt || new Date().toISOString();
      proctor.restoreViolations(restored.violations || []);
    } else {
      state.answers = {};
      state.flagged = {};
      state.currentIndex = 0;
      state.remainingSeconds = (state.config.durationMinutes || 90) * 60;
      state.startedAt = new Date().toISOString();
      proctor.violations = [];
      proctor.snapshots = [];
    }

    enterExamWorkspace();
  });

  async function enterExamWorkspace() {
    loginScreen.classList.add("hidden");
    resultScreen.classList.add("hidden");
    examScreen.classList.remove("hidden");

    topStudentName.textContent = state.studentName;
    topStudentClass.textContent = `Kelas ${state.studentClass} • SAS Bahasa Lampung`;
    avatarInitial.textContent = state.studentName.charAt(0).toUpperCase();

    proctor.attachVideoElement(examCameraVideo);
    updateStrikeBadge(proctor.getExitViolations().length, proctor.maxViolations);

    buildNavGrid();
    renderQuestion(state.currentIndex);
    startTimer();

    // Enter fullscreen first, then activate monitoring slightly after transition settles
    await proctor.requestFullscreen();
    setTimeout(() => {
      if (!state.submitted) {
        proctor.startMonitoring();
      }
    }, 550);
  }

  function buildNavGrid() {
    questionNavGrid.innerHTML = "";
    window.EXAM_QUESTIONS.forEach((q, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "nav-btn";
      btn.textContent = q.id;
      btn.addEventListener("click", () => {
        renderQuestion(idx);
      });
      questionNavGrid.appendChild(btn);
    });
    refreshNavGrid();
  }

  function refreshNavGrid() {
    const buttons = questionNavGrid.querySelectorAll(".nav-btn");
    let answeredCount = 0;
    window.EXAM_QUESTIONS.forEach((q, idx) => {
      const btn = buttons[idx];
      if (!btn) return;
      btn.classList.remove("answered", "flagged", "current");
      if (state.answers[q.id]) {
        btn.classList.add("answered");
        answeredCount++;
      }
      if (state.flagged[q.id]) {
        btn.classList.add("flagged");
      }
      if (idx === state.currentIndex) {
        btn.classList.add("current");
      }
    });
    progressSummary.textContent = `Terjawab: ${answeredCount} / ${window.EXAM_QUESTIONS.length}`;
    navAnsweredBadge.textContent = `${answeredCount}/${window.EXAM_QUESTIONS.length}`;
  }

  function renderQuestion(index) {
    const questions = window.EXAM_QUESTIONS;
    if (index < 0 || index >= questions.length) return;
    state.currentIndex = index;
    const q = questions[index];

    qNumberTitle.textContent = `Soal No. ${q.id} dari ${questions.length}`;
    qBabBadge.textContent = q.bab;

    // Flag button state
    if (state.flagged[q.id]) {
      btnFlagQuestion.textContent = "🚩 Ditandai Ragu";
      btnFlagQuestion.classList.add("btn-gold");
      btnFlagQuestion.classList.remove("btn-outline");
    } else {
      btnFlagQuestion.textContent = "🚩 Tandai Ragu-ragu";
      btnFlagQuestion.classList.remove("btn-gold");
      btnFlagQuestion.classList.add("btn-outline");
    }

    // Passage for Q11-14
    if (q.passageId && window.EXAM_PASSAGES[q.passageId]) {
      const p = window.EXAM_PASSAGES[q.passageId];
      passageContainer.innerHTML = `
        <h4>${p.title}</h4>
        ${p.lines
          .map(
            (l) =>
              `<div class="passage-line"><strong>${l.speaker} :</strong><span>${l.text}</span></div>`
          )
          .join("")}
      `;
      passageContainer.classList.remove("hidden");
    } else {
      passageContainer.classList.add("hidden");
      passageContainer.innerHTML = "";
    }

    // Optional question image (only displayed if question defines an image)
    if (q.image) {
      questionImage.src = q.image;
      questionImage.alt = `Gambar Soal Nomor ${q.id}`;
      questionImageWrap.classList.remove("hidden");
    } else {
      questionImage.removeAttribute("src");
      questionImageWrap.classList.add("hidden");
    }
    questionText.textContent = `${q.id}. ${q.question}`;

    // Options A-D
    optionsContainer.innerHTML = "";
    ["A", "B", "C", "D"].forEach((letter) => {
      const item = document.createElement("div");
      item.className = "option-item" + (state.answers[q.id] === letter ? " selected" : "");
      item.innerHTML = `
        <div class="option-letter">${letter}</div>
        <div class="option-text">${q.options[letter]}</div>
      `;
      item.addEventListener("click", () => {
        state.answers[q.id] = letter;
        saveActiveSession();
        renderQuestion(state.currentIndex);
      });
      optionsContainer.appendChild(item);
    });

    btnPrevQ.disabled = index === 0;
    btnNextQ.textContent = index === questions.length - 1 ? "Selesai & Kirim →" : "Selanjutnya →";

    refreshNavGrid();
    saveActiveSession();
  }

  btnFlagQuestion.addEventListener("click", () => {
    const q = window.EXAM_QUESTIONS[state.currentIndex];
    if (state.flagged[q.id]) delete state.flagged[q.id];
    else state.flagged[q.id] = true;
    renderQuestion(state.currentIndex);
  });

  btnPrevQ.addEventListener("click", () => {
    if (state.currentIndex > 0) renderQuestion(state.currentIndex - 1);
  });

  btnNextQ.addEventListener("click", () => {
    if (state.currentIndex < window.EXAM_QUESTIONS.length - 1) {
      renderQuestion(state.currentIndex + 1);
    } else {
      openConfirmSubmit();
    }
  });

  function startTimer() {
    if (state.timerInterval) clearInterval(state.timerInterval);
    renderTimer();
    state.timerInterval = window.setInterval(() => {
      if (state.submitted) return;
      state.remainingSeconds--;
      if (state.remainingSeconds <= 0) {
        state.remainingSeconds = 0;
        renderTimer();
        submitExam(true, "Waktu pengerjaan ujian (90 menit) telah habis");
        return;
      }
      renderTimer();
      if (state.remainingSeconds % 10 === 0) saveActiveSession();
    }, 1000);
  }

  function renderTimer() {
    const mins = Math.floor(state.remainingSeconds / 60);
    const secs = state.remainingSeconds % 60;
    timerText.textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    if (state.remainingSeconds <= 300) timerPill.classList.add("low");
    else timerPill.classList.remove("low");
  }

  // Acknowledge Violation 1 or 2 -> Stop Alarm & Re-enter Fullscreen
  btnAckViolation.addEventListener("click", async () => {
    window.NaturalAlarm.stopAlarm(true);
    violationModal.classList.add("hidden");
    await proctor.requestFullscreen();
  });

  // Manual Submit Confirmation
  function openConfirmSubmit() {
    const total = window.EXAM_QUESTIONS.length;
    const answered = Object.keys(state.answers).length;
    const unanswered = total - answered;
    confirmSubmitText.innerHTML =
      unanswered > 0
        ? `Anda baru menjawab <strong>${answered} dari ${total}</strong> soal (masih ada <strong>${unanswered}</strong> soal kosong). Yakin ingin mengirim jawaban sekarang?`
        : `Seluruh <strong>${total} soal</strong> telah terjawab. Kirim jawaban ujian Anda sekarang?`;
    confirmSubmitModal.classList.remove("hidden");
  }

  btnFinishTop.addEventListener("click", openConfirmSubmit);
  btnCancelSubmit.addEventListener("click", () => confirmSubmitModal.classList.add("hidden"));
  btnConfirmSubmit.addEventListener("click", () => {
    confirmSubmitModal.classList.add("hidden");
    submitExam(false, "Dikirim oleh siswa");
  });

  async function submitExam(isAuto = false, submitReason = "Dikirim oleh siswa") {
    if (state.submitted) return;
    state.submitted = true;

    if (state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }

    // Final snapshot before stopping monitoring & camera
    proctor.captureSnapshot(isAuto ? "auto-submit" : "selesai");
    proctor.stopMonitoring();
    proctor.exitFullscreen();
    clearActiveSession();

    // Grade all 50 questions (2 points each = max 100)
    let correctCount = 0;
    window.EXAM_QUESTIONS.forEach((q) => {
      if (state.answers[q.id] === q.answer) correctCount++;
    });
    const score = correctCount * 2;
    const exitViolations = proctor.getExitViolations();

    const submissionRecord = {
      id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      studentName: state.studentName,
      studentClass: state.studentClass,
      accessCode: state.accessCode,
      startedAt: state.startedAt,
      submittedAt: new Date().toISOString(),
      durationUsedSeconds: (state.config.durationMinutes || 90) * 60 - state.remainingSeconds,
      answeredCount: Object.keys(state.answers).length,
      correctCount,
      totalQuestions: window.EXAM_QUESTIONS.length,
      score,
      autoSubmitted: isAuto,
      submitReason,
      exitViolationCount: exitViolations.length,
      violations: proctor.violations,
      answers: state.answers,
      snapshots: proctor.snapshots
    };

    // Save lightweight record in localStorage (camera snapshots are stored separately in IndexedDB & Portal Pengawas)
    const cleanRecord = Object.assign({}, submissionRecord);
    delete cleanRecord.snapshots;
    saveSubmissionLocally(cleanRecord);

    // Release camera immediately after capturing final snapshot
    proctor.stopCamera();

    // Show Result Screen right away while network sync completes
    examScreen.classList.add("hidden");
    resultScreen.classList.remove("hidden");

    if (isAuto && exitViolations.length >= 3) {
      resultStatusBadge.className = "badge badge-bad";
      resultStatusBadge.textContent = "AUTO-SUBMIT: 3X PELANGGARAN KELUAR APLIKASI";
      resultHeading.textContent = "Jawaban Terkirim Otomatis!";
      resultSubheading.textContent = submitReason;
    } else if (isAuto) {
      resultStatusBadge.className = "badge badge-warn";
      resultStatusBadge.textContent = "AUTO-SUBMIT: WAKTU HABIS";
      resultHeading.textContent = "Waktu Ujian Berakhir — Jawaban Terkirim";
      resultSubheading.textContent = submitReason;
    } else {
      resultStatusBadge.className = "badge badge-ok";
      resultStatusBadge.textContent = "BERHASIL TERKIRIM";
      resultHeading.textContent = "Jawaban Sumatif Akhir Semester Terkirim";
      resultSubheading.textContent = "Terima kasih telah mengerjakan ujian dengan jujur.";
    }

    resultScore.textContent = state.config.showScoreToStudent === false ? "✓" : String(score);
    resStudentInfo.textContent = `${state.studentName} (${state.studentClass})`;
    resCorrectCount.textContent =
      state.config.showScoreToStudent === false
        ? `${submissionRecord.answeredCount} / 50 Dijawab`
        : `${correctCount} / 50`;
    resViolationCount.textContent = `${exitViolations.length} / 3`;

    const sheetUrl = getActiveSpreadsheetUrl();
    if (resSyncStatus) {
      resSyncStatus.className = "alert-box alert-info";
      resSyncStatus.innerHTML = sheetUrl
        ? `<span>⏳</span><span>Menyimpan jawaban ke Google Spreadsheet &amp; bukti kamera ke Portal Pengawas...</span>`
        : `<span>💾</span><span>Menyimpan jawaban &amp; bukti kamera ke Portal Pengawas...</span>`;
      resSyncStatus.classList.remove("hidden");
    }

    // Send camera evidence directly to Portal Pengawas (IndexedDB + /api/snapshots + PeerJS P2P — NOT Google Spreadsheet)
    const cameraPromise = cameraBridge
      ? cameraBridge.sendBundle(
          {
            submissionId: submissionRecord.id,
            studentName: submissionRecord.studentName,
            studentClass: submissionRecord.studentClass,
            submittedAt: submissionRecord.submittedAt,
            snapshots: proctor.snapshots
          },
          { waitPeer: true }
        )
      : Promise.resolve({ savedLocal: false, sentServer: false, sentPeer: false });

    // Sync to server.py if running on HTTP
    let serverSaved = false;
    if (location.protocol.startsWith("http")) {
      try {
        const srvRes = await fetch("/api/submissions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(cleanRecord)
        });
        serverSaved = srvRes.ok;
      } catch (_) {}
    }

    // Sync answers & score automatically to Google Spreadsheet (without camera snapshots)
    if (sheetUrl) {
      const sheetResult = await postPayloadToSpreadsheet(sheetUrl, cleanRecord);
      if (!sheetResult.ok) {
        queuePendingSheetSync(cleanRecord);
      } else {
        flushPendingSheetSync();
      }
      const camResult = await cameraPromise;
      const camConfirmed = Boolean(camResult && (camResult.sentServer || camResult.sentPeer));
      const camMsg = camConfirmed
        ? "Bukti kamera sudah diterima Portal Pengawas."
        : "Bukti kamera dalam antrean pengiriman (pastikan Portal Pengawas terbuka).";

      if (resSyncStatus) {
        if (sheetResult.ok && sheetResult.verified) {
          resSyncStatus.className = "alert-box alert-success";
          resSyncStatus.innerHTML = `<span>☁️</span><span><strong>Tersimpan otomatis ke Google Spreadsheet!</strong> ${camMsg}</span>`;
        } else if (sheetResult.ok) {
          resSyncStatus.className = "alert-box alert-success";
          resSyncStatus.innerHTML = `<span>☁️</span><span>Jawaban dikirim ke Google Spreadsheet. ${camMsg}</span>`;
        } else {
          resSyncStatus.className = "alert-box alert-warning";
          resSyncStatus.innerHTML = `<span>⚠️</span><span>Koneksi Spreadsheet sedang terganggu; jawaban aman tersimpan ${serverSaved ? "di server pengawas" : "di perangkat ini"} dan akan otomatis dikirim ulang saat terhubung. ${camMsg}</span>`;
        }
      }
    } else {
      const camResult = await cameraPromise;
      if (resSyncStatus) {
        const camConfirmed = Boolean(camResult && (camResult.sentServer || camResult.sentPeer));
        resSyncStatus.className = camConfirmed ? "alert-box alert-success" : "alert-box alert-info";
        resSyncStatus.innerHTML = camConfirmed
          ? `<span>✅</span><span>Jawaban tersimpan lokal/server &amp; bukti kamera diterima Portal Pengawas.</span>`
          : `<span>💾</span><span>Jawaban tersimpan lokal. Bukti kamera dalam antrean pengiriman ke Portal Pengawas.</span>`;
      }
    }
  }

  btnBackLogin.addEventListener("click", () => {
    window.NaturalAlarm.stopAlarm(true);
    resultScreen.classList.add("hidden");
    loginScreen.classList.remove("hidden");
    loginForm.reset();
    btnEnableCamera.textContent = "📷 Aktifkan Kamera";
    btnEnableCamera.classList.remove("btn-success");
    btnEnableCamera.classList.add("btn-gold");
    loginCamPlaceholder.classList.remove("hidden");
    loginCamBadge.classList.add("hidden");
    cameraMsg.className = "alert-box alert-warning";
    cameraMsg.innerHTML =
      "<span>⚠️</span><span>Izinkan akses kamera terlebih dahulu agar wajah Anda terpantau selama ujian.</span>";
  });

  // Boot
  loadConfig();
})();
