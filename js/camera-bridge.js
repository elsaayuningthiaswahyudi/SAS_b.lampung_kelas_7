// Dedicated Camera Evidence Store & Direct Portal Pengawas Bridge
// Stores camera snapshots in IndexedDB (high capacity) + local server (/api/snapshots)
// + direct P2P WebRTC transfer (PeerJS) to open Portal Pengawas — completely independent of Google Spreadsheet.
(function () {
  const DB_NAME = "sas_lampung_camera_db";
  const DB_VERSION = 1;
  const STORE_NAME = "camera_bundles";
  const CHANNEL_NAME = "sas_lampung_camera_channel";

  function openDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("IndexedDB tidak didukung"));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "key" });
          store.createIndex("submissionId", "submissionId", { unique: false });
          store.createIndex("studentKey", "studentKey", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function makeStudentKey(name, cls) {
    return `${String(name || "").trim().toLowerCase()}__${String(cls || "").trim().toUpperCase()}`;
  }

  function makeBundleKey(bundle) {
    if (bundle.submissionId) return `sub:${bundle.submissionId}`;
    return `live:${makeStudentKey(bundle.studentName, bundle.studentClass)}`;
  }

  function mergeSnapshots(existingList = [], incomingList = []) {
    const map = new Map();
    [...existingList, ...incomingList].forEach((snap) => {
      if (!snap || !snap.image) return;
      const k = `${snap.time || ""}_${snap.tag || ""}`;
      map.set(k, snap);
    });
    return Array.from(map.values()).sort((a, b) =>
      String(a.time || "").localeCompare(String(b.time || ""))
    );
  }

  async function saveCameraBundle(bundle) {
    if (!bundle || !Array.isArray(bundle.snapshots) || bundle.snapshots.length === 0) return null;
    const key = makeBundleKey(bundle);
    const studentKey = makeStudentKey(bundle.studentName, bundle.studentClass);

    let saved = null;
    try {
      const db = await openDb();
      saved = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        const getReq = store.get(key);
        getReq.onsuccess = () => {
          const prev = getReq.result;
          // Also merge any prior live-session snapshots for this student when final submission arrives
          const finishSave = (extraSnaps = []) => {
            const mergedSnaps = mergeSnapshots(
              [...(prev?.snapshots || []), ...extraSnaps],
              bundle.snapshots
            );
            const record = {
              key,
              submissionId: bundle.submissionId || prev?.submissionId || "",
              studentName: bundle.studentName || prev?.studentName || "",
              studentClass: bundle.studentClass || prev?.studentClass || "",
              studentKey,
              submittedAt: bundle.submittedAt || prev?.submittedAt || "",
              updatedAt: new Date().toISOString(),
              pendingTransfer: Boolean(bundle.pendingTransfer),
              snapshots: mergedSnaps
            };
            store.put(record);
            if (bundle.submissionId) {
              store.delete(`live:${studentKey}`);
            }
            tx.oncomplete = () => resolve(record);
            tx.onerror = () => reject(tx.error);
          };

          if (bundle.submissionId) {
            const liveReq = store.get(`live:${studentKey}`);
            liveReq.onsuccess = () => finishSave(liveReq.result?.snapshots || []);
            liveReq.onerror = () => finishSave([]);
          } else {
            finishSave([]);
          }
        };
        getReq.onerror = () => reject(getReq.error);
      });
    } catch (_) {}

    try {
      if ("BroadcastChannel" in window && saved) {
        const bc = new BroadcastChannel(CHANNEL_NAME);
        bc.postMessage({ type: "camera_bundle", bundle: saved });
        bc.close();
      }
    } catch (_) {}

    return saved;
  }

  async function getAllCameraBundles() {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => reject(req.error);
      });
    } catch (_) {
      return [];
    }
  }

  async function markBundleTransferred(key) {
    try {
      const db = await openDb();
      await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => {
          if (req.result) {
            req.result.pendingTransfer = false;
            store.put(req.result);
          }
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch (_) {}
  }

  async function clearAllCameraBundles() {
    try {
      const db = await openDb();
      await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch (_) {}
  }

  function buildProctorPeerId(accessCode) {
    const clean = String(accessCode || "SASLAMPUNG7")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    return `saslampung7proctor${clean || "default"}`;
  }

  // Student-side sender (IndexedDB + /api/snapshots + direct PeerJS to Portal Pengawas)
  class StudentCameraBridge {
    constructor(getAccessCode) {
      this.getAccessCode = getAccessCode;
      this.peer = null;
      this.peerReady = false;
      this.initPromise = null;
    }

    async ensurePeer() {
      if (this.peer && !this.peer.destroyed) return this.peer;
      if (typeof window.Peer !== "function") return null;
      if (this.initPromise) return this.initPromise;

      this.initPromise = new Promise((resolve) => {
        let settled = false;
        const finish = (val) => {
          if (!settled) {
            settled = true;
            this.initPromise = null;
            resolve(val);
          }
        };
        try {
          const peer = new window.Peer(undefined, { debug: 0 });
          const timer = setTimeout(() => finish(null), 5000);
          peer.on("open", () => {
            clearTimeout(timer);
            this.peer = peer;
            this.peerReady = true;
            finish(peer);
          });
          peer.on("error", () => {
            clearTimeout(timer);
            finish(null);
          });
        } catch (_) {
          finish(null);
        }
      });
      return this.initPromise;
    }

    async sendViaServer(bundle) {
      if (!location.protocol.startsWith("http")) return false;
      try {
        const res = await fetch("/api/snapshots", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(bundle)
        });
        return res.ok;
      } catch (_) {
        return false;
      }
    }

    async sendViaPeer(bundle) {
      const peer = await this.ensurePeer();
      if (!peer) return false;
      const targetId = buildProctorPeerId(this.getAccessCode());
      return new Promise((resolve) => {
        let settled = false;
        const done = (ok) => {
          if (!settled) {
            settled = true;
            resolve(ok);
          }
        };
        const timer = setTimeout(() => done(false), 6000);
        try {
          const conn = peer.connect(targetId, { reliable: true });
          conn.on("open", () => {
            conn.send({ type: "camera_bundle", bundle });
          });
          conn.on("data", (msg) => {
            if (msg && msg.type === "ack") {
              clearTimeout(timer);
              try { conn.close(); } catch (_) {}
              done(true);
            }
          });
          conn.on("error", () => {
            clearTimeout(timer);
            done(false);
          });
        } catch (_) {
          clearTimeout(timer);
          done(false);
        }
      });
    }

    async sendBundle(bundle, { waitPeer = false } = {}) {
      if (!bundle || !Array.isArray(bundle.snapshots) || bundle.snapshots.length === 0) {
        return { savedLocal: false, sentServer: false, sentPeer: false };
      }

      const saved = await saveCameraBundle(Object.assign({}, bundle, { pendingTransfer: true }));
      const sentServer = await this.sendViaServer(bundle);

      let sentPeer = false;
      const peerPromise = this.sendViaPeer(bundle).then((ok) => {
        if (ok && saved) markBundleTransferred(saved.key);
        return ok;
      });

      if (waitPeer) {
        sentPeer = await peerPromise;
      } else {
        peerPromise.catch(() => {});
      }

      if (sentServer && saved) {
        markBundleTransferred(saved.key);
      }

      return { savedLocal: Boolean(saved), sentServer, sentPeer };
    }

    async flushPending() {
      const all = await getAllCameraBundles();
      const pending = all.filter((b) => b.pendingTransfer && Array.isArray(b.snapshots) && b.snapshots.length > 0);
      for (const b of pending) {
        const sentServer = await this.sendViaServer(b);
        const sentPeer = await this.sendViaPeer(b);
        if (sentServer || sentPeer) {
          await markBundleTransferred(b.key);
        }
      }
    }
  }

  // Proctor-side receiver (IndexedDB + BroadcastChannel + /api/snapshots + PeerJS)
  class ProctorCameraBridge {
    constructor({ getAccessCode, onStatusChange, onBundleReceived }) {
      this.getAccessCode = getAccessCode;
      this.onStatusChange = onStatusChange || function () {};
      this.onBundleReceived = onBundleReceived || function () {};
      this.peer = null;
      this.bc = null;
      this.currentCode = "";
      this.reconnectTimer = null;
    }

    start() {
      this._startBroadcastListener();
      this._connectPeer();
    }

    stop() {
      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
      if (this.peer) {
        try { this.peer.destroy(); } catch (_) {}
        this.peer = null;
      }
      if (this.bc) {
        try { this.bc.close(); } catch (_) {}
        this.bc = null;
      }
    }

    restartIfCodeChanged() {
      const nextCode = String(this.getAccessCode() || "").trim().toUpperCase();
      if (nextCode && nextCode !== this.currentCode) {
        this._connectPeer();
      }
    }

    _startBroadcastListener() {
      if (this.bc || !("BroadcastChannel" in window)) return;
      try {
        this.bc = new BroadcastChannel(CHANNEL_NAME);
        this.bc.onmessage = (ev) => {
          if (ev.data && ev.data.type === "camera_bundle" && ev.data.bundle) {
            this.onBundleReceived(ev.data.bundle);
          }
        };
      } catch (_) {}
    }

    _connectPeer() {
      if (typeof window.Peer !== "function") {
        this.onStatusChange("offline", "Mode Lokal / Offline (Bukti kamera dibaca dari Server Lokal & Browser)");
        return;
      }

      if (this.peer) {
        try { this.peer.destroy(); } catch (_) {}
        this.peer = null;
      }

      this.currentCode = String(this.getAccessCode() || "SASLAMPUNG7").trim().toUpperCase();
      const peerId = buildProctorPeerId(this.currentCode);
      this.onStatusChange("connecting", "Menghubungkan penerima bukti kamera langsung...");

      try {
        const peer = new window.Peer(peerId, { debug: 0 });
        this.peer = peer;

        peer.on("open", () => {
          this.onStatusChange(
            "online",
            `Penerima Bukti Kamera Aktif (Kode: ${this.currentCode}) — Foto kamera siswa dari berbagai perangkat langsung masuk ke Portal Pengawas`
          );
        });

        peer.on("connection", (conn) => {
          conn.on("data", async (msg) => {
            if (msg && msg.type === "camera_bundle" && msg.bundle) {
              const saved = await saveCameraBundle(Object.assign({}, msg.bundle, { pendingTransfer: false }));
              try { conn.send({ type: "ack", key: saved?.key || "" }); } catch (_) {}
              this.onBundleReceived(saved || msg.bundle);
            }
          });
        });

        peer.on("disconnected", () => {
          this.onStatusChange("warn", "Koneksi penerima kamera terputus, menyambung ulang...");
          if (!peer.destroyed) {
            setTimeout(() => {
              try { peer.reconnect(); } catch (_) {}
            }, 2500);
          }
        });

        peer.on("error", (err) => {
          if (err && err.type === "unavailable-id") {
            this.onStatusChange(
              "warn",
              "Tab Panel Pengawas lain sedang aktif menerima kamera untuk kode ini. Menunggu giliran / coba muat ulang."
            );
            this.reconnectTimer = setTimeout(() => this._connectPeer(), 5000);
          } else {
            this.onStatusChange("warn", "Penerima kamera online tidak tersedia (menggunakan Server Lokal & Browser).");
          }
        });
      } catch (_) {
        this.onStatusChange("warn", "Gagal menginisialisasi penerima kamera langsung.");
      }
    }

    async fetchServerBundles() {
      if (!location.protocol.startsWith("http")) return [];
      try {
        const res = await fetch("/api/snapshots", { cache: "no-store" });
        if (!res.ok) return [];
        const data = await res.json();
        return Array.isArray(data) ? data : [];
      } catch (_) {
        return [];
      }
    }

    async loadAllBundles() {
      const [localBundles, serverBundles] = await Promise.all([
        getAllCameraBundles(),
        this.fetchServerBundles()
      ]);

      const map = new Map();
      const ingest = (b) => {
        if (!b || !Array.isArray(b.snapshots) || b.snapshots.length === 0) return;
        const k = b.submissionId ? `sub:${b.submissionId}` : `live:${makeStudentKey(b.studentName, b.studentClass)}`;
        const prev = map.get(k);
        if (!prev) {
          map.set(k, Object.assign({}, b, { key: k, studentKey: makeStudentKey(b.studentName, b.studentClass) }));
        } else {
          map.set(k, Object.assign({}, prev, b, {
            key: k,
            studentKey: makeStudentKey(b.studentName || prev.studentName, b.studentClass || prev.studentClass),
            snapshots: mergeSnapshots(prev.snapshots, b.snapshots)
          }));
        }
      };

      localBundles.forEach(ingest);
      serverBundles.forEach(ingest);

      return Array.from(map.values()).sort((a, b) =>
        String(b.updatedAt || b.submittedAt || "").localeCompare(String(a.updatedAt || a.submittedAt || ""))
      );
    }
  }

  window.CameraBridge = {
    StudentCameraBridge,
    ProctorCameraBridge,
    saveCameraBundle,
    getAllCameraBundles,
    clearAllCameraBundles,
    makeStudentKey,
    mergeSnapshots
  };
})();
