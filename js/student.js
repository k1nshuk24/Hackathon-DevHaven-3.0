let studentState = {
  tickets: [],
  notifications: [],
  duplicatesPrevented: 4,
  currentUser: null,
  uploadedPhotoData: "",
  uploadedPhotoName: "",
  pendingAction: null
};

function getTicketVotes(ticket) {
  return Array.isArray(ticket && ticket.upvotedBy) ? ticket.upvotedBy : [];
}

document.addEventListener("DOMContentLoaded", () => {
  try {
    const savedUser = localStorage.getItem(STORAGE_KEYS.STUDENT_USER);
    studentState.currentUser = savedUser ? JSON.parse(savedUser) : null;
  } catch (e) {
    studentState.currentUser = null;
  }

  applySavedTheme();
  populateHostelDropdowns();
  bindStudentEvents();
  renderAuthUI();
  checkUrlForQrParams();

  if (!CloudDB.isLive()) {
    showToast("⚠️ Cloud sync offline: Check Firebase script tags in index.html & keys in js/data.js.");
  }

  CloudDB.subscribeTickets((tickets) => {
    studentState.tickets = Array.isArray(tickets) ? tickets : [];
    renderHeroStats();
    renderTicketFeed();
    updateDuplicateSuggestions();
  });

  CloudDB.subscribeNotifications((notifs) => {
    studentState.notifications = Array.isArray(notifs) ? notifs : [];
    updateNotificationBadge();
  });

  CloudDB.subscribeDuplicatesSaved((count) => {
    studentState.duplicatesPrevented = Number(count) || 0;
    renderHeroStats();
  });
});

function getNextTicketId() {
  const maxNum = studentState.tickets.reduce((max, t) => {
    const num = Number(String((t && t.id) || "").replace("FX-", "")) || 1000;
    return Math.max(max, num);
  }, 1000);
  return `FX-${maxNum + 1}`;
}

function switchTab(tabName) {
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });
  document.querySelectorAll(".tab-view").forEach((section) => {
    section.classList.toggle("active", section.id === `view-${tabName}`);
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openModal(id) {
  document.getElementById(id).classList.remove("hidden");
}

function closeModal(id) {
  document.getElementById(id).classList.add("hidden");
}

function requireStudentLogin(onSuccessCallback = null) {
  if (studentState.currentUser && studentState.currentUser.email) {
    if (onSuccessCallback) onSuccessCallback();
    return true;
  }
  studentState.pendingAction = onSuccessCallback;
  document.getElementById("loginErrorMsg").classList.add("hidden");
  openModal("loginModal");
  document.getElementById("collegeEmailInput").focus();
  return false;
}

function handleStudentLogin(e) {
  e.preventDefault();
  const input = document.getElementById("collegeEmailInput");
  const errorEl = document.getElementById("loginErrorMsg");
  const email = input.value.trim().toLowerCase();

  if (!isValidCollegeEmail(email)) {
    errorEl.textContent = "Please enter a valid college email ID (e.g., name@college.ac.in or name@university.edu).";
    errorEl.classList.remove("hidden");
    return;
  }

  const name = extractNameFromCollegeEmail(email);
  studentState.currentUser = { email, name };
  localStorage.setItem(STORAGE_KEYS.STUDENT_USER, JSON.stringify(studentState.currentUser));

  closeModal("loginModal");
  document.getElementById("studentLoginForm").reset();
  document.getElementById("emailNamePreview").classList.add("hidden");
  renderAuthUI();
  renderTicketFeed();
  updateNotificationBadge();
  showToast(`Signed in as ${name} (${email})`);

  if (typeof studentState.pendingAction === "function") {
    const action = studentState.pendingAction;
    studentState.pendingAction = null;
    action();
  }
}

function handleStudentLogout() {
  studentState.currentUser = null;
  localStorage.removeItem(STORAGE_KEYS.STUDENT_USER);
  renderAuthUI();
  renderTicketFeed();
  updateNotificationBadge();
  showToast("Signed out of college account.");
}

function populateHostelDropdowns() {
  const filterHostel = document.getElementById("filterHostel");
  const reportHostel = document.getElementById("reportHostel");

  HOSTELS.forEach((h) => {
    const opt1 = document.createElement("option");
    opt1.value = h.id;
    opt1.textContent = h.name;
    filterHostel.appendChild(opt1);

    const opt2 = document.createElement("option");
    opt2.value = h.id;
    opt2.textContent = h.name;
    reportHostel.appendChild(opt2);
  });
}

function updateConditionalWingDropdown(preselectedWing = "") {
  const hostelId = document.getElementById("reportHostel").value;
  const wingWrap = document.getElementById("wingSelectWrap");
  const wingSelect = document.getElementById("reportWing");

  const hostel = getHostelById(hostelId);
  wingSelect.innerHTML = `<option value="">-- Select Wing --</option>`;

  if (hostel && hostel.hasWings) {
    hostel.wings.forEach((w) => {
      const opt = document.createElement("option");
      opt.value = w;
      opt.textContent = w;
      wingSelect.appendChild(opt);
    });
    wingWrap.classList.remove("hidden");
    wingSelect.required = true;
    if (preselectedWing && hostel.wings.includes(preselectedWing)) {
      wingSelect.value = preselectedWing;
    }
  } else {
    wingWrap.classList.add("hidden");
    wingSelect.required = false;
    wingSelect.value = "";
  }

  updateDuplicateSuggestions();
}

function checkUrlForQrParams() {
  const params = new URLSearchParams(window.location.search);
  const hostelId = params.get("hostel");
  const wing = params.get("wing") || "";
  if (hostelId && getHostelById(hostelId.toUpperCase())) {
    applyQrSelection(hostelId.toUpperCase(), wing);
  }
}

function applyQrSelection(hostelId, wing = "") {
  const hostel = getHostelById(hostelId);
  if (!hostel) return;

  switchTab("report");
  document.getElementById("reportHostel").value = hostel.id;
  updateConditionalWingDropdown(wing);

  document.getElementById("qrDetectedText").textContent = formatLocationLabel(hostel.id, wing);
  document.getElementById("qrDetectedBanner").classList.remove("hidden");

  closeModal("scanModal");
  showToast(`QR scanned! Location set to ${formatLocationLabel(hostel.id, wing)}`);
}

function bindStudentEvents() {
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  document.querySelectorAll("[data-jump-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.jumpTab));
  });

  document.getElementById("brandLogo").addEventListener("click", (e) => {
    e.preventDefault();
    switchTab("board");
  });

  document.getElementById("themeToggleBtn").addEventListener("click", toggleTheme);

  document.getElementById("studentAuthBtn").addEventListener("click", () => {
    if (studentState.currentUser) {
      showToast(`Signed in as ${studentState.currentUser.email}`);
    } else {
      requireStudentLogin();
    }
  });
  document.getElementById("gateLoginBtn").addEventListener("click", () => requireStudentLogin());
  document.getElementById("logoutStudentBtn").addEventListener("click", handleStudentLogout);
  document.getElementById("studentLoginForm").addEventListener("submit", handleStudentLogin);

  document.getElementById("collegeEmailInput").addEventListener("input", (e) => {
    const val = e.target.value.trim();
    const preview = document.getElementById("emailNamePreview");
    document.getElementById("loginErrorMsg").classList.add("hidden");
    if (isValidCollegeEmail(val)) {
      const derived = extractNameFromCollegeEmail(val);
      preview.innerHTML = `Detected Reporter Name: <strong>${escapeHTML(derived)}</strong>`;
      preview.classList.remove("hidden");
    } else {
      preview.classList.add("hidden");
    }
  });

  ["quickScanBtn", "heroScanBtn", "reportScanBtn"].forEach((id) => {
    document.getElementById(id).addEventListener("click", () => {
      renderScanModalList();
      openModal("scanModal");
    });
  });

  document.getElementById("clearQrBtn").addEventListener("click", () => {
    document.getElementById("qrDetectedBanner").classList.add("hidden");
    document.getElementById("reportHostel").value = "";
    updateConditionalWingDropdown();
  });

  ["searchInput", "filterHostel", "filterStatus", "filterCategory", "sortBy"].forEach((id) => {
    document.getElementById(id).addEventListener("input", renderTicketFeed);
    document.getElementById(id).addEventListener("change", renderTicketFeed);
  });

  document.getElementById("reportHostel").addEventListener("change", () => updateConditionalWingDropdown());
  document.getElementById("reportWing").addEventListener("change", updateDuplicateSuggestions);

  ["reportTitle", "reportDescription"].forEach((id) => {
    document.getElementById(id).addEventListener("input", () => {
      updateAiPreview();
      updateDuplicateSuggestions();
    });
  });

  document.getElementById("reportCategory").addEventListener("change", updateAiPreview);
  document.getElementById("reportUrgency").addEventListener("change", updateAiPreview);

  document.getElementById("reportPhoto").addEventListener("change", handlePhotoUpload);
  document.getElementById("removePhotoBtn").addEventListener("click", clearUploadedPhoto);
  document.getElementById("reportForm").addEventListener("submit", handleReportSubmit);

  document.getElementById("notifBtn").addEventListener("click", () => {
    renderNotifications();
    openModal("notifModal");
  });

  document.getElementById("markAllReadBtn").addEventListener("click", async () => {
    for (const n of getUserNotifications()) {
      if (!n.read) {
        n.read = true;
        await CloudDB.saveNotification(n);
      }
    }
    renderNotifications();
    updateNotificationBadge();
  });

  document.getElementById("closeLoginModal").addEventListener("click", () => closeModal("loginModal"));
  document.getElementById("closeTicketModal").addEventListener("click", () => closeModal("ticketModal"));
  document.getElementById("closeScanModal").addEventListener("click", () => closeModal("scanModal"));
  document.getElementById("closeNotifModal").addEventListener("click", () => closeModal("notifModal"));

  document.querySelectorAll(".modal-overlay").forEach((overlay) => {
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) overlay.classList.add("hidden");
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      document.querySelectorAll(".modal-overlay").forEach((m) => m.classList.add("hidden"));
    }
  });
}

function handlePhotoUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  studentState.uploadedPhotoName = file.name;

  const reader = new FileReader();
  reader.onload = (event) => {
    const rawDataUrl = event.target.result;

    if (file.type === "image/svg+xml") {
      applyUploadedPhoto(rawDataUrl);
      return;
    }

    const img = new Image();
    img.onload = () => {
      const maxWidth = 640;
      const scale = Math.min(1, maxWidth / img.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const compressed = canvas.toDataURL("image/jpeg", 0.65);
      applyUploadedPhoto(compressed);
    };
    img.onerror = () => applyUploadedPhoto(rawDataUrl);
    img.src = rawDataUrl;
  };
  reader.readAsDataURL(file);
}

function applyUploadedPhoto(dataUrl) {
  studentState.uploadedPhotoData = dataUrl;
  document.getElementById("photoPreviewImg").src = dataUrl;
  document.getElementById("photoPreviewWrap").classList.remove("hidden");
  updateAiPreview();
}

function clearUploadedPhoto() {
  studentState.uploadedPhotoData = "";
  studentState.uploadedPhotoName = "";
  document.getElementById("reportPhoto").value = "";
  document.getElementById("photoPreviewWrap").classList.add("hidden");
  updateAiPreview();
}

function updateAiPreview() {
  const title = document.getElementById("reportTitle").value;
  const desc = document.getElementById("reportDescription").value;
  const catOverride = document.getElementById("reportCategory").value;
  const urgOverride = document.getElementById("reportUrgency").value;

  const ai = AIHelper.analyzeIssue(title, desc, studentState.uploadedPhotoName);

  const isManualCat = catOverride !== "AUTO";
  const isManualUrg = urgOverride !== "AUTO";

  const finalCategory = isManualCat ? catOverride : ai.category;
  const finalUrgency = isManualUrg ? urgOverride : ai.urgency;
  const finalStaff = finalCategory ? STAFF_DIRECTORY[finalCategory] || "Hostel Facilities Team" : null;

  const catBadge = document.getElementById("aiCategoryBadge");
  const urgBadge = document.getElementById("aiUrgencyBadge");
  const staffBadge = document.getElementById("aiStaffBadge");
  const reasonText = document.getElementById("aiReasonText");

  if (finalCategory) {
    catBadge.textContent = isManualCat ? `${finalCategory} (Manual)` : `${finalCategory} (AI)`;
    catBadge.className = "badge badge-assigned";
  } else {
    catBadge.textContent = "Waiting for input...";
    catBadge.className = "badge badge-neutral";
  }

  if (finalUrgency) {
    urgBadge.textContent = isManualUrg ? `${finalUrgency} (Manual)` : `${finalUrgency} (AI)`;
    urgBadge.className = `badge badge-${finalUrgency.toLowerCase()}`;
  } else {
    urgBadge.textContent = "Waiting for input...";
    urgBadge.className = "badge badge-neutral";
  }

  if (finalStaff) {
    staffBadge.textContent = finalStaff;
    staffBadge.className = "badge badge-assigned";
  } else {
    staffBadge.textContent = "Auto-routing ready";
    staffBadge.className = "badge badge-neutral";
  }

  if (isManualCat || isManualUrg) {
    const manualParts = [];
    if (isManualCat) manualParts.push(`Category set manually to "${finalCategory}" (routed to ${finalStaff})`);
    if (isManualUrg) manualParts.push(`Urgency set manually to "${finalUrgency}"`);
    reasonText.textContent = `${manualParts.join(" · ")}.`;
  } else {
    reasonText.textContent = ai.reason;
  }
}

function updateDuplicateSuggestions() {
  const hostelId = document.getElementById("reportHostel").value;
  const wing = document.getElementById("reportWing").value;
  const title = document.getElementById("reportTitle").value;
  const desc = document.getElementById("reportDescription").value;

  const box = document.getElementById("duplicateAlertBox");
  const list = document.getElementById("duplicateList");

  const matches = AIHelper.findDuplicates(studentState.tickets, hostelId, wing, title, desc);
  if (matches.length === 0) {
    box.classList.add("hidden");
    list.innerHTML = "";
    return;
  }

  box.classList.remove("hidden");
  list.innerHTML = matches
    .map(
      (t) => `
      <div class="duplicate-item">
        <div>
          <strong>${escapeHTML(t.title)}</strong>
          <div class="muted">${escapeHTML(formatLocationLabel(t.hostelId, t.wing, t.spot))} · ${getTicketVotes(t).length} students</div>
        </div>
        <button type="button" class="btn btn-primary btn-sm" onclick="upvoteInsteadOfDuplicate('${t.id}')">
          👍 I see this too
        </button>
      </div>
    `
    )
    .join("");
}

window.upvoteInsteadOfDuplicate = function (ticketId) {
  requireStudentLogin(async () => {
    await toggleUpvote(ticketId, true);
    await CloudDB.incrementDuplicatesSaved();
    switchTab("board");
    showToast("Duplicate prevented! Your verified vote was added.");
  });
};

async function handleReportSubmit(e) {
  e.preventDefault();
  if (!requireStudentLogin()) return;

  const hostelId = document.getElementById("reportHostel").value;
  const hostel = getHostelById(hostelId);
  const wing = hostel && hostel.hasWings ? document.getElementById("reportWing").value : "";
  const spot = document.getElementById("reportSpot").value.trim();
  const title = document.getElementById("reportTitle").value.trim();
  const description = document.getElementById("reportDescription").value.trim();
  const catOverride = document.getElementById("reportCategory").value;
  const urgOverride = document.getElementById("reportUrgency").value;
  const dacAccepted = document.getElementById("dacConfirmCheck").checked;

  if (!hostelId) {
    showToast("Please select a hostel.");
    return;
  }
  if (hostel && hostel.hasWings && !wing) {
    showToast(`Please select a Wing for ${hostel.name}.`);
    return;
  }
  if (!spot || !title || !description) {
    showToast("Please fill in Floor/Area, Issue Title, and Description.");
    return;
  }
  if (!dacAccepted) {
    showToast("You must confirm the Disciplinary Action Committee (DAC) truthfulness policy.");
    return;
  }

  const ai = AIHelper.analyzeIssue(title, description, studentState.uploadedPhotoName);
  const finalCategory = catOverride === "AUTO" ? ai.category || "Furniture" : catOverride;
  const finalUrgency = urgOverride === "AUTO" ? ai.urgency || "Medium" : urgOverride;
  const assignedTo = STAFF_DIRECTORY[finalCategory] || "Hostel Facilities Team";

  const alreadyReportedSame = studentState.tickets.find(
    (t) =>
      t.reporterEmail === studentState.currentUser.email &&
      t.hostelId === hostelId &&
      (t.wing || "") === wing &&
      t.category === finalCategory &&
      t.status !== "Fixed" &&
      t.status !== "Flagged (DAC)"
  );

  if (alreadyReportedSame) {
    showToast(
      `You already have an open ${finalCategory} report (${alreadyReportedSame.id}) in this location.`
    );
    return;
  }

  const submitBtn = e.target.querySelector('button[type="submit"]');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "Submitting...";
  }

  try {
    const newTicket = {
      id: getNextTicketId(),
      hostelId,
      wing,
      spot,
      title,
      description,
      category: finalCategory,
      urgency: finalUrgency,
      status: "Logged",
      upvotedBy: [studentState.currentUser.email],
      assignedTo,
      reporterName: studentState.currentUser.name,
      reporterEmail: studentState.currentUser.email,
      photo: studentState.uploadedPhotoData || getDefaultAssetForCategory(finalCategory),
      createdAt: new Date().toISOString(),
      verifiedFixed: false,
      reopenedCount: 0
    };

    // Update memory immediately so UI renders even if localStorage is full
    studentState.tickets = [newTicket, ...studentState.tickets.filter((t) => t.id !== newTicket.id)];

    await CloudDB.saveTicket(newTicket);

    renderHeroStats();
    renderTicketFeed();

    document.getElementById("reportForm").reset();
    document.getElementById("qrDetectedBanner").classList.add("hidden");
    updateConditionalWingDropdown();
    clearUploadedPhoto();
    updateAiPreview();

    switchTab("board");
    showToast(`Ticket ${newTicket.id} submitted by ${studentState.currentUser.name} → ${assignedTo}`);
  } catch (err) {
    console.error("Report submit error:", err);
    showToast(`Submit error: ${err && err.message ? err.message : "Unknown error"}`);
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = "Submit Verified Ticket";
    }
  }
}

window.toggleUpvote = function (ticketId, forceUpvote = false) {
  requireStudentLogin(async () => {
    const ticket = studentState.tickets.find((t) => t.id === ticketId);
    if (!ticket) return;

    ticket.upvotedBy = getTicketVotes(ticket);
    const email = studentState.currentUser.email;
    const hasVoted = ticket.upvotedBy.includes(email);

    if (hasVoted && !forceUpvote) {
      if (ticket.reporterEmail === email) {
        showToast("As the reporter, your vote stays attached to this issue.");
        return;
      }
      ticket.upvotedBy = ticket.upvotedBy.filter((e) => e !== email);
    } else if (!hasVoted) {
      ticket.upvotedBy.push(email);
      showToast(`Verified vote added (+1) for "${ticket.title}"`);
    }

    await CloudDB.saveTicket(ticket);
    renderTicketFeed();
  });
};

window.confirmTicketFix = function (ticketId) {
  requireStudentLogin(async () => {
    const ticket = studentState.tickets.find((t) => t.id === ticketId);
    if (!ticket) return;
    ticket.verifiedFixed = true;
    await CloudDB.saveTicket(ticket);

    for (const n of studentState.notifications) {
      if (n.ticketId === ticketId) {
        n.read = true;
        n.actionable = false;
        await CloudDB.saveNotification(n);
      }
    }

    renderTicketFeed();
    renderNotifications();
    closeModal("ticketModal");
    showToast(`Confirmed "${ticket.title}" is fixed!`);
  });
};

window.reopenTicket = function (ticketId) {
  requireStudentLogin(async () => {
    const ticket = studentState.tickets.find((t) => t.id === ticketId);
    if (!ticket) return;
    ticket.status = "Assigned";
    ticket.urgency = "High";
    ticket.verifiedFixed = false;
    ticket.reopenedCount = (ticket.reopenedCount || 0) + 1;

    await CloudDB.saveTicket(ticket);
    await CloudDB.saveNotification({
      id: `NT-${Date.now()}`,
      ticketId: ticket.id,
      targetEmail: ticket.reporterEmail,
      message: `Issue "${ticket.title}" was reopened by ${studentState.currentUser.name} and escalated to HIGH priority.`,
      createdAt: new Date().toISOString(),
      read: false,
      actionable: false
    });

    renderTicketFeed();
    renderNotifications();
    closeModal("ticketModal");
    showToast(`Reopened "${ticket.title}" and escalated to High Priority.`);
  });
};

function renderAuthUI() {
  const authBtn = document.getElementById("studentAuthBtn");
  const userBar = document.getElementById("studentUserBar");
  const gate = document.getElementById("reportAuthGate");
  const workspace = document.getElementById("reportWorkspace");

  if (studentState.currentUser) {
    authBtn.textContent = `👤 ${studentState.currentUser.name}`;
    document.getElementById("loggedInName").textContent = studentState.currentUser.name;
    document.getElementById("loggedInEmail").textContent = `(${studentState.currentUser.email})`;
    document.getElementById("lockedReporterDisplay").textContent =
      `${studentState.currentUser.name} — ${studentState.currentUser.email}`;

    userBar.classList.remove("hidden");
    gate.classList.add("hidden");
    workspace.classList.remove("hidden");
  } else {
    authBtn.textContent = "🔐 College Login";
    userBar.classList.add("hidden");
    gate.classList.remove("hidden");
    workspace.classList.add("hidden");
  }
}

function renderHeroStats() {
  const valid = studentState.tickets.filter((t) => t.status !== "Flagged (DAC)");
  const openCount = valid.filter((t) => t.status !== "Fixed").length;
  const fixedCount = valid.filter((t) => t.status === "Fixed").length;

  document.getElementById("heroOpenCount").textContent = openCount;
  document.getElementById("heroFixedCount").textContent = fixedCount;
  document.getElementById("heroDupSaved").textContent = studentState.duplicatesPrevented;
}

function renderTicketFeed() {
  const query = document.getElementById("searchInput").value.trim().toLowerCase();
  const hostel = document.getElementById("filterHostel").value;
  const status = document.getElementById("filterStatus").value;
  const category = document.getElementById("filterCategory").value;
  const sortBy = document.getElementById("sortBy").value;

  let filtered = studentState.tickets.filter((t) => {
    if (!t || !t.id) return false;
    if (
      t.status === "Flagged (DAC)" &&
      (!studentState.currentUser || t.reporterEmail !== studentState.currentUser.email)
    ) {
      return false;
    }

    const locText = formatLocationLabel(t.hostelId, t.wing, t.spot).toLowerCase();
    const matchQuery =
      !query ||
      (t.title || "").toLowerCase().includes(query) ||
      (t.description || "").toLowerCase().includes(query) ||
      (t.category || "").toLowerCase().includes(query) ||
      (t.reporterName || "").toLowerCase().includes(query) ||
      locText.includes(query);

    return (
      matchQuery &&
      (hostel === "ALL" || t.hostelId === hostel) &&
      (status === "ALL" || t.status === status) &&
      (category === "ALL" || t.category === category)
    );
  });

  filtered.sort((a, b) => {
    const aVotes = getTicketVotes(a).length;
    const bVotes = getTicketVotes(b).length;
    if (sortBy === "upvotes") return bVotes - aVotes;
    if (sortBy === "newest") return new Date(b.createdAt) - new Date(a.createdAt);
    const openDiff = (a.status === "Fixed" ? 1 : 0) - (b.status === "Fixed" ? 1 : 0);
    if (openDiff !== 0) return openDiff;
    const urgDiff = (URGENCY_WEIGHT[b.urgency] || 1) - (URGENCY_WEIGHT[a.urgency] || 1);
    if (urgDiff !== 0) return urgDiff;
    return bVotes - aVotes;
  });

  const feed = document.getElementById("ticketFeed");
  const empty = document.getElementById("emptyFeedState");

  if (filtered.length === 0) {
    feed.innerHTML = "";
    empty.classList.remove("hidden");
    return;
  }

  empty.classList.add("hidden");
  const currentEmail = studentState.currentUser ? studentState.currentUser.email : null;

  feed.innerHTML = filtered
    .map((t) => {
      const votes = getTicketVotes(t);
      const isUpvoted = currentEmail ? votes.includes(currentEmail) : false;
      const isDac = t.status === "Flagged (DAC)";
      const urgency = t.urgency || "Medium";
      const statusText = t.status || "Logged";
      const stepLogged = !isDac;
      const stepAssigned = !isDac && (statusText === "Assigned" || statusText === "Fixed");
      const stepFixed = !isDac && statusText === "Fixed";
      const statusBadgeClass = isDac ? "badge-dac" : `badge-${statusText.toLowerCase()}`;

      return `
        <article class="card ticket-card">
          <div class="ticket-media">
            <img src="${escapeHTML(t.photo || getDefaultAssetForCategory(t.category))}" alt="${escapeHTML(t.title)}" />
            <div class="ticket-media-badges">
              <span class="badge badge-${urgency.toLowerCase()}">${escapeHTML(urgency)} Priority</span>
              <span class="badge ${statusBadgeClass}">
                ${t.verifiedFixed ? "✓ Verified Fixed" : escapeHTML(statusText)}
              </span>
            </div>
          </div>

          <div class="ticket-body">
            <div class="ticket-meta">
              <span>📍 ${escapeHTML(formatLocationLabel(t.hostelId, t.wing, t.spot))}</span>
              <span>${formatTimeAgo(t.createdAt)}</span>
            </div>

            <h3 class="ticket-title" onclick="openTicketDetail('${t.id}')">${escapeHTML(t.title)}</h3>
            <p class="ticket-desc">${escapeHTML(t.description)}</p>

            <div class="ticket-meta">
              <span class="badge badge-neutral">${escapeHTML(t.category)}</span>
              <span>🎓 ${escapeHTML(t.reporterName || "Student")}</span>
            </div>

            <div class="status-pipeline" aria-label="Ticket progress">
              <span class="step-node ${stepLogged ? "done" : ""}">1. Logged</span>
              <span class="step-node ${stepAssigned ? "done" : ""}">2. Assigned</span>
              <span class="step-node ${stepFixed ? "done" : ""}">3. Fixed</span>
            </div>

            <div class="ticket-footer">
              ${
                isDac
                  ? `<span class="text-danger" style="font-size:0.8rem; font-weight:700;">⚠️ Flagged for DAC Review</span>`
                  : `<button class="upvote-btn ${isUpvoted ? "upvoted" : ""}" onclick="toggleUpvote('${t.id}')">
                      👍 I see this too · <span>${votes.length}</span>
                    </button>`
              }

              ${
                statusText === "Fixed" && !t.verifiedFixed
                  ? `
                    <div class="header-actions">
                      <button class="btn btn-primary btn-sm" onclick="confirmTicketFix('${t.id}')">✓ Confirm</button>
                      <button class="btn btn-danger btn-sm" onclick="reopenTicket('${t.id}')">↺ Reopen</button>
                    </div>
                  `
                  : `<button class="btn btn-ghost btn-sm" onclick="openTicketDetail('${t.id}')">Details →</button>`
              }
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

window.openTicketDetail = function (ticketId) {
  const t = studentState.tickets.find((item) => item.id === ticketId);
  if (!t) return;

  const votes = getTicketVotes(t);
  const isDac = t.status === "Flagged (DAC)";
  const urgency = t.urgency || "Medium";
  const statusText = t.status || "Logged";
  const body = document.getElementById("ticketModalBody");

  body.innerHTML = `
    <img src="${escapeHTML(t.photo || getDefaultAssetForCategory(t.category))}" alt="${escapeHTML(t.title)}" class="detail-img" />
    <div class="admin-row-tags" style="margin-bottom: 0.7rem;">
      <span class="badge badge-neutral">${escapeHTML(t.id)}</span>
      <span class="badge badge-${urgency.toLowerCase()}">${escapeHTML(urgency)} Priority</span>
      <span class="badge ${isDac ? "badge-dac" : `badge-${statusText.toLowerCase()}`}">
        ${t.verifiedFixed ? "✓ Verified Fixed" : escapeHTML(statusText)}
      </span>
      <span class="badge badge-neutral">${escapeHTML(t.category)}</span>
    </div>
    <h3>${escapeHTML(t.title)}</h3>
    <p class="muted" style="margin-top: 0.45rem;">${escapeHTML(t.description)}</p>

    <div class="detail-grid">
      <div class="detail-cell">
        <span>Hostel & Wing</span>
        <strong>${escapeHTML(formatLocationLabel(t.hostelId, t.wing, t.spot))}</strong>
      </div>
      <div class="detail-cell">
        <span>Assigned Maintenance</span>
        <strong>${escapeHTML(t.assignedTo)}</strong>
      </div>
      <div class="detail-cell">
        <span>Verified Reporter</span>
        <strong>${escapeHTML(t.reporterName)}</strong>
        <small class="muted">${escapeHTML(t.reporterEmail)}</small>
      </div>
      <div class="detail-cell">
        <span>Verified Student Votes</span>
        <strong>${votes.length} student${votes.length === 1 ? "" : "s"}</strong>
      </div>
    </div>

    <div class="header-actions">
      ${
        !isDac
          ? `<button class="btn btn-primary" onclick="toggleUpvote('${t.id}'); openTicketDetail('${t.id}')">
              👍 I see this too (${votes.length})
            </button>`
          : ""
      }
      ${
        statusText === "Fixed" && !t.verifiedFixed
          ? `
            <button class="btn btn-secondary" onclick="confirmTicketFix('${t.id}')">✓ Confirm Fix</button>
            <button class="btn btn-danger" onclick="reopenTicket('${t.id}')">↺ Reopen</button>
          `
          : ""
      }
    </div>
  `;
  openModal("ticketModal");
};

function renderScanModalList() {
  const list = document.getElementById("scanLocationList");
  const spots = getAllQrSpots();
  list.innerHTML = spots
    .map(
      (s) => `
      <div class="scan-item">
        <div>
          <strong>${escapeHTML(s.label)}</strong>
          <div class="muted">QR Code: ${escapeHTML(s.code)}</div>
        </div>
        <button class="btn btn-primary btn-sm" onclick="simulateQrSpot('${s.hostelId}', '${escapeHTML(s.wing)}')">
          Scan
        </button>
      </div>
    `
    )
    .join("");
}

window.simulateQrSpot = function (hostelId, wing) {
  applyQrSelection(hostelId, wing);
};

function getUserNotifications() {
  if (!studentState.currentUser) return studentState.notifications;
  return studentState.notifications.filter(
    (n) => !n.targetEmail || n.targetEmail === studentState.currentUser.email
  );
}

function updateNotificationBadge() {
  const unread = getUserNotifications().filter((n) => !n.read).length;
  const badge = document.getElementById("notifBadge");
  badge.textContent = unread;
  badge.classList.toggle("zero", unread === 0);
}

function renderNotifications() {
  const container = document.getElementById("notifList");
  const list = getUserNotifications();

  if (list.length === 0) {
    container.innerHTML = `<p class="muted">No notifications yet.</p>`;
    return;
  }

  container.innerHTML = list
    .map((n) => {
      const linked = studentState.tickets.find((t) => t.id === n.ticketId);
      const showVerify =
        n.actionable && linked && linked.status === "Fixed" && !linked.verifiedFixed;

      return `
        <div class="notif-item ${n.read ? "" : "unread"}">
          <div>
            <p>${escapeHTML(n.message)}</p>
            <small class="muted">${formatTimeAgo(n.createdAt)}</small>
          </div>
          ${
            showVerify
              ? `
                <div class="notif-actions">
                  <button class="btn btn-primary btn-sm" onclick="confirmTicketFix('${n.ticketId}')">✓ Confirm Fix</button>
                  <button class="btn btn-danger btn-sm" onclick="reopenTicket('${n.ticketId}')">↺ Reopen</button>
                </div>
              `
              : ""
          }
        </div>
      `;
    })
    .join("");
}