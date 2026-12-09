// PASTE YOUR FIREBASE SNIPPET BELOW (replace the lines between START and END)
// --- FIREBASE CONFIG START ---
const firebaseConfig = {
  apiKey: "AIzaSyCRsIohIAbGk7lGRRnUy6xKV7KcI6_n3tk",
  authDomain: "fixit-board.firebaseapp.com",
  projectId: "fixit-board",
  storageBucket: "fixit-board.firebasestorage.app",
  messagingSenderId: "642754271589",
  appId: "1:642754271589:web:1c076bba399afb4c88298c",
  measurementId: "G-QH83H0NGK3"
};
// --- FIREBASE CONFIG END ---

const STORAGE_KEYS = {
  TICKETS: "fixit_tickets_v2",
  NOTIFS: "fixit_notifs_v2",
  DUP_SAVED: "fixit_dup_saved_v2",
  STUDENT_USER: "fixit_student_user_v2",
  ADMIN_AUTH: "fixit_admin_auth_v2",
  THEME: "fixit_theme_v2",
  SEEDED: "fixit_cloud_seeded_v2"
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

const INITIAL_TICKETS = [
  {
    id: "FX-1001",
    hostelId: "GH",
    wing: "Wing B",
    spot: "2nd Floor Washroom",
    title: "Leaking washbasin tap in washroom",
    description: "Water has been dripping continuously from the left sink tap since morning, wasting water.",
    category: "Plumbing",
    urgency: "Medium",
    status: "Assigned",
    upvotedBy: ["riya.sharma@college.ac.in", "ananya.verma@college.ac.in", "meera.nair@college.ac.in"],
    assignedTo: STAFF_DIRECTORY.Plumbing,
    reporterName: "Riya Sharma",
    reporterEmail: "riya.sharma@college.ac.in",
    photo: "assets/tap-leak.svg",
    createdAt: "2026-12-08T09:15:00",
    verifiedFixed: false,
    reopenedCount: 0
  },
  {
    id: "FX-1002",
    hostelId: "OBH",
    wing: "Wing A",
    spot: "1st Floor Corridor near Room 114",
    title: "Flickering tube light & exposed switch wire",
    description: "Corridor light flickers constantly and an exposed wire is hanging near the switchboard.",
    category: "Electrical",
    urgency: "High",
    status: "Logged",
    upvotedBy: ["rohan.gupta@college.ac.in", "kabir.singh@college.ac.in", "dev.patel@college.ac.in", "arjun.rao@college.ac.in"],
    assignedTo: STAFF_DIRECTORY.Electrical,
    reporterName: "Rohan Gupta",
    reporterEmail: "rohan.gupta@college.ac.in",
    photo: "assets/flickering-light.svg",
    createdAt: "2026-12-09T07:40:00",
    verifiedFixed: false,
    reopenedCount: 0
  },
  {
    id: "FX-1003",
    hostelId: "H1",
    wing: "",
    spot: "Ground Floor Water Cooler Area",
    title: "Overflowing garbage bin near entrance",
    description: "The dustbin near the ground floor lobby has been overflowing since last night.",
    category: "Cleaning",
    urgency: "Medium",
    status: "Logged",
    upvotedBy: ["aarav.mehta@college.ac.in", "vihaan.joshi@college.ac.in"],
    assignedTo: STAFF_DIRECTORY.Cleaning,
    reporterName: "Aarav Mehta",
    reporterEmail: "aarav.mehta@college.ac.in",
    photo: "assets/overflowing-bin.svg",
    createdAt: "2026-12-09T08:20:00",
    verifiedFixed: false,
    reopenedCount: 0
  },
  {
    id: "FX-1004",
    hostelId: "H2",
    wing: "",
    spot: "3rd Floor Common Room",
    title: "Wi-Fi router & power socket not working",
    description: "Router power socket in the 3rd floor common room sparks slightly and cuts out Wi-Fi.",
    category: "Wi-Fi & Network",
    urgency: "High",
    status: "Fixed",
    upvotedBy: ["kabir.verma@college.ac.in", "neha.kapoor@college.ac.in"],
    assignedTo: STAFF_DIRECTORY["Wi-Fi & Network"],
    reporterName: "Kabir Verma",
    reporterEmail: "kabir.verma@college.ac.in",
    photo: "assets/lab-equipment.svg",
    createdAt: "2026-12-07T14:10:00",
    verifiedFixed: false,
    reopenedCount: 0
  }
];

const INITIAL_NOTIFICATIONS = [
  {
    id: "NT-1",
    ticketId: "FX-1004",
    targetEmail: "kabir.verma@college.ac.in",
    message: "Admin marked 'Wi-Fi router & power socket not working' at H2 Hostel as Fixed. Confirm or reopen!",
    createdAt: "2026-12-09T09:05:00",
    read: false,
    actionable: true
  }
];

let firestoreDb = null;

(function initFirebase() {
  const configured =
    typeof firebase !== "undefined" &&
    typeof firebaseConfig !== "undefined" &&
    firebaseConfig.apiKey &&
    !firebaseConfig.apiKey.startsWith("PASTE_");

  if (configured) {
    try {
      if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
      }
      firestoreDb = firebase.firestore();
    } catch (err) {
      console.error("Firebase init failed, using localStorage:", err);
      firestoreDb = null;
    }
  }
})();

const CloudDB = {
  isLive() {
    return Boolean(firestoreDb);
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
    if (!firestoreDb) {
      onChange(this.getLocalTickets());
      window.addEventListener("storage", () => onChange(this.getLocalTickets()));
      return;
    }

    firestoreDb.collection("fixit_tickets").onSnapshot(
      async (snapshot) => {
        if (snapshot.empty && !localStorage.getItem(STORAGE_KEYS.SEEDED)) {
          localStorage.setItem(STORAGE_KEYS.SEEDED, "true");
          try {
            const batch = firestoreDb.batch();
            INITIAL_TICKETS.forEach((t) => {
              batch.set(firestoreDb.collection("fixit_tickets").doc(t.id), t);
            });
            await batch.commit();
            return;
          } catch (seedErr) {
            console.error("Firestore seed error:", seedErr);
            onChange(this.getLocalTickets());
            return;
          }
        }

        const tickets = snapshot.docs
          .map((doc) => doc.data())
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        this.setLocalTickets(tickets);
        onChange(tickets);
      },
      (err) => {
        console.error("Firestore tickets read error:", err);
        showToast(`Firebase error (${err.code}): Publish Test Mode rules in Firebase Console.`);
        onChange(this.getLocalTickets());
      }
    );
  },

  async saveTicket(ticket) {
    const local = this.getLocalTickets();
    const idx = local.findIndex((t) => t.id === ticket.id);
    if (idx >= 0) local[idx] = ticket;
    else local.unshift(ticket);
    this.setLocalTickets(local);

    if (firestoreDb) {
      try {
        await firestoreDb.collection("fixit_tickets").doc(ticket.id).set(ticket);
      } catch (err) {
        console.error("Firestore ticket write error:", err);
        showToast(`Firebase sync failed (${err.code}): Publish Test Mode rules in Firestore.`);
      }
    }
  },

  async removeTicket(ticketId) {
    const filtered = this.getLocalTickets().filter((t) => t.id !== ticketId);
    this.setLocalTickets(filtered);

    if (firestoreDb) {
      try {
        await firestoreDb.collection("fixit_tickets").doc(ticketId).delete();
      } catch (err) {
        console.error("Firestore delete error:", err);
      }
    }
  },

  subscribeNotifications(onChange) {
    if (!firestoreDb) {
      onChange(this.getLocalNotifs());
      window.addEventListener("storage", () => onChange(this.getLocalNotifs()));
      return;
    }

    firestoreDb.collection("fixit_notifications").onSnapshot(
      async (snapshot) => {
        if (snapshot.empty && !localStorage.getItem("fixit_notifs_seeded_v2")) {
          localStorage.setItem("fixit_notifs_seeded_v2", "true");
          try {
            const batch = firestoreDb.batch();
            INITIAL_NOTIFICATIONS.forEach((n) => {
              batch.set(firestoreDb.collection("fixit_notifications").doc(n.id), n);
            });
            await batch.commit();
            return;
          } catch (e) {
            onChange(this.getLocalNotifs());
            return;
          }
        }

        const notifs = snapshot.docs
          .map((doc) => doc.data())
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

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

    if (firestoreDb) {
      try {
        await firestoreDb.collection("fixit_notifications").doc(notif.id).set(notif);
      } catch (err) {
        console.error("Firestore notif write error:", err);
      }
    }
  },

  subscribeDuplicatesSaved(onChange) {
    const fallback = Number(localStorage.getItem(STORAGE_KEYS.DUP_SAVED) || 4);
    if (!firestoreDb) {
      onChange(fallback);
      return;
    }

    firestoreDb
      .collection("fixit_meta")
      .doc("stats")
      .onSnapshot(
        (doc) => {
          if (doc.exists && typeof doc.data().duplicatesPrevented === "number") {
            onChange(doc.data().duplicatesPrevented);
          } else {
            firestoreDb.collection("fixit_meta").doc("stats").set({ duplicatesPrevented: 4 }).catch(() => {});
            onChange(4);
          }
        },
        () => onChange(fallback)
      );
  },

  async incrementDuplicatesSaved() {
    const next = Number(localStorage.getItem(STORAGE_KEYS.DUP_SAVED) || 4) + 1;
    localStorage.setItem(STORAGE_KEYS.DUP_SAVED, String(next));

    if (firestoreDb) {
      try {
        await firestoreDb
          .collection("fixit_meta")
          .doc("stats")
          .set({ duplicatesPrevented: firebase.firestore.FieldValue.increment(1) }, { merge: true });
      } catch (err) {
        console.error("Firestore stats update error:", err);
      }
    }
  },

  async resetDemoData() {
    this.setLocalTickets(structuredClone(INITIAL_TICKETS));
    this.setLocalNotifs(structuredClone(INITIAL_NOTIFICATIONS));
    localStorage.setItem(STORAGE_KEYS.DUP_SAVED, "4");

    if (firestoreDb) {
      try {
        const ticketSnap = await firestoreDb.collection("fixit_tickets").get();
        const notifSnap = await firestoreDb.collection("fixit_notifications").get();
        const batch = firestoreDb.batch();

        ticketSnap.forEach((doc) => batch.delete(doc.ref));
        notifSnap.forEach((doc) => batch.delete(doc.ref));

        INITIAL_TICKETS.forEach((t) => {
          batch.set(firestoreDb.collection("fixit_tickets").doc(t.id), t);
        });
        INITIAL_NOTIFICATIONS.forEach((n) => {
          batch.set(firestoreDb.collection("fixit_notifications").doc(n.id), n);
        });
        batch.set(firestoreDb.collection("fixit_meta").doc("stats"), { duplicatesPrevented: 4 });

        await batch.commit();
      } catch (err) {
        console.error("Firestore reset error:", err);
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