// Anti-Cheat & Camera Proctoring Engine
// Memantau kamera, perpindahan tab/jendela, keluar fullscreen, dan shortcut curang.
// 3x keluar aplikasi -> otomatis mengirim jawaban ujian.

(function () {
  class ExamProctor {
    constructor(options = {}) {
      this.maxViolations = options.maxViolations || 3;
      this.onViolation = options.onViolation || function () {};
      this.onAutoSubmit = options.onAutoSubmit || function () {};
      this.onCameraStatus = options.onCameraStatus || function () {};
      this.onSnapshotCaptured = options.onSnapshotCaptured || function () {};

      this.active = false;
      this.lockedOut = false;
      this.violations = [];
      this.snapshots = [];
      this.lastViolationAt = 0;
      this.cooldownMs = 2000; // Prevent double-counting blur + visibilitychange for the same exit

      this.stream = null;
      this.videoElements = [];
      this.canvas = document.createElement("canvas");
      this.canvas.width = 320;
      this.canvas.height = 240;

      this.monitorInterval = null;
      this.snapshotInterval = null;
      this.darkFrameStreak = 0;
      this.cameraState = "idle"; // idle | active | dark | error

      this._boundVisibility = this._handleVisibilityChange.bind(this);
      this._boundBlur = this._handleWindowBlur.bind(this);
      this._boundFullscreen = this._handleFullscreenChange.bind(this);
      this._boundKeydown = this._handleKeydown.bind(this);
      this._boundContextMenu = this._handleContextMenu.bind(this);
      this._boundClipboard = this._handleClipboard.bind(this);
      this._boundBeforeUnload = this._handleBeforeUnload.bind(this);
    }

    async startCamera(videoEl) {
      if (videoEl && !this.videoElements.includes(videoEl)) {
        this.videoElements.push(videoEl);
      }

      if (this.stream && this.stream.active) {
        this._attachStream();
        this.cameraState = "active";
        this.onCameraStatus("active", "Kamera Pengawas Aktif");
        return true;
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        this.cameraState = "error";
        this.onCameraStatus("error", "Browser tidak mendukung akses kamera.");
        return false;
      }

      try {
        this.stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 480 }, height: { ideal: 360 }, facingMode: "user" },
          audio: false
        });
        this._attachStream();
        this.cameraState = "active";
        this.onCameraStatus("active", "Kamera Pengawas Aktif");

        // Watch if user revokes camera track mid-exam
        const track = this.stream.getVideoTracks()[0];
        if (track) {
          track.addEventListener("ended", () => {
            if (this.active) {
              this.cameraState = "error";
              this.onCameraStatus("error", "Kamera dimatikan saat ujian berlangsung!");
              this.recordCameraAlert("Kamera pengawas dinonaktifkan/terputus");
            }
          });
        }
        return true;
      } catch (err) {
        this.cameraState = "error";
        this.onCameraStatus(
          "error",
          "Izin kamera ditolak atau kamera tidak ditemukan. Izinkan kamera untuk melanjutkan."
        );
        return false;
      }
    }

    attachVideoElement(videoEl) {
      if (videoEl && !this.videoElements.includes(videoEl)) {
        this.videoElements.push(videoEl);
      }
      this._attachStream();
    }

    _attachStream() {
      if (!this.stream) return;
      this.videoElements.forEach((v) => {
        if (v && v.srcObject !== this.stream) {
          v.srcObject = this.stream;
          v.play().catch(() => {});
        }
      });
    }

    stopCamera() {
      if (this.stream) {
        this.stream.getTracks().forEach((t) => t.stop());
        this.stream = null;
      }
      this.videoElements.forEach((v) => {
        if (v) v.srcObject = null;
      });
      this.cameraState = "idle";
    }

    captureSnapshot(tag = "periodic") {
      if (!this.stream || !this.stream.active) return null;
      const activeVideo = this.videoElements.find((v) => v && v.readyState >= 2 && v.videoWidth > 0);
      if (!activeVideo) return null;

      try {
        const ctx = this.canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(activeVideo, 0, 0, this.canvas.width, this.canvas.height);

        // Compute average luminance to check if lens is covered/pitch black
        const imgData = ctx.getImageData(0, 0, this.canvas.width, this.canvas.height).data;
        let totalLuma = 0;
        const step = 16; // sample every 4th pixel
        let count = 0;
        for (let i = 0; i < imgData.length; i += step) {
          totalLuma += 0.299 * imgData[i] + 0.587 * imgData[i + 1] + 0.114 * imgData[i + 2];
          count++;
        }
        const avgLuma = count > 0 ? totalLuma / count : 128;

        // Stamp timestamp onto snapshot
        const nowStr = new Date().toLocaleTimeString("id-ID", { hour12: false });
        ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
        ctx.fillRect(0, this.canvas.height - 24, this.canvas.width, 24);
        ctx.fillStyle = "#F8FAFC";
        ctx.font = "bold 11px sans-serif";
        ctx.fillText(`${nowStr} • ${tag.toUpperCase()}`, 8, this.canvas.height - 8);

        const dataUrl = this.canvas.toDataURL("image/jpeg", 0.52);
        const entry = {
          time: new Date().toISOString(),
          tag,
          avgLuma: Math.round(avgLuma),
          image: dataUrl
        };

        // Keep up to 18 snapshots (prioritizing violation & start snapshots)
        if (this.snapshots.length >= 18) {
          const periodicIdx = this.snapshots.findIndex((s) => s.tag === "periodic");
          if (periodicIdx !== -1) this.snapshots.splice(periodicIdx, 1);
          else this.snapshots.shift();
        }
        this.snapshots.push(entry);
        this.onSnapshotCaptured(entry, avgLuma);
        return entry;
      } catch (_) {
        return null;
      }
    }

    _inspectCameraHealth() {
      if (!this.active) return;
      if (!this.stream || !this.stream.active) {
        this.cameraState = "error";
        this.onCameraStatus("error", "Kamera tidak aktif!");
        return;
      }
      const activeVideo = this.videoElements.find((v) => v && v.readyState >= 2 && v.videoWidth > 0);
      if (!activeVideo) return;

      try {
        const ctx = this.canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(activeVideo, 0, 0, this.canvas.width, this.canvas.height);
        const imgData = ctx.getImageData(0, 0, this.canvas.width, this.canvas.height).data;
        let totalLuma = 0;
        let count = 0;
        for (let i = 0; i < imgData.length; i += 32) {
          totalLuma += 0.299 * imgData[i] + 0.587 * imgData[i + 1] + 0.114 * imgData[i + 2];
          count++;
        }
        const avgLuma = count > 0 ? totalLuma / count : 128;

        if (avgLuma < 14) {
          this.darkFrameStreak++;
          this.cameraState = "dark";
          this.onCameraStatus("dark", "Wajah tidak terlihat / kamera tertutup!");
          if (this.darkFrameStreak === 3) {
            this.captureSnapshot("kamera-gelap");
            this.recordCameraAlert("Kamera tertutup / ruangan terlalu gelap");
          }
        } else {
          this.darkFrameStreak = 0;
          this.cameraState = "active";
          this.onCameraStatus("active", "Kamera Pengawas Aktif");
        }
      } catch (_) {}
    }

    recordCameraAlert(note) {
      // Logged in violation/audit trail without consuming exit-strikes unless needed
      this.violations.push({
        type: "camera_alert",
        strike: this.getExitViolations().length,
        reason: note,
        timestamp: new Date().toISOString()
      });
    }

    getExitViolations() {
      return this.violations.filter((v) => v.type === "exit");
    }

    restoreViolations(savedViolations = []) {
      if (Array.isArray(savedViolations)) {
        this.violations = savedViolations;
      }
    }

    async requestFullscreen() {
      const el = document.documentElement;
      if (document.fullscreenElement) return true;
      try {
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
        return true;
      } catch (_) {
        return false;
      }
    }

    exitFullscreen() {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }

    startMonitoring() {
      if (this.active) return;
      this.active = true;
      this.lockedOut = false;

      document.addEventListener("visibilitychange", this._boundVisibility);
      window.addEventListener("blur", this._boundBlur);
      document.addEventListener("fullscreenchange", this._boundFullscreen);
      document.addEventListener("keydown", this._boundKeydown, true);
      document.addEventListener("contextmenu", this._boundContextMenu);
      document.addEventListener("copy", this._boundClipboard);
      document.addEventListener("cut", this._boundClipboard);
      document.addEventListener("paste", this._boundClipboard);
      window.addEventListener("beforeunload", this._boundBeforeUnload);

      // Capture initial exam-start photo after brief delay
      setTimeout(() => {
        if (this.active) this.captureSnapshot("mulai");
      }, 900);

      // Check camera integrity every 4 seconds
      this.monitorInterval = window.setInterval(() => {
        this._inspectCameraHealth();
      }, 4000);

      // Periodic proctoring snapshot every 50 seconds
      this.snapshotInterval = window.setInterval(() => {
        if (this.active) this.captureSnapshot("periodic");
      }, 50000);
    }

    stopMonitoring() {
      this.active = false;
      document.removeEventListener("visibilitychange", this._boundVisibility);
      window.removeEventListener("blur", this._boundBlur);
      document.removeEventListener("fullscreenchange", this._boundFullscreen);
      document.removeEventListener("keydown", this._boundKeydown, true);
      document.removeEventListener("contextmenu", this._boundContextMenu);
      document.removeEventListener("copy", this._boundClipboard);
      document.removeEventListener("cut", this._boundClipboard);
      document.removeEventListener("paste", this._boundClipboard);
      window.removeEventListener("beforeunload", this._boundBeforeUnload);

      if (this.monitorInterval) {
        clearInterval(this.monitorInterval);
        this.monitorInterval = null;
      }
      if (this.snapshotInterval) {
        clearInterval(this.snapshotInterval);
        this.snapshotInterval = null;
      }
    }

    _triggerExitViolation(reason) {
      if (!this.active || this.lockedOut) return;
      const now = Date.now();
      if (now - this.lastViolationAt < this.cooldownMs) return;
      this.lastViolationAt = now;

      const strike = this.getExitViolations().length + 1;
      const snap = this.captureSnapshot(`pelanggaran-${strike}`);
      const record = {
        type: "exit",
        strike,
        reason,
        timestamp: new Date().toISOString(),
        hasSnapshot: Boolean(snap)
      };
      this.violations.push(record);

      // Sound natural alarm automatically
      if (window.NaturalAlarm) {
        window.NaturalAlarm.startAlarm(strike);
      }

      if (strike >= this.maxViolations) {
        this.lockedOut = true;
        this.onViolation(strike, this.maxViolations, reason, record);
        // Short delay so state & snapshot persist cleanly before auto-submit screen renders
        setTimeout(() => {
          this.onAutoSubmit(
            `Keluar dari aplikasi ujian sebanyak ${this.maxViolations}x (${reason})`
          );
        }, 450);
      } else {
        this.onViolation(strike, this.maxViolations, reason, record);
      }
    }

    _handleVisibilityChange() {
      if (document.hidden) {
        this._triggerExitViolation("Berpindah tab atau meminimalkan aplikasi ujian");
      }
    }

    _handleWindowBlur() {
      // Only trigger if window actually lost focus to another app/window
      if (this.active && !this.lockedOut) {
        setTimeout(() => {
          if (this.active && !this.lockedOut && (!document.hasFocus() || document.hidden)) {
            this._triggerExitViolation("Keluar dari jendela aplikasi ujian / membuka aplikasi lain");
          }
        }, 120);
      }
    }

    _handleFullscreenChange() {
      if (this.active && !this.lockedOut && !document.fullscreenElement) {
        this._triggerExitViolation("Keluar dari mode layar penuh (Fullscreen)");
      }
    }

    _handleKeydown(e) {
      if (!this.active) return;
      const key = (e.key || "").toLowerCase();
      const mod = e.ctrlKey || e.metaKey;

      // Block DevTools, View Source, Save, Print, Copy/Paste/Cut
      if (
        e.key === "F12" ||
        (mod && e.shiftKey && ["i", "j", "c", "k"].includes(key)) ||
        (mod && ["c", "v", "x", "u", "s", "p", "a"].includes(key))
      ) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
    }

    _handleContextMenu(e) {
      if (this.active) {
        e.preventDefault();
      }
    }

    _handleClipboard(e) {
      if (this.active) {
        e.preventDefault();
      }
    }

    _handleBeforeUnload(e) {
      if (this.active && !this.lockedOut) {
        e.preventDefault();
        e.returnValue = "Ujian sedang berlangsung. Keluar dari halaman akan tercatat sebagai pelanggaran.";
        return e.returnValue;
      }
    }
  }

  window.ExamProctor = ExamProctor;
})();
