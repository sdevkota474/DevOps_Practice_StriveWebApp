# Strive — Habit & Vaishnava Lunar Challenge Tracker

A self-hosted full-stack habit, streak, and Vaishnava lunar calendar tracker built with **Node.js**, **Express**, **SQLite**, and **Tailwind CSS**. Strive helps you commit to structured challenge windows, earn points for daily consistency, and stay aligned with lunar tithis including Ekadashi, Purnima, and Amavasya.

---

## Features

- **Challenge Window Management:** Define custom challenge titles, start/end dates, and monitor live progress bars.
- **Daily Habit Checklist & Points System:** Create, edit, reorder, and complete daily habits with customizable point rewards plus a **+50 pts** full-day completion bonus and streak tracking.
- **Vaishnava Lunar Calendar:** Interactive monthly calendar highlighting Ekadashi vrats, Parana fasting-break windows, Purnima, Amavasya, and daily tithi details.
- **Authentication:** Local email/password sign-up and sign-in (`bcryptjs` + JWT) alongside **Continue with Google** (`google-auth-library`).
- **Self-Hosted SQLite Storage:** Zero external database server required—all users, challenge settings, habits, and daily logs persist locally in `strive.db`.
- **Container & CI/CD Ready:** Includes `Dockerfile`, `docker-compose.yml` with persistent volume storage, `/api/health` checks, and GitHub Actions CI workflows.

---

## Tech Stack

- **Frontend:** HTML5, Tailwind CSS (CDN), Vanilla JavaScript, Lucide Icons, Google Identity Services
- **Backend:** Node.js, Express
- **Database:** SQLite (`sqlite3`)
- **Authentication:** JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `google-auth-library`
- **DevOps:** Docker, Docker Compose, GitHub Actions

---

## Project Structure

```text
Strive/
├── .github/      NOT YET
│   └── workflows/
│       └── ci.yml            # Automated Node syntax check & Docker image build
├── public/
│   ├── index.html            # Auth & main dashboard UI
│   ├── styles.css            # Custom animations & scrollbar utilities
│   └── app.js                # Frontend state, lunar engine & API integration
├── strive-app/
│   ├── package.json          # Backend dependencies & start script
│   ├── server.js             # Express API server & SQLite schema setup
│   └── strive.db             # Auto-generated SQLite database (gitignored)
├── Dockerfile                # Production Alpine container build
├── docker-compose.yml        # Container orchestration with persistent SQLite volume
├── .dockerignore
├── .gitignore
└── README.md
