// Dedicated Camera Evidence Store & Direct Portal Pengawas Bridge
// Stores camera snapshots in IndexedDB (high capacity) + local server (/api/snapshots)
// + direct P2P WebRTC chunked transfer (PeerJS) to open Portal Pengawas — completely independent of Google Spreadsheet.
(function () {
  const DB_NAME = "sas_lampung_camera_db";
  const DB_VERSION = 1;
  const STORE_NAME = "camera_bundles";
  const CHANNEL_NAME = "sas_lampung_camera_channel";
  const PEERJS_CDN = "https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js";
  const PEER_CONFIG = {
    debug: 0,
    config: {
      iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" },
        { urls: "stun:stun2.l.google.com:19302" }
      ]
    }
  };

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

  function snapKey(snap) {
    return `${snap?.time || ""}_${snap?.tag || ""}`;
  }

  function mergeSnapshots(existingList = [], incomingList = []) {
    const map = new Map();
    [...existingList, ...incomingList].forEach((snap) => {
      if (!snap || !snap.image) return;
      map.set(snapKey(snap), snap);
    });
    return Array.from(map.values()).sort((a, b) =>
      String(a.time || "").localeCompare(String(b.time || ""))
    );
  }

  function mergeStringSet(a = [], b = []) {
    return Array.from(new Set([...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]));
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
          const finishSave = (extraSnaps = [], extraAcked = []) => {
            const mergedSnaps = mergeSnapshots(
              [...(prev?.snapshots || []), ...extraSnaps],
              bundle.snapshots
            );
            const ackedKeys = mergeStringSet(prev?.ackedKeys, mergeStringSet(extraAcked, bundle.ackedKeys));
            const allAcked =
              bundle.pendingTransfer === false
                ? true
                : mergedSnaps.every((s) => ackedKeys.includes(snapKey(s)));
            const record = {
              key,
              submissionId: bundle.submissionId || prev?.submissionId || "",
              studentName: bundle.studentName || prev?.studentName || "",
              studentClass: bundle.studentClass || prev?.studentClass || "",
              studentKey,
              submittedAt: bundle.submittedAt || prev?.submittedAt || "",
              updatedAt: new Date().toISOString(),
              ackedKeys,
              pendingTransfer: bundle.pendingTransfer === false ? false : !allAcked,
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
            liveReq.onsuccess = () =>
              finishSave(liveReq.result?.snapshots || [], liveReq.result?.ackedKeys || []);
            liveReq.onerror = () => finishSave([], []);
          } else {
            finishSave([], []);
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

  async function recordAckedKeys(key, newAckedKeys = [], forceComplete = false) {
    try {
      const db = await openDb();
      await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => {
          const rec = req.result;
          if (rec) {
            rec.ackedKeys = mergeStringSet(rec.ackedKeys, newAckedKeys);
            const allAcked =
              forceComplete || (rec.snapshots || []).every((s) => rec.ackedKeys.includes(snapKey(s)));
            rec.pendingTransfer = !allAcked;
            store.put(rec);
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

  let peerScriptPromise = null;
  function waitForPeerLibrary() {
    if (typeof window.Peer === "function") return Promise.resolve(true);
    if (peerScriptPromise) return peerScriptPromise;

    peerScriptPromise = new Promise((resolve) => {
      const started = Date.now();
      const existingScript = Array.from(document.scripts || []).find((s) =>
        (s.src || "").includes("peerjs")
      );
      if (!existingScript) {
        try {
          const s = document.createElement("script");
          s.src = PEERJS_CDN;
          s.async = true;
          s.onload = () => resolve(typeof window.Peer === "function");
          s.onerror = () => resolve(false);
          document.head.appendChild(s);
          return;
        } catch (_) {}
      }
      const iv = setInterval(() => {
        if (typeof window.Peer === "function") {
          clearInterval(iv);
          resolve(true);
        } else if (Date.now() - started > 6000) {
          clearInterval(iv);
          resolve(false);
        }
      }, 150);
    });
    return peerScriptPromise;
  }

  // Student-side sender (IndexedDB + /api/snapshots + chunked PeerJS to Portal Pengawas)
  class StudentCameraBridge {
    constructor(getAccessCode) {
      this.getAccessCode = getAccessCode;
      this.peer = null;
      this.initPromise = null;
      this.sendingQueue = Promise.resolve();
      this.retryTimer = null;
      this.isFlushing = false;
    }

    async ensurePeer() {
      const hasLib = await waitForPeerLibrary();
      if (!hasLib) return null;
      if (this.peer && !this.peer.destroyed) {
        if (this.peer.disconnected) {
          try { this.peer.reconnect(); } catch (_) {}
        }
        return this.peer;
      }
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
          const peer = new window.Peer(undefined, PEER_CONFIG);
          const timer = setTimeout(() => finish(null), 7000);
          peer.on("open", () => {
            clearTimeout(timer);
            this.peer = peer;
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

    async sendSnapshotsViaPeer(bundleMeta, snapshotsToSend) {
      if (!snapshotsToSend || snapshotsToSend.length === 0) return [];
      const peer = await this.ensurePeer();
      if (!peer) return [];
      const targetId = buildProctorPeerId(this.getAccessCode());

      return new Promise((resolve) => {
        let settled = false;
        const acked = [];
        let conn = null;

        const done = () => {
          if (!settled) {
            settled = true;
            peer.off("error", onPeerError);
            if (conn) {
              try { conn.close(); } catch (_) {}
            }
            resolve(acked);
          }
        };

        const onPeerError = (err) => {
          if (err && (err.type === "peer-unavailable" || err.type === "network" || err.type === "server-error")) {
            clearTimeout(globalTimer);
            done();
          }
        };

        const timeoutMs = Math.min(25000, 7000 + snapshotsToSend.length * 1800);
        const globalTimer = setTimeout(done, timeoutMs);
        peer.on("error", onPeerError);

        try {
          conn = peer.connect(targetId, { reliable: true });
          let idx = 0;

          const sendNext = () => {
            if (settled) return;
            if (idx >= snapshotsToSend.length) {
              clearTimeout(globalTimer);
              done();
              return;
            }
            const snap = snapshotsToSend[idx];
            const ackId = snapKey(snap);
            try {
              conn.send({
                type: "camera_snapshot",
                ackId,
                meta: {
                  submissionId: bundleMeta.submissionId || "",
                  studentName: bundleMeta.studentName || "",
                  studentClass: bundleMeta.studentClass || "",
                  submittedAt: bundleMeta.submittedAt || ""
                },
                snapshot: snap
              });
            } catch (_) {
              clearTimeout(globalTimer);
              done();
            }
          };

          conn.on("open", () => {
            sendNext();
          });

          conn.on("data", (msg) => {
            if (msg && msg.type === "ack") {
              if (msg.ackId) acked.push(msg.ackId);
              idx++;
              sendNext();
            }
          });

          conn.on("error", () => {
            clearTimeout(globalTimer);
            done();
          });

          conn.on("close", () => {
            clearTimeout(globalTimer);
            done();
          });
        } catch (_) {
          clearTimeout(globalTimer);
          done();
        }
      });
    }

    sendBundle(bundle, { waitPeer = false } = {}) {
      if (!bundle || !Array.isArray(bundle.snapshots) || bundle.snapshots.length === 0) {
        return Promise.resolve({ savedLocal: false, sentServer: false, sentPeer: false });
      }

      const task = this.sendingQueue.then(async () => {
        const saved = await saveCameraBundle(bundle);
        const sentServer = await this.sendViaServer(bundle);
        if (sentServer && saved) {
          await recordAckedKeys(saved.key, bundle.snapshots.map(snapKey), true);
          return { savedLocal: true, sentServer: true, sentPeer: false };
        }

        const alreadyAcked = saved?.ackedKeys || [];
        const toSend = (saved?.snapshots || bundle.snapshots).filter(
          (s) => !alreadyAcked.includes(snapKey(s))
        );

        const peerWork = this.sendSnapshotsViaPeer(bundle, toSend).then(async (ackedKeys) => {
          if (ackedKeys.length > 0 && saved) {
            await recordAckedKeys(saved.key, ackedKeys, false);
          }
          const allSent = toSend.length === 0 || ackedKeys.length >= toSend.length;
          if (!allSent) this.startAutoRetry();
          return allSent;
        });

        if (waitPeer) {
          const sentPeer = await peerWork;
          return { savedLocal: Boolean(saved), sentServer, sentPeer };
        }

        peerWork.catch(() => {});
        return { savedLocal: Boolean(saved), sentServer, sentPeer: false };
      });

      this.sendingQueue = task.catch(() => {});
      return task;
    }

    startAutoRetry() {
      if (this.retryTimer) return;
      this.retryTimer = setInterval(() => {
        this.flushPending();
      }, 8000);
    }

    stopAutoRetry() {
      if (this.retryTimer) {
        clearInterval(this.retryTimer);
        this.retryTimer = null;
      }
    }

    async flushPending() {
      if (this.isFlushing) return;
      this.isFlushing = true;
      try {
        const all = await getAllCameraBundles();
        const pending = all.filter(
          (b) => b.pendingTransfer && Array.isArray(b.snapshots) && b.snapshots.length > 0
        );
        if (pending.length === 0) {
          this.stopAutoRetry();
          return;
        }
        let stillPending = false;
        for (const b of pending) {
          const sentServer = await this.sendViaServer(b);
          if (sentServer) {
            await recordAckedKeys(b.key, b.snapshots.map(snapKey), true);
            continue;
          }
          const ackedSet = new Set(b.ackedKeys || []);
          const remainingSnaps = b.snapshots.filter((s) => !ackedSet.has(snapKey(s)));
          if (remainingSnaps.length === 0) {
            await recordAckedKeys(b.key, [], true);
            continue;
          }
          const ackedNow = await this.sendSnapshotsViaPeer(b, remainingSnaps);
          if (ackedNow.length > 0) {
            await recordAckedKeys(b.key, ackedNow, false);
          }
          if (ackedNow.length < remainingSnaps.length) {
            stillPending = true;
          }
        }
        if (!stillPending) {
          this.stopAutoRetry();
        } else {
          this.startAutoRetry();
        }
      } finally {
        this.isFlushing = false;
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
      this._boundUnload = this.stop.bind(this);
    }

    start() {
      this._startBroadcastListener();
      window.addEventListener("beforeunload", this._boundUnload);
      window.addEventListener("pagehide", this._boundUnload);
      this._connectPeer();
    }

    stop() {
      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
      window.removeEventListener("beforeunload", this._boundUnload);
      window.removeEventListener("pagehide", this._boundUnload);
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

    async _connectPeer() {
      this.onStatusChange("connecting", "Menghubungkan penerima bukti kamera langsung...");
      const hasLib = await waitForPeerLibrary();
      if (!hasLib) {
        this.onStatusChange("offline", "Mode Lokal / Offline (Bukti kamera dibaca dari Server Lokal & Browser)");
        return;
      }

      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
      if (this.peer) {
        try { this.peer.destroy(); } catch (_) {}
        this.peer = null;
      }

      this.currentCode = String(this.getAccessCode() || "SASLAMPUNG7").trim().toUpperCase();
      const peerId = buildProctorPeerId(this.currentCode);

      try {
        const peer = new window.Peer(peerId, PEER_CONFIG);
        this.peer = peer;

        peer.on("open", () => {
          this.onStatusChange(
            "online",
            `Penerima Bukti Kamera Aktif (Kode: ${this.currentCode}) — Foto kamera siswa dari berbagai perangkat langsung masuk ke Portal Pengawas`
          );
        });

        peer.on("connection", (conn) => {
          conn.on("data", async (msg) => {
            if (!msg) return;
            if (msg.type === "camera_snapshot" && msg.snapshot && msg.meta) {
              const bundle = {
                submissionId: msg.meta.submissionId || "",
                studentName: msg.meta.studentName || "",
                studentClass: msg.meta.studentClass || "",
                submittedAt: msg.meta.submittedAt || "",
                pendingTransfer: false,
                snapshots: [msg.snapshot]
              };
              const saved = await saveCameraBundle(bundle);
              try { conn.send({ type: "ack", ackId: msg.ackId || snapKey(msg.snapshot) }); } catch (_) {}
              this.onBundleReceived(saved || bundle);
            } else if (msg.type === "camera_bundle" && msg.bundle) {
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
            }, 2000);
          }
        });

        peer.on("error", (err) => {
          if (err && err.type === "unavailable-id") {
            this.onStatusChange(
              "warn",
              "Menunggu slot penerima kamera kode ini bebas (atau tab Panel Pengawas lain sedang aktif)..."
            );
            this.reconnectTimer = setTimeout(() => this._connectPeer(), 2500);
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

      // Consolidate by studentKey when possible, preferring submissionId metadata
      const map = new Map();
      const ingest = (b) => {
        if (!b || !Array.isArray(b.snapshots) || b.snapshots.length === 0) return;
        const sk = makeStudentKey(b.studentName, b.studentClass);
        const k = b.submissionId ? `sub:${b.submissionId}` : `live:${sk}`;
        const prev = map.get(k);
        if (!prev) {
          map.set(k, Object.assign({}, b, { key: k, studentKey: sk }));
        } else {
          map.set(k, Object.assign({}, prev, b, {
            key: k,
            studentKey: sk,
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
