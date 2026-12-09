# FixIt Board — Smart Campus & Hostel Maintenance Portal

**FixIt Board** is a real-time campus and hostel issue-reporting web application built for **Hackathon DevHaven 3.0**. It connects students directly with hostel wardens and maintenance staff through QR-tagged locations, duplicate-issue detection, live cloud synchronization, and student-verified fix confirmations.

- **Live Student Portal:** [https://fixitboard.netlify.app/](https://fixitboard.netlify.app/)
- **Live Admin & Warden Portal:** [https://fixitboard.netlify.app/admin.html](https://fixitboard.netlify.app/admin.html)

---

## Core Features

### Student Portal (`index.html`)
- **College Email Verification:** Restricts submissions to valid institutional domains (`.ac.in`, `.edu`, `.edu.in`) and automatically maps reporter profiles.
- **QR-Code Location Auto-Fill:** Scanning a hostel or corridor QR sticker pre-fills the exact hostel, wing, and spot so students can report issues in seconds.
- **Smart Duplicate Detection & Upvoting:** Automatically detects active tickets in the same location/category and lets students upvote existing reports instead of creating duplicates, tracking total duplicate tickets prevented.
- **Closed-Loop Fix Verification:** When an admin marks a ticket as **Fixed**, the original reporter receives an in-app notification (`🔔`) to **Confirm** the resolution or **Reopen** the ticket if the problem persists.
- **Dark & Light Mode:** Persistent theme switcher across sessions.

### Admin & Warden Portal (`admin.html`)
- **Real-Time Live Sync:** Powered by Firebase Realtime Database so newly submitted student tickets and status updates appear instantaneously across devices without page reloads.
- **Automated Staff Routing:** Automatically maps tickets to designated campus technicians across **Plumbing**, **Electrical**, **Cleaning**, **Wi-Fi & Network**, and **Furniture**.
- **Printable QR Stickers Generator:** Generates ready-to-print QR codes mapped to specific hostels and wings (`H1`, `H2`, `OBH Wing A–D`, `GH Wing A–D`).
- **Priority & Status Workflow:** Filter and manage tickets across `Logged`, `Assigned`, and `Fixed` states with urgency weighting (`High`, `Medium`, `Low`).

---

## Tech Stack

- **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES6+)
- **Database & Real-Time Sync:** Firebase Realtime Database (`firebase-app-compat`, `firebase-database-compat`) with `localStorage` offline fallback
- **Hosting:** Netlify

---

## Project Structure

```text
Hackathon-DevHaven-3.0/
├── assets/             # Category illustrations and UI icons
├── css/                # Stylesheets and dark/light theme variables
├── js/
│   ├── data.js         # Firebase Realtime DB config, CloudDB sync layer & seed data
│   ├── student.js      # Student reporting, duplicate detection, upvoting & notifications
│   └── admin.js        # Warden dashboard, status management & QR sticker generator
├── admin.html          # Admin & Warden portal
├── index.html          # Student reporting & live issue board
└── README.md           # Project documentation
