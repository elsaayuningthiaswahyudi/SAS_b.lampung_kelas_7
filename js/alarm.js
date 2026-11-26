// Natural Alarm Audio Engine (Suara Alarm Alami)
// Menghasilkan suara lonceng/alarm akustik alami menggunakan Web Audio API + suara peringatan Bahasa Indonesia

(function () {
  class NaturalAlarmEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.isPlaying = false;
      this.loopTimer = null;
      this.voiceTimer = null;
      this.strikeCount = 0;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        const compressor = this.ctx.createDynamicsCompressor();
        compressor.threshold.value = -14;
        compressor.knee.value = 18;
        compressor.ratio.value = 6;
        compressor.attack.value = 0.005;
        compressor.release.value = 0.2;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.85;
        this.masterGain.connect(compressor);
        compressor.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    unlock() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      // Silent micro-buffer to unlock iOS/Safari/Chrome autoplay policies
      try {
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
      } catch (_) {}
    }

    // Strike a single resonant acoustic bell tone with natural metallic/wooden overtones
    ringBell(baseFreq = 660, duration = 0.9, volume = 0.45, offset = 0) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime + offset;

      // Natural acoustic bell partial ratios (fundamental + octave + inharmonic bell overtones)
      const partials = [
        { ratio: 1.0, amp: 1.0, decay: duration },
        { ratio: 2.0, amp: 0.55, decay: duration * 0.78 },
        { ratio: 2.756, amp: 0.35, decay: duration * 0.55 },
        { ratio: 4.07, amp: 0.18, decay: duration * 0.38 }
      ];

      partials.forEach((p) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(baseFreq * p.ratio, now);
        // Subtle natural pitch shimmer
        osc.frequency.exponentialRampToValueAtTime(baseFreq * p.ratio * 0.996, now + p.decay);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(volume * p.amp, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + p.decay + 0.05);
      });
    }

    // Natural two-tone acoustic warning cadence (D5 -> A5 -> F5) + resonance
    playWarningBurst(level = 1) {
      this.ensureContext();
      if (level >= 3) {
        // Urgent 3-strike chime sequence
        this.ringBell(784, 0.75, 0.55, 0.0);
        this.ringBell(587.33, 0.75, 0.55, 0.24);
        this.ringBell(784, 0.85, 0.6, 0.48);
        this.ringBell(587.33, 0.95, 0.6, 0.74);
      } else {
        // Clear acoustic attention bell double-strike
        this.ringBell(659.25, 0.85, 0.5, 0.0);
        this.ringBell(523.25, 0.95, 0.5, 0.26);
        this.ringBell(659.25, 1.0, 0.52, 0.56);
      }
    }

    speakWarning(level = 1) {
      if (!("speechSynthesis" in window)) return;
      try {
        window.speechSynthesis.cancel();
        let text = "Perhatian! Anda terdeteksi keluar dari aplikasi ujian. Harap segera kembali!";
        if (level === 2) {
          text = "Peringatan terakhir! Anda sudah dua kali keluar dari aplikasi ujian. Satu kali lagi jawaban akan otomatis terkirim!";
        } else if (level >= 3) {
          text = "Pelanggaran tiga kali tercapai. Jawaban ujian Anda otomatis terkirim dan ujian selesai.";
        }
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = "id-ID";
        utter.rate = 1.02;
        utter.pitch = 1.0;
        utter.volume = 1.0;
        window.speechSynthesis.speak(utter);
      } catch (_) {}
    }

    playTest() {
      this.unlock();
      this.playWarningBurst(1);
    }

    startAlarm(level = 1) {
      this.unlock();
      this.stopAlarm(false);
      this.isPlaying = true;
      this.strikeCount = level;

      this.playWarningBurst(level);
      this.speakWarning(level);

      // Repeat acoustic bell cadence naturally every 2.2 seconds while modal/alert is active
      this.loopTimer = window.setInterval(() => {
        if (!this.isPlaying) return;
        this.playWarningBurst(level);
      }, 2200);

      // For 3rd strike auto-submit, stop ringing automatically after 7 seconds
      if (level >= 3) {
        this.voiceTimer = window.setTimeout(() => {
          this.stopAlarm(false);
        }, 7000);
      }
    }

    stopAlarm(cancelSpeech = true) {
      this.isPlaying = false;
      if (this.loopTimer) {
        clearInterval(this.loopTimer);
        this.loopTimer = null;
      }
      if (this.voiceTimer) {
        clearTimeout(this.voiceTimer);
        this.voiceTimer = null;
      }
      if (cancelSpeech && "speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
        } catch (_) {}
      }
    }
  }

  window.NaturalAlarm = new NaturalAlarmEngine();
})();
