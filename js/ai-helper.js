const AIHelper = {
  CATEGORY_KEYWORDS: {
    Plumbing: [
      "tap", "leak", "leaking", "water", "pipe", "flush", "sink", "washroom",
      "drain", "clog", "flood", "flooding", "shower", "geyser", "cooler", "basin"
    ],
    Electrical: [
      "wire", "spark", "shock", "light", "tube", "bulb", "flicker", "flickering",
      "fan", "switch", "socket", "power", "short circuit", "ac", "blackout"
    ],
    Cleaning: [
      "bin", "trash", "garbage", "overflow", "dirty", "smell", "stain",
      "sweep", "mop", "clean", "dustbin", "hygiene", "pest", "flies"
    ],
    "Wi-Fi & Network": [
      "wifi", "wi-fi", "internet", "router", "lan", "ethernet", "network",
      "slow net", "disconnect", "signal", "modem"
    ],
    Furniture: [
      "chair", "desk", "table", "door", "hinge", "lock", "window", "bed",
      "almirah", "shelf", "broken glass", "latch", "cupboard"
    ]
  },

  HIGH_URGENCY_KEYWORDS: [
    "exposed wire", "spark", "shock", "short circuit", "fire", "smoke",
    "flood", "flooding", "burst", "broken glass", "emergency", "hazard", "unsafe"
  ],

  LOW_URGENCY_KEYWORDS: [
    "squeak", "minor", "paint", "loose handle", "dusty", "cosmetic", "small scratch"
  ],

  analyzeIssue(title = "", description = "", fileName = "") {
    const combined = `${title} ${description} ${fileName}`.toLowerCase().trim();

    if (!combined) {
      return {
        category: null,
        urgency: null,
        assignedTo: null,
        reason: "Start typing a title or description to trigger live AI triage."
      };
    }

    let bestCategory = "Furniture";
    let bestScore = 0;
    const matchedWords = [];

    for (const [category, words] of Object.entries(this.CATEGORY_KEYWORDS)) {
      let score = 0;
      words.forEach((word) => {
        if (combined.includes(word)) {
          score += word.includes(" ") ? 2 : 1;
          matchedWords.push(word);
        }
      });
      if (score > bestScore) {
        bestScore = score;
        bestCategory = category;
      }
    }

    let urgency = "Medium";
    let urgencyReason = "Standard hostel maintenance priority.";

    const highMatch = this.HIGH_URGENCY_KEYWORDS.find((w) => combined.includes(w));
    const lowMatch = this.LOW_URGENCY_KEYWORDS.find((w) => combined.includes(w));

    if (highMatch) {
      urgency = "High";
      urgencyReason = `Flagged HIGH priority due to safety hazard "${highMatch}".`;
    } else if (lowMatch) {
      urgency = "Low";
      urgencyReason = `Scored LOW priority based on "${lowMatch}".`;
    }

    const assignedTo = STAFF_DIRECTORY[bestCategory] || "Hostel Facilities Team";
    const uniqueKeywords = [...new Set(matchedWords)].slice(0, 3);
    const reason =
      bestScore > 0
        ? `Matched "${uniqueKeywords.join(", ")}" → routed to ${assignedTo}. ${urgencyReason}`
        : `General issue routed to ${assignedTo}. ${urgencyReason}`;

    return { category: bestCategory, urgency, assignedTo, reason };
  },

  findDuplicates(tickets, hostelId, wing = "", title = "", description = "") {
    if (!hostelId) return [];

    const openAtSpot = tickets.filter(
      (t) =>
        t.hostelId === hostelId &&
        (!wing || t.wing === wing) &&
        t.status !== "Fixed" &&
        t.status !== "Flagged (DAC)"
    );

    const inputWords = `${title} ${description}`
      .toLowerCase()
      .split(/\W+/)
      .filter((w) => w.length > 3);

    if (inputWords.length === 0) return openAtSpot;

    return openAtSpot
      .map((ticket) => {
        const text = `${ticket.title} ${ticket.description} ${ticket.spot} ${ticket.category}`.toLowerCase();
        const matches = inputWords.filter((w) => text.includes(w)).length;
        return { ticket, matches };
      })
      .sort((a, b) => b.matches - a.matches)
      .map((item) => item.ticket);
  },

  generateAdminInsights(tickets) {
    const validTickets = tickets.filter((t) => t.status !== "Flagged (DAC)");
    if (validTickets.length === 0) {
      return ["No active hostel tickets yet. Insights appear automatically as verified reports arrive."];
    }

    const insights = [];

    const locCounts = {};
    validTickets.forEach((t) => {
      const label = formatLocationLabel(t.hostelId, t.wing);
      locCounts[label] = (locCounts[label] || 0) + 1;
    });
    const topLoc = Object.entries(locCounts).sort((a, b) => b[1] - a[1])[0];
    if (topLoc) {
      insights.push(`Hostel Hotspot: ${topLoc[0]} leads with ${topLoc[1]} logged issue${topLoc[1] > 1 ? "s" : ""}.`);
    }

    const catCounts = {};
    validTickets.forEach((t) => {
      catCounts[t.category] = (catCounts[t.category] || 0) + 1;
    });
    const topCat = Object.entries(catCounts).sort((a, b) => b[1] - a[1])[0];
    if (topCat) {
      insights.push(
        `Top Issue Category: ${topCat[0]} makes up ${Math.round((topCat[1] / validTickets.length) * 100)}% of valid reports.`
      );
    }

    const openHigh = validTickets.filter((t) => t.urgency === "High" && t.status !== "Fixed");
    if (openHigh.length > 0) {
      insights.push(`Safety Alert: ${openHigh.length} High-Priority ticket${openHigh.length > 1 ? "s" : ""} need immediate attention.`);
    } else {
      insights.push("Safety Status: All High-Priority hostel hazards are currently resolved.");
    }

    return insights;
  }
};