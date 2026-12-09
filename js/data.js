// --- FIREBASE CONFIG START ---
const firebaseConfig = {
  apiKey: "AIzaSyCdQJYsq4K8aqqqn4ESp9lOMgr5xMG0qOE",
  authDomain: "fixit-board-live.firebaseapp.com",
  projectId: "fixit-board-live",
  storageBucket: "fixit-board-live.firebasestorage.app",
  messagingSenderId: "240419960214",
  appId: "1:240419960214:web:6be42d564fcfe9443399b7",
  measurementId: "G-QL7PSP03NT"
};
// --- FIREBASE CONFIG END ---

const STORAGE_KEYS = {
  TICKETS: "fixit_tickets_v2",
  NOTIFS: "fixit_notifs_v2",
  DUP_SAVED: "fixit_dup_saved_v2",
  STUDENT_USER: "fixit_student_user_v2",
  ADMIN_AUTH: "fixit_admin_auth_v2",
  THEME: "fixit_theme_v2",
  SEEDED: "fixit_rtdb_seeded_v2"
};

const ALLOWED_COLLEGE_DOMAINS = [".ac.in", ".edu", ".edu.in"];

const HOSTELS = [
  { id: "H1", name: "H1 Hostel", hasWings: false, wings: [] },
  { id: "H2", name: "H2 Hostel", hasWings: false, wings: [] },
  { id: "OBH", name: "Old Boys Hostel", hasWings: true, wings: ["Wing A", "Wing B", "Wing C", "Wing D"] },
  { id: "GH", name: "Girls Hostel", hasWings: true, wings: ["Wing A", "Wing B", "Wing C", "Wing D"] }
];

const STAFF_DIRECTORY = {
  Plumbing: "Ramesh Kumar (Plumber)",
  Electrical: "Suresh Verma (Electrician)",
  Cleaning: "Sunita Devi (Housekeeping)",
  "Wi-Fi & Network": "Anil Sharma (IT & Network Tech)",
  Furniture: "Vikram Singh (Carpenter & Maint.)"
};

const URGENCY_WEIGHT = { High: 3, Medium: 2, Low: 1 };

const INITIAL_TICKETS = [];

const INITIAL_NOTIFICATIONS = [];

let realtimeDb = null;

(function initFirebase() {
  const configured =
    typeof firebase !== "undefined" &&
    typeof firebaseConfig !== "undefined" &&
    firebaseConfig.apiKey &&
    !firebaseConfig.apiKey.startsWith("PASTE_");

  if (configured) {
    try {
      if (!firebase.apps.length) {
        if (!firebaseConfig.databaseURL && firebaseConfig.projectId) {
          firebaseConfig.databaseURL = `https://${firebaseConfig.projectId}-default-rtdb.firebaseio.com`;
        }
        firebase.initializeApp(firebaseConfig);
      }
      realtimeDb = firebase.database();
    } catch (err) {
      console.error("Firebase Realtime DB init failed:", err);
      realtimeDb = null;
    }
  }
})();

function normalizeTicket(t) {
  if (!t || !t.id) return null;
  let votes = [];
  if (Array.isArray(t.upvotedBy)) {
    votes = t.upvotedBy.filter(Boolean);
  } else if (t.upvotedBy && typeof t.upvotedBy === "object") {
    votes = Object.values(t.upvotedBy).filter(Boolean);
  }
  return {
    ...t,
    wing: t.wing || "",
    upvotedBy: votes,
    verifiedFixed: Boolean(t.verifiedFixed),
    reopenedCount: Number(t.reopenedCount) || 0
  };
}

const CloudDB = {
  isLive() {
    return Boolean(realtimeDb);
  },

  getLocalTickets() {
    const raw = localStorage.getItem(STORAGE_KEYS.TICKETS);
    return raw ? JSON.parse(raw) : structuredClone(INITIAL_TICKETS);
  },

  setLocalTickets(tickets) {
    try {
      localStorage.setItem(STORAGE_KEYS.TICKETS, JSON.stringify(tickets));
    } catch (e) {
      console.warn("Local cache skipped:", e);
    }
  },

  getLocalNotifs() {
    const raw = localStorage.getItem(STORAGE_KEYS.NOTIFS);
    return raw ? JSON.parse(raw) : structuredClone(INITIAL_NOTIFICATIONS);
  },

  setLocalNotifs(notifs) {
    try {
      localStorage.setItem(STORAGE_KEYS.NOTIFS, JSON.stringify(notifs));
    } catch (e) {
      console.warn("Local notif cache skipped:", e);
    }
  },

  subscribeTickets(onChange) {
    if (!realtimeDb) {
      onChange(this.getLocalTickets());
      window.addEventListener("storage", () => onChange(this.getLocalTickets()));
      return;
    }

    realtimeDb.ref("fixit_tickets").on(
      "value",
      async (snapshot) => {
        const val = snapshot.val();
        if (!val && !localStorage.getItem(STORAGE_KEYS.SEEDED)) {
          localStorage.setItem(STORAGE_KEYS.SEEDED, "true");
          try {
            const seedMap = {};
            INITIAL_TICKETS.forEach((t) => {
              seedMap[t.id] = t;
            });
            await realtimeDb.ref("fixit_tickets").set(seedMap);
            return;
          } catch (seedErr) {
            console.error("Realtime DB seed error:", seedErr);
            onChange(this.getLocalTickets());
            return;
          }
        }

        const tickets = val
          ? Object.values(val)
              .map(normalizeTicket)
              .filter(Boolean)
              .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
          : [];

        this.setLocalTickets(tickets);
        onChange(tickets);
      },
      (err) => {
        console.error("Realtime DB tickets read error:", err);
        showToast(`Firebase sync error (${err.code}): Enable Test Mode in Realtime Database.`);
        onChange(this.getLocalTickets());
      }
    );
  },

  async saveTicket(ticket) {
    const clean = normalizeTicket(ticket);
    const local = this.getLocalTickets();
    const idx = local.findIndex((t) => t.id === clean.id);
    if (idx >= 0) local[idx] = clean;
    else local.unshift(clean);
    this.setLocalTickets(local);

    if (realtimeDb) {
      try {
        await realtimeDb.ref(`fixit_tickets/${clean.id}`).set(clean);
      } catch (err) {
        console.error("Realtime DB ticket write error:", err);
        showToast(`Firebase sync failed (${err.code}): Enable Test Mode in Realtime Database.`);
      }
    }
  },

  async removeTicket(ticketId) {
    const filtered = this.getLocalTickets().filter((t) => t.id !== ticketId);
    this.setLocalTickets(filtered);

    if (realtimeDb) {
      try {
        await realtimeDb.ref(`fixit_tickets/${ticketId}`).remove();
      } catch (err) {
        console.error("Realtime DB delete error:", err);
      }
    }
  },

  subscribeNotifications(onChange) {
    if (!realtimeDb) {
      onChange(this.getLocalNotifs());
      window.addEventListener("storage", () => onChange(this.getLocalNotifs()));
      return;
    }

    realtimeDb.ref("fixit_notifications").on(
      "value",
      async (snapshot) => {
        const val = snapshot.val();
        if (!val && !localStorage.getItem("fixit_rtdb_notifs_seeded_v2")) {
          localStorage.setItem("fixit_rtdb_notifs_seeded_v2", "true");
          try {
            const seedMap = {};
            INITIAL_NOTIFICATIONS.forEach((n) => {
              seedMap[n.id] = n;
            });
            await realtimeDb.ref("fixit_notifications").set(seedMap);
            return;
          } catch (e) {
            onChange(this.getLocalNotifs());
            return;
          }
        }

        const notifs = val
          ? Object.values(val)
              .filter(Boolean)
              .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
          : [];

        this.setLocalNotifs(notifs);
        onChange(notifs);
      },
      () => onChange(this.getLocalNotifs())
    );
  },

  async saveNotification(notif) {
    const local = this.getLocalNotifs();
    const idx = local.findIndex((n) => n.id === notif.id);
    if (idx >= 0) local[idx] = notif;
    else local.unshift(notif);
    this.setLocalNotifs(local);

    if (realtimeDb) {
      try {
        await realtimeDb.ref(`fixit_notifications/${notif.id}`).set(notif);
      } catch (err) {
        console.error("Realtime DB notif write error:", err);
      }
    }
  },

  subscribeDuplicatesSaved(onChange) {
    const fallback = Number(localStorage.getItem(STORAGE_KEYS.DUP_SAVED) || 4);
    if (!realtimeDb) {
      onChange(fallback);
      return;
    }

    realtimeDb.ref("fixit_meta/duplicatesPrevented").on(
      "value",
      (snapshot) => {
        const val = snapshot.val();
        if (typeof val === "number") {
          onChange(val);
        } else {
          realtimeDb.ref("fixit_meta/duplicatesPrevented").set(4).catch(() => {});
          onChange(4);
        }
      },
      () => onChange(fallback)
    );
  },

  async incrementDuplicatesSaved() {
    const next = Number(localStorage.getItem(STORAGE_KEYS.DUP_SAVED) || 4) + 1;
    localStorage.setItem(STORAGE_KEYS.DUP_SAVED, String(next));

    if (realtimeDb) {
      try {
        await realtimeDb
          .ref("fixit_meta/duplicatesPrevented")
          .transaction((current) => (Number(current) || 4) + 1);
      } catch (err) {
        console.error("Realtime DB stats update error:", err);
      }
    }
  },

  async resetDemoData() {
    this.setLocalTickets(structuredClone(INITIAL_TICKETS));
    this.setLocalNotifs(structuredClone(INITIAL_NOTIFICATIONS));
    localStorage.setItem(STORAGE_KEYS.DUP_SAVED, "4");

    if (realtimeDb) {
      try {
        const ticketMap = {};
        INITIAL_TICKETS.forEach((t) => {
          ticketMap[t.id] = t;
        });
        const notifMap = {};
        INITIAL_NOTIFICATIONS.forEach((n) => {
          notifMap[n.id] = n;
        });

        await realtimeDb.ref().update({
          fixit_tickets: ticketMap,
          fixit_notifications: notifMap,
          "fixit_meta/duplicatesPrevented": 4
        });
      } catch (err) {
        console.error("Realtime DB reset error:", err);
      }
    }
  }
};

function escapeHTML(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getHostelById(hostelId) {
  return HOSTELS.find((h) => h.id === hostelId) || null;
}

function formatLocationLabel(hostelId, wing = "", spot = "") {
  const hostel = getHostelById(hostelId);
  const parts = [hostel ? hostel.name : hostelId];
  if (wing) parts.push(wing);
  if (spot) parts.push(spot);
  return parts.join(" · ");
}

function getAllQrSpots() {
  const spots = [];
  HOSTELS.forEach((h) => {
    if (h.hasWings) {
      h.wings.forEach((wing) => {
        const wingCode = wing.replace("Wing ", "");
        spots.push({
          code: `${h.id}-${wingCode}`,
          hostelId: h.id,
          wing,
          label: `${h.name} — ${wing}`
        });
      });
    } else {
      spots.push({
        code: h.id,
        hostelId: h.id,
        wing: "",
        label: h.name
      });
    }
  });
  return spots;
}

function isValidCollegeEmail(email = "") {
  const cleaned = email.trim().toLowerCase();
  const basicFormat = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
  if (!basicFormat.test(cleaned)) return false;
  return ALLOWED_COLLEGE_DOMAINS.some((suffix) => cleaned.endsWith(suffix));
}

function extractNameFromCollegeEmail(email = "") {
  const localPart = email.trim().toLowerCase().split("@")[0] || "student";
  const cleaned = localPart.replace(/\d+$/g, "");
  const tokens = cleaned.split(/[._-]+/).filter(Boolean);
  if (tokens.length === 0) return localPart;
  return tokens.map((t) => t.charAt(0).toUpperCase() + t.slice(1)).join(" ");
}

function formatTimeAgo(isoString) {
  const diffMs = Date.now() - new Date(isoString).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function getDefaultAssetForCategory(category) {
  const map = {
    Plumbing: "assets/tap-leak.svg",
    Electrical: "assets/flickering-light.svg",
    Cleaning: "assets/overflowing-bin.svg",
    "Wi-Fi & Network": "assets/lab-equipment.svg",
    Furniture: "assets/lab-equipment.svg"
  };
  return map[category] || "assets/tap-leak.svg";
}

function showToast(message) {
  const container = document.getElementById("toastContainer");
  if (!container) return;
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3800);
}

function applySavedTheme() {
  const saved = localStorage.getItem(STORAGE_KEYS.THEME) || "dark";
  document.documentElement.setAttribute("data-theme", saved);
  const icon = document.getElementById("themeIcon");
  if (icon) icon.textContent = saved === "dark" ? "☀️" : "🌙";
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme");
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem(STORAGE_KEYS.THEME, next);
  const icon = document.getElementById("themeIcon");
  if (icon) icon.textContent = next === "dark" ? "☀️" : "🌙";
}