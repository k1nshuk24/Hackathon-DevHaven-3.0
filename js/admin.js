let adminState = {
  tickets: [],
  notifications: [],
  isAuthenticated: false
};

document.addEventListener("DOMContentLoaded", () => {
  adminState.isAuthenticated = localStorage.getItem(STORAGE_KEYS.ADMIN_AUTH) === "true";

  applySavedTheme();
  populateAdminFilters();
  bindAdminEvents();
  renderAdminAuthView();

  // Real-time cloud sync (Phone <-> Laptop)
  CloudDB.subscribeTickets((tickets) => {
    adminState.tickets = tickets;
    if (adminState.isAuthenticated) renderAdminAll();
  });

  CloudDB.subscribeNotifications((notifs) => {
    adminState.notifications = notifs;
  });
});

async function resetDemoData() {
  await CloudDB.resetDemoData();
  showToast("Demo data reset across all devices.");
}

function switchAdminTab(tabName) {
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });
  document.querySelectorAll(".tab-view").forEach((section) => {
    section.classList.toggle("active", section.id === `view-${tabName}`);
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderAdminAuthView() {
  const loginView = document.getElementById("adminLoginView");
  const workspace = document.getElementById("adminWorkspace");
  const logoutBtn = document.getElementById("adminLogoutBtn");

  if (adminState.isAuthenticated) {
    loginView.classList.add("hidden");
    workspace.classList.remove("hidden");
    logoutBtn.classList.remove("hidden");
    renderAdminAll();
  } else {
    loginView.classList.remove("hidden");
    workspace.classList.add("hidden");
    logoutBtn.classList.add("hidden");
  }
}

function handleAdminLogin(e) {
  e.preventDefault();
  const email = document.getElementById("adminEmail").value.trim().toLowerCase();
  const pass = document.getElementById("adminPassword").value.trim();
  const errorEl = document.getElementById("adminLoginError");

  if (!email.includes("@") || pass.length < 4) {
    errorEl.textContent = "Enter valid admin email and password (demo: warden.admin@college.ac.in / admin123).";
    errorEl.classList.remove("hidden");
    return;
  }

  errorEl.classList.add("hidden");
  adminState.isAuthenticated = true;
  localStorage.setItem(STORAGE_KEYS.ADMIN_AUTH, "true");
  renderAdminAuthView();
  showToast("Welcome to FixIt Admin Control Panel.");
}

function handleAdminLogout() {
  adminState.isAuthenticated = false;
  localStorage.setItem(STORAGE_KEYS.ADMIN_AUTH, "false");
  renderAdminAuthView();
  showToast("Signed out of Admin Panel.");
}

function populateAdminFilters() {
  const hostelFilter = document.getElementById("adminHostelFilter");
  const qrFilter = document.getElementById("qrHostelFilter");

  HOSTELS.forEach((h) => {
    const opt1 = document.createElement("option");
    opt1.value = h.id;
    opt1.textContent = h.name;
    hostelFilter.appendChild(opt1);

    const opt2 = document.createElement("option");
    opt2.value = h.id;
    opt2.textContent = h.name;
    qrFilter.appendChild(opt2);
  });
}

function updateAdminWingFilter() {
  const hostelId = document.getElementById("adminHostelFilter").value;
  const wingSelect = document.getElementById("adminWingFilter");
  const hostel = getHostelById(hostelId);

  wingSelect.innerHTML = `<option value="ALL">All Wings</option>`;

  if (hostel && hostel.hasWings) {
    hostel.wings.forEach((w) => {
      const opt = document.createElement("option");
      opt.value = w;
      opt.textContent = w;
      wingSelect.appendChild(opt);
    });
    wingSelect.classList.remove("hidden");
  } else {
    wingSelect.classList.add("hidden");
  }
}

function bindAdminEvents() {
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!adminState.isAuthenticated) {
        showToast("Please sign in as Admin first.");
        return;
      }
      switchAdminTab(btn.dataset.tab);
    });
  });

  document.getElementById("adminBrandLogo").addEventListener("click", (e) => {
    e.preventDefault();
    if (adminState.isAuthenticated) switchAdminTab("dashboard");
  });

  document.getElementById("themeToggleBtn").addEventListener("click", toggleTheme);
  document.getElementById("adminLoginForm").addEventListener("submit", handleAdminLogin);
  document.getElementById("adminLogoutBtn").addEventListener("click", handleAdminLogout);
  document.getElementById("resetDemoBtn").addEventListener("click", resetDemoData);

  const refreshBtn = document.getElementById("refreshAdminBtn");
  if (refreshBtn) {
    refreshBtn.addEventListener("click", () => {
      renderAdminAll();
      showToast(CloudDB.isLive() ? "Connected live to Firebase Cloud." : "Synced local storage.");
    });
  }

  document.getElementById("printQrBtn").addEventListener("click", () => window.print());

  document.getElementById("adminHostelFilter").addEventListener("change", () => {
    updateAdminWingFilter();
    renderAdminDashboard();
  });

  ["adminSearchInput", "adminWingFilter", "adminStatusFilter", "adminUrgencyFilter"].forEach((id) => {
    document.getElementById(id).addEventListener("input", renderAdminDashboard);
    document.getElementById(id).addEventListener("change", renderAdminDashboard);
  });

  document.getElementById("qrHostelFilter").addEventListener("change", renderQrStudio);
}

window.adminUpdateStatus = async function (ticketId, newStatus) {
  const ticket = adminState.tickets.find((t) => t.id === ticketId);
  if (!ticket) return;

  ticket.status = newStatus;
  if (newStatus !== "Fixed") {
    ticket.verifiedFixed = false;
  }

  await CloudDB.saveTicket(ticket);

  if (newStatus === "Fixed") {
    await CloudDB.saveNotification({
      id: `NT-${Date.now()}`,
      ticketId: ticket.id,
      targetEmail: ticket.reporterEmail,
      message: `Admin marked "${ticket.title}" (${formatLocationLabel(ticket.hostelId, ticket.wing)}) as Fixed. Please confirm or reopen!`,
      createdAt: new Date().toISOString(),
      read: false,
      actionable: true
    });
  } else if (newStatus === "Flagged (DAC)") {
    await CloudDB.saveNotification({
      id: `NT-${Date.now()}`,
      ticketId: ticket.id,
      targetEmail: ticket.reporterEmail,
      message: `⚠️ DISCIPLINARY NOTICE: Ticket ${ticket.id} ("${ticket.title}") has been flagged as a False Report and forwarded to the Disciplinary Action Committee (DAC).`,
      createdAt: new Date().toISOString(),
      read: false,
      actionable: false
    });
  }

  showToast(`Ticket ${ticket.id} status changed to ${newStatus}.`);
};

window.adminUpdateUrgency = async function (ticketId, newUrgency) {
  const ticket = adminState.tickets.find((t) => t.id === ticketId);
  if (!ticket) return;
  ticket.urgency = newUrgency;
  await CloudDB.saveTicket(ticket);
  showToast(`Ticket ${ticket.id} urgency set to ${newUrgency}.`);
};

window.adminUpdateStaff = async function (ticketId, newStaff) {
  const ticket = adminState.tickets.find((t) => t.id === ticketId);
  if (!ticket) return;
  ticket.assignedTo = newStaff;
  if (ticket.status === "Logged") ticket.status = "Assigned";
  await CloudDB.saveTicket(ticket);
  showToast(`Assigned ${ticket.id} to ${newStaff}.`);
};

window.adminFlagForDac = async function (ticketId) {
  const ticket = adminState.tickets.find((t) => t.id === ticketId);
  if (!ticket) return;
  await adminUpdateStatus(ticketId, "Flagged (DAC)");
  showToast(`Flagged ${ticket.reporterEmail} for Disciplinary Action Committee (DAC).`);
};

window.adminDeleteTicket = async function (ticketId) {
  await CloudDB.removeTicket(ticketId);
  showToast(`Deleted ticket ${ticketId}.`);
};

function renderAdminAll() {
  renderAdminDashboard();
  renderQrStudio();
}

function renderAdminDashboard() {
  const query = document.getElementById("adminSearchInput").value.trim().toLowerCase();
  const hostelFilter = document.getElementById("adminHostelFilter").value;
  const wingFilter = document.getElementById("adminWingFilter").value;
  const statusFilter = document.getElementById("adminStatusFilter").value;
  const urgencyFilter = document.getElementById("adminUrgencyFilter").value;

  const total = adminState.tickets.length;
  const open = adminState.tickets.filter((t) => t.status === "Logged" || t.status === "Assigned").length;
  const high = adminState.tickets.filter(
    (t) => t.urgency === "High" && t.status !== "Fixed" && t.status !== "Flagged (DAC)"
  ).length;
  const fixed = adminState.tickets.filter((t) => t.status === "Fixed").length;
  const dacCount = adminState.tickets.filter((t) => t.status === "Flagged (DAC)").length;

  document.getElementById("adminTotalTickets").textContent = total;
  document.getElementById("adminOpenTickets").textContent = open;
  document.getElementById("adminHighPriority").textContent = high;
  document.getElementById("adminFixedTickets").textContent = fixed;
  document.getElementById("adminDacCount").textContent = dacCount;

  const insights = AIHelper.generateAdminInsights(adminState.tickets);
  document.getElementById("aiInsightsList").innerHTML = insights
    .map((text) => `<li>${escapeHTML(text)}</li>`)
    .join("");

  const filtered = adminState.tickets
    .filter((t) => {
      const locLabel = formatLocationLabel(t.hostelId, t.wing, t.spot).toLowerCase();
      const matchQuery =
        !query ||
        t.id.toLowerCase().includes(query) ||
        t.title.toLowerCase().includes(query) ||
        t.reporterEmail.toLowerCase().includes(query) ||
        t.reporterName.toLowerCase().includes(query) ||
        locLabel.includes(query);

      return (
        matchQuery &&
        (hostelFilter === "ALL" || t.hostelId === hostelFilter) &&
        (wingFilter === "ALL" || t.wing === wingFilter) &&
        (statusFilter === "ALL" || t.status === statusFilter) &&
        (urgencyFilter === "ALL" || t.urgency === urgencyFilter)
      );
    })
    .sort((a, b) => {
      const urgDiff = URGENCY_WEIGHT[b.urgency] - URGENCY_WEIGHT[a.urgency];
      return urgDiff !== 0 ? urgDiff : b.upvotedBy.length - a.upvotedBy.length;
    });

  const container = document.getElementById("adminTicketList");
  if (filtered.length === 0) {
    container.innerHTML = `<p class="muted">No tickets match the selected filters.</p>`;
    return;
  }

  container.innerHTML = filtered
    .map((t) => {
      const isDac = t.status === "Flagged (DAC)";
      return `
        <div class="admin-row ${isDac ? "dac-flagged" : ""}">
          <div class="admin-row-info">
            <h4>${escapeHTML(t.id)} · ${escapeHTML(t.title)}</h4>
            <div class="muted">
              📍 ${escapeHTML(formatLocationLabel(t.hostelId, t.wing, t.spot))} · 👍 ${t.upvotedBy.length} verified votes
            </div>
            <div class="muted" style="margin-top:0.2rem;">
              🎓 <strong>${escapeHTML(t.reporterName)}</strong> (<code>${escapeHTML(t.reporterEmail)}</code>)
            </div>
            <div class="admin-row-tags">
              <span class="badge badge-${t.urgency.toLowerCase()}">${escapeHTML(t.urgency)}</span>
              <span class="badge badge-neutral">${escapeHTML(t.category)}</span>
              ${t.verifiedFixed ? '<span class="badge badge-fixed">✓ Student Verified</span>' : ""}
              ${isDac ? '<span class="badge badge-dac">⚠️ Flagged for DAC</span>' : ""}
            </div>
          </div>

          <div>
            <label class="muted" style="font-size:0.75rem;">Assigned Staff</label>
            <select class="select" onchange="adminUpdateStaff('${t.id}', this.value)">
              ${Object.values(STAFF_DIRECTORY)
                .map(
                  (staff) =>
                    `<option value="${escapeHTML(staff)}" ${t.assignedTo === staff ? "selected" : ""}>${escapeHTML(staff)}</option>`
                )
                .join("")}
            </select>
          </div>

          <div>
            <label class="muted" style="font-size:0.75rem;">Priority</label>
            <select class="select" onchange="adminUpdateUrgency('${t.id}', this.value)">
              <option value="High" ${t.urgency === "High" ? "selected" : ""}>High</option>
              <option value="Medium" ${t.urgency === "Medium" ? "selected" : ""}>Medium</option>
              <option value="Low" ${t.urgency === "Low" ? "selected" : ""}>Low</option>
            </select>
          </div>

          <div>
            <label class="muted" style="font-size:0.75rem;">Status</label>
            <select class="select" onchange="adminUpdateStatus('${t.id}', this.value)">
              <option value="Logged" ${t.status === "Logged" ? "selected" : ""}>Logged</option>
              <option value="Assigned" ${t.status === "Assigned" ? "selected" : ""}>Assigned</option>
              <option value="Fixed" ${t.status === "Fixed" ? "selected" : ""}>Fixed</option>
              <option value="Flagged (DAC)" ${t.status === "Flagged (DAC)" ? "selected" : ""}>Flagged (DAC)</option>
            </select>
          </div>

          <div class="admin-row-actions">
            ${
              !isDac
                ? `<button class="btn btn-warning btn-sm" onclick="adminFlagForDac('${t.id}')" title="Report false complaint to DAC">⚠️ Flag DAC</button>`
                : ""
            }
            <button class="btn btn-danger btn-sm" onclick="adminDeleteTicket('${t.id}')">Delete</button>
          </div>
        </div>
      `;
    })
    .join("");
}

function renderQrStudio() {
  const filter = document.getElementById("qrHostelFilter").value;
  const spots = getAllQrSpots().filter((s) => filter === "ALL" || s.hostelId === filter);

  const baseDir = window.location.href.substring(0, window.location.href.lastIndexOf("/") + 1);
  const grid = document.getElementById("qrGrid");

  grid.innerHTML = spots
    .map((s) => {
      const openCount = adminState.tickets.filter(
        (t) =>
          t.hostelId === s.hostelId &&
          t.wing === s.wing &&
          t.status !== "Fixed" &&
          t.status !== "Flagged (DAC)"
      ).length;

      const queryStr = s.wing
        ? `?hostel=${encodeURIComponent(s.hostelId)}&wing=${encodeURIComponent(s.wing)}`
        : `?hostel=${encodeURIComponent(s.hostelId)}`;

      const fullUrl = `${baseDir}index.html${queryStr}`;
      const realQrImg = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(fullUrl)}`;

      return `
        <div class="card qr-card">
          <span class="pill pill-accent">FixIt Board · Scan to Report</span>
          <img src="${realQrImg}" alt="QR Code for ${escapeHTML(s.label)}" class="qr-graphic" />
          <h4>${escapeHTML(s.label)}</h4>
          <span class="qr-code-id">index.html${escapeHTML(queryStr)}</span>
          <small class="muted">${openCount} active issue${openCount === 1 ? "" : "s"}</small>
          <div class="qr-card-actions">
            <a href="index.html${escapeHTML(queryStr)}" target="_blank" class="btn btn-primary btn-sm">Open Link ↗</a>
            <button class="btn btn-secondary btn-sm" onclick="copyStudentQrUrl('${escapeHTML(queryStr)}')">Copy URL</button>
          </div>
        </div>
      `;
    })
    .join("");
}

window.copyStudentQrUrl = function (queryStr) {
  const baseDir = window.location.href.substring(0, window.location.href.lastIndexOf("/") + 1);
  const fullUrl = `${baseDir}index.html${queryStr}`;
  if (navigator.clipboard) {
    navigator.clipboard.writeText(fullUrl);
  }
  showToast(`Copied Student QR link: index.html${queryStr}`);
};