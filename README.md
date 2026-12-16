# HRMS — Complete System Documentation

**Project:** Sosapient HRMS (`HRMSReactNode`)
**Repositories:** `akash-hrms-frontend` (React + TypeScript + Vite), `akash-hrms-backend` (Node.js + Express + MongoDB)
**Document type:** Implementation-accurate technical and functional reference
**Basis:** Direct reading of source code (routes, controllers, models, services, middleware, React pages/components/router). No feature, endpoint, field or integration in this document is invented; anything not present in code is explicitly marked as absent.
**Audience:** Engineering, QA, DevOps, Product, HR operations, and onboarding developers.

---

## Table of Contents

- [1. Document Overview](#1-document-overview)
- [2. Executive Summary](#2-executive-summary)
- [3. Technology Stack](#3-technology-stack)
- [4. Project Structure](#4-project-structure)
- [5. System Architecture](#5-system-architecture)
  - [5.1 High-Level Architecture](#51-high-level-architecture)
  - [5.2 Request Lifecycle](#52-request-lifecycle)
  - [5.3 Real-Time Architecture](#53-real-time-architecture)
  - [5.4 Attendance Punch Data Flow](#54-attendance-punch-data-flow)
  - [5.5 Deployment Topology](#55-deployment-topology)
- [6. Frontend Architecture](#6-frontend-architecture)
- [7. Backend Architecture](#7-backend-architecture)
- [8. Authentication and Authorization](#8-authentication-and-authorization)
- [9. Module Directory](#9-module-directory)
- [10. Module Documentation](#10-module-documentation)
  - [10.1 Authentication and Session Management](#101-authentication-and-session-management)
  - [10.2 Employee and User Management](#102-employee-and-user-management)
  - [10.3 Departments](#103-departments)
  - [10.4 Shifts and Shift Assignments](#104-shifts-and-shift-assignments)
  - [10.5 Attendance and Punch](#105-attendance-and-punch)
  - [10.6 Attendance Regularization](#106-attendance-regularization)
  - [10.7 Breaks](#107-breaks)
  - [10.8 Leave Management](#108-leave-management)
  - [10.9 Holidays](#109-holidays)
  - [10.10 Saturdays and Working-Day Calendar](#1010-saturdays-and-working-day-calendar)
  - [10.11 Daily Work Reports](#1011-daily-work-reports)
  - [10.12 Live Location Tracking](#1012-live-location-tracking)
  - [10.13 Geo-fencing and Alerts](#1013-geo-fencing-and-alerts)
  - [10.14 Projects](#1014-projects)
  - [10.15 Clients](#1015-clients)
  - [10.16 Teams](#1016-teams)
  - [10.17 Tickets and Comments](#1017-tickets-and-comments)
  - [10.18 Todos](#1018-todos)
  - [10.19 Recruitment and Career Sync](#1019-recruitment-and-career-sync)
  - [10.20 Onboarding](#1020-onboarding)
  - [10.21 Offboarding](#1021-offboarding)
  - [10.22 Appraisals and Performance](#1022-appraisals-and-performance)
  - [10.23 Learning and Certificates](#1023-learning-and-certificates)
  - [10.24 Quizzes and Assessments](#1024-quizzes-and-assessments)
  - [10.25 Chat and Calls](#1025-chat-and-calls)
  - [10.26 Meetings and Video Conferencing](#1026-meetings-and-video-conferencing)
  - [10.27 Notifications and Push](#1027-notifications-and-push)
  - [10.28 Blogs and Categories](#1028-blogs-and-categories)
  - [10.29 Events](#1029-events)
  - [10.30 Important Links](#1030-important-links)
  - [10.31 Invoices](#1031-invoices)
  - [10.32 Payments](#1032-payments)
  - [10.33 Expenses](#1033-expenses)
  - [10.34 Payroll (Read-Only)](#1034-payroll-read-only)
  - [10.35 Audit Logs](#1035-audit-logs)
  - [10.36 Media Uploads and Dashboard Shell](#1036-media-uploads-and-dashboard-shell)
- [11. End-to-End Workflows](#11-end-to-end-workflows)
- [12. Database Architecture](#12-database-architecture)
- [13. API Documentation](#13-api-documentation)
- [14. Roles and Permission Matrix](#14-roles-and-permission-matrix)
- [15. Integrations](#15-integrations)
- [16. Security](#16-security)
- [17. Deployment and Operations](#17-deployment-and-operations)
- [18. Dependencies](#18-dependencies)
- [19. Business Benefits](#19-business-benefits)
- [20. Implementation Status](#20-implementation-status)
- [21. Known Issues and Technical Debt](#21-known-issues-and-technical-debt)
- [22. Future Enhancements Roadmap](#22-future-enhancements-roadmap)
- [23. Scalability and Performance](#23-scalability-and-performance)
- [24. Glossary](#24-glossary)
- [25. Appendix: Verification Notes](#25-appendix-verification-notes)

---

## 1. Document Overview

### 1.1 Purpose

This document describes the HRMS exactly as it is implemented today. It is intended to be the single reference for:

- Understanding what each module does in business terms.
- Knowing which React page, Express route, controller and Mongo collection implements each feature.
- Reviewing permissions, API surface, database relationships and integrations.
- Planning maintenance, onboarding and future work with an accurate baseline.

### 1.2 Scope and Method

| Item | Detail |
|---|---|
| Backend route files analysed | 39 |
| Controllers analysed | 39 |
| Mongoose models analysed | 54 registered models (53 model files, one exports two) |
| Frontend route declarations analysed | 65 (includes intentional aliases and a few duplicates) |
| Frontend pages | 55 |
| Frontend components | 180 TSX components (187 files with helpers) |
| Socket.IO event handlers | 59 registrations (56 `socket.on` handlers + 3 namespace connections) |
| Email templates (Handlebars) | 18 |
| Documented modules | 36 |

Verification method: every endpoint listed in [Section 13](#13-api-documentation) was read from a `router.<method>(...)` declaration; every collection in [Section 12](#12-database-architecture) from `mongoose.model(...)`; every page from `src/main.tsx` and the `pages/` tree. Where code and naming disagree, the code is authoritative and the disagreement is recorded in [Section 21](#21-known-issues-and-technical-debt).

### 1.3 Conventions

- `Admin`-level string authorization (`authorizeRoles('Admin')`) follows the numeric hierarchy and therefore also admits `SuperAdmin`. Array authorization (`authorizeRoles(['Admin','HR'])`) is **exact membership** and does **not** admit higher roles. This distinction is applied consistently in [Section 14](#14-roles-and-permission-matrix).
- Secret values are never reproduced. Only environment-variable **names** are shown.
- "UI-only" means a page exists but is populated with static/mock data or is not wired to a backend.

---

## 2. Executive Summary

The Sosapient HRMS is a full-stack workforce platform covering the employee lifecycle from recruitment to exit, plus day-to-day operations: attendance with selfie + GPS verification, live location tracking with geo-fencing, leave and regularization, projects, tickets, internal chat, video meetings, e-learning with certificates, quizzes, appraisals, and a lightweight accounts ledger (invoices, payments, expenses).

### 2.1 What is genuinely strong

- **Breadth.** 275 REST endpoints over 39 domains, 54 collections, and a coherent role model (`Employee → HR → Manager → Admin → SuperAdmin`).
- **Attendance depth.** Server-side selfie validation by magic bytes, GPS accuracy gating, one work-session per workday, transactional writes with a non-transaction fallback, legacy `PunchTime` synchronisation, and an automatic midnight close-out cron.
- **Real-time layer.** Socket.IO with JWT handshake authentication, presence/typing/delivery events, dedicated `/meeting` and `/mediasoup` namespaces, and a full WebRTC SFU path.
- **Geo-fencing.** Haversine containment, cached fences, enter/exit alerting with emit throttling, and per-fix rate limiting.
- **Operational integration.** Brevo transactional email with 18 templates and an HMAC-verified webhook, Web Push via VAPID, Cloudinary uploads, external career-source sync with retry and a Mongo lock.

### 2.2 What is incomplete or risky

- **Payroll** has no backend module — the page reads salaries from `/users`.
- **Onboarding** backend is complete, but the routed page is a static mock; a functional `OnboardingTable` exists but is not imported anywhere.
- **Offboarding** is backend-only — no route or navigation entry.
- **Audit logging** middleware exists but is never mounted; only auth and user management write audit entries.
- **Activation tokens** are written to a schema field that does not exist, so invitations cannot be activated.
- **Notification type enum** omits several types the code actually emits, risking validation errors.
- **Secrets are committed** in `.env` files; the deployed documentation (`DEPLOYMENT_GUIDE.md`) describes cookies/Redis/Node 18 that the code does not use.

### 2.3 Headline numbers

| Metric | Value |
|---|---|
| Functional modules documented | 36 |
| Backend domains | 39 |
| REST endpoints | 275 (+ `/api/health`) |
| Database collections | 54 |
| Frontend route entries | 65 |
| Socket events | 59 handler registrations |
| Fully implemented modules | 24 |
| Modules with documented caveats or gaps | 12 |
| Defects catalogued | 19 |
| Security items catalogued | 12 |
| Architecture/quality debt items | 15 |
| Mermaid diagrams | 14 |

---

## 3. Technology Stack

### 3.1 Backend

| Layer | Technology | Notes |
|---|---|---|
| Runtime | Node.js `>=22 <25` | Pinned in `package.json` engines |
| Framework | Express 4 | 39 routers mounted under `/api` plus an inline health route |
| Database | MongoDB via Mongoose 7 | Uses `MONGO_URI`; falls back to `mongodb://localhost:27017/hrms` only when the variable is unset |
| Auth | `jsonwebtoken`, `bcryptjs` | Stateless JWT, 7-day access / 30-day refresh |
| Validation | Manual, in controllers | No Joi/Zod/express-validator |
| Uploads | `multer` + Cloudinary | Disk/memory buffers, remote storage |
| Real-time | `socket.io` 4 | JWT handshake, 3 namespaces |
| Media | `mediasoup` 3.34.1 (vendored) | SFU for meeting audio/video; installed from `vendor/mediasoup` |
| Scheduling | `node-cron` | Midnight attendance auto-close |
| Push | `web-push` (VAPID) | Subscription cleanup on HTTP 410 |
| Email | Brevo (Sendinblue) HTTP API + Handlebars | 18 templates |
| PDF | `pdfkit` | Course certificates |
| Hardening | `helmet`, `express-rate-limit`, `cors` | Per-route limiter factory |
| Logging | `console` only | No request logger, no structured logging |

### 3.2 Frontend

| Layer | Technology | Notes |
|---|---|---|
| Framework | React 18 + TypeScript | Function components and hooks |
| Build | Vite 6 | Path alias configured for `@reduxjs/toolkit` though Redux is not a dependency |
| Routing | `react-router-dom` 6 | Single `main.tsx` route table |
| Styling | Tailwind CSS + Radix UI primitives | `shadcn`-style component layer |
| HTTP | `axios` instance + raw `fetch` | Mixed styles, see §21 |
| Charts | `recharts` | Dashboard and stats |
| Calendar | FullCalendar | Events and meetings |
| Rich text | CKEditor 5 | Blogs |
| Computer vision | `@mediapipe/tasks-vision` | Face-centering overlay before selfie capture |
| Maps | Leaflet + Google Maps | Tracking and geo-fence |
| Docs/export | `jspdf`, `xlsx` | Reports and exports |
| Realtime | `socket.io-client`, `mediasoup-client` | Chat, presence, meetings |
| State | React Context + local state | No Redux/Zustand store |

### 3.3 Enumerated stack facts that matter operationally

- Access/refresh tokens are stored in `localStorage` (`token`, `refreshToken`, `role`, `userId`, `userName`) — **not** HttpOnly cookies.
- The API base URL is `import.meta.env.VITE_API_URL`, falling back to `http://localhost:5000`; several components fall back to `http://localhost:5000` even when `VITE_API_URL` already includes `/api`, producing path drift.
- The backend serves uploaded legacy files statically from `/api/uploads`.
- No Redis, no message queue, no Dockerfiles, and no CI configuration exist in the repositories.

---

## 4. Project Structure

```
HRMSReactNode/
├── HRMS_COMPLETE_DOCUMENTATION.md      ← this document
├── DEPLOYMENT_GUIDE.md                 ← pre-existing guide (partially outdated)
├── AUDIT_REPORT.md
├── UI_REFINEMENT_REPORT.md
├── akash-hrms-backend/
│   ├── server.js                       ← app bootstrap, mounts, sockets, cron
│   ├── package.json
│   ├── .env / .env.example / .env.production
│   ├── config/                         ← Mongo connection, email/Brevo settings
│   ├── middleware/                     ← auth, authorize, optionalAuth, rateLimit, upload, attendanceUpload
│   ├── models/                         ← 53 schema files, 54 registered models
│   ├── controllers/                    ← 39 controllers
│   ├── routes/                         ← 39 routers
│   ├── services/                       ← trackingService, careerSyncService, auditService, chatPresence, email
│   ├── utils/                          ← transactions helper (Mongo session fallback)
│   ├── templates/                      ← 18 Handlebars email templates (17 + base layout)
│   └── tests/                          ← socket-integration, tracking-integration
└── akash-hrms-frontend/
    ├── package.json
    ├── vite.config.ts
    ├── .env
    ├── tests/browser-e2e.test.js
    └── src/
        ├── main.tsx                    ← 65 route declarations
        ├── utils/api.ts                ← axios instance + refresh queue
        ├── Common/                     ← shared helper components
        ├── components/                 ← 180 TSX components (common, Punch, chat, meetings, ui/)
        ├── hooks/                      ← tracking, mediasoup, meeting, push, toast hooks
        ├── lib/                        ← utility helpers
        ├── services/                   ← live tracking client service
        ├── types/                      ← TypeScript type declarations
        ├── pages/                      ← 55 page modules by domain
        └── index.css                   ← global styles
```

### 4.1 Backend layering

`server.js` → `routes/*.js` → `middleware` (auth, authorize, rate limit, upload) → `controllers/*.js` → `models/*.js` (+ `services/*`). Cross-cutting concerns - Socket.IO handlers, mediasoup workers, cron and VAPID setup - live inline in `server.js`; email rendering lives in `services/email` and location logic in `services/trackingService`.

### 4.2 Frontend layering

`main.tsx` (router + role gates) → `Layout` (sidebar, consent modal, socket lifecycle) → `pages/*` → `components/*` → `utils/api.ts`. Authorization on the client is advisory; the server is authoritative.

---

## 5. System Architecture

### 5.1 High-Level Architecture

```mermaid
flowchart TB
    subgraph Client["Browser / Mobile Web"]
        UI["React 18 SPA<br/>Vite + TypeScript"]
        CAM["Camera + Geolocation<br/>MediaPipe face check"]
        LS["localStorage<br/>token / refreshToken / role"]
        SOCK_C["socket.io-client"]
    end

    subgraph Edge["Reverse Proxy / TLS"]
        NG["HTTPS entry<br/>static SPA + /api"]
    end

    subgraph API["Express Application"]
        MW["helmet, cors, json, urlencoded"]
        AUTH["JWT authenticate / authorize"]
        RT["39 routers - 275 endpoints"]
        CTRL["39 controllers"]
        SVC["services: tracking, careerSync, audit, email"]
        CRON["node-cron midnight close-out"]
    end

    subgraph RTM["Socket.IO Server"]
        PRES["presence / typing / delivery"]
        MEET["/meeting namespace"]
        SFU["/mediasoup namespace (SFU)"]
    end

    subgraph Data["Persistence"]
        MONGO[("MongoDB<br/>54 collections")]
        UP["/api/uploads<br/>legacy static files"]
    end

    subgraph Ext["External Services"]
        CLOUD["Cloudinary<br/>media storage"]
        BREVO["Brevo<br/>transactional email"]
        PUSH["Web Push VAPID"]
        CAREER["Career source API"]
        MAPS["Google Maps / Leaflet tiles"]
        TURN["STUN / TURN<br/>ICE servers"]
    end

    UI --> LS
    UI --> NG
    CAM --> UI
    NG --> MW
    MW --> AUTH
    AUTH --> RT
    RT --> CTRL
    CTRL --> SVC
    CTRL --> MONGO
    SVC --> MONGO
    CRON --> MONGO
    CTRL --> CLOUD
    CTRL --> UP
    SVC --> BREVO
    CTRL --> PUSH
    SVC --> CAREER
    UI --> MAPS
    SOCK_C <--> PRES
    SOCK_C <--> MEET
    SOCK_C <--> SFU
    PRES --> MONGO
    MEET --> MONGO
    SFU --> TURN
    BREVO -. webhook .-> MW
```

### 5.2 Request Lifecycle

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant SPA as React SPA
    participant AX as axios (utils/api.ts)
    participant EX as Express
    participant AU as authenticate (JWT)
    participant AZ as authorize/authorizeRoles
    participant C as Controller
    participant DB as MongoDB

    U->>SPA: Action (e.g. apply leave)
    SPA->>AX: api.post('/leaves', payload)
    AX->>AX: attach Authorization: Bearer <token>
    AX->>EX: HTTPS request
    EX->>AU: verify signature + decode role
    alt token expired
        AU-->>AX: 401
        AX->>EX: POST /api/auth/refresh-token (single-flight queue)
        EX-->>AX: new access token
        AX->>EX: retry original request
    end
    AU-->>AZ: req.user
    AZ->>AZ: hierarchy (string) or exact membership (array)
    alt unauthorized
        AZ-->>SPA: 403
    else allowed
        AZ->>C: handler
        C->>DB: query / transaction
        C->>DB: audit log (only auth + users today)
        C-->>SPA: JSON
    end
```

### 5.3 Real-Time Architecture

```mermaid
flowchart LR
    subgraph Handshake
        H1["Client connects with auth.token"]
        H2["io.use: JWT verify + user lookup"]
        H3["socket.user = {id, role}"]
        H4["rooms derive from socket.user.id"]
    end
    subgraph DefaultNS["Default namespace"]
        E1["update-presence, user:presence:update, user:section:update"]
        E2["chat:typing:start / stop"]
        E3["chat:message:delivered / chat:message:read / newMessage"]
        E4["call:initiate/accept/reject/end/offer/answer/ice"]
        E5["notification:new, punch-in, punch-out, new_login, logout"]
        E6["reportCreated, tracking:start/stop, chat:presence:sync"]
    end
    subgraph MeetingNS["/meeting"]
        M1["meeting:leave, toggle-audio/video, screen-share"]
        M2["meeting:moderate, mute-all, raise-hand"]
        M3["meeting:chat:send / reaction"]
        M4["transfer-host, cohost, lock, settings:update"]
    end
    subgraph MediaNS["/mediasoup"]
        R1["getRouterRtpCapabilities"]
        R2["createProducerTransport / connectProducerTransport"]
        R3["produce / consume / resumeConsumer"]
    end
    H1-->H2-->H3-->H4
    H4-->DefaultNS
    H4-->MeetingNS
    H4-->MediaNS
```

Presence uses a 30-second sweep on the server: any tracked socket whose heartbeat has lapsed is marked offline and its room membership cleaned. The client sends a heartbeat from `Layout`.

### 5.4 Attendance Punch Data Flow

```mermaid
sequenceDiagram
    autonumber
    participant E as Employee
    participant M as AttendanceVerificationModal
    participant B as POST /api/attendance/punch-in
    participant V as Validation
    participant T as trackingService
    participant DB as MongoDB
    participant IO as Socket.IO

    E->>M: Open punch screen
    M->>M: MediaPipe face-centering check (client only)
    M->>M: navigator.geolocation high accuracy (retry)
    M->>M: Camera capture selfie (JPEG/PNG/WebP)
    M->>B: multipart: selfie, lat, lng, accuracy
    B->>V: authenticate -> magic-byte image check
    V->>V: accuracy <= 250 m (PUNCH_IN_ACCURACY_THRESHOLD)
    V->>DB: find today's Attendance (one session per workday)
    alt already punched in
        V-->>E: 409 already punched in
    else new session
        V->>DB: transaction: create Attendance + legacy PunchTime
        V->>T: start tracking session (attendance source)
        V->>IO: global `punch-in` emit + `tracking:start` to tracking-admins
        V-->>E: 201 with session id
    end
    Note over B,DB: Falls back to non-transactional writes when the<br/>deployment is a standalone mongod without replica set.
```

### 5.5 Deployment Topology

```mermaid
flowchart TB
    subgraph Internet
        B1["Employee browser"]
        B2["Admin browser"]
        B3["Mobile web"]
    end
    subgraph Host["Single application host"]
        P1["Static SPA build (dist/)"]
        P2["Node 22 process :5000"]
        P3["Mediasoup workers UDP range"]
    end
    DB[("MongoDB Atlas or local mongod")]
    CDN["Cloudinary"]
    MAIL["Brevo API"]

    B1 --> P1
    B2 --> P1
    B3 --> P1
    P1 --> P2
    P2 --> DB
    P2 --> CDN
    P2 --> MAIL
    B1 -. WebRTC media .-> P3
    P2 --> P3
```

There is no containerisation, load balancer, or horizontal scaling configuration in the repositories; the process is designed to run as a single Node instance behind a TLS-terminating proxy. Note that mediasoup plus in-process Socket.IO state and the in-memory tracking buffers mean a multi-instance deployment would require sticky sessions and a shared adapter.

---

## 6. Frontend Architecture

### 6.1 Routing and guards

`src/main.tsx` declares 65 `<Route path=...>` entries. They are grouped as:

| Group | Examples | Guard |
|---|---|---|
| Public | `/login`, `/signup`, `/forgot-password`, `/reset-password/:token`, `/meeting/join/:meetingId`, `/certificate-verification/:certificateId?` | none |
| Shared authenticated | `/dashboard`, `/profile`, `/attendance`, `/leave`, `/reports`, `/chat`, `/meetings` | `ProtectedRoute` level 1 |
| Restricted | `/employees`, `/department`, `/shifts`, `/performance`, `/accounts`, `/onboarding` | `requiredRole` (`Admin`, `HR`, etc.) |

`ProtectedRoute` implements the same numeric hierarchy as the backend (`Employee` 1 … `SuperAdmin` 5) and blocks a user whose level is below the requirement. Because it compares levels, `requiredRole="Admin"` blocks `HR`, which conflicts with several navigation entries and backend policies (see §21).

### 6.2 Navigation

Navigation is data-driven in `components/common/RightSidebar.tsx`: an array of sections, each holding items with `name`, `path`, `icon` and an optional `roles` list. Items with `roles` are filtered by **exact** role match, so a `Manager` does not see Shifts (`['Admin','SuperAdmin','HR']`) or Chat (`['Admin','SuperAdmin','Employee']`) even though the backend permits those calls.

`SettingsSidebar.tsx` renders dashboard preference toggles (persisted through `/api/users/dashboard-preferences`) plus a "today's activities" panel assembled from `/api/breaks` and `/api/punches`.

### 6.3 Layout responsibilities

`Layout.tsx` is the authenticated shell and owns the socket connection. On mount it:

1. Reads `token` from `localStorage` and opens the Socket.IO connection.
2. Restores attendance tracking if a punch-in is active (`/api/attendance/today`).
3. Registers the location-consent modal when consent is not yet granted.
4. Starts a heartbeat interval.
5. On unmount/logout, stops tracking (`/api/location/session/stop`), disconnects the socket and clears storage.

### 6.4 Data-access patterns

| Pattern | Where | Consequence |
|---|---|---|
| Axios instance | `utils/api.ts` | Central base URL, bearer injection, 401 refresh queue with single retry |
| Raw `fetch` with `import.meta.env.VITE_API_URL` | Chat, tracking, meetings, accounts, quizzes and many tables (171 call sites) | Duplicated auth handling; fallback constants are inconsistent (some end in `/api`, some do not), and three URL builders append `/api/uploads` to a base that already ends in `/api`, yielding `/api/api/uploads` for some avatars and resumes |
| Socket.IO client | Chat, meetings, notifications, tracking | Real-time updates bypass the REST cache |

The axios response interceptor distinguishes "session expired" (refresh failed or refresh token missing) and invokes a global handler that clears storage and redirects to `/login`. Credential endpoints (`/auth/login`, `/auth/refresh-token`, `/auth/forgot-password`, `/auth/reset-password`) are excluded from the retry queue.

### 6.5 Component inventory by domain

| Domain | Representative components |
|---|---|
| Layout/navigation | `Layout`, `RightSidebar`, `SettingsSidebar`, `ProtectedRoute`, `Header`, `LocationConsentModal` |
| Attendance | `Punch/PunchTime`, `Punch/AttendanceVerificationModal`, `Punch/SecureSelfie`, `Punch/LocationMap`, `Punch/AttendanceDetailModal` |
| Chat | `Chat/ChatMain` |
| Meetings | `MeetingRoom`, `MeetingPreJoin`, `MeetingWaitingRoom`, `ChatPanel`, `MeetingCreateDialog`, `MeetingDetailDialog`, `MeetingJoinDialog` |
| Learning | `Courses/CoursesPage`, `Courses/CourseLearn`, `Courses/CourseLearnPlayer`, `Courses/CoursesAddEdit`, `Courses/CourseAddEditModal`, `Courses/CourseViewModal` |
| Admin tables | `employee/EmployeeTable`, `common/LeaveTable`, `ticket/TicketTable`, `accounts/elements/AccountTable`, `PaymentTable`, `ExpenseTable`, `common/PayrollTable`, `common/CandidateTable`, `common/TeamTable` |
| Dashboard widgets | `dashboard/DashboardLeaves`, `DashboardTickets`, `DashboardPerformance`, `EmployeeTodos`, `TeamDashboard`, `DashboardTable` |
| UI primitives | `components/ui/*` (button, dialog, table, select, tabs, toast, …) |

### 6.6 Frontend-only or mock surfaces

| Surface | File | Reality |
|---|---|---|
| Dashboard mock | `pages/dashboard/Dashboard.tsx` | Static random data, not routed |
| Onboarding page | `pages/onboarding/OnboardingPage.tsx` | Static table with mock rows |
| `OnboardingTable` | `components/onboarding/OnboardingTable.tsx` | Real fetch/delete implementation, but not imported by any route (dead code) |
| Duplicate page files | `pages/common/LeavePage.tsx` vs `pages/leave/LeavePage.tsx`; `pages/common/ReportsPage.tsx` vs `pages/reports/ReportsPage.tsx`; `pages/holiday/HolidayPage.tsx` vs `HolidaysPage.tsx` | Two implementations of several screens; only one is routed |
| Payroll | `pages/common/PayrollPage.tsx` | Read-only salary column sourced from `/api/users` |

---

## 7. Backend Architecture

### 7.1 Bootstrap sequence (`server.js`)

1. `dotenv` load, Express app creation.
2. `helmet`, `cors` (origin allow-list from env with localhost defaults), `express.json`, `express.urlencoded`.
3. Static mount `/api/uploads` for legacy files; `attendance-uploads` served through controllers.
4. MongoDB connection using `MONGO_URI` (or `mongodb://localhost:27017/hrms` when unset); a failed connect never exits the process, it retries the same URI every 5 seconds and `/api/health` reports the real state.
5. VAPID keys loaded for Web Push.
6. Call registry initialised (`call:*` events, 30-second answer timeout from env).
7. 39 domain routers are mounted under `/api`, plus the inline health route.
8. `/api/health` returns process and DB state.
9. 404 handler, then central error handler.
10. HTTP server + Socket.IO with JWT handshake middleware; presence, typing, delivery, calls; `/meeting` and `/mediasoup` namespaces.
11. 30-second presence sweep; midnight cron `0 0 * * *`.
12. Graceful shutdown on `SIGTERM`/`SIGINT`: stop cron, close sockets, close HTTP server, disconnect Mongo.

### 7.2 Router mount map

| Prefix | Router file | Endpoints |
|---|---|---|
| `/api/auth` | `auth.js` | 5 |
| `/api/users` | `users.js` | 10 |
| `/api/departments` | `departments.js` | 5 |
| `/api/holidays` | `holidays.js` | 6 |
| `/api/saturdays` | `saturdays.js` | 6 |
| `/api/events` | `events.js` | 5 |
| `/api/clients` | `clients.js` | 5 |
| `/api/projects` | `projects.js` | 5 |
| `/api/teams` | `teams.js` | 3 |
| `/api/todos` | `todos.js` | 6 |
| `/api/tickets` | `tickets.js` | 5 |
| `/api/comments` | `comments.js` | 3 |
| `/api/uploads` | `uploads.js` | 5 |
| `/api/breaks` | `breaks.js` | 6 |
| `/api/reports` | `reports.js` | 6 |
| `/api/links` | `links.js` | 5 |
| `/api/leaves` | `leaves.js` | 5 |
| `/api/punches` | `punches.js` | 4 |
| `/api/candidates` | `candidates.js` | 4 |
| `/api/notifications` | `notifications.js` | 5 |
| `/api/invoices` | `invoices.js` | 5 |
| `/api/payments` | `payments.js` | 5 |
| `/api/blogs` | `blogs.js` | 5 |
| `/api/expenses` | `expenses.js` | 5 |
| `/api/categories` | `categories.js` | 5 |
| `/api/courses` | `courses.js` | 23 |
| `/api/chats` | `chats.js` | 12 |
| `/api/appraisals` | `appraisals.js` | 7 |
| `/api/onboarding` | `onboarding.js` | 7 |
| `/api/offboarding` | `offboarding.js` | 7 |
| `/api/quiz` | `quiz.js` | 12 |
| `/api/location` | `location.js` | 16 |
| `/api/geofence` | `geofence.js` | 9 |
| `/api/attendance` | `attendance.js` | 10 |
| `/api/attendance-regularization` | `attendanceRegularization.js` | 5 |
| `/api/shifts` | `shifts.js` | 9 |
| `/api/audit-logs` | `auditLogs.js` | 4 |
| `/api/webhooks` | `webhooks.js` | 1 |
| `/api/meetings` | `meetings.js` | 24 |
| `/api/health` | inline in `server.js` | 1 |

### 7.3 Controller responsibilities and notable patterns

| Controller | Responsibility | Notable implementation detail |
|---|---|---|
| `authController` | signup, login, refresh, forgot/reset | Numeric employee-code allocation with retry; audit of login success/failure; broadcasts `login-notification-<id>` to all employees |
| `userController` | CRUD, self-service vs admin fields, soft delete | Field whitelists `SELF_SERVICE_FIELDS` / `ADMIN_MANAGED_FIELDS`; soft delete into `DeletedEmployee` then hard delete; emits forced `logout` |
| `attendanceController` | punch in/out, history, selfie streaming | Magic-byte image validation; 250 m accuracy gate; one session per workday |
| `attendanceRegularizationController` | correction requests | Types `missed_punch_in`, `missed_punch_out`, `wrong_time`, `location_correction`; manager scoped to own team |
| `locationController` | live fix ingestion, consent, admin views | Rejects stale fixes, requires active punch-in for attendance-sourced updates |
| `geofenceController` | fence CRUD, alert lifecycle | Alerts have read/resolve transitions |
| `chatController` | 1:1 messaging, reactions, calls | Deterministic ICE-server builder with TTL and cache |
| `meetingController` | meeting lifecycle, waiting room, attendance export | 24 endpoints; public join by meeting code |
| `courseController` | courses, modules, videos, notes, certificates | Progress = completed videos / total videos; PDF certificate |
| `quizController` | questions, assignments, submissions | Score = number of correct answers; no pass mark |
| `projectController` | projects with team scoping | Users with role `Employee` see only projects where they appear in `teamMembers`; HR, Manager, Admin and SuperAdmin see all |
| `invoiceController` / `paymentController` / `expenseController` | accounts ledger | Sequential human-readable IDs per year |
| `reportController` | daily work reports | One report per employee per day |
| `trackingController` | session lifecycle + admin dashboards | Start on login/attendance, stop on logout |
| `auditLogs` (route-level) | query, stats, CSV export | Admin/SuperAdmin only |

### 7.4 Services

| Service | File | Function |
|---|---|---|
| Tracking | `services/trackingService.js` | Fix freshness (120 s), history sampling (≥20 m or ≥60 s), buffered `bulkWrite`, 60 s fence cache, haversine distance, enter/exit alerts with emit throttle, stale-session sweep |
| Career sync | `services/careerSyncService.js` | Pull from `CAREER_SOURCE_API_URL` with `X-Career-Sync-Api-Key`, 3 retries, 30 s timeout, upsert by `externalCareerId`, 10-minute Mongo lock |
| Audit | `services/auditService.js` | `logAudit()` and an `auditMiddleware` that is exported but never mounted |
| Email | `services/email/emailService.js` | Brevo transactional send, Handlebars rendering, 18 templates |

### 7.5 Error and response conventions

Controllers return JSON with either a resource payload or `{ message }`. Validation failures use `400`, authentication `401`, authorization `403`, missing resources `404`, conflicts (duplicate punch, duplicate report, duplicate quiz submission) `409`, and unhandled errors `500` through the central handler. There is no response envelope/versioning scheme.

---

## 8. Authentication and Authorization

### 8.1 Roles

| Role | Level | Typical use |
|---|---|---|
| `Employee` | 1 | Self-service: attendance, leave, reports, courses, chat |
| `HR` | 2 | People operations, onboarding, shifts, org data |
| `Manager` | 3 | Team approvals, appraisals, team views |
| `Admin` | 4 | Configuration and administrative CRUD |
| `SuperAdmin` | 5 | Destructive operations (deletes), full visibility |

### 8.2 Signup and provisioning

- `POST /api/auth/signup` always creates the account with role `Employee`, regardless of payload. Higher roles are assigned afterwards by an Admin through user management.
- Employee codes are generated numerically by aggregation with a retry loop on collision.
- Admin-created users can be emailed a welcome message plus an invitation; the invitation path writes `activationToken`/`activationTokenExpires`, which the `User` schema does not declare, so under Mongoose strict mode those values are dropped and the activation link cannot succeed. This is recorded as a defect in §21.

### 8.3 Login, tokens and refresh

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant A as POST /api/auth/login
    participant DB as MongoDB
    participant IO as Socket.IO

    C->>A: email + password
    A->>DB: find user (reject DeletedEmployee)
    A->>A: bcrypt.compare
    alt invalid
        A->>DB: audit failed login
        A-->>C: 401
    else valid
        A->>DB: audit successful login
        A->>A: sign access (7d) + refresh (30d)
        A->>IO: emit `login-notification-<id>` to all sockets
        A->>IO: emit `logout` (new_login) to the user's previous room
        A-->>C: user + accessToken + refreshToken
        C->>C: persist in localStorage
    end
```

Key properties:

- JWTs are **stateless**. Refresh issues a new access token without consulting a revocation list and **without re-checking `DeletedEmployee`**, so a deleted user can keep refreshing until the refresh token expires (30 days).
- There is no refresh-token rotation, no per-device session list, and no "logout everywhere" endpoint.
- Logout is client-side (clear storage + disconnect socket) plus a server-side `logout` emit used to force-disconnect a deleted user.

### 8.4 Password reset

`forgot-password` creates a random token, stores only its SHA-256 hash with an expiry, and emails a reset link. `reset-password` hashes the presented token and matches. Responses are deliberately generic to avoid account enumeration.

### 8.5 Authorization middleware

| Middleware | Behaviour |
|---|---|
| `authenticate` | Requires `Authorization: Bearer <jwt>`; verifies signature/expiry; loads `req.user` from token claims |
| `optionalAuth` | Populates `req.user` if a valid token exists, otherwise continues anonymously (used for public meeting join and certificate endpoints) |
| `authorize('Admin')` | String mode = numeric hierarchy, so `Admin` also admits `SuperAdmin` |
| `authorize(['Admin','HR'])` | Array mode = exact membership, so `HR` and `Admin` only, not `Manager` or `SuperAdmin` |
| `rateLimit({name, max, windowMs})` | Named in-memory limiter factory applied to login, signup, forgot-password, location updates and meeting joins |

### 8.6 Session-expiry handling on the client

The axios interceptor queues concurrent 401s behind a single refresh call, retries each original request once on success, and on failure emits a session-expiry event that clears storage and routes to `/login`. Socket reconnection after refresh re-reads the new token.

### 8.7 Authorization gaps observed

- Client-side `ProtectedRoute` and sidebar filters do not mirror server policies, producing both over-restriction (HR blocked from shifts/learning/performance pages) and under-restriction in presentation (items hidden but API allowed).
- Meetings grant every authenticated role full lifecycle control, including `end`, `lock`, `transfer-host` and `moderate`; host/co-host checks exist inside the controller but the route layer is role-only.
- `/api/audit-logs/*` is correctly gated at router level with `router.use(authenticate, authorizeRoles(['Admin','SuperAdmin']))`.

---

## 9. Module Directory

| # | Module | Domain prefix | Endpoints | Primary collections | Status |
|---|---|---|---|---|---|
| 1 | Authentication and Session | `/api/auth` | 5 | `User`, `AuditLog`, `EmailLog` | Full |
| 2 | Employee and User Management | `/api/users` | 10 | `User`, `DeletedEmployee` | Full |
| 3 | Departments | `/api/departments` | 5 | `Department`, `User` | Full |
| 4 | Shifts and Assignments | `/api/shifts` | 9 | `Shift`, `ShiftAssignment`, `User` | Full |
| 5 | Attendance and Punch | `/api/attendance`, `/api/punches` | 14 | `Attendance`, `PunchTime` | Full |
| 6 | Attendance Regularization | `/api/attendance-regularization` | 5 | `AttendanceRegularization`, `Attendance` | Full |
| 7 | Breaks | `/api/breaks` | 6 | `Break` | Full |
| 8 | Leave Management | `/api/leaves` | 5 | `Leave`, `User` | Full |
| 9 | Holidays | `/api/holidays` | 6 | `Holiday` | Full |
| 10 | Saturdays and Calendar | `/api/saturdays` | 6 | `Saturday` | Full |
| 11 | Daily Work Reports | `/api/reports` | 6 | `Report`, `Attendance` | Full |
| 12 | Live Location Tracking | `/api/location` | 16 | `TrackingSession`, `EmployeeLocation`, `Location` | Full |
| 13 | Geo-fencing and Alerts | `/api/geofence` | 9 | `GeoFence`, `GeoFenceAlert` | Full |
| 14 | Projects | `/api/projects` | 5 | `Project`, `Client`, `User` | Full |
| 15 | Clients | `/api/clients` | 5 | `Client` | Full |
| 16 | Teams | `/api/teams` | 3 | `Team`, `Project`, `User` | Partial (no edit) |
| 17 | Tickets and Comments | `/api/tickets`, `/api/comments` | 8 | `Ticket`, `Comment` | Full |
| 18 | Todos | `/api/todos` | 6 | `Todo` | Full |
| 19 | Recruitment and Career Sync | `/api/candidates` | 4 | `Candidate`, `CareerSyncHistory`, `CareerSyncLock` | Full |
| 20 | Onboarding | `/api/onboarding` | 7 | `Onboarding` | Backend full / UI mock |
| 21 | Offboarding | `/api/offboarding` | 7 | `Offboarding` | Backend only |
| 22 | Appraisals | `/api/appraisals` | 7 | `Appraisal` | Full |
| 23 | Learning and Certificates | `/api/courses` | 23 | `Course`, `CourseProgress`, `CourseNotes`, `VideoProgress` | Full |
| 24 | Quizzes | `/api/quiz` | 12 | `Question`, `QuizAssignment`, `QuizScore`, `QuizSubmission` | Full |
| 25 | Chat and Calls | `/api/chats` | 12 | `Message`, `Call` | Full |
| 26 | Meetings | `/api/meetings` | 24 | `Meeting`, `MeetingParticipant`, `MeetingMessage`, `MeetingActivity` | Full |
| 27 | Notifications and Push | `/api/notifications`, `/api/webhooks` | 6 | `Notification`, `EmailLog` | Full |
| 28 | Blogs and Categories | `/api/blogs`, `/api/categories` | 10 | `Blog`, `Category` | Full |
| 29 | Events | `/api/events` | 5 | `Event` | Full |
| 30 | Important Links | `/api/links` | 5 | `Link` | Full |
| 31 | Invoices | `/api/invoices` | 5 | `Invoice`, `Client` | Full |
| 32 | Payments | `/api/payments` | 5 | `Payment`, `User` | Full |
| 33 | Expenses | `/api/expenses` | 5 | `Expense` | Full |
| 34 | Payroll | *(none)* | 0 | `User` (salary field only) | Read-only view |
| 35 | Audit Logs | `/api/audit-logs` | 4 | `AuditLog` | Partial coverage |
| 36 | Media Uploads and Shell | `/api/uploads` | 5 | `User` (photo arrays) | Full |

---

## 10. Module Documentation

Each module below uses the same twelve-part structure: Overview, Business purpose, Key features, Frontend, Backend, Database, Workflow, API relationships, RBAC, Dependencies, Business benefits, Implementation status.

### 10.1 Authentication and Session Management

**1. Overview.** Email/password authentication issuing stateless JWTs, with signup, refresh, forgot-password and reset-password. All other modules depend on the token produced here.

**2. Business purpose.** Give every employee a single identity, allow self-registration into a low-privilege account, and let administrators escalate roles safely after verification.

**3. Key features.** Signup forced to `Employee`; numeric employee-code allocation with collision retry; bcrypt hashing; 7-day access token and 30-day refresh token; SHA-256-hashed reset tokens with expiry; audit entries for successful and failed logins; forced `logout` emit when an account is deleted; a global `login-notification-<userId>` emit plus a `logout` (`reason: 'new_login'`) to the user's previous sessions.

**4. Frontend.** `pages/auth/LoginPage.tsx`, `SignupPage.tsx`, `ForgotPasswordPage.tsx`, `ResetPasswordPage.tsx`. On success the client stores `token`, `refreshToken`, `role`, `userId`, `userName` in `localStorage` and redirects by role. The axios interceptor owns refresh and expiry handling.

**5. Backend.** `routes/auth.js`, `controllers/authController.js`. Rate limiters on signup, login and forgot-password. Refresh re-signs an access token from the refresh token's claims; it does **not** consult the database or a revocation list.

**6. Database.** `User` (email unique, password hash, role, status, employeeCode), `DeletedEmployee` (blocked from login), `AuditLog` (login events), `EmailLog` (reset mail).

**7. Workflow.** Submit credentials → lookup and reject deleted accounts → bcrypt compare → audit → issue tokens → emit the user-specific login event and force older sessions out → client stores tokens → subsequent requests carry `Bearer` → 401 triggers refresh → refresh failure clears session.

**8. API relationships.** `/auth/signup`, `/auth/login`, `/auth/refresh-token`, `/auth/forgot-password`, `/auth/reset-password`. Consumed by every protected route through `authenticate`.

**9. RBAC.** Public: signup, login, refresh, forgot, reset. All other endpoints require a valid token. Signup cannot self-assign a role.

**10. Dependencies.** MongoDB, bcryptjs, jsonwebtoken, email service (reset mail), audit service, Socket.IO (login broadcast).

**11. Business benefits.** Zero-cost stateless scaling of auth checks, no server session store, immediate auditability of access attempts.

**12. Implementation status.** Full, with weaknesses: non-revocable refresh tokens, deleted users able to refresh, and an activation-token field that does not exist in the schema.

### 10.2 Employee and User Management

**1. Overview.** The employee master record: creation, profile maintenance, role and status changes, directory views, soft deletion, profile pictures, dashboard preferences and push subscriptions.

**2. Business purpose.** Provide a single source of truth for who works here, in which department and role, and what they are allowed to see.

**3. Key features.** Directory vs personnel projections; self-service field whitelist; admin-managed field whitelist; SuperAdmin accounts protected from modification by lower roles; self-role change blocked; status restricted to `Active`/`Inactive`; change detection for audit; soft delete into `DeletedEmployee` followed by hard delete; welcome and invitation emails; forced socket logout; per-user dashboard preferences; Web Push subscribe/unsubscribe.

**4. Frontend.** `pages/employee/*` (list, add, edit, view), `components/employee/EmployeeTable.tsx`, `components/user/ProfileManagement.tsx` (routed at `/profile`), `SettingsSidebar` toggles. The directory endpoint drives dropdowns throughout the app.

**5. Backend.** `routes/users.js`, `controllers/userController.js`. `GET /users` is open to `Employee` level because the directory is needed everywhere; writes are role-gated. `PUT /users/:id` is technically open to `Employee` at the route layer but the controller enforces self-or-privileged logic.

**6. Database.** `User` (`department` ref, profile photo arrays, `pushSubscriptions`, `salaryDetails`, `trackingEnabled`, `locationConsent`, `locationPermission`); project/team membership lives on `Project.teamMembers` and `Team.teamMembers`, not on `User`; `DeletedEmployee` snapshot; `AuditLog` entries for role/status/password/profile/delete; `EmailLog`.

**7. Workflow.** Create → validate uniqueness → allocate employee code → hash password → optional welcome/invitation email → audit. Update → compute changed fields → reject privilege escalation → persist → notify the affected user (socket + email) → audit. Delete → snapshot to `DeletedEmployee` → hard delete → emit `logout`.

**8. API relationships.** `/users/me`, `/users`, `/users/:id`, `/users/dashboard-preferences`, `/users/subscribe-push`, `/users/unsubscribe-push`. Read by projects, teams, tickets, todos, appraisals, attendance, payroll view.

**9. RBAC.** Directory read: all authenticated. Create: `Admin` (string mode, so SuperAdmin as well). Update: route allows all authenticated users but the controller enforces "self or privileged" field rules. Delete: `SuperAdmin` only (string mode with the highest role).

**10. Dependencies.** Auth, departments, shifts, uploads (Cloudinary), email, notifications, audit.

**11. Business benefits.** Accurate org data, controlled privilege escalation, auditable changes, immediate revocation of access on exit.

**12. Implementation status.** Full. Defects: invitation activation token not persisted; audit coverage limited to this module and auth.

### 10.3 Departments

**1. Overview.** Org-unit master data used to group employees and drive directory filters.

**2. Business purpose.** Model the company hierarchy so reporting, leave visibility and administrative scoping can be organised.

**3. Key features.** CRUD; unique department names; list readable by every employee; detail restricted to `Admin`; delete guarded against departments still in use.

**4. Frontend.** `pages/department/DepartmentPage.tsx` with a table and modal form; department selection appears in the employee form and filters.

**5. Backend.** `routes/departments.js`, `controllers/departmentController.js`. List uses `authorizeRoles('Employee')` (all roles); detail and writes use `'Admin'` (hierarchy, so SuperAdmin included).

**6. Database.** `Department` (`name` unique, `head`, timestamps); referenced by `User.department` and `DeletedEmployee.department`.

**7. Workflow.** Admin creates a department → employees are assigned during user create/update → lists and filters reflect the assignment.

**8. API relationships.** `/departments` (GET/POST), `/departments/:id` (GET/PUT/DELETE); consumed by `/users`.

**9. RBAC.** Read list: everyone. Read one, create, update, delete: `Admin` and above.

**10. Dependencies.** Users module.

**11. Business benefits.** Clean org segmentation, consistent reporting labels.

**12. Implementation status.** Full.

### 10.4 Shifts and Shift Assignments

**1. Overview.** Shift definitions plus employee-to-shift assignment with date ranges, overlap handling and a "my shift" view.

**2. Business purpose.** Support multiple working windows (general, night, etc.) and record which window applies to each employee at any time.

**3. Key features.** Shift CRUD with time and grace validation; assignment creation; overlapping assignments for the same employee are deactivated rather than duplicated; assignment deactivation endpoint; `GET /shifts/my-shift` resolves the currently effective shift for the caller.

**4. Frontend.** `pages/shifts/ShiftsPage.tsx` (tabs for shifts and assignments). The route is guarded with `requiredRole="Admin"`, which unintentionally excludes HR.

**5. Backend.** `routes/shifts.js`, `controllers/shiftController.js`. `my-shift` has no role middleware because it is inherently self-scoped.

**6. Database.** `Shift` (`name`, `description`, `startTime`, `endTime`, `gracePeriodMinutes`, `earlyDepartureMinutes`, `maxOvertimeMinutes`, `workingDays[]`, `isNightShift`, `color`, `isActive`, `createdBy`); `ShiftAssignment` (`employee`, `shift`, `effectiveFrom`, `effectiveTo`, `assignedBy`, `isActive`). There is no `shift` field on `User`.

**7. Workflow.** Admin/HR defines shifts → assigns an employee with an effective date → prior overlapping assignment deactivated → employee sees the active shift on the dashboard → attendance can be interpreted against shift hours.

**8. API relationships.** `/shifts` CRUD, `/shifts/assign`, `/shifts/assignments`, `/shifts/assignments/:id`, `/shifts/my-shift`.

**9. RBAC.** List/create/update: `Admin`, `SuperAdmin`, `HR` (exact array). Delete: `Admin`, `SuperAdmin`. Assign: `Admin`, `SuperAdmin`, `HR`. Read assignments: also `Manager`. Deactivate: also `Manager`. `my-shift`: any authenticated user.

**10. Dependencies.** Users, attendance (for interpretation).

**11. Business benefits.** Supports staggered and night operations without changing attendance code.

**12. Implementation status.** Full, with a frontend guard mismatch.

### 10.5 Attendance and Punch

**1. Overview.** The largest operational module: punch in/out with selfie and GPS, one work session per workday, today/history views, selfie retrieval, and the legacy `PunchTime` compatibility layer.

**2. Business purpose.** Produce trustworthy proof of presence and working duration for payroll, compliance and reporting.

**3. Key features.** Multipart selfie capture; magic-byte JPEG/PNG/WebP validation; GPS accuracy threshold of 250 m configurable via `PUNCH_IN_ACCURACY_THRESHOLD`; duplicate punch-in rejection with `409`; conditional punch-out; transactional write with automatic fallback when no replica set; legacy `PunchTime` created and closed in sync; socket emits `punch-in` / `punch-out`; starts and stops tracking sessions; automatically closes open sessions at midnight with `autoPunchOut: true`; streams stored selfies through a proxy endpoint rather than exposing raw URLs; history supports filters, search and pagination.

**4. Frontend.** `components/Punch/PunchTime.tsx` (status card, punch buttons, timer), `components/Punch/AttendanceVerificationModal.tsx` (MediaPipe face-centering, high-accuracy geolocation with retry, camera capture), `pages/common/AttendancePage.tsx` (today, history, calendar). `SettingsSidebar` shows today's punches via `/api/punches`.

**5. Backend.** `routes/attendance.js` + `routes/punches.js` (aliases), `controllers/attendanceController.js`, `controllers/punchController.js`. Selfie upload middleware is separate from the general upload middleware and validates type and size before the controller runs.

**6. Database.** `Attendance` (`employeeId`, `date` plus `dateKey`, `punchInTime`/`punchOutTime`, `punchInSelfie`/`punchOutSelfie`, embedded `punchInLocation`/`punchOutLocation` with accuracy, `totalWorkingMinutes`, `status` `punched-in`|`punched-out`, `autoPunchOut`, `verificationStatus`, `deviceInfo`), `PunchTime` (legacy mirror: `employee`, times, `totalDuration`), `TrackingSession` (which stores `attendanceSessionId`), `User`.

**7. Workflow.** Open punch screen → face-centering and geolocation → capture selfie → POST punch-in → validate image bytes and accuracy → look up today's session → create attendance + legacy punch → start tracking → emit events. Punch-out mirrors this, closes both records, stops tracking and notifies. At 00:00 the cron closes anything still open.

**8. API relationships.** `/attendance/punch-in`, `/punch-out`, `/in`, `/out` (aliases), `/today`, `/history`, `/my-attendance`, `/current-location`, `/:id/selfie/:type`, `/:id`; `/punches/in`, `/punches/out`, `/punches`, `/punches/status`.

**9. RBAC.** All attendance endpoints require authentication; no role middleware beyond that, because records are scoped to `req.user` (self) and administrators read aggregated history through the same endpoints with server-side scoping.

**10. Dependencies.** Users, shifts, tracking service, Socket.IO, Cloudinary/disk storage, MongoDB transactions, node-cron.

**11. Business benefits.** Defensible presence records, fewer manual corrections, automatic overnight close-out, and a data source for reports and payroll.

**12. Implementation status.** Full. Caveats: face detection is client-side only and the server does not enforce liveness; the midnight cron writes a hardcoded `workingHours: '07:00'` for auto-closed legacy records.

### 10.6 Attendance Regularization

**1. Overview.** A request-and-approval flow that corrects attendance when a punch was missed, recorded at the wrong time, or recorded at the wrong location.

**2. Business purpose.** Let employees repair genuine attendance errors without giving them direct write access to attendance records.

**3. Key features.** Four request types: `missed_punch_in`, `missed_punch_out`, `wrong_time`, `location_correction`; optional supporting document upload; duplicate-request guard; manager approval scoped to the manager's own team; approval applies the correction to `Attendance` inside a transaction with the legacy `PunchTime` sync; notifications and socket events on submission and decision; the requester can cancel a pending request.

**4. Frontend.** `pages/attendance/AttendanceRegularizationPage.tsx` (own requests, new-request modal) plus an approval queue for managers and HR.

**5. Backend.** `routes/attendanceRegularization.js`, `controllers/attendanceRegularizationController.js`. `POST /` and `GET /` are authenticated and self-scoped; `PUT /:id/status` is limited to `Admin`, `SuperAdmin`, `HR`, `Manager`; `DELETE /:id` uses string `'Employee'` so any authenticated employee can call it, with ownership enforced in the controller.

**6. Database.** `AttendanceRegularization` (`employee`, `date`, `type`, `requestedPunchIn`/`requestedPunchOut`, `requestedLocation`, `reason`, `supportingDocument`, `status`, `reviewedBy`, `reviewedAt`, `reviewComments`, `originalAttendance`), `Attendance`, `PunchTime`, `Notification`.

**7. Workflow.** Employee submits with reason and optional document → duplicate check → status `Pending` → notification to managers → manager/HR reviews → approval writes corrected times to attendance and legacy punch, emits socket update and notifies the employee → or rejection with note.

**8. API relationships.** `POST /attendance-regularization`, `GET /attendance-regularization`, `GET /:id`, `PUT /:id/status`, `DELETE /:id`.

**9. RBAC.** Submit/list/cancel: authenticated, self-scoped. Decide: `Admin`, `SuperAdmin`, `HR`, `Manager` (exact array); managers additionally limited to their team by controller logic.

**10. Dependencies.** Attendance, users (manager resolution), uploads, notifications, Socket.IO, MongoDB transactions.

**11. Business benefits.** Auditable corrections, reduced payroll disputes, clear separation between request and approval.

**12. Implementation status.** Full.

### 10.7 Breaks

**1. Overview.** Short-break tracking with employee-initiated and admin-initiated records, duration and current status.

**2. Business purpose.** Account for non-working intervals inside a shift so effective working time is measurable.

**3. Key features.** Start a break (employee); create a break on behalf of an employee (admin); list breaks with scoping; employee picker for admins; total duration; current status.

**4. Frontend.** Break controls on the attendance/punch surface, break history table, `SettingsSidebar` "today's activities" reads `/api/breaks`.

**5. Backend.** `routes/breaks.js`, `controllers/breakController.js`.

**6. Database.** `Break` (`employee`, `action` `Break In`|`Break Out`, `reason` required on Break In, `timestamp`, `date` as a `YYYY-MM-DD` string, `addedBy` for admin-created rows). Pairs are derived from consecutive events; the schema stores no duration.

**7. Workflow.** Employee starts a break → a `Break In` row is written → ends the break → a `Break Out` row is written → the controller pairs the rows to compute elapsed time for today's activities and reports.

**8. API relationships.** `POST /breaks`, `POST /breaks/admin`, `GET /breaks`, `GET /breaks/employees`, `GET /breaks/duration`, `GET /breaks/status`.

**9. RBAC.** Employee actions: string `'Employee'` (all roles). Admin actions: exact `Admin`, `SuperAdmin`.

**10. Dependencies.** Users, attendance context.

**11. Business benefits.** More accurate productive-hour measurement.

**12. Implementation status.** Full, but there is no automatic break enforcement against shift rules.

### 10.8 Leave Management

**1. Overview.** Leave request, listing, approval/rejection, administrative edit and deletion, with balance deduction on approval.

**2. Business purpose.** Formalise time-off so staffing can be planned and balances tracked.

**3. Key features.** Leave request with type, date range and reason; types include Casual and Earned, mapped internally to `personal` and `vacation`; listing scoped by role; approval by Admin/SuperAdmin/Manager; approval deducts from the balance and fails with an insufficient-balance error; notification plus socket event on decision; Admin can edit; SuperAdmin can delete.

**4. Frontend.** `pages/common/LeavePage.tsx` (my leaves, team approvals; a second `pages/leave/LeavePage.tsx` exists), `components/common/LeaveTable.tsx`, and the request/edit/view modals under `components/common/modals/`.

**5. Backend.** `routes/leaves.js`, `controllers/leaveController.js`. Notably, **no balance validation happens at request time** — an over-balance request is accepted and only fails at approval.

**6. Database.** `Leave` (`employee`, `leaveType` enum Casual/Sick/Earned/Vacation/Personal, `startDate`, `endDate`, `daysRequested`, `reason`, `status` Pending/Approved/Rejected, `approvedBy`, `rejectedBy`, `comments`), `User` (balances).

**7. Workflow.** Employee requests → status `Pending` → approver sees it (manager limited to team) → approval deducts balance and notifies → rejection records the reason → both paths emit socket updates.

**8. API relationships.** `POST /leaves`, `GET /leaves`, `PUT /leaves/:id/status`, `PUT /leaves/:id`, `DELETE /leaves/:id`.

**9. RBAC.** Request/list: all authenticated (self-scoped). Approve: exact `Admin`, `SuperAdmin`, `Manager` — note `HR` is **not** in this array and therefore cannot approve leave. Edit: `Admin`. Delete: `SuperAdmin`.

**10. Dependencies.** Users, notifications, Socket.IO, holidays/saturdays (for working-day interpretation).

**11. Business benefits.** Transparent approvals and a recorded balance history.

**12. Implementation status.** Full, with the HR-exclusion and late-validation caveats above.

### 10.9 Holidays

**1. Overview.** Company holiday calendar plus a test push-notification endpoint.

**2. Business purpose.** Publish non-working days used by leave and attendance interpretation, and notify staff of upcoming holidays.

**3. Key features.** CRUD; read for all employees; write for Admin; `POST /holidays/test-push` to verify push delivery; push notifications on holiday creation, update and removal.

**4. Frontend.** `pages/holiday/HolidaysPage.tsx` (plus a legacy `HolidayPage.tsx`) with calendar and table; holiday markers appear in attendance and leave views.

**5. Backend.** `routes/holidays.js`, `controllers/holidayController.js`, Web Push helper.

**6. Database.** `Holiday` (`name`, `date` only), `Notification`.

**7. Workflow.** Admin adds a holiday → record saved → push sent to subscribed devices → calendar views render the date → later edits and deletions trigger further pushes.

**8. API relationships.** `GET /holidays`, `GET /holidays/:id`, `POST /holidays`, `PUT /holidays/:id`, `DELETE /holidays/:id`, `POST /holidays/test-push`.

**9. RBAC.** Read: all authenticated. Write: string `'Admin'` (so SuperAdmin included). Test push: `'Admin'`.

**10. Dependencies.** Web Push (VAPID), notifications.

**11. Business benefits.** Fewer scheduling mistakes, single calendar source.

**12. Implementation status.** Full.

### 10.10 Saturdays and Working-Day Calendar

**1. Overview.** Configuration of which Saturdays are non-working, including bulk updates, so the calendar reflects a five-day or alternating-Saturday policy.

**2. Business purpose.** Make attendance and leave calculations match the actual company working calendar.

**3. Key features.** Current-month view, full list, create-or-update by date, update by id, delete, and bulk update of multiple Saturdays in one call.

**4. Frontend.** Saturday configuration panel inside the holidays/calendar area with month selector and per-date toggles; duplicate route entries exist in `main.tsx`.

**5. Backend.** `routes/saturdays.js`, `controllers/saturdayController.js`.

**6. Database.** `Saturday` (`date`, `isWeekend`, `year`, `month`). A document with `isWeekend: true` marks that Saturday as off; the bulk endpoint deletes documents for dates marked working, so "working Saturday" means "no record".

**7. Workflow.** Admin marks Saturdays as off (or clears the mark) → bulk update writes/deletes records for a range → calendar and leave calculations consume the flags.

**8. API relationships.** `GET /saturdays`, `GET /saturdays/all`, `POST /saturdays`, `PUT /saturdays/:id`, `DELETE /saturdays/:id`, `POST /saturdays/bulk-update`.

**9. RBAC.** Read: all authenticated. Create/update/bulk: `'Admin'`. Delete: `'SuperAdmin'`.

**10. Dependencies.** Holidays, attendance, leave.

**11. Business benefits.** Correct payable days and fewer manual corrections.

**12. Implementation status.** Full.

### 10.11 Daily Work Reports

**1. Overview.** A per-day work report where an employee records start time, end time, working hours, total hours and a description of work done, linked to that day's attendance.

**2. Business purpose.** Give managers a daily account of effort that complements presence data.

**3. Key features.** One report per employee per day (duplicate rejected); HTML stripped from the description; required start/end/working/total hours; socket `reportCreated` event; list with filters; the attendance record for the day can be retrieved alongside the report; update and delete.

**4. Frontend.** The routed page is `pages/common/ReportsPage.tsx`; a second `pages/reports/ReportsPage.tsx` also exists. It provides a report form with time pickers and rich text, a filtered list and export.

**5. Backend.** `routes/reports.js`, `controllers/reportController.js`. `GET /:id/attendance` is declared before `/:id` to avoid path capture.

**6. Database.** `Report` (`employee`, `date` as a `YYYY-MM-DD` string, `startTime`, `endTime`, `breakDuration`, `workingHours`, `totalHours`, `description`, `note`, timestamps), `Attendance` (linked only by employee + date, not by reference).

**7. Workflow.** Employee fills the day's report → server verifies uniqueness for the date → saved → socket notification → managers review in the list → edits allowed by the owner.

**8. API relationships.** `POST /reports`, `GET /reports`, `GET /reports/:id/attendance`, `GET /reports/:id`, `PUT /reports/:id`, `DELETE /reports/:id`.

**9. RBAC.** All report endpoints use string `'Employee'`, i.e. every authenticated role; ownership is enforced in the controller.

**10. Dependencies.** Attendance, users, Socket.IO.

**11. Business benefits.** Effort visibility without a separate timesheet product.

**12. Implementation status.** Full.

### 10.12 Live Location Tracking

**1. Overview.** Continuous employee location capture during authenticated and punched-in periods, with consent management, session lifecycle, history sampling and administrator live views.

**2. Business purpose.** Provide field/remote workforce visibility and a location trail for attendance disputes, while keeping tracking explicit and consensual.

**3. Key features.** Session start/stop tied to login and punch events; consent give/revoke/read; device permission reporting that never transmits a coordinate; per-user rate limit of 60 fixes/minute (`LOCATION_UPDATE_RATE_LIMIT_PER_MIN`); fixes older than the stored latest by more than `LOCATION_STALE_TOLERANCE_MS` (2 s default) are rejected, while a 120 s freshness threshold (`LOCATION_FRESHNESS_THRESHOLD_MS`) drives online/stale classification; attendance-sourced updates rejected with `409` when there is no active punch-in; duplicate-window suppression (`LOCATION_DUPLICATE_WINDOW_MS`, 3 s); buffered `bulkWrite` history sampling at ≥20 m movement or ≥60 s (`LOCATION_HISTORY_MIN_DISTANCE_M`, `LOCATION_HISTORY_MIN_INTERVAL_MS`); 60-second geo-fence cache; admin live map, per-employee history, current location, status, stats and employee picker; stale-session sweep; offline queue flush on the client.

**4. Frontend.** `pages/tracking/TrackingPage.tsx` (self view at `/my-tracking`) and `pages/tracking/AdminTracking.tsx` (admin live map, employee list and history at `/employee-tracking`), map components, consent modal in `Layout`, and a background sender that batches fixes. The admin route is guarded by `requiredRole="Admin"`.

**5. Backend.** `routes/location.js`, `controllers/locationController.js`, `controllers/trackingController.js`, `services/trackingService.js`. Admin endpoints use exact `['Admin','SuperAdmin']`.

**6. Database.** `TrackingSession` (`employeeId`, `source` `login`|`attendance`, `attendanceSessionId`, `status` `active`|`stopped`, `startedAt`, `endedAt`, `stopReason`, `lastLocationAt`), `EmployeeLocation` (one document per employee: `employeeId` unique, coordinates, accuracy, altitude/heading/speed, `timestamp`, `address`, `trackingSource`, `sessionId`, `attendanceSessionId`, `trackingStatus`), `Location` (append-only history with `expiresAt` TTL and a legacy `isLatest` flag), `GeoFence`/`GeoFenceAlert` (for containment alerts).

**7. Workflow.** Login or punch-in starts a session → client requests permission → fixes posted to `/location/update` → controller validates freshness, consent context and attendance state → tracking service appends to the buffer and evaluates fences → admin map and history read from the collections → logout or punch-out stops the session → sweep closes abandoned sessions.

**8. API relationships.** `POST /location/session/start`, `/session/stop`, `/update`, `/stop`, `/permission`, `/consent/give`, `/consent/revoke`; `GET /my-location`, `/consent`, `/tracking-status`, `/live`, `/stats`, `/history/:employeeId`, `/current/:employeeId`, `/status/:employeeId`, `/employees`.

**9. RBAC.** Self endpoints: any authenticated user. Admin endpoints: exact `Admin`, `SuperAdmin`. Managers have **no** tracking visibility.

**10. Dependencies.** Geolocation API, geo-fence service, Socket.IO, MongoDB, users.

**11. Business benefits.** Field accountability, faster dispute resolution, geofence-driven compliance signals.

**12. Implementation status.** Full. Caveat: consent state is recorded but is not enforced as a hard gate on every ingestion path.

### 10.13 Geo-fencing and Alerts

**1. Overview.** Circular geo-fences with enter/exit detection and an alert inbox for administrators.

**2. Business purpose.** Detect when employees leave or enter defined work areas (office, site, client premises).

**3. Key features.** Fence CRUD with centre coordinate and radius; active/inactive flag; containment via haversine; enter/exit alert records; unread alert count; mark-read and resolve transitions; alert emission throttling to avoid notification storms; 60-second fence cache.

**4. Frontend.** Geo-fence configuration page with map circle editing, and an alert bell/list showing unread counts and resolve actions.

**5. Backend.** `routes/geofence.js` (`getAlerts`, `getUnreadAlertCount`, `markAlertAsRead`, `resolveAlert`, `createGeoFence`, `getGeoFences`, `getGeoFence`, `updateGeoFence`, `deleteGeoFence`), `controllers/geofenceController.js`, evaluation inside `services/trackingService.js`.

**6. Database.** `GeoFence` (`name`, `centerLatitude`, `centerLongitude`, `radius`, `description`, `color`, `isActive`, `createdBy`, `alertOnEnter`, `alertOnExit`), `GeoFenceAlert` (`employeeId`, `geoFenceId`, `geoFenceName`, `alertType` ENTER/EXIT, `employeeLatitude`/`employeeLongitude`, `distance`, `isRead`, `isResolved`, `resolvedAt`, `resolvedBy`, `notes`, timestamps).

**7. Workflow.** Admin draws a fence → tracking ingests a fix → service checks cached fences → on transition creates an alert and emits a socket notification → admin resolves it from the inbox.

**8. API relationships.** `GET /geofence/alerts`, `/alerts/count`, `PUT /alerts/:id/read`, `/alerts/:id/resolve`, `POST /geofence/create`, `GET /geofence`, `GET /geofence/:id`, `PUT /geofence/:id`, `DELETE /geofence/:id`.

**9. RBAC.** All nine endpoints use string `'Admin'`, so Admin and SuperAdmin only.

**10. Dependencies.** Live location tracking, users, notifications, Socket.IO.

**11. Business benefits.** Site-compliance monitoring and evidence for client billing or field audits.

**12. Implementation status.** Full.

### 10.14 Projects

**1. Overview.** Client projects with technology stack, dates, status and a member list; employees see only the projects they belong to.

**2. Business purpose.** Organise delivery work, connect people to engagements, and feed teams, tickets and appraisals.

**3. Key features.** Project CRUD; required client link; comma-separated technology field; status `Active`, `Completed`, `On Hold`; `teamMembers` array; listing filtered to `teamMembers: req.user._id` for the `Employee` role only; notifications on create/update/delete.

**4. Frontend.** `pages/project/ProjectPage.tsx` project cards/table, member management, status filters; project selection appears in teams and tickets.

**5. Backend.** `routes/projects.js`, `controllers/projectController.js`.

**6. Database.** `Project` (name, description, technology, client → `Client`, startDate, status, teamMembers → `User[]`), `Team`.

**7. Workflow.** Admin creates a project and picks a client → assigns members → members see it in their list → teams can be formed against it → tickets and todos reference the work.

**8. API relationships.** `GET /projects`, `GET /projects/:id`, `POST /projects`, `PUT /projects/:id`, `DELETE /projects/:id`.

**9. RBAC.** Read: exact `'Employee'` string → every authenticated role with scoping. Create/update: `'Admin'`. Delete: `'SuperAdmin'`.

**10. Dependencies.** Clients, users, teams, notifications.

**11. Business benefits.** Clear delivery ownership and client traceability.

**12. Implementation status.** Full.

### 10.15 Clients

**1. Overview.** Client master data used by projects and invoices.

**2. Business purpose.** Maintain a single record of customers, their contact details and active status.

**3. Key features.** CRUD with a `profile` image/attachment upload; unique email; `Active`/`Inactive` status; detail view; delete restricted to SuperAdmin.

**4. Frontend.** `pages/client/ClientPage.tsx` with cards, status filter and client form; used as a selector in projects and invoices.

**5. Backend.** `routes/clients.js`, `controllers/clientController.js`, multipart `cpUpload` accepting the `profile` field.

**6. Database.** `Client` (`profile`, `name`, `email` unique, `about`, `country`, `state`, `city`, `status`). There is no phone or street-address field.

**7. Workflow.** Admin creates a client → attaches a profile image → associates projects and invoices → deactivates rather than deletes when history must be preserved.

**8. API relationships.** `GET /clients`, `GET /clients/:id`, `POST /clients`, `PUT /clients/:id`, `DELETE /clients/:id`.

**9. RBAC.** Read/create/update: string `'Admin'`. Delete: `'SuperAdmin'`.

**10. Dependencies.** Cloudinary uploads, projects, invoices.

**11. Business benefits.** Consistent customer data across delivery and billing.

**12. Implementation status.** Full.

### 10.16 Teams

**1. Overview.** Lightweight team records formed from a manager, a project and a validated member list, with automatic naming.

**2. Business purpose.** Represent delivery squads so managers and members have a shared group identity.

**3. Key features.** List, create, delete only; team name auto-generated as `${manager} - ${project}`; member validity checked against users; notifications to members on creation and removal on deletion.

**4. Frontend.** Team section inside the projects area; member avatars and manager label.

**5. Backend.** `routes/teams.js`, `controllers/teamController.js`. There is **no update endpoint**, so a team must be deleted and recreated to change its composition.

**6. Database.** `Team` (`name`, `manager` → `User`, `project` → `Project`, `teamMembers` → `User[]`, `status` `Active`/`Inactive`).

**7. Workflow.** Admin selects a manager, project and members → server validates and names the team → members notified → deletion cleans up and notifies.

**8. API relationships.** `GET /teams`, `POST /teams`, `DELETE /teams/:id`.

**9. RBAC.** Read: authenticated. Create/delete: string `'Admin'`.

**10. Dependencies.** Users, projects, notifications.

**11. Business benefits.** Simple squad grouping without a heavy org model.

**12. Implementation status.** Partial — no edit endpoint, no per-team detail route.

### 10.17 Tickets and Comments

**1. Overview.** Task tickets assigned to an employee with priority, due date, description and a progress log, plus threaded comments with attachments.

**2. Business purpose.** Track delegated work and its incremental progress separately from daily reports.

**3. Key features.** Ticket CRUD; priority `Low`/`Medium`/`High`; required due date and description; progress entries capturing date, working hours, percent and the updater; `currentProgress` mirror for quick reads; comment threads per ticket with up to 10 attachments; comment deletion; attachment serving through the upload pipeline.

**4. Frontend.** `pages/ticket/TicketPage.tsx` (with add/edit/view pages) and `components/ticket/TicketTable.tsx`; the view page hosts the progress timeline and comment composer.

**5. Backend.** `routes/tickets.js`, `routes/comments.js`, `controllers/ticketController.js`, `controllers/commentController.js`.

**6. Database.** `Ticket` (`title`, `employee` → `User`, `priority`, `dueDate`, `description`, `progress[]` with date/workingHours/progress/updatedBy, `currentProgress`), `Comment` (`ticket` → `Ticket`, `user` → `User`, `message`, embedded `attachments[]` with filename/originalname/mimetype/size).

**7. Workflow.** Admin creates a ticket for an employee → employee updates progress (percent and hours) → progress entries accumulate and `currentProgress` updates → discussion happens in comments with attachments → completion is expressed by progress reaching 100 (no separate status field).

**8. API relationships.** `GET /tickets`, `GET /tickets/:id`, `POST /tickets`, `PUT /tickets/:id`, `DELETE /tickets/:id`; `GET /comments/:ticketId`, `POST /comments/:ticketId`, `DELETE /comments/:commentId`.

**9. RBAC.** Ticket read: all authenticated (scoped). Create: `'Admin'`. Update: all authenticated (assignee or privileged, enforced in controller). Delete: `'SuperAdmin'`. Comments: any authenticated user with access to the ticket.

**10. Dependencies.** Users, projects (contextual), uploads, notifications.

**11. Business benefits.** Delegation transparency and a progress trail for reviews.

**12. Implementation status.** Full for tickets; comments exist only as a ticket sub-feature with no standalone module.

### 10.18 Todos

**1. Overview.** Personal and assigned to-do items with employee scoping.

**2. Business purpose.** Capture small actionable items that do not warrant a ticket.

**3. Key features.** List own/all (controller-scoped), list by employee, read one, create (Admin), update (any authenticated employee, scoped), delete (Admin); `status` enum `Pending`/`In Progress`/`Completed`, `priority` Low/Medium/High, `dueDate`, `createdBy`.

**4. Frontend.** Todo widget/panel and a dedicated todo list page with employee filter.

**5. Backend.** `routes/todos.js`, `controllers/todoController.js`.

**6. Database.** `Todo` (`title`, `description`, `employee` → `User`, `priority`, `status`, `dueDate`, `createdBy`, `createdAt`, `updatedAt`). Completion is `status: 'Completed'`; there is no boolean `completed` field.

**7. Workflow.** Admin assigns a todo to an employee → employee sees it in the list → sets status to Completed → completion is visible to the assigner.

**8. API relationships.** `GET /todos`, `GET /todos/employee/:employeeId`, `GET /todos/:id`, `POST /todos`, `PUT /todos/:id`, `DELETE /todos/:id`.

**9. RBAC.** All routes use string `'Employee'`; creation and deletion are restricted to `'Admin'`, updates are open with ownership checks in the controller.

**10. Dependencies.** Users, notifications.

**11. Business benefits.** Low-friction task capture inside the same tool.

**12. Implementation status.** Full.

### 10.19 Recruitment and Career Sync

**1. Overview.** A candidate pipeline populated by pulling applications from an external careers API, plus manual status progression.

**2. Business purpose.** Bring inbound applicants into the HRMS without double entry and track them through hiring stages.

**3. Key features.** External fetch-and-save; explicit sync trigger; candidate listing; status update per candidate; one-way upsert keyed on `externalCareerId`; 3 retries with a 30-second timeout; `X-Career-Sync-Api-Key` header authentication against the source; 10-minute Mongo lock to prevent concurrent syncs; sync history records; no delete propagation from the source.

**4. Frontend.** `pages/common/RecruitmentPage.tsx` candidate table with status dropdown, sync button and source badges.

**5. Backend.** `routes/candidates.js` (all four endpoints restricted to exact `['Admin','SuperAdmin']`), `controllers/candidateController.js`, `services/careerSyncService.js`.

**6. Database.** `Candidate` (`externalCareerId` unique/sparse, `name`, `email`, `phone`, `position`, `currentCompany`, `experience`, `expectedSalary`, `noticePeriod`, `coverLetter`, `resume` {contentType, filename}, `status` default `pending`, `isDeleted`, `deletedAt`), `CareerSyncHistory` (`syncDate`, `status`, `totalFetched`, `newRecords`, `updatedRecords`, `deletedRecords`, `unchangedRecords`, error text, `triggeredBy`), `CareerSyncLock` (`lockedAt`, `lockedBy`).

**7. Workflow.** Admin triggers sync → service acquires lock → fetches page(s) from `CAREER_SOURCE_API_URL` → upserts by external id → writes history → releases lock → admin moves candidates through statuses.

**8. API relationships.** `GET /candidates/fetch-save`, `POST /candidates/sync`, `GET /candidates`, `PUT /candidates/:id/status`.

**9. RBAC.** Exact `Admin`, `SuperAdmin` for all four endpoints. HR cannot access recruitment through the API.

**10. Dependencies.** External careers API, MongoDB lock, network retry logic.

**11. Business benefits.** Removes manual re-keying of applicants and keeps a single hiring funnel.

**12. Implementation status.** Full for the sync path; no interview scheduling, offer management or source-side deletion handling.

### 10.20 Onboarding

**1. Overview.** A structured new-joiner programme with a task checklist, assigned manager and HR contact and status transitions.

**2. Business purpose.** Ensure every new employee completes documentation, induction and setup in a repeatable, auditable way.

**3. Key features.** Onboarding record per employee; task list where each task has a title, assignee and completion flag; status `Not Started`, `In Progress`, `Completed`, `Cancelled`; manager and HR contact fields; per-task completion endpoint; adding tasks after creation; document checklist entries with required/uploaded flags; notifications on assignment. No progress percentage is computed by the API.

**4. Frontend.** The routed page is **a static mock**. `pages/onboarding/OnboardingPage.tsx` renders mock statistics and rows with `Math.random()` and never calls the API. A functional `components/onboarding/OnboardingTable.tsx` exists (fetch, pagination, delete, detail modal) but is not imported by any page or route, so there is **no working onboarding UI** despite a complete backend.

**5. Backend.** `routes/onboarding.js`, `controllers/onboardingController.js`. List is restricted to exact `['Admin','SuperAdmin','HR','Manager']`; create to `['Admin','SuperAdmin','HR']`; task completion is open down to `Employee` for the assignee.

**6. Database.** `Onboarding` (`employee` → `User`, `startDate`, `endDate`, `status`, `tasks[]` with title/assignedTo/dueDate/completed, `welcomeMessage`, `manager`, `hrContact`, `documents[]` with name/url/required/uploaded, `notes`). There is no `progress` field in the schema.

**7. Workflow.** HR creates an onboarding for the new employee → tasks assigned → assignees complete tasks → HR marks the record complete → notifications accompany assignment and completion.

**8. API relationships.** `GET /onboarding`, `GET /onboarding/:id`, `POST /onboarding`, `PUT /onboarding/:id`, `DELETE /onboarding/:id`, `PUT /onboarding/:id/tasks/:taskId`, `POST /onboarding/:id/tasks`.

**9. RBAC.** Read list: Admin, SuperAdmin, HR, Manager (exact). Read one: also Employee. Create/delete: Admin, SuperAdmin, HR. Update: plus Manager. Task add: Admin, SuperAdmin, HR, Manager. Task complete: all roles including Employee.

**10. Dependencies.** Users, notifications, uploads (documents).

**11. Business benefits.** Consistent induction, fewer missed compliance steps, visible progress.

**12. Implementation status.** Backend full, frontend effectively missing.

### 10.21 Offboarding

**1. Overview.** An exit workflow mirroring onboarding: reason, last working day, clearance tasks, exit interview flag and status progression.

**2. Business purpose.** Ensure assets are returned, access is revoked and knowledge is handed over when someone leaves.

**3. Key features.** Offboarding record with reason `Resignation`, `Termination`, `Retirement`, `Other`; status `Initiated`, `In Progress`, `Completed`, `Cancelled`; task checklist with per-task completion; task addition; exit-interview and clearance flags; manager/HR ownership; notifications.

**4. Frontend.** **None.** There is no page, no route in `main.tsx`, and no sidebar entry, so the module is not reachable from the product UI.

**5. Backend.** `routes/offboarding.js`, `controllers/offboardingController.js`. All seven endpoints are role-gated with exact arrays.

**6. Database.** `Offboarding` (`employee` → `User`, `resignationDate`, `lastWorkingDate`, `reason` enum Resignation/Termination/Retirement/Other, `reasonDetails`, `status` Initiated/In Progress/Completed/Cancelled, `tasks[]`, `exitInterview` {scheduled, date, interviewer, notes, feedback}, `handover` {completed, notes, documents[]}, `manager`, `hrContact`, `notes`).

**7. Workflow.** HR initiates offboarding → tasks assigned → manager and employee complete items → HR verifies → status `Completed` → (manual) user deactivation follows through user management.

**8. API relationships.** `GET /offboarding`, `GET /offboarding/:id`, `POST /offboarding`, `PUT /offboarding/:id`, `DELETE /offboarding/:id`, `PUT /offboarding/:id/tasks/:taskId`, `POST /offboarding/:id/tasks`.

**9. RBAC.** List: Admin, HR, Manager. Read one: plus Employee. Create/delete: Admin, HR. Update: Admin, HR, Manager. Task add: same. Task complete: all four roles.

**10. Dependencies.** Users, notifications, user deactivation (manual).

**11. Business benefits.** Auditable exits and reduced security exposure after departure.

**12. Implementation status.** Backend only — frontend work required.

### 10.22 Appraisals and Performance

**1. Overview.** Periodic performance reviews with a reviewer, a review period, per-criterion ratings and a submission/review lifecycle.

**2. Business purpose.** Formalise performance feedback and keep a historical record for promotion and compensation decisions.

**3. Key features.** Appraisal list/read for all roles (scoped); create by Admin, SuperAdmin, HR or Manager; edit; delete by Admin/SuperAdmin/HR; employee self-submission endpoint; reviewer endpoint; period start/end dates; per-category ratings 1–5 with comments; goals with status and progress; strengths/areas for improvement; `overallRating`; status `Draft`, `Submitted`, `Under Review`, `Approved`, `Rejected`.

**4. Frontend.** `pages/performance/PerformancePage.tsx` with appraisal cards, rating inputs and a review drawer. The route is guarded with `requiredRole="Admin"`, which blocks HR and Manager despite backend permission.

**5. Backend.** `routes/appraisals.js`, `controllers/appraisalController.js`.

**6. Database.** `Appraisal` (`employee` → `User`, `reviewer` → `User`, `period` {startDate, endDate}, `overallRating` 1–5, `categories[]` {name, rating, comments}, `goals[]` {title, description, status, targetDate, progress}, `strengths[]`, `areasForImprovement[]`, `developmentPlan`, `comments`, `status`, `submittedAt`, `reviewedAt`).

**7. Workflow.** Manager/HR creates an appraisal for a period → employee submits a self-assessment → reviewer evaluates → status progresses to Under Review → approval or rejection with comments.

**8. API relationships.** `GET /appraisals`, `GET /appraisals/:id`, `POST /appraisals`, `PUT /appraisals/:id`, `DELETE /appraisals/:id`, `POST /appraisals/:id/submit`, `POST /appraisals/:id/review`.

**9. RBAC.** Read/update/submit: all five roles (exact list). Create: Admin, SuperAdmin, HR, Manager. Review: Admin, SuperAdmin, HR, Manager. Delete: Admin, SuperAdmin, HR.

**10. Dependencies.** Users, departments, notifications.

**11. Business benefits.** Structured, comparable reviews with an audit trail.

**12. Implementation status.** Full backend and working page, with a frontend guard mismatch.

### 10.23 Learning and Certificates

**1. Overview.** An e-learning engine with courses, ordered modules, videos, per-video progress, personal notes, enrolment and PDF certificates with public verification.

**2. Business purpose.** Deliver internal training and produce verifiable proof of completion.

**3. Key features.** Course CRUD with thumbnail upload; modules and videos as nested documents; add/update/delete module; add/update/delete video with video upload; enrol/unenrol; course progress = completed videos / total videos; per-video progress read/write; personal notes CRUD per course; certificate generation as a PDF via `pdfkit`; certificate verification by id; public certificate download; employee listing.

**4. Frontend.** `pages/learning/LearningPage.tsx` (catalogue at `/learning`), `components/Courses/CourseLearn.tsx` (`/learn`), `pages/courses/CourseLearnPage.tsx` (`/learn/:id`) for playback, notes and progress, `pages/courses/CertificateVerificationPage.tsx` for public verification, and `pages/courses/CoursesPage.tsx` (`/admin-course-panel`) plus `components/Courses/CoursesAddEdit.tsx` for authoring.

**5. Backend.** `routes/courses.js` (23 endpoints), `controllers/courseController.js`. Video uploads use a dedicated `courseUpload` middleware; `videoUpload` for video assets.

**6. Database.** `Course` (title, description, duration, `status` `Published|Draft`, `category` → `Category`, `createdBy`, `thumbnailImage`, `views`, `likes`, `enrolledUsers[]`, `modules[]` with embedded videos), `CourseProgress` (`user`, `course`, `progress` percentage, `watchedTime`, `totalDuration`, `completed`, `certificateId`), `VideoProgress` (`user`, `course`, `moduleId`, `videoId`, `progress`, `watchedTime`, `completed`), `CourseNotes` (`user`, `course`, `notes[]`).

**7. Workflow.** Admin creates a course → adds modules → adds videos → employee enrols → watches videos, which updates `VideoProgress` → course percentage recalculates → at 100% the employee requests a certificate → server renders a PDF with a certificate id → verification endpoint confirms authenticity via public lookup.

**8. API relationships.** 23 endpoints under `/courses` covering CRUD, enrolment, module/video management, progress, notes, certificate generation and public `POST /courses/verify-certificate` / `GET /courses/download-certificate/:certificateId`.

**9. RBAC.** Read/enrol/progress/notes/certificate: all authenticated (string `'Employee'`). Create/update course and module/video management: `'Admin'`. Delete course: `'SuperAdmin'`. Verification and download: public.

**10. Dependencies.** Cloudinary/video storage, pdfkit, users, notifications.

**11. Business benefits.** Low-cost internal training with verifiable certification.

**12. Implementation status.** Full across backend and frontend. Caveats: the certificate PDF contains a hardcoded signatory name and title; videos are served as stored files with no transcoding, DRM or signed URLs.

### 10.24 Quizzes and Assessments

**1. Overview.** Question bank, quiz assignment to employees by module/category, employee submission and score reporting.

**2. Business purpose.** Assess training retention and record scores against employees.

**3. Key features.** 12 endpoints split between admin and employee; question CRUD with options and correct answer; assignment by category/module; duplicate-assignment prevention; employee sees only assigned quizzes; submission validates assignment and blocks double submission; score = number of correct answers; score listing for self and (Admin) per employee; assignment update/delete.

**4. Frontend.** `pages/quiz/EmployeeQuizPage.tsx` (assigned list), `components/Quiz/TakeQuiz.tsx` (runner), `pages/quiz/QuizAdminPage.tsx` with `components/AdminPanel/elements/QuizAddEdit.tsx` and `QuizAssign.tsx`, plus score tables.

**5. Backend.** `routes/quiz.js`, `controllers/quizController.js`.

**6. Database.** `Question` (`question_text`, `option_a`–`option_d`, `correct_option` A–D, `difficulty`, `category`), `QuizAssignment` (`employee_id`, `question_id`, `assigned_on`, `due_date`), `QuizSubmission` (`employee_id`, `question_id`, `selected_option`, `submitted_on`), `QuizScore` (`employee_id`, `score`, `total_questions`, `submitted_on`). Assignments and submissions are stored **per question**, even when the admin assigns a whole category in one action.

**7. Workflow.** Admin adds questions under a category → assigns the category to employees → employee opens assigned quizzes → submits → server grades and writes submission plus score → results visible to the employee and admins.

**8. API relationships.** Admin: `POST /quiz/admin/question`, `GET /quiz/admin/questions`, `PUT/DELETE /quiz/admin/question/:id`, `POST /quiz/admin/assign-quiz`, `GET /quiz/admin/assignments`, `PUT/DELETE /quiz/admin/assignment/:id`. Employee: `GET /quiz/employee/quizzes`, `POST /quiz/employee/submit-quiz`. Scores: `GET /quiz/scores`, `GET /quiz/scores/:employee_id`.

**9. RBAC.** Admin endpoints: string `'Admin'`. Employee endpoints: string `'Employee'`. `GET /quiz/scores` is authenticated without a role restriction; the per-employee variant is `'Admin'`.

**10. Dependencies.** Users, courses/categories, notifications.

**11. Business benefits.** Measurable training outcomes with minimal tooling.

**12. Implementation status.** Full, but there is no pass mark, time limit, attempt limit, or randomised question selection.

### 10.25 Chat and Calls

**1. Overview.** One-to-one internal messaging with file attachments, emoji reactions, read receipts, delete-for-me/for-everyone, user search, call history, and STUN/TURN credential issuance for audio/video calls.

**2. Business purpose.** Keep work conversations inside the platform with presence and history instead of relying on personal messaging apps.

**3. Key features.** Send text or file messages; conversation history by peer; chat user list with unread counts; authoritative unread count endpoint; mark-as-read with socket receipts; reaction toggle with validation; delete for me and delete for everyone; user search; paginated call history; ICE server builder (default STUN, then TURN provider credentials, then HMAC time-limited credentials, 3600-second TTL, 30-second cache); notification suppression when the recipient is actively viewing the conversation; dedupe key `chat:<messageId>:<recipientId>` to prevent duplicate notifications.

**4. Frontend.** `pages/chat/ChatPage.tsx` and `components/Chat/ChatMain.tsx`. Socket events drive presence and receipts; REST is used for history and mutations.

**5. Backend.** `routes/chats.js`, `controllers/chatController.js`. Sockets carry `chat:typing:start/stop`, `chat:message:delivered`, `chat:message:read`, `chat:unread:update`, `newMessage`, `messageDeleted`, `messageReactionUpdated`, conversation open/close and presence sync, plus `call:*` signalling with a 30-second answer timeout.

**6. Database.** `Message` (`sender`, `receiver`, `message`, `read`, `file` {name, path, type, size}, `reactions[]` {userId, emoji, createdAt}, `deletedForSender`, `deletedForReceiver`, `isDeletedForEveryone`), `Call` (`callerId`, `receiverId`, `callType` voice/video, `callStatus` calling/ringing/connected/rejected/cancelled/busy/missed/ended/failed, `startedAt`, `answeredAt`, `endedAt`, `duration` seconds, `missedAt`, `rejectedAt`), `Notification`.

**7. Workflow.** Sender posts or emits a message → persisted → delivered to the receiver's room → notification created unless the receiver is viewing → receiver opens the conversation → `markAsRead` → sender receives read receipts. Calls follow offer/answer/ICE exchange, with history written on completion.

**8. API relationships.** `POST /chats/send`, `GET /chats/messages/:userId`, `GET /chats/users`, `GET /chats/unread-count`, `GET /chats/user/:userId`, `PUT /chats/read/:userId`, `POST /chats/react/:messageId`, `GET /chats/search-users`, `GET /chats/calls`, `DELETE /chats/delete-for-me/:messageId`, `DELETE /chats/delete-for-everyone/:messageId`, `GET /chats/ice-servers`.

**9. RBAC.** Every endpoint uses string `'Employee'`, i.e. any authenticated user. The sidebar, however, shows Chat only to exact roles, so some roles have API access without navigation.

**10. Dependencies.** Socket.IO, uploads, notifications, Web Push, STUN/TURN, users.

**11. Business benefits.** Faster coordination, retained institutional conversations, no third-party chat licence.

**12. Implementation status.** Full. Calls are peer-to-peer WebRTC with server signalling; group chat is not implemented.

### 10.26 Meetings and Video Conferencing

**1. Overview.** Scheduled, instant and personal meetings with a waiting room, host controls, participant management, in-meeting chat, attendance tracking with CSV export, and mediasoup-based SFU media.

**2. Business purpose.** Run internal and client meetings without an external conferencing subscription, with attendance evidence.

**3. Key features.** Create/list/history/read/update/delete meetings; join by meeting id or public code; waiting room with admit, admit-all and reject; start and end; participant listing and live participant status; in-meeting messages; attendance list and export; host transfer; co-host management; participant moderation (mute, camera, remove); meeting lock; per-meeting settings for guest access, waiting room, chat, screen share, self-unmute, camera publish, join-before-host, mute-on-entry, video-on-entry, recording and a maximum of 100 participants; ICE server endpoint; dedicated namespaces for signalling and media.

**4. Frontend.** `pages/meetings/MeetingsPage.tsx`, `MeetingJoinPage.tsx`, `MeetingHistoryPage.tsx`, plus `components/meetings/MeetingRoom.tsx`, `MeetingPreJoin.tsx`, `MeetingWaitingRoom.tsx`, `ChatPanel.tsx`, `MeetingCreateDialog.tsx`, `MeetingDetailDialog.tsx` and `MeetingJoinDialog.tsx`.

**5. Backend.** `routes/meetings.js` (24 endpoints), `controllers/meetingController.js`, `/meeting` namespace for state, `/mediasoup` namespace for transports, producers and consumers. Public join routes use `optionalAuth` plus a join rate limiter.

**6. Database.** `Meeting` (title, description, `hostId`, `coHosts[]`, `invitedUsers[]`, `meetingId`, `personalMeetingId`, `accessTokenHash`, `meetingPasswordHash`, `meetingType` `instant|scheduled|personal`, scheduledAt, startedAt, endedAt, duration, status `scheduled|waiting|live|ended|cancelled|expired`, settings subdocument, timeZone), `MeetingParticipant` (`meetingId`, `userId` or `guestName`, `participantType`, `participantTokenHash`, per-participant permissions, joinedAt/leftAt/leaveReason, mic/camera/screen/hand state), `MeetingMessage` (`meetingId`, `participantId`, senderName, message, reactions), `MeetingActivity` (`meetingId`, `actorId`, action, target, metadata).

**7. Workflow.** Host schedules or starts a meeting → participants join and wait in the waiting room if enabled → host admits → mediasoup transports are created and media flows → chat and moderation occur → host ends the meeting → attendance rows are finalised → export produces CSV.

**8. API relationships.** `GET /meetings`, `/meetings/history`, `/meetings/ice-servers`, `/meetings/:meetingId`, `POST /meetings`, `PUT/DELETE /meetings/:meetingId`, `POST /meetings/:meetingId/join|leave|start|end|admit|admit-all|reject|transfer-host|cohost|moderate|lock`, `GET /meetings/:meetingId/participants|messages|attendance|attendance/export`, `GET /meetings/code/:meetingId`, `GET /meetings/:meetingId/participant-status`.

**9. RBAC.** All lifecycle routes allow every authenticated role (exact list of all five). Join, participant status, leave and messages use `optionalAuth` so guests can participate. Host/co-host authority is enforced inside the controller, not at the route layer.

**10. Dependencies.** mediasoup, Socket.IO, STUN/TURN, users, notifications.

**11. Business benefits.** Zero licence cost, attendance evidence, integrated scheduling.

**12. Implementation status.** Full. Recording is a settings flag only — no recording pipeline is implemented.

### 10.27 Notifications and Push

**1. Overview.** In-app notifications with per-user unread counts, mark-read operations, cleanup, and Web Push delivery to subscribed browsers, plus the shared helper functions other modules use to target recipients.

**2. Business purpose.** Keep employees informed of approvals, assignments and messages without polling.

**3. Key features.** Per-user list and unread count; mark one read; mark all read; cleanup of old records; helper strategies: specific users, all except actor, roles except actor, admins/superadmins except actor, assigned employee, manager chain; notification suppression when the actor is the recipient; chat-specific dedupe; push subscription registration and removal; dead subscriptions (HTTP 410) pruned automatically.

**4. Frontend.** Notification bell in `components/common/Header.tsx` with unread badge, a paginated dropdown, toast/socket handling for `notification:new`, and a push-permission prompt. There is no standalone notifications page or route.

**5. Backend.** `routes/notifications.js`, `controllers/notificationController.js`, VAPID setup inline in `server.js` and `web-push`. Socket rooms are per user id, so a notification emit reaches every open tab.

**6. Database.** `Notification` (`user` → `User`, `type` enum, `title`, `message`, `actor`, `actorName`, `entityType`, `entityId`, `data`, `read`, `readAt`, `dedupeKey` unique/sparse), `User.pushSubscriptions[]`.

**7. Workflow.** Business action occurs → controller chooses a targeting helper → notifications persisted in bulk → socket emit to each recipient room → push sent to stored subscriptions → client marks read → unread count recomputed from the database (authoritative).

**8. API relationships.** `GET /notifications/user/:userId`, `GET /notifications/user/:userId/unread-count`, `PUT /notifications/:notificationId/read`, `PUT /notifications/user/:userId/read-all`, `DELETE /notifications/cleanup`.

**9. RBAC.** `router.use(auth)` requires a valid token. User-facing endpoints enforce strict self-access: `canAccessUserNotifications` allows only `String(req.user._id) === String(userId)`, with no Admin/SuperAdmin override, and `markAsRead` scopes the update by `{_id, user: req.user._id}`. `DELETE /notifications/cleanup` is the exception: it is restricted in the controller to Admin and SuperAdmin and deletes read notifications older than `days` (default 30).

**10. Dependencies.** Socket.IO, Web Push/VAPID, users.

**11. Business benefits.** Timely awareness of approvals and messages, reduced email noise.

**12. Implementation status.** Full. Defect: the `type` enum omits several values the code emits (for example `attendance_regularization_requested`, `attendance_regularization_status`, `shift_assigned`, `test_notification`), so those inserts can fail validation silently.

### 10.28 Blogs and Categories

**1. Overview.** An internal publishing module: rich-text blog posts with images, draft/published status, unique slugs and public-style reading by authenticated staff, plus a reusable category taxonomy.

**2. Business purpose.** Share announcements, policies and knowledge internally.

**3. Key features.** Blog create with CKEditor HTML content; cover/gallery uploads via `cpUpload`; slug generation with uniqueness; `Published`/`Draft` status; read by slug; update and delete; author attribution from the token; categories with name, description and `Active`/`Inactive` status; category deletion reserved for SuperAdmin.

**4. Frontend.** `pages/blog/BlogPage.tsx` (grid), `BlogAddPage.tsx` (CKEditor), `BlogViewPage.tsx`, and the blog element inside `components/AdminPanel`; duplicate blog route entries exist in `main.tsx`.

**5. Backend.** `routes/blogs.js`, `routes/categories.js`, `controllers/blogController.js`, `controllers/categoryController.js`.

**6. Database.** `Blog` (`title`, `excerpt`, `content`, `featuredImage`, `sections[]` with heading/content/image, `status` Published/Draft, `tags[]`, `author` → `User`, `slug` unique), `Category` (`name` unique, `description`, `status`, `createdBy`). Categories are referenced by `Course.category`; quiz questions store a free-text `category` string, not a reference.

**7. Workflow.** Admin writes a post → uploads media → saves as Draft or Published → staff read by slug → edit or delete. Categories are created independently and used by courses.

**8. API relationships.** `GET /blogs`, `GET /blogs/:slug`, `POST /blogs`, `PUT /blogs/:slug`, `DELETE /blogs/:slug`; `GET /categories`, `GET /categories/:id`, `POST /categories`, `PUT /categories/:id`, `DELETE /categories/:id`.

**9. RBAC.** Read: all authenticated. Write blogs/categories: string `'Admin'`. Delete blog: `'Admin'`; delete category: `'SuperAdmin'`.

**10. Dependencies.** CKEditor, Cloudinary uploads, users.

**11. Business benefits.** Central internal communication without a separate CMS.

**12. Implementation status.** Full.

### 10.29 Events

**1. Overview.** A company event calendar with a name and a date, rendered in a calendar and list.

**2. Business purpose.** Publicise company-wide events and keep them visible alongside holidays.

**3. Key features.** Event CRUD; read for all employees; create/update by Admin; delete by SuperAdmin; calendar rendering via FullCalendar; event detail view; notifications on create, update and delete.

**4. Frontend.** `pages/event/EventsPage.tsx` (plus `EventPage.tsx`) with FullCalendar month/week views and an event modal.

**5. Backend.** `routes/events.js`, `controllers/eventController.js`. The model is intentionally minimal: only `name` and `date`.

**6. Database.** `Event` (`name`, `date`, timestamps). There is no description, location or creator field.

**7. Workflow.** Admin creates an event → appears on the calendar → staff view details → updates propagate → SuperAdmin removes obsolete events.

**8. API relationships.** `GET /events`, `GET /events/:id`, `POST /events`, `PUT /events/:id`, `DELETE /events/:id`.

**9. RBAC.** Read: all authenticated. Write: `'Admin'`. Delete: `'SuperAdmin'`.

**10. Dependencies.** FullCalendar, notifications.

**11. Business benefits.** Shared awareness of company dates.

**12. Implementation status.** Full.

### 10.30 Important Links

**1. Overview.** A curated directory of useful links and uploaded documents for staff.

**2. Business purpose.** Centralise policy documents, portals and reference material that would otherwise be scattered.

**3. Key features.** CRUD; file upload alongside a URL; read for all employees; write for Admin; delete for SuperAdmin; a `type` enum `git`/`excel`/`codebase` for grouping.

**4. Frontend.** Links board with cards, open-in-new-tab and file download.

**5. Backend.** `routes/links.js` with `upload.single('file')` on create/update, `controllers/linkController.js`.

**6. Database.** `Link` (`type` git/excel/codebase, `title`, `url`, `image`, `file`).

**7. Workflow.** Admin adds a link or uploads a document → staff browse and open it → updates replace the file or metadata.

**8. API relationships.** `GET /links`, `GET /links/:id`, `POST /links`, `PUT /links/:id`, `DELETE /links/:id`.

**9. RBAC.** Read: all authenticated. Write: `'Admin'`. Delete: `'SuperAdmin'`.

**10. Dependencies.** Local/Cloudinary file storage.

**11. Business benefits.** Single place for policies and tools; less duplicate sharing.

**12. Implementation status.** Full.

### 10.31 Invoices

**1. Overview.** Client invoices recorded in the HRMS accounts area with a generated invoice number, client reference, date and amount, plus full CRUD.

**2. Business purpose.** Keep a simple receivable ledger next to delivery data without adopting a full accounting system.

**3. Key features.** Invoice list and detail; create with client selection; update; delete by SuperAdmin; human-readable invoice numbers in the `INV-YYYY-####` format generated per year; payment type enum `Cash`, `Online`, `UPI`, `CARD`, `Crypto`; status enum `Pending`, `Approved`, `Hold`; client linkage so invoices can be traced to projects.

**4. Frontend.** `components/accounts/AccountPage.tsx` at `/accounts`; the invoice tab uses `AccountTable`, `AccountAddEditModal` and `AccountViewModal`.

**5. Backend.** `routes/invoices.js`, `controllers/invoiceController.js`. All routes use string `'Admin'` except delete, which uses `'SuperAdmin'`.

**6. Database.** `Invoice` (`invoiceNo` unique, client → `Client`, date, type, status, amount), `Client`.

**7. Workflow.** Admin selects a client → enters invoice details (type, status, amount, date) → server allocates the next number for the year → invoice appears in the ledger → SuperAdmin removes erroneous entries. Invoices are not automatically settled by `Payment` records.

**8. API relationships.** `GET /invoices`, `GET /invoices/:id`, `POST /invoices`, `PUT /invoices/:id`, `DELETE /invoices/:id`.

**9. RBAC.** Read/create/update: `Admin` and `SuperAdmin`. Delete: `SuperAdmin` only. HR, Manager and Employee have no access.

**10. Dependencies.** Clients, users (creator), sequence generation.

**11. Business benefits.** Basic billing traceability inside the same system as project delivery.

**12. Implementation status.** Full for CRUD, but there is no PDF invoice generation, tax engine, or automatic reconciliation with payments.

### 10.32 Payments

**1. Overview.** Employee payment records with a generated payment id, linked employee, reason, date, payment type and amount.

**2. Business purpose.** Record money paid to employees (salary, reimbursement or advance) in the same ledger as invoices and expenses.

**3. Key features.** List and detail; create; update; delete by SuperAdmin; IDs in the `PFL-YYYY-###` format; required employee reference; free-text reason; type enum `Cash`, `Online`, `UPI`, `Net Banking`; non-negative amount. There is **no status or approval field** on this collection.

**4. Frontend.** `components/accounts/AccountPage.tsx`, Payments tab, using `PaymentTable`, `PaymentAddEditModal` and `PaymentViewModal`.

**5. Backend.** `routes/payments.js`, `controllers/paymentController.js`.

**6. Database.** `Payment` (`paymentId` unique, employee → `User`, reason, date, type, amount).

**7. Workflow.** Admin selects an employee → records the amount, type, date and reason → the entry appears immediately in the ledger (no approval step) → updates and deletes are administrative corrections.

**8. API relationships.** `GET /payments`, `GET /payments/:id`, `POST /payments`, `PUT /payments/:id`, `DELETE /payments/:id`.

**9. RBAC.** Read/create/update: string `'Admin'`. Delete: `'SuperAdmin'`.

**10. Dependencies.** Clients/invoices (reference context), users.

**11. Business benefits.** Simple cash-flow visibility.

**12. Implementation status.** Full CRUD. There is no gateway integration, refund flow, or automatic invoice settlement.

### 10.33 Expenses

**1. Overview.** Expense entries with a generated expense id, item, ordering party, source, date, amount, type and approval status.

**2. Business purpose.** Track company spending and reimburse or reject claims.

**3. Key features.** List and detail; create; update; delete by SuperAdmin; type enum `Online`, `UPI`, `Cash`, `Card`, `Net Banking`; status enum `Approved`, `Pending`, `Reject`; IDs in the `EXP-YYYY-###` format.

**4. Frontend.** `components/accounts/AccountPage.tsx`, Expenses tab, using `ExpenseTable`, `ExpenseAddEditModal` and `ExpenseViewModal`.

**5. Backend.** `routes/expenses.js`, `controllers/expenseController.js`.

**6. Database.** `Expense` (`expenseId`, item, orderBy, from, date, amount, type, status).

**7. Workflow.** Admin records an expense → it starts Pending → status is updated after review → rejected entries remain for audit rather than being deleted.

**8. API relationships.** `GET /expenses`, `GET /expenses/:id`, `POST /expenses`, `PUT /expenses/:id`, `DELETE /expenses/:id`.

**9. RBAC.** Read/create/update: `Admin`. Delete: `SuperAdmin`. Employees cannot submit their own expenses.

**10. Dependencies.** Users, accounts ledger.

**11. Business benefits.** Spend visibility and a simple approval record.

**12. Implementation status.** Full CRUD, but employee self-submission and receipt upload are not implemented.

### 10.34 Payroll (Read-Only)

**1. Overview.** A payroll **view**, not a payroll engine. `pages/common/PayrollPage.tsx` renders `components/common/PayrollTable.tsx`, which fetches active employees from `/api/users` and displays their `salary` field. There are no payroll routes, controllers, models or payslip records in the backend.

**2. Business purpose.** Give administrators a single screen showing monthly salary per active employee.

**3. Key features.** Paginated employee fetch (`/users?page=&limit=&role=Employee&status=Active`), monthly salary column, employee detail modal, loading and error states.

**4. Frontend.** `pages/common/PayrollPage.tsx` and `components/common/PayrollTable.tsx` using raw `fetch` with a `VITE_API_URL` fallback of `http://localhost:5000`.

**5. Backend.** None. The only data source is `GET /api/users`.

**6. Database.** `User.salary` (a single number) plus a `salaryDetails` subdocument. There are no payroll, payslip, deduction, tax or disbursement collections.

**7. Workflow.** Admin opens Payroll → table lists active employees and salaries → detail modal shows employee information. No run, approval, deduction or export exists.

**8. API relationships.** Only `GET /api/users`.

**9. RBAC.** The page is guarded by `requiredRole="Admin"`. Server-side, `/users` applies a directory projection that omits `salary` for non-personnel roles; only `Admin`, `SuperAdmin` and `HR` receive the full record. There is no payroll-specific authorisation because there is no payroll API.

**10. Dependencies.** Users module only.

**11. Business benefits.** Quick reference of salary commitments.

**12. Implementation status.** Read-only view. This is the largest functional gap in the product.

### 10.35 Audit Logs

**1. Overview.** Query access to the `AuditLog` collection with filtering, a summary of statistics and CSV export. The shared `auditMiddleware` exists in `services/auditService.js` but is **never mounted** on any router.

**2. Business purpose.** Provide traceability for security-sensitive actions and support investigations.

**3. Key features.** Paginated list with filters; single-entry detail; aggregate statistics; CSV export. Routes are defined with inline async handlers rather than a controller module.

**4. Frontend.** **None.** No audit-log page or route exists in `main.tsx`; the API must be called directly to read entries.

**5. Backend.** `routes/auditLogs.js` (4 endpoints). The router applies `router.use(authenticate, authorizeRoles(['Admin','SuperAdmin']))`, so access control is centralised at the router rather than repeated per handler.

**6. Database.** `AuditLog` (`actor` → `User`, `actorName`, `actorRole`, `actorIp`, `actorUserAgent`, `action` enum, `description`, `entityType`, `entityId`, `entityName`, `changes` {before, after, fields}, `metadata`, `severity`, `status`, `errorMessage`, request context, timestamps) with compound indexes on actor/action/entity/date.

**7. Workflow.** Actions in auth and user management call `logAudit()` → entries accumulate → admins filter and export. Other modules produce no audit entries.

**8. API relationships.** `GET /audit-logs`, `GET /audit-logs/:id`, `GET /audit-logs/stats/summary`, `GET /audit-logs/export/csv`.

**9. RBAC.** Admin and SuperAdmin, enforced once via router-level middleware.

**10. Dependencies.** Users, Mongo aggregation.

**11. Business benefits.** Basic forensic capability.

**12. Implementation status.** Partial — the data model and read API are complete, but write coverage is limited to login events and user-management changes. No IP allow-listing or tamper protection.

### 10.36 Media Uploads and Dashboard Shell

**1. Overview.** Shared media handling (generic images, profile pictures, galleries, admin-wide gallery) plus the authenticated application shell: sidebar navigation, dashboard widgets, profile, notification centre and statistics screens.

**2. Business purpose.** Provide consistent file handling and a single navigation frame for all modules.

**3. Key features.** Image upload for rich-text content; profile picture upload with per-user storage; per-user gallery listing; admin listing of all gallery images; profile picture deletion; Cloudinary-backed storage with local `/api/uploads` static fallback; sidebar with role-filtered sections; dashboard preference persistence; global socket lifecycle, consent modal and attendance restore; statistics pages for admin insight.

**4. Frontend.** `components/common/Layout.tsx`, `RightSidebar.tsx`, `SettingsSidebar.tsx`, `Header.tsx` (notification bell), `dashboard/Dashboard*.tsx`, `pages/common/StatisticsPage.tsx`, `components/user/ProfileManagement.tsx`, `pages/common/GalleryPage.tsx`.

**5. Backend.** `routes/uploads.js`, `controllers/uploadController.js`; shell behaviour is supported by `/users/me`, `/users/dashboard-preferences`, `/notifications/*` and `/location/*`.

**6. Database.** `User.profilePictures[]`, plus Cloudinary asset references. No dedicated media collection.

**7. Workflow.** Upload from an editor or profile screen → multer parses → Cloudinary stores → URL persisted on the owning record → gallery endpoints list assets → deletion removes the asset reference and the remote file where supported.

**8. API relationships.** `POST /uploads/image`, `POST /uploads/profile-picture/:userId?`, `GET /uploads/gallery/:userId?`, `GET /uploads/gallery-all`, `DELETE /uploads/profile-picture/:userId/:pictureUrl`.

**9. RBAC.** Any authenticated user can upload to their own profile; `gallery-all` is string `'Admin'`; deletion is ownership-checked in the controller.

**10. Dependencies.** Cloudinary, multer, users.

**11. Business benefits.** Reusable media pipeline and one consistent navigation experience.

**12. Implementation status.** Full. The dashboard mock component is not routed; real dashboard content is composed from live widgets in the shell.

---

## 11. End-to-End Workflows

### 11.1 Employee Onboarding to First Punch

```mermaid
flowchart LR
    A["HR creates user<br/>POST /users"] --> B["Welcome email + invite"]
    B --> C["Employee signs in<br/>POST /auth/login"]
    C --> D["Onboarding record<br/>POST /onboarding"]
    D --> E["Tasks assigned + notified"]
    E --> F["Employee completes tasks"]
    F --> G["Selfie + GPS punch-in<br/>POST /attendance/punch-in"]
    G --> H["Tracking session starts"]
    H --> I["Daily report<br/>POST /reports"]
```

Steps and owners: HR creates the account (employee code allocated, welcome mail sent) → the employee receives credentials and logs in → HR creates an onboarding record and assigns tasks across departments → assignees complete tasks (the API stores task flags but computes no progress percentage) → on the first working day the employee punches in with selfie and location → tracking starts → the employee files a daily report. The invitation link path is currently broken because the activation token is not a schema field (see §21, D1).

### 11.2 Attendance Correction

Employee misses a punch-out → opens Regularization → selects `missed_punch_out`, the date and the correct time → optionally uploads evidence → server rejects duplicates and stores `Pending` → manager (team-scoped) or HR approves → the controller applies the corrected time to `Attendance` and the legacy `PunchTime` in a transaction → both parties receive notifications and socket updates → the record now counts toward working hours.

### 11.3 Leave Request and Approval

```mermaid
sequenceDiagram
    participant E as Employee
    participant S as Server
    participant M as Manager/Admin
    participant DB as MongoDB
    E->>S: POST /leaves (type, dates, reason)
    S->>DB: insert Leave (Pending)
    S-->>M: notification + socket
    M->>S: PUT /leaves/:id/status (Approved)
    S->>DB: read balance
    alt sufficient
        S->>DB: deduct balance, set approved
        S-->>E: approved notification
    else insufficient
        S-->>M: 400 insufficient balance
    end
```

Note that balance is validated only at approval, so a request can sit pending and then fail.

### 11.4 Daily Attendance Close-Out

At 00:00 the cron runs: legacy `PunchTime` records still open are closed with a hardcoded `workingHours: '07:00'`; open `Attendance` records are closed with `autoPunchOut: true`; attendance tracking sessions are stopped with reason `server-idle`; history buffers are flushed. This guarantees no session spans two workdays, at the cost of inaccurate hours for forgotten punch-outs.

### 11.5 Live Tracking and Geofence Alert

Login or punch-in starts a tracking session → the browser reports permission state (never a coordinate) → fixes are posted to `/location/update`, capped at 60 per minute per user → stale fixes (beyond the tolerance window) are rejected and attendance-sourced fixes require an active punch-in → the tracking service upserts `EmployeeLocation`, buffers and bulk-writes `Location` history, evaluates cached fences and emits enter/exit alerts with throttling → admins see live positions, per-employee history and an alert inbox → logout or punch-out stops the session.

### 11.6 Internal Chat to Call

User searches for a colleague → opens the conversation → REST fetches history while the socket delivers new messages → typing and delivery receipts flow over the socket → recipient gets a notification unless already viewing → either party starts an audio/video call → server issues ICE servers → offer/answer/ICE are relayed → call outcome is written to `Call` and appears in paginated call history.

### 11.7 Meeting Lifecycle

Host creates an instant, scheduled or personal meeting → participants join by id or public code → waiting room holds them until admitted (or `joinBeforeHost` applies) → `/meeting` namespace tracks state and chat, `/mediasoup` creates transports and media → host can mute, remove, transfer host, assign co-host and lock → ending the meeting finalises participant times → attendance can be viewed and exported as CSV.

### 11.8 Course Completion and Certification

Admin creates a course → adds modules → uploads videos → employee enrols → each video completion updates `VideoProgress` and recalculates `CourseProgress` as completed/total → the learner can keep per-course notes → the certificate endpoint renders a PDF with a certificate id → anyone can verify by id or download publicly.

### 11.9 Quiz Assignment and Scoring

Admin builds a question bank under a category → assigns the category to employees (duplicates prevented) → the employee sees only assigned quizzes → submission is validated against the assignment and blocked if already submitted → the server grades by counting correct answers → a submission and score are stored → scores are visible to the employee and to admins per employee.

### 11.10 Recruitment Sync

Admin triggers sync → the service acquires a 10-minute Mongo lock → calls `CAREER_SOURCE_API_URL` with `X-Career-Sync-Api-Key` (3 retries, 30 s timeout) → upserts candidates by `externalCareerId` → writes `CareerSyncHistory` and releases the lock → admins advance candidate status. Deletions at the source are not propagated.

### 11.11 Employee Exit

HR initiates offboarding (reason, last working date) → clearance tasks are assigned and completed → the exit interview and handover flags are recorded → status reaches `Completed` → a SuperAdmin deletes the user in user management → the record is archived into `DeletedEmployee` and the user's sockets receive a `logout` event. Offboarding is not linked automatically to deactivation; both steps are manual.

### 11.12 Attendance, Project and Report Relationship

```mermaid
flowchart LR
    U["User"] --> A["Attendance"]
    U -->|"employee + date"| R["Report"]
    U --> P["Project (teamMembers)"]
    P --> T["Team (project ref)"]
    U --> TK["Ticket"]
    U --> TD["Todo"]
    U --> L["Leave"]
    U --> TR["TrackingSession"]
    TR --> EL["EmployeeLocation (sessionId)"]
    U --> GA["GeoFenceAlert"]
    GF["GeoFence"] --> GA
```

This is the practical backbone: identity drives attendance, location, work items and leave. The daily report is associated with attendance only by employee and `YYYY-MM-DD` date, and geo-fence alerts reference the employee and the fence, not an `EmployeeLocation` document.

---

## 12. Database Architecture

### 12.1 Overview

- **Engine:** MongoDB via Mongoose 7. No migrations; schemas are code.
- **Collections:** 54 registered models across 53 files (one file exports `Shift` and `ShiftAssignment`).
- **Referencing style:** `ObjectId` refs with `populate()`; a few embedded subdocuments (meeting settings, ticket progress, onboarding/offboarding tasks, course modules and videos, quiz answers).
- **Indexes:** declared on high-traffic lookups (unique email, unique slug, unique invoice/payment/expense ids, meeting `status + scheduledAt`, location queries).
- **Transactions:** used by attendance and regularization writes when the deployment supports them, with a documented fallback.
- **Naming:** PascalCase collection names derived from model names.

### 12.2 Collection catalogue by domain

| Group | Collections |
|---|---|
| Identity and org (15) | `User`, `Department`, `Shift`, `ShiftAssignment`, `DeletedEmployee`, `Candidate`, `Onboarding`, `Offboarding`, `Appraisal`, `Leave`, `Holiday`, `Saturday`, `Notification`, `AuditLog`, `EmailLog` |
| Attendance and location (10) | `Attendance`, `PunchTime`, `AttendanceRegularization`, `Break`, `TrackingSession`, `EmployeeLocation`, `Location`, `GeoFence`, `GeoFenceAlert`, `Report` |
| Work and collaboration (16) | `Project`, `Client`, `Team`, `Ticket`, `Comment`, `Todo`, `Event`, `Link`, `Blog`, `Category`, `Message`, `Call`, `Meeting`, `MeetingParticipant`, `MeetingMessage`, `MeetingActivity` |
| Learning and finance (13) | `Course`, `CourseProgress`, `CourseNotes`, `VideoProgress`, `Question`, `QuizAssignment`, `QuizSubmission`, `QuizScore`, `Invoice`, `Payment`, `Expense`, `CareerSyncHistory`, `CareerSyncLock` |

### 12.3 Core Identity and Organisation

```mermaid
erDiagram
    Department ||--o{ User : "groups"
    User ||--o{ ShiftAssignment : "assigned"
    Shift ||--o{ ShiftAssignment : "applies to"
    User ||--o{ Leave : "requests"
    User ||--o{ Attendance : "has"
    User ||--o{ Report : "writes"
    User ||--o{ Appraisal : "receives"
    User ||--o{ Notification : "receives"
    User ||--o{ AuditLog : "performs"
    User ||--o{ Onboarding : "onboards"
    User ||--o{ Offboarding : "exits"
    User ||--o| DeletedEmployee : "archived as"

    User {
        ObjectId _id
        string firstName
        string lastName
        string email
        string password
        string employeeCode
        string role
        string status
        number salary
        ObjectId department
        date joiningDate
        boolean trackingEnabled
    }
    Department {
        ObjectId _id
        string name
        string head
    }
    Shift {
        ObjectId _id
        string name
        string description
        string startTime
        string endTime
        number gracePeriodMinutes
        number earlyDepartureMinutes
        number maxOvertimeMinutes
        boolean isNightShift
        string color
        boolean isActive
        ObjectId createdBy
    }
    ShiftAssignment {
        ObjectId _id
        ObjectId employee
        ObjectId shift
        date effectiveFrom
        date effectiveTo
        ObjectId assignedBy
        boolean isActive
    }
    Leave {
        ObjectId _id
        ObjectId employee
        string leaveType
        date startDate
        date endDate
        number daysRequested
        string status
        ObjectId approvedBy
        ObjectId rejectedBy
        string comments
    }
    Holiday {
        ObjectId _id
        string name
        date date
    }
    Saturday {
        ObjectId _id
        date date
        boolean isWeekend
        number year
        number month
    }
    Appraisal {
        ObjectId _id
        ObjectId employee
        ObjectId reviewer
        object period
        number overallRating
        array categories
        array goals
        string status
    }
    Onboarding {
        ObjectId _id
        ObjectId employee
        date startDate
        date endDate
        string status
        array tasks
        string welcomeMessage
        ObjectId manager
        ObjectId hrContact
        array documents
    }
    Offboarding {
        ObjectId _id
        ObjectId employee
        date resignationDate
        date lastWorkingDate
        string reason
        string reasonDetails
        string status
        array tasks
        object exitInterview
        object handover
        ObjectId manager
        ObjectId hrContact
    }
    Notification {
        ObjectId _id
        ObjectId user
        string type
        string title
        string message
        ObjectId actor
        mixed data
        boolean read
        date readAt
        string dedupeKey
    }
    AuditLog {
        ObjectId _id
        ObjectId actor
        string actorName
        string action
        string entityType
        ObjectId entityId
        string severity
        string status
    }
    EmailLog {
        ObjectId _id
        string recipientEmail
        string subject
        string emailType
        string provider
        string messageId
        string status
        date sentAt
    }
    DeletedEmployee {
        ObjectId _id
        string email
        ObjectId originalUserId
        string firstName
        string lastName
        string role
        ObjectId department
        date deletionDate
        ObjectId deletedBy
        string reason
    }
    Candidate {
        ObjectId _id
        string externalCareerId
        string name
        string email
        string phone
        string position
        string status
        boolean isDeleted
    }
```

### 12.4 Attendance, Location and Daily Reporting

```mermaid
erDiagram
    User ||--o{ Attendance : "punches"
    User ||--o{ PunchTime : "legacy punches"
    User ||--o{ AttendanceRegularization : "requests"
    Attendance |o--o{ AttendanceRegularization : "originalAttendance"
    User ||--o{ Break : "takes"
    User ||--o{ TrackingSession : "opens"
    User ||--o| EmployeeLocation : "latest fix"
    User ||--o{ Location : "history"
    TrackingSession |o--o{ EmployeeLocation : "sessionId"
    TrackingSession |o--o{ Location : "sessionId"
    GeoFence ||--o{ GeoFenceAlert : "detects"
    User ||--o{ GeoFenceAlert : "involved in"
    User ||--o{ Report : "files"

    Attendance {
        ObjectId _id
        ObjectId employeeId
        date date
        string dateKey
        date punchInTime
        string punchInSelfie
        object punchInLocation
        date punchOutTime
        string punchOutSelfie
        object punchOutLocation
        number totalWorkingMinutes
        string status
        boolean autoPunchOut
        string verificationStatus
    }
    PunchTime {
        ObjectId _id
        ObjectId employee
        date punchInTime
        date punchOutTime
        number totalDuration
    }
    AttendanceRegularization {
        ObjectId _id
        ObjectId employee
        date date
        string type
        date requestedPunchIn
        date requestedPunchOut
        object requestedLocation
        string reason
        string status
        ObjectId reviewedBy
        string reviewComments
        ObjectId originalAttendance
    }
    Break {
        ObjectId _id
        ObjectId employee
        string action
        string reason
        date timestamp
        string date
        ObjectId addedBy
    }
    TrackingSession {
        ObjectId _id
        ObjectId employeeId
        string source
        ObjectId attendanceSessionId
        string status
        date startedAt
        date endedAt
        string stopReason
        date lastLocationAt
    }
    EmployeeLocation {
        ObjectId _id
        ObjectId employeeId
        number latitude
        number longitude
        number accuracy
        date timestamp
        string address
        string trackingSource
        ObjectId attendanceSessionId
        ObjectId sessionId
        string trackingStatus
    }
    Location {
        ObjectId _id
        ObjectId employeeId
        number latitude
        number longitude
        number accuracy
        date timestamp
        string trackingSource
        ObjectId attendanceSessionId
        ObjectId sessionId
        string trackingStatus
        date expiresAt
        boolean isLatest
    }
    GeoFence {
        ObjectId _id
        string name
        number centerLatitude
        number centerLongitude
        number radius
        string color
        boolean isActive
        ObjectId createdBy
        boolean alertOnEnter
        boolean alertOnExit
    }
    GeoFenceAlert {
        ObjectId _id
        ObjectId employeeId
        ObjectId geoFenceId
        string geoFenceName
        string alertType
        number employeeLatitude
        number employeeLongitude
        number distance
        boolean isRead
        boolean isResolved
    }
    Report {
        ObjectId _id
        ObjectId employee
        string description
        string startTime
        number breakDuration
        string endTime
        string workingHours
        string totalHours
        string date
        string note
    }
```

### 12.5 Work, Communication and Content

```mermaid
erDiagram
    Client ||--o{ Project : "owns"
    Project ||--o{ Team : "staffed by"
    Project }o--o{ User : "teamMembers"
    User ||--o{ Team : "manages"
    User ||--o{ Ticket : "assigned"
    Ticket ||--o{ Comment : "discussed in"
    User ||--o{ Todo : "owns"
    User ||--o{ Message : "sends"
    User ||--o{ Call : "places"
    User ||--o{ Meeting : "hosts"
    Meeting ||--o{ MeetingParticipant : "includes"
    Meeting ||--o{ MeetingMessage : "contains"
    Meeting ||--o{ MeetingActivity : "logs"
    User ||--o{ Blog : "authors"

    Client {
        ObjectId _id
        string profile
        string name
        string email
        string about
        string country
        string state
        string city
        string status
    }
    Project {
        ObjectId _id
        string name
        string description
        string technology
        ObjectId client
        array teamMembers
        date startDate
        string status
    }
    Team {
        ObjectId _id
        string name
        ObjectId manager
        array teamMembers
        ObjectId project
        string status
    }
    Ticket {
        ObjectId _id
        string title
        ObjectId employee
        string priority
        date dueDate
        string description
        array progress
        number currentProgress
    }
    Comment {
        ObjectId _id
        ObjectId ticket
        ObjectId user
        string message
        array attachments
    }
    Todo {
        ObjectId _id
        string title
        ObjectId employee
        date dueDate
        string priority
        string status
        string description
        ObjectId createdBy
    }
    Message {
        ObjectId _id
        ObjectId sender
        ObjectId receiver
        string message
        boolean read
        object file
        array reactions
        boolean deletedForSender
        boolean deletedForReceiver
        boolean isDeletedForEveryone
    }
    Call {
        ObjectId _id
        ObjectId callerId
        ObjectId receiverId
        string callType
        string callStatus
        date startedAt
        date answeredAt
        date endedAt
        number duration
    }
    Meeting {
        ObjectId _id
        string meetingId
        string title
        string description
        ObjectId hostId
        array coHosts
        array invitedUsers
        string meetingType
        date scheduledAt
        date startedAt
        date endedAt
        number duration
        string status
        object settings
    }
    MeetingParticipant {
        ObjectId _id
        ObjectId meetingId
        ObjectId userId
        string guestName
        string participantType
        date joinedAt
        date leftAt
        number duration
        string connectionState
    }
    MeetingMessage {
        ObjectId _id
        ObjectId meetingId
        ObjectId participantId
        string senderName
        string senderType
        string message
        string messageType
        boolean isDeleted
    }
    MeetingActivity {
        ObjectId _id
        ObjectId meetingId
        ObjectId actorId
        string action
        date createdAt
    }
    Event {
        ObjectId _id
        string name
        date date
    }
    Link {
        ObjectId _id
        string type
        string title
        string url
        string image
        string file
    }
    Blog {
        ObjectId _id
        string title
        string excerpt
        string content
        string featuredImage
        array sections
        string status
        array tags
        ObjectId author
        string slug
    }
    Category {
        ObjectId _id
        string name
        string description
        string status
        ObjectId createdBy
    }
```

### 12.6 Learning and Finance

```mermaid
erDiagram
    User ||--o{ CourseProgress : "enrolled"
    Course ||--o{ CourseProgress : "tracks"
    Course ||--o{ VideoProgress : "tracks"
    Course ||--o{ CourseNotes : "annotated by"
    User ||--o{ VideoProgress : "watches"
    User ||--o{ CourseNotes : "writes"
    User ||--o{ Course : "creates"
    Category ||--o{ Course : "classifies"
    User ||--o{ QuizAssignment : "assigned"
    Question ||--o{ QuizAssignment : "includes"
    Question ||--o{ QuizSubmission : "answered in"
    User ||--o{ QuizSubmission : "submits"
    User ||--o{ QuizScore : "earns"
    Client ||--o{ Invoice : "billed"
    User ||--o{ Payment : "receives"

    Course {
        ObjectId _id
        string title
        string description
        string thumbnailImage
        ObjectId category
        string status
        array enrolledUsers
        array modules
    }
    CourseProgress {
        ObjectId _id
        ObjectId user
        ObjectId course
        number progress
        number watchedTime
        number totalDuration
        boolean completed
        string certificateId
        date lastWatchedAt
    }
    VideoProgress {
        ObjectId _id
        ObjectId user
        ObjectId course
        string moduleId
        string videoId
        number progress
        number watchedTime
        number totalDuration
        boolean completed
    }
    CourseNotes {
        ObjectId _id
        ObjectId user
        ObjectId course
        array notes
    }
    Question {
        ObjectId _id
        string question_text
        string option_a
        string option_b
        string option_c
        string option_d
        string correct_option
        string difficulty
        string category
    }
    QuizAssignment {
        ObjectId _id
        ObjectId employee_id
        ObjectId question_id
        date assigned_on
        date due_date
    }
    QuizSubmission {
        ObjectId _id
        ObjectId employee_id
        ObjectId question_id
        string selected_option
        date submitted_on
    }
    QuizScore {
        ObjectId _id
        ObjectId employee_id
        number score
        number total_questions
        date submitted_on
    }
    Invoice {
        ObjectId _id
        string invoiceNo
        ObjectId client
        date date
        string type
        string status
        number amount
    }
    Payment {
        ObjectId _id
        string paymentId
        ObjectId employee
        string reason
        date date
        string type
        number amount
    }
    Expense {
        ObjectId _id
        string expenseId
        string item
        string orderBy
        string from
        date date
        string status
        string type
        number amount
    }
    CareerSyncHistory {
        ObjectId _id
        date syncDate
        string status
        number totalFetched
        number newRecords
        number updatedRecords
        number deletedRecords
        number unchangedRecords
        ObjectId triggeredBy
    }
    CareerSyncLock {
        ObjectId _id
        date lockedAt
        ObjectId lockedBy
    }
```

### 12.7 Data-integrity observations

- The legacy `PunchTime` collection duplicates `Attendance` and must be kept in sync by every attendance path, including the midnight cron. This is a standing consistency risk.
- `Attendance` has no `trackingSessionId`; the link is stored in the other direction as `TrackingSession.attendanceSessionId`. The doc-level "one attendance session per employee per workday" rule is enforced by a partial unique index on `{ dateKey, employeeId }`, so legacy documents without `dateKey` escape it.
- `EmployeeLocation` is a **latest-fix pointer**: exactly one document per employee (`employeeId` unique) and it is only overwritten when the incoming fix is newer (`upsertIfNewer`). `Location` is the append-only history with a TTL index on `expiresAt` (default 90 days) and a legacy `isLatest` flag. Both carry the same coordinates, so they can drift if a writer bypasses the service.
- `DeletedEmployee` is a snapshot keyed by email with `originalUserId`, not a foreign-keyed archive; restoring an employee requires manual work.
- Ticket completion has no status field — only `currentProgress` — so "done" is inferred from a number reaching 100.
- Quiz scores exist in both `QuizSubmission` and `QuizScore`, which can diverge if one write fails; `QuizScore` has no link back to `Question`.
- `Report.date` is a `YYYY-MM-DD` string, while `Attendance.date` is a `Date` plus a `YYYY-MM-DD` `dateKey`; joins between the two are string-format dependent.
- `Notification.type` enum omits values that controllers actually emit (for example `attendance_regularization_requested`, `attendance_regularization_status`, `shift_assigned`, `test_notification`). With Mongoose validation these inserts fail.
- No collection enforces a tenant/company boundary; the system is single-tenant by design.

---

## 13. API Documentation

All paths are relative to the server root and prefixed with `/api`. "Any auth" means a valid JWT for any role. "Admin+" means role hierarchy `Admin` or `SuperAdmin`.

### 13.1 Authentication (`/api/auth`)

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/auth/signup` | Public (rate limited) | Creates an `Employee`; optional file upload |
| POST | `/auth/login` | Public (rate limited) | Returns user + access + refresh tokens |
| POST | `/auth/refresh-token` | Public | Issues a new access token; no revocation check |
| POST | `/auth/forgot-password` | Public (rate limited) | Sends a reset link |
| POST | `/auth/reset-password` | Public | Consumes a SHA-256-hashed reset token |

### 13.2 Users (`/api/users`)

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/users/me` | Any auth | Current profile |
| GET | `/users` | Any auth | Directory projection; supports pagination/role/status filters |
| POST | `/users/dashboard-preferences` | Any auth | Saves widget preferences |
| GET | `/users/dashboard-preferences` | Any auth | Reads preferences |
| POST | `/users/subscribe-push` | Any auth | Stores a Web Push subscription |
| POST | `/users/unsubscribe-push` | Any auth | Removes a subscription |
| GET | `/users/:id` | Any auth | Personnel projection rules enforced in controller |
| POST | `/users` | Admin+ | Creates an employee; file upload |
| PUT | `/users/:id` | Any auth (self or privileged) | Field whitelists enforced in controller |
| DELETE | `/users/:id` | SuperAdmin | Soft-deletes then hard-deletes; forces logout |

### 13.3 Departments (`/api/departments`)

| Method | Path | Access |
|---|---|---|
| GET | `/departments` | Any auth |
| GET | `/departments/:id` | Admin+ |
| POST | `/departments` | Admin+ |
| PUT | `/departments/:id` | Admin+ |
| DELETE | `/departments/:id` | Admin+ |

### 13.4 Shifts (`/api/shifts`)

| Method | Path | Access |
|---|---|---|
| GET | `/shifts/my-shift` | Any auth |
| GET | `/shifts/assignments` | Admin, SuperAdmin, HR, Manager |
| POST | `/shifts/assign` | Admin, SuperAdmin, HR |
| DELETE | `/shifts/assignments/:id` | Admin, SuperAdmin, HR, Manager |
| GET | `/shifts` | Admin, SuperAdmin, HR |
| POST | `/shifts` | Admin, SuperAdmin, HR |
| GET | `/shifts/:id` | Admin, SuperAdmin, HR |
| PUT | `/shifts/:id` | Admin, SuperAdmin, HR |
| DELETE | `/shifts/:id` | Admin, SuperAdmin |

### 13.5 Attendance and Punch (`/api/attendance`, `/api/punches`)

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/attendance/punch-in` | Any auth | Multipart selfie + coordinates |
| POST | `/attendance/punch-out` | Any auth | Multipart selfie + coordinates |
| POST | `/attendance/in` | Any auth | Alias of punch-in |
| POST | `/attendance/out` | Any auth | Alias of punch-out |
| GET | `/attendance/today` | Any auth | Today's session |
| GET | `/attendance/history` | Any auth | Filters, search, pagination |
| GET | `/attendance/my-attendance` | Any auth | Self history |
| GET | `/attendance/current-location` | Any auth | Last known punch location |
| GET | `/attendance/:id/selfie/:type` | Any auth | Streams the stored image |
| GET | `/attendance/:id` | Any auth | Single record |
| POST | `/punches/in` | Any auth | Legacy-compatible punch-in |
| POST | `/punches/out` | Any auth | Legacy-compatible punch-out |
| GET | `/punches` | Any auth | Punch list |
| GET | `/punches/status` | Any auth | Current punch state |

### 13.6 Attendance Regularization (`/api/attendance-regularization`)

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/attendance-regularization` | Any auth | Optional `supportingDocument` upload |
| GET | `/attendance-regularization` | Any auth | Self or team scope |
| GET | `/attendance-regularization/:id` | Any auth | Ownership enforced |
| PUT | `/attendance-regularization/:id/status` | Admin, SuperAdmin, HR, Manager | Applies correction transactionally |
| DELETE | `/attendance-regularization/:id` | Any auth | Cancels own pending request |

### 13.7 Breaks (`/api/breaks`)

| Method | Path | Access |
|---|---|---|
| POST | `/breaks` | Any auth |
| POST | `/breaks/admin` | Admin, SuperAdmin |
| GET | `/breaks` | Any auth |
| GET | `/breaks/employees` | Admin, SuperAdmin |
| GET | `/breaks/duration` | Any auth |
| GET | `/breaks/status` | Any auth |

### 13.8 Leaves (`/api/leaves`)

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/leaves` | Any auth | No balance check at request time |
| GET | `/leaves` | Any auth | Scoped by role |
| PUT | `/leaves/:id/status` | Admin, SuperAdmin, Manager | HR is not permitted |
| PUT | `/leaves/:id` | Admin+ | Administrative edit |
| DELETE | `/leaves/:id` | SuperAdmin | |

### 13.9 Holidays (`/api/holidays`)

| Method | Path | Access |
|---|---|---|
| GET | `/holidays` | Any auth |
| GET | `/holidays/:id` | Any auth |
| POST | `/holidays` | Admin+ |
| PUT | `/holidays/:id` | Admin+ |
| DELETE | `/holidays/:id` | Admin+ |
| POST | `/holidays/test-push` | Admin+ |

### 13.10 Saturdays (`/api/saturdays`)

| Method | Path | Access |
|---|---|---|
| GET | `/saturdays` | Any auth |
| GET | `/saturdays/all` | Any auth |
| POST | `/saturdays` | Admin+ |
| PUT | `/saturdays/:id` | Admin+ |
| DELETE | `/saturdays/:id` | SuperAdmin |
| POST | `/saturdays/bulk-update` | Admin+ |

### 13.11 Daily Reports (`/api/reports`)

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/reports` | Any auth | One per employee per day |
| GET | `/reports` | Any auth | Filters and scoping |
| GET | `/reports/:id/attendance` | Any auth | Declared before `/:id` |
| GET | `/reports/:id` | Any auth | |
| PUT | `/reports/:id` | Any auth | Owner |
| DELETE | `/reports/:id` | Any auth | Owner |

### 13.12 Live Location (`/api/location`)

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/location/update` | Any auth | Rate limited (60/min default) |
| POST | `/location/stop` | Any auth | Stops tracking |
| GET | `/location/my-location` | Any auth | Own last position |
| POST | `/location/consent/give` | Any auth | Records consent |
| POST | `/location/consent/revoke` | Any auth | Revokes consent |
| GET | `/location/consent` | Any auth | Consent state |
| POST | `/location/session/start` | Any auth | Rate limited (30/min) |
| POST | `/location/session/stop` | Any auth | Ends session |
| POST | `/location/permission` | Any auth | Device permission state only |
| GET | `/location/tracking-status` | Any auth | Own status |
| GET | `/location/live` | Admin, SuperAdmin | Live map feed |
| GET | `/location/stats` | Admin, SuperAdmin | Aggregate statistics |
| GET | `/location/history/:employeeId` | Admin, SuperAdmin | Paginated samples |
| GET | `/location/current/:employeeId` | Admin, SuperAdmin | Latest fix |
| GET | `/location/status/:employeeId` | Admin, SuperAdmin | Tracking state |
| GET | `/location/employees` | Admin, SuperAdmin | Picker data |

### 13.13 Geo-fencing (`/api/geofence`)

| Method | Path | Access |
|---|---|---|
| GET | `/geofence/alerts` | Admin+ |
| GET | `/geofence/alerts/count` | Admin+ |
| PUT | `/geofence/alerts/:id/read` | Admin+ |
| PUT | `/geofence/alerts/:id/resolve` | Admin+ |
| POST | `/geofence/create` | Admin+ |
| GET | `/geofence` | Admin+ |
| GET | `/geofence/:id` | Admin+ |
| PUT | `/geofence/:id` | Admin+ |
| DELETE | `/geofence/:id` | Admin+ |

### 13.14 Projects and Clients

| Method | Path | Access |
|---|---|---|
| GET | `/projects` | Any auth (member-scoped) |
| GET | `/projects/:id` | Any auth |
| POST | `/projects` | Admin+ |
| PUT | `/projects/:id` | Admin+ |
| DELETE | `/projects/:id` | SuperAdmin |
| GET | `/clients` | Admin+ |
| GET | `/clients/:id` | Admin+ |
| POST | `/clients` | Admin+ |
| PUT | `/clients/:id` | Admin+ |
| DELETE | `/clients/:id` | SuperAdmin |

### 13.15 Teams

| Method | Path | Access |
|---|---|---|
| GET | `/teams` | Any auth |
| POST | `/teams` | Admin+ |
| DELETE | `/teams/:id` | Admin+ |

### 13.16 Tickets and Comments

| Method | Path | Access |
|---|---|---|
| GET | `/tickets` | Any auth |
| GET | `/tickets/:id` | Any auth |
| POST | `/tickets` | Admin+ |
| PUT | `/tickets/:id` | Any auth (assignee/privileged) |
| DELETE | `/tickets/:id` | SuperAdmin |
| GET | `/comments/:ticketId` | Any auth |
| POST | `/comments/:ticketId` | Any auth (up to 10 attachments) |
| DELETE | `/comments/:commentId` | Any auth (author/privileged) |

### 13.17 Todos

| Method | Path | Access |
|---|---|---|
| GET | `/todos` | Any auth |
| GET | `/todos/employee/:employeeId` | Any auth |
| GET | `/todos/:id` | Any auth |
| POST | `/todos` | Admin+ |
| PUT | `/todos/:id` | Any auth |
| DELETE | `/todos/:id` | Admin+ |

### 13.18 Recruitment (`/api/candidates`)

| Method | Path | Access |
|---|---|---|
| GET | `/candidates/fetch-save` | Admin+ |
| POST | `/candidates/sync` | Admin+ |
| GET | `/candidates` | Admin+ |
| PUT | `/candidates/:id/status` | Admin+ |

### 13.19 Onboarding (`/api/onboarding`)

| Method | Path | Access |
|---|---|---|
| GET | `/onboarding` | Admin, SuperAdmin, HR, Manager |
| GET | `/onboarding/:id` | Admin, SuperAdmin, HR, Manager, Employee |
| POST | `/onboarding` | Admin, SuperAdmin, HR |
| PUT | `/onboarding/:id` | Admin, SuperAdmin, HR, Manager |
| DELETE | `/onboarding/:id` | Admin, SuperAdmin, HR |
| PUT | `/onboarding/:id/tasks/:taskId` | All roles |
| POST | `/onboarding/:id/tasks` | Admin, SuperAdmin, HR, Manager |

### 13.20 Offboarding (`/api/offboarding`)

| Method | Path | Access |
|---|---|---|
| GET | `/offboarding` | Admin, HR, Manager |
| GET | `/offboarding/:id` | Admin, HR, Manager, Employee |
| POST | `/offboarding` | Admin, HR |
| PUT | `/offboarding/:id` | Admin, HR, Manager |
| DELETE | `/offboarding/:id` | Admin, HR |
| PUT | `/offboarding/:id/tasks/:taskId` | Admin, HR, Manager, Employee (SuperAdmin is not in this exact array) |
| POST | `/offboarding/:id/tasks` | Admin, HR, Manager |

### 13.21 Appraisals

| Method | Path | Access |
|---|---|---|
| GET | `/appraisals` | All roles |
| GET | `/appraisals/:id` | All roles |
| POST | `/appraisals` | Admin, SuperAdmin, HR, Manager |
| PUT | `/appraisals/:id` | All roles |
| DELETE | `/appraisals/:id` | Admin, SuperAdmin, HR |
| POST | `/appraisals/:id/submit` | All roles |
| POST | `/appraisals/:id/review` | Admin, SuperAdmin, HR, Manager |

### 13.22 Learning (`/api/courses`)

| Method | Path | Access |
|---|---|---|
| GET | `/courses` | Any auth |
| GET | `/courses/:id` | Any auth |
| POST | `/courses` | Admin+ |
| PUT | `/courses/:id` | Admin+ |
| DELETE | `/courses/:id` | SuperAdmin |
| POST | `/courses/:id/enroll` | Any auth |
| POST | `/courses/:id/unenroll` | Any auth |
| GET | `/courses/:id/progress` | Any auth |
| PUT | `/courses/:id/modules/:moduleId/videos/:videoId/progress` | Any auth |
| GET | `/courses/:id/modules/:moduleId/videos/:videoId/progress` | Any auth |
| GET | `/courses/:id/certificate` | Any auth |
| POST | `/courses/verify-certificate` | Public |
| GET | `/courses/download-certificate/:certificateId` | Public |
| GET | `/courses/:id/notes` | Any auth |
| POST | `/courses/:id/notes` | Any auth |
| PUT | `/courses/:id/notes/:noteId` | Any auth |
| DELETE | `/courses/:id/notes/:noteId` | Any auth |
| POST | `/courses/:id/modules` | Admin+ |
| PUT | `/courses/:id/modules/:moduleId` | Admin+ |
| DELETE | `/courses/:id/modules/:moduleId` | Admin+ |
| POST | `/courses/:id/modules/:moduleId/videos` | Admin+ |
| PUT | `/courses/:id/modules/:moduleId/videos/:videoId` | Admin+ |
| DELETE | `/courses/:id/modules/:moduleId/videos/:videoId` | Admin+ |

### 13.23 Quizzes (`/api/quiz`)

| Method | Path | Access |
|---|---|---|
| POST | `/quiz/admin/question` | Admin+ |
| GET | `/quiz/admin/questions` | Admin+ |
| PUT | `/quiz/admin/question/:id` | Admin+ |
| DELETE | `/quiz/admin/question/:id` | Admin+ |
| POST | `/quiz/admin/assign-quiz` | Admin+ |
| GET | `/quiz/admin/assignments` | Admin+ |
| PUT | `/quiz/admin/assignment/:id` | Admin+ |
| DELETE | `/quiz/admin/assignment/:id` | Admin+ |
| GET | `/quiz/employee/quizzes` | Any auth |
| POST | `/quiz/employee/submit-quiz` | Any auth |
| GET | `/quiz/scores` | Any auth |
| GET | `/quiz/scores/:employee_id` | Admin+ |

### 13.24 Chat (`/api/chats`)

| Method | Path | Access |
|---|---|---|
| POST | `/chats/send` | Any auth (file upload supported) |
| GET | `/chats/messages/:userId` | Any auth |
| GET | `/chats/users` | Any auth |
| GET | `/chats/unread-count` | Any auth |
| GET | `/chats/user/:userId` | Any auth |
| PUT | `/chats/read/:userId` | Any auth |
| POST | `/chats/react/:messageId` | Any auth |
| GET | `/chats/search-users` | Any auth |
| GET | `/chats/calls` | Any auth |
| DELETE | `/chats/delete-for-me/:messageId` | Any auth |
| DELETE | `/chats/delete-for-everyone/:messageId` | Any auth (sender) |
| GET | `/chats/ice-servers` | Any auth |

### 13.25 Meetings (`/api/meetings`)

| Method | Path | Access |
|---|---|---|
| GET | `/meetings/code/:meetingId` | Public |
| POST | `/meetings` | Any auth |
| GET | `/meetings` | Any auth |
| GET | `/meetings/history` | Any auth |
| GET | `/meetings/ice-servers` | Any auth |
| GET | `/meetings/:meetingId` | Any auth |
| PUT | `/meetings/:meetingId` | Any auth (host/privileged) |
| DELETE | `/meetings/:meetingId` | Any auth (host/privileged) |
| POST | `/meetings/:meetingId/join` | Public (rate limited) |
| GET | `/meetings/:meetingId/participant-status` | Public |
| POST | `/meetings/:meetingId/leave` | Public |
| POST | `/meetings/:meetingId/start` | Any auth (host) |
| POST | `/meetings/:meetingId/end` | Any auth (host) |
| POST | `/meetings/:meetingId/admit` | Any auth (host/cohost) |
| POST | `/meetings/:meetingId/admit-all` | Any auth (host/cohost) |
| POST | `/meetings/:meetingId/reject` | Any auth (host/cohost) |
| GET | `/meetings/:meetingId/participants` | Any auth |
| GET | `/meetings/:meetingId/messages` | Public |
| GET | `/meetings/:meetingId/attendance` | Any auth |
| GET | `/meetings/:meetingId/attendance/export` | Any auth (CSV) |
| POST | `/meetings/:meetingId/transfer-host` | Any auth (host) |
| POST | `/meetings/:meetingId/cohost` | Any auth (host) |
| POST | `/meetings/:meetingId/moderate` | Any auth (host/cohost) |
| POST | `/meetings/:meetingId/lock` | Any auth (host) |

### 13.26 Notifications (`/api/notifications`)

| Method | Path | Access |
|---|---|---|
| GET | `/notifications/user/:userId` | Any auth (self only) |
| GET | `/notifications/user/:userId/unread-count` | Any auth (self only) |
| PUT | `/notifications/:notificationId/read` | Any auth (own records) |
| PUT | `/notifications/user/:userId/read-all` | Any auth (self only) |
| DELETE | `/notifications/cleanup` | Admin, SuperAdmin (enforced in controller) |

### 13.27 Blogs and Categories

| Method | Path | Access |
|---|---|---|
| GET | `/blogs` | Any auth |
| GET | `/blogs/:slug` | Any auth |
| POST | `/blogs` | Admin+ |
| PUT | `/blogs/:slug` | Admin+ |
| DELETE | `/blogs/:slug` | Admin+ |
| GET | `/categories` | Any auth |
| GET | `/categories/:id` | Any auth |
| POST | `/categories` | Admin+ |
| PUT | `/categories/:id` | Admin+ |
| DELETE | `/categories/:id` | SuperAdmin |

### 13.28 Events and Links

| Method | Path | Access |
|---|---|---|
| GET | `/events` | Any auth |
| GET | `/events/:id` | Any auth |
| POST | `/events` | Admin+ |
| PUT | `/events/:id` | Admin+ |
| DELETE | `/events/:id` | SuperAdmin |
| GET | `/links` | Any auth |
| GET | `/links/:id` | Any auth |
| POST | `/links` | Admin+ (file upload) |
| PUT | `/links/:id` | Admin+ (file upload) |
| DELETE | `/links/:id` | SuperAdmin |

### 13.29 Accounts: Invoices, Payments, Expenses

| Method | Path | Access |
|---|---|---|
| GET | `/invoices` | Admin+ |
| GET | `/invoices/:id` | Admin+ |
| POST | `/invoices` | Admin+ |
| PUT | `/invoices/:id` | Admin+ |
| DELETE | `/invoices/:id` | SuperAdmin |
| GET | `/payments` | Admin+ |
| GET | `/payments/:id` | Admin+ |
| POST | `/payments` | Admin+ |
| PUT | `/payments/:id` | Admin+ |
| DELETE | `/payments/:id` | SuperAdmin |
| GET | `/expenses` | Admin+ |
| GET | `/expenses/:id` | Admin+ |
| POST | `/expenses` | Admin+ |
| PUT | `/expenses/:id` | Admin+ |
| DELETE | `/expenses/:id` | SuperAdmin |

### 13.30 Audit Logs and Uploads

| Method | Path | Access |
|---|---|---|
| GET | `/audit-logs` | Admin, SuperAdmin (router-level) |
| GET | `/audit-logs/:id` | Admin, SuperAdmin |
| GET | `/audit-logs/stats/summary` | Admin, SuperAdmin |
| GET | `/audit-logs/export/csv` | Admin, SuperAdmin |
| POST | `/uploads/image` | Any auth |
| POST | `/uploads/profile-picture/:userId?` | Any auth |
| GET | `/uploads/gallery/:userId?` | Any auth |
| GET | `/uploads/gallery-all` | Admin+ |
| DELETE | `/uploads/profile-picture/:userId/:pictureUrl` | Any auth (owner) |

### 13.31 Webhooks and Health

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/webhooks/brevo` | Public (HMAC verified when secret configured) | Email delivery events |
| GET | `/health` | Public | Process and database status |

### 13.32 Socket event surface

| Namespace / direction | Event | Purpose |
|---|---|---|
| default / client→server | `update-presence`, `user:presence:update`, `user:section:update`, `user:heartbeat`, `user:presence:offline`, `join` | Presence, section and heartbeat state |
| default / client→server | `tracking:join`, `tracking:start`, `tracking:stop` | Tracking room and session control |
| default / client→server | `chat:conversation:open`, `chat:conversation:close`, `chat:typing:start`, `chat:typing:stop`, `chat:message:delivered`, `chat:presence:sync` | Chat presence and receipts |
| default / client→server | `call:initiate`, `call:accept`, `call:reject`, `call:end`, `call:offer`, `call:answer`, `call:ice-candidate`, `call:ice-restart-request`, `call:probe` | Call lifecycle and WebRTC signalling |
| default / server→client | `notification:new`, `punch-in`, `punch-out`, `reportCreated`, `new_login`, `logout`, `newMessage`, `chat:message:read`, `chat:unread:update`, `messageDeleted`, `messageReactionUpdated` | Business and realtime events |
| `/meeting` / client→server | `meeting:leave`, `meeting:toggle-audio`, `meeting:toggle-video`, `meeting:screen-share:start`, `meeting:screen-share:stop`, `meeting:chat:send`, `meeting:chat:reaction`, `meeting:moderate`, `meeting:transfer-host`, `meeting:cohost`, `meeting:lock`, `meeting:settings:update`, `meeting:raise-hand`, `meeting:mute-all`, `meeting:reaction` | Meeting state and moderation |
| `/mediasoup` / client→server | `mediasoup:getRouterRtpCapabilities`, `mediasoup:createProducerTransport`, `mediasoup:connectProducerTransport`, `mediasoup:produce`, `mediasoup:createConsumerTransport`, `mediasoup:connectConsumerTransport`, `mediasoup:consume`, `mediasoup:resumeConsumer`, `mediasoup:getProducers`, `mediasoup:closeProducer`, `mediasoup:toggleProducer`, `mediasoup:leave` | SFU transports, producers and consumers |
| all namespaces | `disconnect` | Per-namespace cleanup (4 handlers) |

---

## 14. Roles and Permission Matrix

Legend: ✔ full access · ◐ scoped or conditional · ✖ no access · — not applicable.

| Module | Employee | HR | Manager | Admin | SuperAdmin |
|---|---|---|---|---|---|
| Auth / self profile | ✔ | ✔ | ✔ | ✔ | ✔ |
| Employee directory | ✔ read | ✔ | ✔ | ✔ | ✔ |
| Create/edit/delete user | ✖ | ✖ | ✖ | ✔ create/edit | ✔ + delete |
| Departments | read | read | read | ✔ | ✔ |
| Shifts (definition) | ✖ | ✔ | ✖ | ✔ | ✔ |
| Shift assignments | self view | ✔ | ◐ view/deactivate | ✔ | ✔ |
| Attendance punch | ✔ self | ✔ self | ✔ self | ✔ self | ✔ self |
| Attendance history | self | ◐ | ◐ team | ✔ | ✔ |
| Regularization | ✔ own | ✔ approve | ◐ team approve | ✔ | ✔ |
| Breaks | ✔ | ✔ | ✔ | ✔ + admin create | ✔ + admin create |
| Leaves | ✔ own | ✖ approve **¹** | ◐ team approve | ✔ | ✔ |
| Holidays | read | read | read | ✔ | ✔ |
| Saturdays | read | read | read | ✔ | ✔ |
| Daily reports | ✔ own | ✔ own | ✔ own | ✔ own | ✔ own |
| Live tracking | self consent | self | ✖ admin views | ✔ admin views | ✔ |
| Geo-fences / alerts | ✖ | ✖ | ✖ | ✔ | ✔ |
| Projects | ◐ member | ◐ | ◐ | ✔ | ✔ + delete |
| Clients | ✖ | ✖ | ✖ | ✔ | ✔ + delete |
| Teams | read | read | read | ✔ create/delete | ✔ |
| Tickets | ◐ assignee | ◐ | ◐ | ✔ create | ✔ + delete |
| Todos | ◐ own | ◐ | ◐ | ✔ create/delete | ✔ |
| Recruitment | ✖ | ✖ | ✖ | ✔ | ✔ |
| Onboarding | ◐ tasks | ✔ | ◐ | ✔ | ✔ |
| Offboarding | ◐ tasks | ✔ | ◐ | ✔ | ✔ |
| Appraisals | ◐ own | ✔ | ✔ | ✔ | ✔ |
| Courses (learn) | ✔ | ✔ | ✔ | ✔ | ✔ |
| Course authoring | ✖ | ✖ | ✖ | ✔ | ✔ + delete |
| Quizzes | ◐ assigned | ◐ | ◐ | ✔ admin | ✔ |
| Chat / calls | ✔ | ✔ | ✔ | ✔ | ✔ |
| Meetings | ✔ | ✔ | ✔ | ✔ | ✔ |
| Notifications | own | own | own | own | own |
| Blogs / categories | read | read | read | ✔ | ✔ delete category |
| Events | read | read | read | ✔ | ✔ + delete |
| Links | read | read | read | ✔ | ✔ + delete |
| Invoices / payments / expenses | ✖ | ✖ | ✖ | ✔ | ✔ + delete |
| Payroll view | ✖ | ✖ | ✖ | ✔ (frontend only) | ✔ (frontend only) |
| Audit logs | ✖ | ✖ | ✖ | ✔ | ✔ |
| Uploads | own | own | own | ✔ + all gallery | ✔ |

**¹** Leave approval uses the exact array `['Admin','SuperAdmin','Manager']`, which excludes `HR`. This is a genuine inconsistency with the HR role's other people-operations privileges.

### 14.1 Where frontend and backend disagree

| Capability | Backend allows | Frontend shows/permits |
|---|---|---|
| Chat | All roles | Hidden for some exact roles |
| Todos | All roles | Hidden for some exact roles |
| Blog read | All roles | Hidden for some exact roles |
| Shift management | HR allowed | `requiredRole="Admin"` blocks HR |
| Performance | HR/Manager allowed | `requiredRole="Admin"` blocks both |
| Offboarding | Admin/HR/Manager | No route at all |
| Payroll | Data is `/users` | Guarded as an Admin page only |

---

## 15. Integrations

### 15.1 Integration inventory

| Integration | Direction | Mechanism | Configuration (names only) | Failure handling |
|---|---|---|---|---|
| Brevo (email) | Outbound | HTTPS REST API, Handlebars templates | `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME` | Up to 3 in-process retries with exponential backoff on 429/5xx; failures logged to `EmailLog`; no durable queue |
| Brevo webhook | Inbound | `POST /api/webhooks/brevo`, HMAC signature | Webhook secret env var | Signature skipped if secret unset (insecure fallback) |
| Cloudinary | Outbound | SDK upload from multer buffers | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Falls back to local `/api/uploads` |
| Web Push | Outbound | VAPID + browser Push API | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | 410 responses delete the subscription |
| Career source API | Inbound pull | REST, `X-Career-Sync-Api-Key` | `CAREER_SOURCE_API_URL`, `CAREER_SYNC_API_KEY` | 3 retries, 30 s timeout, lock released |
| Google Maps | Frontend | JS SDK / tiles | `VITE_GOOGLE_MAPS_API_KEY` | Map fails silently if key invalid |
| Leaflet / OSM | Frontend | Tiles + GeoJSON | none | Depends on tile availability |
| STUN/TURN | Both | ICE configuration | `STUN_SERVER_URL`, `TURN_SERVER_URL`, `TURN_USERNAME`, `TURN_PASSWORD`, `TURN_STATIC_AUTH_SECRET` | Falls back to public STUN |
| mediasoup SFU | Internal | Worker processes over UDP | Worker/announced IP env vars | Media fails; signalling remains |
| MediaPipe | Frontend | WASM model in browser | none | Face check degrades gracefully |
| MongoDB | Internal | Mongoose driver | `MONGO_URI` | Localhost URI when unset; otherwise retries the configured URI every 5 s |

### 15.2 Integration characteristics

- **Email:** 17 content templates plus a base layout cover welcome, account verification, invitation, joining, onboarding, password reset/change, leave applied/approved/rejected, meeting invitation, offboarding, payroll/payslip notification, profile update, task assignment and attendance alerts. Delivery events flow back through the Brevo webhook and are recorded in `EmailLog`.
- **Push:** subscriptions are per user and per browser; stale endpoints are pruned on HTTP 410.
- **Career sync:** strictly one-way (source → HRMS). It never pushes status changes back and never deletes local candidates.
- **Payments:** there is **no** payment-gateway integration (no Stripe/Razorpay/PayPal); `Payment` records are manual.
- **Calendar:** there is no Google Calendar or Outlook synchronisation.
- **SSO:** there is no SAML/OIDC/Google login; authentication is local email + password only.
- **Accounting/Tally:** no integration.
- **Biometric devices:** no hardware integration; attendance is browser-based selfie + GPS.

---

## 16. Security

### 16.1 Implemented controls

| Control | Status | Detail |
|---|---|---|
| Password hashing | ✔ | bcrypt |
| JWT signature and expiry | ✔ | 7-day access, 30-day refresh |
| Route-level authorization | ✔ | Hierarchy and exact-array modes |
| Rate limiting | ✔ | Login, signup, forgot-password, location updates, meeting joins |
| Security headers | ✔ | `helmet` |
| CORS allow-list | ✔ | Origin list from env with localhost defaults |
| Upload type limits | ✔ | Dedicated attendance image validation; multer filters elsewhere |
| Selfie magic-byte validation | ✔ | Server-side JPEG/PNG/WebP check |
| Geo accuracy gating | ✔ | 250 m default |
| GPS consent capture | ✔ | Give/revoke/read endpoints |
| Audit trail | ◐ | Auth and user management only |
| Email webhook verification | ◐ | HMAC, but skipped when secret missing |
| Soft delete with archive | ✔ | `DeletedEmployee` |
| Forced logout on delete | ✔ | Socket `logout` emit |
| Input validation | ◐ | Manual per controller; no schema validation layer |

### 16.2 Weaknesses and attack surface

| # | Issue | Severity | Consequence | Evidence |
|---|---|---|---|---|
| 1 | Secrets committed in `.env` files | High | Credential exposure if repository is shared | `.env`, `.env.production` tracked in the project tree |
| 2 | Refresh tokens are stateless and non-revocable | High | Stolen refresh token valid for 30 days, even after password change | `authController.refreshToken` |
| 3 | Refresh ignores `DeletedEmployee` | High | Terminated user keeps getting access tokens | `authController.refreshToken` |
| 4 | Socket JWT checked only at handshake | Medium | A connected socket is not revalidated when its token expires or the account is disabled; it lives until disconnect | `server.js` `io.use` |
| 5 | Access and refresh tokens share one signing secret | Medium | A refresh token is structurally a valid access token; no audience/type separation | `controllers/authController.js` |
| 6 | Consent not enforced on every ingestion path | Medium | Location may be recorded without consent | `locationController` |
| 7 | No server-side liveness/anti-spoof for selfies | Medium | Static photo can satisfy attendance | `attendanceController` |
| 8 | Activation token field absent from schema | Medium | Invitations cannot be completed; dead code path | `userController` vs `models/User.js` |
| 9 | Files served from `/api/uploads` statically | Medium | Uploaded files may be publicly readable | `server.js` static mount |
| 10 | Audit middleware never mounted | Medium | Most sensitive mutations are untracked | `services/auditService.js` |
| 11 | Brevo webhook verification optional | Medium | Forged delivery events if secret unset | `routes/webhooks.js` |
| 12 | Payroll has no server-side module; salary is a freely editable number | Medium | No payslip, run history, or compensation audit trail | `User.salary`/`salaryDetails`, `/users` |
| 13 | Meeting host checks only in controller | Low | Any role can attempt lifecycle calls | `routes/meetings.js` |
| 14 | Tokens in `localStorage` | Medium | XSS escalates to full account takeover | `utils/api.ts` |
| 15 | No CSRF protection | Low | Bearer-token design reduces exposure, but state-changing GETs exist | `GET /candidates/fetch-save` writes to the database |
| 16 | No account lockout after repeated failures | Low | Rate limit only | `middleware/rateLimit.js` |
| 17 | Hardcoded certificate signatory | Low | Misattributed certification | `courseController` |
| 18 | Auto-close writes fabricated hours | Low | Payroll/report inaccuracy | `server.js` cron |

### 16.3 Security recommendations (summary)

1. Rotate and remove all committed secrets; move to a secret manager.
2. Persist refresh tokens (hashed) with device metadata, rotation and revocation; check `DeletedEmployee` on refresh.
3. Move tokens to HttpOnly, `SameSite` cookies with CSRF tokens, or shorten access-token lifetime dramatically.
4. Add token versioning so password change/reset and deactivation invalidate issued access and refresh tokens.
5. Enforce consent and an explicit tracking toggle server-side.
6. Mount `auditMiddleware` on all mutating routes and expand `logAudit` coverage.
7. Require the Brevo webhook secret and reject unsigned payloads.
8. Add schema-level validation (Zod/Joi) and a consistent error contract.
9. Add server-side liveness (or at least a second-frame check) and device binding.
10. Build payroll models, runs and payslips with compensation-specific permissions and audit on every change.

---

## 17. Deployment and Operations

### 17.1 Runtime requirements

| Component | Requirement |
|---|---|
| Node.js | `>=22 <25` (declared engines) |
| MongoDB | Replica set recommended (transactions); standalone supported with fallback |
| OS | Linux server (process-managed) or Windows host |
| Ports | HTTP API `PORT` (default 5000); mediasoup UDP range for WebRTC |
| TLS | Terminated by a reverse proxy; Socket.IO and WebRTC need HTTPS/WSS in production |
| Build tools | mediasoup requires a C++ toolchain at install time |

### 17.2 Environment variables (names only)

| Variable | Purpose |
|---|---|
| `PORT` | HTTP listen port |
| `MONGO_URI` | Primary Mongo connection string |
| `JWT_SECRET` | Signing key for **both** access and refresh tokens |
| `CORS_ORIGINS` | Allowed browser origins |
| `FRONTEND_URL` | Email-link and invitation base URL |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Media storage |
| `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME` | Transactional email |
| `BREVO_WEBHOOK_SECRET` | Webhook HMAC verification |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Web Push |
| `CAREER_SOURCE_API_URL`, `CAREER_SYNC_API_KEY` | Candidate sync |
| `STUN_SERVER_URL` | Default STUN URL |
| `TURN_SERVER_URL`, `TURN_USERNAME`, `TURN_PASSWORD`, `TURN_CREDENTIAL` | Static TURN credentials |
| `TURN_STATIC_AUTH_SECRET`, `TURN_CREDENTIAL_TTL_SECONDS` | Time-limited TURN credentials |
| `TURN_CREDENTIALS_URL`, `TURN_CREDENTIALS_API_KEY` | External TURN credential provider |
| `MEDIASOUP_ANNOUNCED_IP`, `MEDIASOUP_LISTEN_IP`, `MEDIASOUP_MIN_PORT`, `MEDIASOUP_MAX_PORT` | SFU networking |
| `PUNCH_IN_ACCURACY_THRESHOLD`, `ATTENDANCE_ACCURACY_THRESHOLD` | GPS accuracy gates |
| `LOCATION_UPDATE_RATE_LIMIT_PER_MIN` | Location ingestion limit |
| `LOCATION_STALE_TOLERANCE_MS`, `LOCATION_HISTORY_RETENTION_DAYS` | Fix freshness and retention |
| `CALL_ANSWER_TIMEOUT_MS` | Call ringing timeout |
| `VITE_API_URL`, `VITE_GOOGLE_MAPS_API_KEY`, `VITE_MAP_TILE_URL` | Frontend build-time settings |
| `VITE_TRACKING_INTERVAL_MS`, `VITE_TRACKING_MIN_MOVEMENT_METERS`, `VITE_TRACKING_HEARTBEAT_MS`, `VITE_TRACKING_POOR_ACCURACY_METERS`, `VITE_TRACKING_QUEUE_MAX`, `VITE_TRACKING_MIN_SEND_INTERVAL_MS` | Client-side tracking sampler and offline queue |

### 17.3 Build and run

```bash
# Backend
cd akash-hrms-backend
npm install
npm start            # node server.js
npm run dev          # nodemon, if configured

# Frontend
cd akash-hrms-frontend
npm install
npm run dev          # Vite dev server
npm run build        # production bundle in dist/
npm run preview      # local preview
```

### 17.4 Operational behaviours

| Behaviour | Detail |
|---|---|
| Health check | `GET /api/health` reports process and DB status |
| Static uploads | `/api/uploads` served by Express |
| Presence sweep | Every 30 s |
| Attendance close-out | Cron `0 0 * * *` (server local time) |
| Graceful shutdown | `SIGTERM`/`SIGINT` close cron, sockets, HTTP server, Mongo |
| Logging | `console` only; no request logger or central log pipeline |
| Error handling | Central middleware; no error tracker |
| Backups | Not implemented in code; must be provided by the database host |
| Migrations | None; schema changes are applied by code deployment |
| CI/CD | No pipeline configuration in the repositories |
| Containerisation | No Dockerfile or Compose file |

### 17.5 Deployment risks

- `DEPLOYMENT_GUIDE.md` states Node 18/20, HttpOnly cookies and Redis, none of which match the implementation (Node 22 target, `localStorage`, no Redis). Treat that guide as aspirational.
- A single Node process hosts HTTP, Socket.IO, cron and mediasoup workers. Scaling horizontally requires sticky sessions, a Socket.IO adapter, externalised cron and a mediasoup-aware topology.
- Long-lived JWTs plus `localStorage` mean a stolen browser profile remains valid for a week without any server-side kill switch.
- Because there are no migrations, a schema change that drops a field silently destroys data on the next write (as already happens with the activation token).

---

## 18. Dependencies

### 18.1 Backend

| Package | Role |
|---|---|
| `express` | HTTP framework |
| `mongoose` | ODM and schema layer |
| `jsonwebtoken` | JWT sign/verify |
| `bcryptjs` | Password hashing |
| `multer` | Multipart uploads |
| `multer-storage-cloudinary` | Cloudinary storage engine for multer |
| `socket.io` | Realtime transport |
| `mediasoup` | WebRTC SFU |
| `node-cron` | Scheduled jobs |
| `web-push` | Push notifications |
| `pdfkit` | Certificate PDFs |
| `axios` | HTTP client, including the Brevo email transport (no `nodemailer`) |
| `handlebars` | Email templating |
| `helmet` | Security headers |
| `express-rate-limit` | Rate limiting |
| `cors` | Origin control |
| `dotenv` | Environment loading |

### 18.2 Frontend

| Package | Role |
|---|---|
| `react`, `react-dom` | UI runtime |
| `react-router-dom` | Routing and guards |
| `typescript`, `vite` | Language and build |
| `tailwindcss` | Styling |
| `@radix-ui/*` | Accessible primitives |
| `axios` | HTTP client |
| `socket.io-client` | Realtime |
| `mediasoup-client` | SFU media |
| `@mediapipe/tasks-vision` | Face-centering check |
| `recharts` | Charts |
| `@fullcalendar/*` | Calendars |
| `@ckeditor/ckeditor5-*` | Rich text |
| `leaflet`, `@react-google-maps/api` | Maps |
| `jspdf`, `xlsx` | Client-side exports |
| `moment` | Date and time utilities |
| `lucide-react` | Icons |
| `sonner`/toast layer | Notifications UI |

### 18.3 Dependency risks

- `vite.config.ts` aliases `@reduxjs/toolkit` although the package is not a dependency, so any future import of that alias will fail to resolve.
- mediasoup is a native dependency and pins the build environment; version upgrades require worker rebuilds.
- Client-side PDF/XLSX generation duplicates server capability and increases bundle size.
- No lockfile auditing, Dependabot/Renovate, or SCA process was found.

---

## 19. Business Benefits

### 19.1 By stakeholder

| Stakeholder | Benefit | Module(s) |
|---|---|---|
| Employee | One place for attendance, leave, payslip visibility, learning, chat and reports | Attendance, Leave, Learning, Chat, Reports |
| Manager | Team approvals, progress visibility, appraisals, meeting control | Regularization, Leave, Tickets, Appraisals, Meetings |
| HR | Onboarding/offboarding workflows, org data, shifts, holidays, recruitment sync | Onboarding, Offboarding, Users, Shifts, Holidays, Candidates |
| Admin | Full operational control, accounts ledger, audit visibility | All administrative modules |
| Finance (Admin) | Invoice, payment and expense ledger alongside project data | Invoices, Payments, Expenses, Projects |
| Leadership | Presence and effort data, training completion, meeting attendance | Attendance, Tracking, Courses, Meetings, Reports |

### 19.2 Operational value

1. **Attendance integrity.** Selfie + GPS + accuracy gating + server validation is materially stronger than a click-to-punch system.
2. **Fewer manual corrections.** Regularization formalises fixes and keeps an approval trail.
3. **Single system of record.** Projects, clients, teams, tickets and reports share one identity model, avoiding duplicate entry.
4. **No third-party licence for chat or meetings.** Socket.IO + mediasoup replace paid conferencing for internal use.
5. **Training with proof.** Course progress and verifiable certificates support compliance and onboarding.
6. **Location accountability.** Geo-fenced alerts give field operations evidence without constant manual check-ins.
7. **Low operational cost.** Brevo, Cloudinary and Mongo Atlas free/low tiers can run a small company cheaply.

### 19.3 Value that is currently unrealised

- Payroll cannot be run, so salary processing still happens elsewhere.
- Onboarding and offboarding backends are not exposed to users, so their business value is not delivered.
- Audit coverage is too thin to support real compliance claims.
- Learning authoring requires direct API calls, limiting HR self-service.

---

## 20. Implementation Status

### 20.1 Module status

| # | Module | Status | Gap |
|---|---|---|---|
| 1 | Authentication | Full | Non-revocable refresh, activation bug |
| 2 | Users | Full | Audit coverage, invite activation |
| 3 | Departments | Full | — |
| 4 | Shifts | Full | Frontend guard blocks HR |
| 5 | Attendance | Full | Client-only liveness; fabricated auto-close hours |
| 6 | Regularization | Full | — |
| 7 | Breaks | Full | No shift-rule enforcement |
| 8 | Leaves | Full | HR cannot approve; late balance check |
| 9 | Holidays | Full | — |
| 10 | Saturdays | Full | Duplicate routes |
| 11 | Reports | Full | — |
| 12 | Tracking | Full | Consent not enforced everywhere |
| 13 | Geo-fencing | Full | — |
| 14 | Projects | Full | — |
| 15 | Clients | Full | — |
| 16 | Teams | Partial | No update, no detail route |
| 17 | Tickets | Full | No status field; comments only as sub-feature |
| 18 | Todos | Full | — |
| 19 | Recruitment | Full | One-way sync, no scheduling |
| 20 | Onboarding | Backend only | Static/mock UI, dead table component |
| 21 | Offboarding | Backend only | No route or navigation |
| 22 | Appraisals | Full | Frontend guard blocks HR/Manager |
| 23 | Learning | Full (with caveats) | Hardcoded signatory; no video protection |
| 24 | Quizzes | Full | No pass mark/timer/attempts |
| 25 | Chat | Full | 1:1 only; sidebar role filtering |
| 26 | Meetings | Full | No recording pipeline |
| 27 | Notifications | Full | `type` enum omits emitted values |
| 28 | Blogs/Categories | Full | Duplicate routes |
| 29 | Events | Full | — |
| 30 | Links | Full | — |
| 31 | Invoices | Full | No PDF/tax/reconciliation |
| 32 | Payments | Full | No gateway |
| 33 | Expenses | Full | No employee self-submission |
| 34 | Payroll | Read-only view | No backend module |
| 35 | Audit | Partial | Middleware not mounted; no frontend page |
| 36 | Uploads/Shell | Full | Dashboard mock unused |

### 20.2 Totals

| Category | Count | Modules |
|---|---|---|
| Fully implemented | 24 | 1, 2, 3, 4, 6, 9, 10, 11, 13, 14, 15, 17, 18, 19, 22, 24, 25, 28, 29, 30, 31, 32, 33, 36 |
| Implemented with documented caveats | 7 | 5, 7, 8, 12, 23, 26, 27 |
| Partially implemented | 2 | 16, 35 |
| Backend only (no usable UI) | 2 | 20, 21 |
| Read-only view | 1 | 34 |
| **Total** | **36** | |

### 20.3 Test coverage

| Area | Test files | Runner configured |
|---|---|---|
| Backend sockets | `tests/socket-integration.test.js` | No `test` script |
| Backend tracking | `tests/tracking-integration.test.js` | No `test` script |
| Frontend E2E | `tests/browser-e2e.test.js` | No runner |

There is no unit-test suite, no coverage reporting, and no CI test gate.

---

## 21. Known Issues and Technical Debt

### 21.1 Defects with functional impact

| ID | Issue | Severity | Impact | Location | Suggested fix |
|---|---|---|---|---|---|
| D1 | Activation token fields not in `User` schema | High | Invitation links cannot work; users must be given passwords manually | `controllers/userController.js`, `models/User.js` | Add `activationToken`, `activationTokenExpires` (select:false) and an activation endpoint |
| D2 | Notification `type` enum missing emitted values | High | Notification inserts can fail validation, silently losing alerts | `models/Notification.js`, controllers | Replace enum with a validated string or extend the enum centrally |
| D3 | Functional onboarding table is orphaned | Medium | Working list/delete UI is unreachable | `components/onboarding/OnboardingTable.tsx` | Import it from the onboarding page |
| D4 | Onboarding page is static mock data | High | HR cannot use the onboarding backend | `pages/onboarding/OnboardingPage.tsx` | Wire to `/onboarding` |
| D5 | Offboarding has no UI | High | Exit workflow unusable by HR | `main.tsx`, sidebar | Add list/detail/routes |
| D6 | Payroll is a read-only salary column | High | No payroll processing | `pages/common/PayrollPage.tsx`, `components/common/PayrollTable.tsx` | Build payroll module |
| D7 | Duplicate page implementations (`common/` vs domain folders) | Low | Confusing routing and inconsistent behaviour | `pages/common/LeavePage.tsx` vs `pages/leave/LeavePage.tsx` (also Reports, Holidays) | Consolidate to one implementation |
| D8 | Leave approval excludes HR | Medium | HR cannot approve leave | `routes/leaves.js` | Add `HR` to the authorized array |
| D9 | Leave balance checked only on approval | Medium | Requests accepted then fail late | `controllers/leaveController.js` | Validate at request time |
| D10 | Auto-close fabricates `07:00` hours | Medium | Wrong working hours in payroll/report inputs | `server.js` cron | Compute from punch-in or leave blank with a flag |
| D11 | Certificate signatory hardcoded | Low | Certificates misattribute the signer | `controllers/courseController.js` | Store signatory config in DB/env |
| D12 | Duplicate route declarations | Low | Ambiguous matching, maintenance confusion | `main.tsx` | Remove duplicates |
| D13 | Dashboard mock component unused | Low | Dead code and bundle weight | `pages/dashboard/Dashboard.tsx` | Delete or adopt |
| D14 | `@reduxjs/toolkit` alias without dependency | Low | Build failure if imported | `vite.config.ts` | Remove alias or add dependency |
| D15 | Mixed axios and raw `fetch` (171 sites) with inconsistent base URLs; `/api/uploads` appended to a base that already includes `/api` | Medium | Avatar/resume links can 404 in deployed builds; fallback bases behave differently when `VITE_API_URL` is unset | Multiple components, e.g. `CandidateTable.tsx`, `OnboardingTable.tsx`, `AppraisalTable.tsx` | Standardise on `utils/api.ts` and derive file URLs from one helper |
| D16 | Sidebar exact-role filtering | Medium | Roles lose access to features they are allowed to use | `RightSidebar.tsx` | Use hierarchy-aware checks |
| D17 | `requiredRole="Admin"` on HR-allowed pages | Medium | HR blocked from shifts, learning, performance | `main.tsx` | Correct minimum roles |
| D18 | Audit middleware never mounted | Medium | Most mutations untracked | `services/auditService.js` | Mount globally on mutating methods |
| D19 | Webhook verification optional | Medium | Forged events when secret unset | `routes/webhooks.js` | Fail closed |

### 21.2 Security and compliance debt

| ID | Issue | Severity |
|---|---|---|
| S1 | Real secrets committed in `.env` and `.env.production` | Critical |
| S2 | Refresh tokens stateless, non-revocable, no rotation, same signing secret as access tokens | High |
| S3 | Deleted users can refresh tokens | High |
| S4 | Tokens in `localStorage` (XSS → takeover) | High |
| S5 | No HttpOnly cookies despite documentation claiming so | Medium |
| S6 | `/api/uploads` static serving exposes uploaded files | Medium |
| S7 | Location consent not enforced on all ingestion paths | Medium |
| S8 | Client-only liveness detection for attendance selfies | Medium |
| S9 | Password change/reset does not invalidate existing access or refresh tokens | Medium |
| S10 | No account lockout/step-up auth for SuperAdmin | Low |
| S11 | No CSP beyond helmet defaults | Low |
| S12 | No dependency scanning or secret scanning | Medium |

### 21.3 Architecture and quality debt

| ID | Issue | Impact |
|---|---|---|
| A1 | 2,400-line `server.js` owning HTTP, sockets, cron, SFU wiring | Hard to test and review |
| A2 | No service/domain layer between controllers and models | Business rules duplicated |
| A3 | No request schema validation | Inconsistent 500s and dirty data |
| A4 | In-memory rate limiting | Breaks under multi-instance |
| A5 | In-memory tracking buffers | Data loss on crash; single-instance only |
| A6 | Dual attendance stores (`Attendance` + `PunchTime`) | Consistency bugs |
| A7 | No migrations | Silent data loss on schema change |
| A8 | No structured logging or tracing | Slow incident diagnosis |
| A9 | No test runner or CI | Regressions reach production |
| A10 | Documentation drift (`DEPLOYMENT_GUIDE.md`) | Misleading operations |
| A11 | No pagination on several list endpoints | Memory/latency risk at scale |
| A12 | Heavy `populate()` chains | N+1-style query cost |
| A13 | Duplicated score storage (`QuizSubmission` and `QuizScore`) | Divergence |
| A14 | No soft-delete policy outside users | Irreversible deletes |
| A15 | Frontend bundle includes xlsx/jspdf/CKEditor everywhere | Slow first load |

### 21.4 Documentation drift observed

| Claim in existing docs | Reality |
|---|---|
| "Node.js 18/20" | `engines` requires 22–24 |
| "HttpOnly cookies" | `localStorage` bearer tokens |
| "Redis for sessions/queues" | No Redis dependency |
| Implied CI/CD | No pipeline files |
| Implied complete payroll | Read-only view |
| Implied working onboarding UI | Static mock |

---

## 22. Future Enhancements Roadmap

Complexity scale: **S** ≤ 1 week · **M** 2–4 weeks · **L** 1–3 months · **XL** 3+ months.
Priority: **P0** security/correctness · **P1** missing core function · **P2** quality/scale · **P3** differentiation.

### Phase 0 — Stabilise (0–3 weeks)

| # | Feature | Frontend change | Backend change | DB change | Complexity | Priority |
|---|---|---|---|---|---|---|
| 0.1 | Secret hygiene | None | Move config to env/secret store; rotate keys | None | S | P0 |
| 0.2 | Refresh-token revocation | Send refresh token, handle forced re-login | Persist hashed refresh tokens with device + expiry; check `DeletedEmployee`; add logout-all | New `Session` collection or fields on `User` | M | P0 |
| 0.3 | Token invalidation | Forced re-login handling | Token version / `tokenValidAfter` checked by `authenticate`; bump on password change/reset and deactivation | Field on `User` | M | P0 |
| 0.4 | Notification type enum | None | Single shared constant, validation at creation | Update `Notification.type` | S | P0 |
| 0.5 | Activation flow | Activation screen | Persist token, add `POST /auth/activate` | Add token fields | S | P0 |
| 0.6 | Fix role gates | Correct `requiredRole` values and sidebar filters | None | None | S | P1 |
| 0.7 | Standardise API base URLs | Replace raw `fetch` fallbacks with the axios instance | None | None | S | P1 |
| 0.8 | Remove duplicate routes/dead code | Delete duplicates and mock dashboard | None | None | S | P2 |
| 0.9 | Mount audit middleware | None | Mount on mutating routes; broaden `logAudit` | None | M | P1 |
| 0.10 | Brevo webhook fail-closed | None | Require secret | None | S | P0 |

### Phase 1 — Complete the lifecycle (1–3 months)

| # | Feature | Frontend | Backend | DB | Complexity | Priority |
|---|---|---|---|---|---|---|
| 1.1 | Onboarding UI | Replace mock with list/detail/task board wired to `/onboarding` | Add progress recalculation hooks and document upload endpoints | Add document metadata if missing | M | P1 |
| 1.2 | Offboarding UI | List/detail/task views + routes + nav | Link completion to user deactivation | None | M | P1 |
| 1.3 | Payroll v1 | Payroll runs, payslip preview, export | Salary structure, run generation, deductions, approval, payslip PDF | `SalaryStructure`, `PayrollRun`, `Payslip`, `Deduction` | XL | P1 |
| 1.4 | Learning authoring hardening | Reordering, bulk upload, richer editor | Server-side validation of module/video payloads | None | M | P2 |
| 1.5 | Leave balances at request | Show available balance in the form | Validate before insert; expose balance endpoint | Optional ledger `LeaveLedger` | S | P1 |
| 1.6 | HR leave approval | Unchanged UI | Add `HR` to approvers | None | S | P1 |
| 1.7 | Teams edit | Edit form | `PUT /teams/:id`, `GET /teams/:id` | None | S | P2 |
| 1.8 | Employee expense claims | Self-service form + receipt upload | Employee-scoped create/read; approval flow | Add `employee`, `receipts[]` to `Expense` | M | P2 |

### Phase 2 — Trust, insight and quality (3–6 months)

| # | Feature | Frontend | Backend | DB | Complexity | Priority |
|---|---|---|---|---|---|---|
| 2.1 | Analytics dashboard | Live widgets, filters, drilldowns | Aggregation endpoints for attendance, leave, projects, learning | Optional materialised summaries | L | P2 |
| 2.2 | Payroll v2 (statutory) | Tax/PF/ESI screens, payslip portal | Statutory rule engine, arrears, reimbursements | `StatutoryRule`, `PayrollAdjustment` | XL | P2 |
| 2.3 | Shift-aware attendance | Shift context on punch screen | Compare punches to shift windows; late/early flags | Add `lateMinutes`, `overtimeMinutes` to `Attendance` | M | P1 |
| 2.4 | Accurate auto-close | Show auto-closed badge | Compute missing punch-out from shift end or mark `incomplete` | Reprocess flag on `Attendance` | S | P1 |
| 2.5 | Notification preferences | Per-category toggles | Preference-aware dispatch | `NotificationPreference` | M | P2 |
| 2.6 | Comment threads v2 | Mentions, resolve, edit | `@mention` parsing, edit history | `CommentEdit` or array | M | P2 |
| 2.7 | Standalone reports/export centre | Unified export UI | Server-side XLSX/CSV generation | None | M | P2 |
| 2.8 | Test suite and CI | Component tests | API integration tests, coverage gate | Test fixtures | L | P0/P2 |
| 2.9 | Structured logging + tracing | None | Pino + request ids; Sentry/OTel | None | M | P2 |
| 2.10 | Schema validation layer | Shared types generated | Zod schemas per route | None | L | P2 |

### Phase 3 — Platform and scale (6–12 months)

| # | Feature | Frontend | Backend | DB | Complexity | Priority |
|---|---|---|---|---|---|---|
| 3.1 | SSO / OIDC | Provider buttons, callback route | OIDC verification, account linking | `IdentityProvider` link on `User` | L | P2 |
| 3.2 | PWA / mobile packaging | Offline attendance queue, install prompt | Idempotent punch endpoint | Client-side queue | M | P2 |
| 3.3 | Horizontal scaling | None | Socket.IO Redis adapter, externalised cron, shared rate-limit store, mediasoup workers per node | Redis | L | P2 |
| 3.4 | Biometric/device attendance | Device enrolment UI | Device registry, signed punch tokens | `Device`, `PunchToken` | L | P3 |
| 3.5 | Meeting recording | Player + consent banner | Recording pipeline, storage lifecycle | `Recording` | XL | P3 |
| 3.6 | Workflow engine | Configurable approval builder | Generic state machine for leave/expense/onboarding | `Workflow`, `WorkflowStep` | XL | P3 |
| 3.7 | Multi-entity support | Entity switcher | Tenant scoping middleware everywhere | `tenantId` on all collections | XL | P3 |
| 3.8 | AI assistance (policy Q&A, JD drafting) | Assistant panel | Retrieval over internal docs | Vector index | XL | P3 |

### 22.1 Recommended sequencing

1. **Phase 0 first.** Every week of delay keeps committed secrets and non-revocable tokens in production.
2. **Then payroll and the lifecycle UIs.** These are the largest gaps between what the system promises and what it delivers.
3. **Then analytics and validation.** Insight without correct data is misleading; fix data quality before dashboards.
4. **Scale last.** The current single-instance design is adequate for a mid-sized company; optimise when load justifies it.

---

## 23. Scalability and Performance

### 23.1 Current characteristics

| Dimension | Current design | Practical limit |
|---|---|---|
| HTTP | Single Node process, no clustering | Vertical scaling only |
| Realtime | In-process Socket.IO, no adapter | One instance; sticky sessions required otherwise |
| Media | mediasoup workers on the same host | CPU and UDP-port bound |
| Rate limiting | In-memory per process | Inconsistent across instances |
| Tracking buffers | In-memory, periodic flush | Crash loses buffer window |
| Cron | In-process `node-cron` | Duplicate runs if multiple instances |
| Database | Indexed core queries, some unpaginated lists | Query cost grows with history |
| Sessions | Stateless JWT | No shared session store needed, which helps |
| File storage | Cloudinary (offloaded) | Good |
| Email | Brevo (offloaded) | Good |

### 23.2 Known hot spots

1. **Location ingestion.** Up to 60 fixes/minute/user with buffered writes and fence checks. This is the heaviest write path and the first to degrade.
2. **Attendance history.** Filters plus search plus pagination over a large collection; needs compound indexes on `(employee, date)` and `(date)`.
3. **Chat messages.** Conversation queries need `(sender, receiver, createdAt)` and `(receiver, readAt)` indexes.
4. **Directory listing.** `/users` with populate chains is called by many screens and is a frequent repeat query; caching would help.
5. **Meeting attendance export.** In-request CSV generation for large meetings can block the event loop.
6. **Dashboard aggregation.** Client-side chart computation from large payloads; server-side aggregation is preferable.

### 23.3 Recommended scaling path

```mermaid
flowchart LR
    A["Single Node<br/>current"] --> B["Add indexes<br/>+ pagination<br/>+ caching"]
    B --> C["Split media workers<br/>+ Redis adapter"]
    C --> D["Stateless API replicas<br/>behind load balancer"]
    D --> E["Read replicas<br/>+ background workers"]
    E --> F["Event-driven services<br/>+ analytics store"]
```

Concrete steps:

1. Add compound indexes and enforce pagination defaults on every list endpoint.
2. Move rate limiting and presence to Redis; add the Socket.IO Redis adapter.
3. Externalise cron (a single scheduled job runner) and tracking flushes (queue or worker).
4. Serve media from a dedicated mediasoup host with its own announced IP and port range.
5. Introduce a background worker for email, push, PDF and export generation.
6. Add caching for directory, departments, holidays and geo-fences with short TTLs.
7. Add observability before scaling: request latency, queue depth, socket counts, SFU CPU.

### 23.4 Capacity estimate

For a company of roughly 200–500 employees, a single 4 vCPU / 8 GB host with Mongo Atlas M10-class storage is likely sufficient for HTTP and sockets, provided location writes are indexed and paginated. Video meetings are the limiting factor: each active SFU consumer costs CPU, so concurrent large meetings should run on a separate media host.

---

## 24. Glossary

| Term | Meaning in this system |
|---|---|
| **HRMS** | Human Resource Management System |
| **RBAC** | Role-based access control using the five-level hierarchy |
| **Punch in / out** | Start/end of a work session with selfie and GPS proof |
| **Workday session** | One `Attendance` record per employee per calendar day |
| **Regularization** | Formal correction request for a wrong or missing punch |
| **Geo-fence** | Circular geographic boundary producing enter/exit alerts |
| **Consent** | Employee permission for location tracking, recorded via `/location/consent` |
| **Tracking session** | A period of location capture, sourced from login or attendance |
| **JWT** | JSON Web Token used for stateless authentication |
| **Access / refresh token** | Short-lived request token / longer-lived token used to mint access tokens |
| **Soft delete** | Moving a user to `DeletedEmployee` before hard deletion |
| **Slug** | URL-safe unique identifier for a blog post |
| **SFU** | Selective Forwarding Unit (mediasoup) that routes media between participants |
| **ICE / STUN / TURN** | NAT traversal mechanisms for WebRTC |
| **VAPID** | Voluntary Application Server Identification keys for Web Push |
| **HMAC** | Hash-based message authentication used for webhook signatures |
| **Handlebars** | Templating engine for transactional email |
| **Populate** | Mongoose operation that resolves referenced documents |
| **Transaction fallback** | Non-transactional write path used when Mongo has no replica set |
| **Auto punch-out** | Midnight cron closure of sessions left open |
| **Mediasoup worker** | Native process handling WebRTC media |
| **MediaPipe** | Browser vision library used for face-centering before capture |
| **Exact-array authorization** | Role list matched literally, without hierarchy |
| **Hierarchy authorization** | String role matched by level, permitting higher roles |
| **PWA** | Progressive Web App (proposed, not implemented) |

---

## 25. Appendix: Verification Notes

### 25.1 Counts verified against source

| Item | Count | Verification source |
|---|---|---|
| Backend route files | 39 | `akash-hrms-backend/routes/*.js` |
| `router.<method>` declarations | 275 | Regex scan of all route files |
| Controllers | 39 | `controllers/*.js` |
| Mongoose models / collections | 54 | `models/*.js` (53 files; `Shift.js` exports two models) |
| Mounted API prefixes | 40 | `server.js` (39 routers + health) |
| Frontend route declarations | 65 | `src/main.tsx` |
| Frontend page modules | 55 | `src/pages/**` |
| Frontend components | 180 TSX components (187 files with helpers) | `src/components/**` |
| Socket handler registrations | 59 | `server.js` (56 `socket.on` + 3 namespace `connection` handlers) |
| Email templates | 18 | `templates/**/*.html` |
| Documented modules | 36 | This document, §10 |
| Mermaid diagrams | 14 | §5, §8, §11, §12, §23 |
| Test files | 3 | 2 backend, 1 frontend |

### 25.2 How this document was produced

1. Inventoried every file in both repositories, excluding `node_modules` and build output.
2. Read package manifests, build config and environment **variable names**.
3. Read `server.js` end to end for mounts, middleware order, sockets, cron and shutdown.
4. Enumerated all route declarations mechanically and cross-checked counts per file.
5. Read controllers and services for business rules, validations, notifications and side effects.
6. Read all models for fields, enums, references and indexes.
7. Read the frontend router, layout, sidebars, guards, API client and representative pages per module.
8. Compared frontend calls against backend routes to find mismatches and dead code.
9. Recorded every discrepancy rather than smoothing it over.

### 25.3 Items deliberately not asserted

- Exact library version numbers where the manifest uses ranges that may have drifted.
- Secret values, keys and connection strings.
- Business policies not encoded in software (for example actual leave entitlement rules).
- Performance figures; no benchmarks were run.
- Anything described as "future" or "recommended" is clearly separated from current behaviour.

### 25.4 Maintenance guidance

- Update §9, §10 and §13 whenever a route or module is added.
- Re-run the route regex and model count after refactors; the numbers in §25.1 are the baseline.
- When the activation, notification-enum and refresh-token issues are fixed, move them from §21 to a changelog section.
- Keep `DEPLOYMENT_GUIDE.md` aligned with §17 or retire it in favour of this document.

### 25.5 Document control

| Field | Value |
|---|---|
| Version | 1.0 |
| Basis commit | Working tree as provided in `HRMSReactNode` |
| Scope | Frontend + backend implementation, documentation only |
| Source changes made | None |
| Classification | Internal technical documentation |


# HRMS — Complete System Documentation

**Project:** Sosapient HRMS (`HRMSReactNode`)
**Repositories:** `akash-hrms-frontend` (React + TypeScript + Vite), `akash-hrms-backend` (Node.js + Express + MongoDB)
**Document type:** Implementation-accurate technical and functional reference
**Basis:** Direct reading of source code (routes, controllers, models, services, middleware, React pages/components/router). No feature, endpoint, field or integration in this document is invented; anything not present in code is explicitly marked as absent.
**Audience:** Engineering, QA, DevOps, Product, HR operations, and onboarding developers.

---

## Table of Contents

- [1. Document Overview](#1-document-overview)
- [2. Executive Summary](#2-executive-summary)
- [3. Technology Stack](#3-technology-stack)
- [4. Project Structure](#4-project-structure)
- [5. System Architecture](#5-system-architecture)
  - [5.1 High-Level Architecture](#51-high-level-architecture)
  - [5.2 Request Lifecycle](#52-request-lifecycle)
  - [5.3 Real-Time Architecture](#53-real-time-architecture)
  - [5.4 Attendance Punch Data Flow](#54-attendance-punch-data-flow)
  - [5.5 Deployment Topology](#55-deployment-topology)
- [6. Frontend Architecture](#6-frontend-architecture)
- [7. Backend Architecture](#7-backend-architecture)
- [8. Authentication and Authorization](#8-authentication-and-authorization)
- [9. Module Directory](#9-module-directory)
- [10. Module Documentation](#10-module-documentation)
  - [10.1 Authentication and Session Management](#101-authentication-and-session-management)
  - [10.2 Employee and User Management](#102-employee-and-user-management)
  - [10.3 Departments](#103-departments)
  - [10.4 Shifts and Shift Assignments](#104-shifts-and-shift-assignments)
  - [10.5 Attendance and Punch](#105-attendance-and-punch)
  - [10.6 Attendance Regularization](#106-attendance-regularization)
  - [10.7 Breaks](#107-breaks)
  - [10.8 Leave Management](#108-leave-management)
  - [10.9 Holidays](#109-holidays)
  - [10.10 Saturdays and Working-Day Calendar](#1010-saturdays-and-working-day-calendar)
  - [10.11 Daily Work Reports](#1011-daily-work-reports)
  - [10.12 Live Location Tracking](#1012-live-location-tracking)
  - [10.13 Geo-fencing and Alerts](#1013-geo-fencing-and-alerts)
  - [10.14 Projects](#1014-projects)
  - [10.15 Clients](#1015-clients)
  - [10.16 Teams](#1016-teams)
  - [10.17 Tickets and Comments](#1017-tickets-and-comments)
  - [10.18 Todos](#1018-todos)
  - [10.19 Recruitment and Career Sync](#1019-recruitment-and-career-sync)
  - [10.20 Onboarding](#1020-onboarding)
  - [10.21 Offboarding](#1021-offboarding)
  - [10.22 Appraisals and Performance](#1022-appraisals-and-performance)
  - [10.23 Learning and Certificates](#1023-learning-and-certificates)
  - [10.24 Quizzes and Assessments](#1024-quizzes-and-assessments)
  - [10.25 Chat and Calls](#1025-chat-and-calls)
  - [10.26 Meetings and Video Conferencing](#1026-meetings-and-video-conferencing)
  - [10.27 Notifications and Push](#1027-notifications-and-push)
  - [10.28 Blogs and Categories](#1028-blogs-and-categories)
  - [10.29 Events](#1029-events)
  - [10.30 Important Links](#1030-important-links)
  - [10.31 Invoices](#1031-invoices)
  - [10.32 Payments](#1032-payments)
  - [10.33 Expenses](#1033-expenses)
  - [10.34 Payroll (Read-Only)](#1034-payroll-read-only)
  - [10.35 Audit Logs](#1035-audit-logs)
  - [10.36 Media Uploads and Dashboard Shell](#1036-media-uploads-and-dashboard-shell)
- [11. End-to-End Workflows](#11-end-to-end-workflows)
- [12. Database Architecture](#12-database-architecture)
- [13. API Documentation](#13-api-documentation)
- [14. Roles and Permission Matrix](#14-roles-and-permission-matrix)
- [15. Integrations](#15-integrations)
- [16. Security](#16-security)
- [17. Deployment and Operations](#17-deployment-and-operations)
- [18. Dependencies](#18-dependencies)
- [19. Business Benefits](#19-business-benefits)
- [20. Implementation Status](#20-implementation-status)
- [21. Known Issues and Technical Debt](#21-known-issues-and-technical-debt)
- [22. Future Enhancements Roadmap](#22-future-enhancements-roadmap)
- [23. Scalability and Performance](#23-scalability-and-performance)
- [24. Glossary](#24-glossary)
- [25. Appendix: Verification Notes](#25-appendix-verification-notes)

---

## 1. Document Overview

### 1.1 Purpose

This document describes the HRMS exactly as it is implemented today. It is intended to be the single reference for:

- Understanding what each module does in business terms.
- Knowing which React page, Express route, controller and Mongo collection implements each feature.
- Reviewing permissions, API surface, database relationships and integrations.
- Planning maintenance, onboarding and future work with an accurate baseline.

### 1.2 Scope and Method

| Item | Detail |
|---|---|
| Backend route files analysed | 39 |
| Controllers analysed | 39 |
| Mongoose models analysed | 54 registered models (53 model files, one exports two) |
| Frontend route declarations analysed | 65 (includes intentional aliases and a few duplicates) |
| Frontend pages | 55 |
| Frontend components | 180 TSX components (187 files with helpers) |
| Socket.IO event handlers | 59 registrations (56 `socket.on` handlers + 3 namespace connections) |
| Email templates (Handlebars) | 18 |
| Documented modules | 36 |

Verification method: every endpoint listed in [Section 13](#13-api-documentation) was read from a `router.<method>(...)` declaration; every collection in [Section 12](#12-database-architecture) from `mongoose.model(...)`; every page from `src/main.tsx` and the `pages/` tree. Where code and naming disagree, the code is authoritative and the disagreement is recorded in [Section 21](#21-known-issues-and-technical-debt).

### 1.3 Conventions

- `Admin`-level string authorization (`authorizeRoles('Admin')`) follows the numeric hierarchy and therefore also admits `SuperAdmin`. Array authorization (`authorizeRoles(['Admin','HR'])`) is **exact membership** and does **not** admit higher roles. This distinction is applied consistently in [Section 14](#14-roles-and-permission-matrix).
- Secret values are never reproduced. Only environment-variable **names** are shown.
- "UI-only" means a page exists but is populated with static/mock data or is not wired to a backend.

---

## 2. Executive Summary

The Sosapient HRMS is a full-stack workforce platform covering the employee lifecycle from recruitment to exit, plus day-to-day operations: attendance with selfie + GPS verification, live location tracking with geo-fencing, leave and regularization, projects, tickets, internal chat, video meetings, e-learning with certificates, quizzes, appraisals, and a lightweight accounts ledger (invoices, payments, expenses).

### 2.1 What is genuinely strong

- **Breadth.** 275 REST endpoints over 39 domains, 54 collections, and a coherent role model (`Employee → HR → Manager → Admin → SuperAdmin`).
- **Attendance depth.** Server-side selfie validation by magic bytes, GPS accuracy gating, one work-session per workday, transactional writes with a non-transaction fallback, legacy `PunchTime` synchronisation, and an automatic midnight close-out cron.
- **Real-time layer.** Socket.IO with JWT handshake authentication, presence/typing/delivery events, dedicated `/meeting` and `/mediasoup` namespaces, and a full WebRTC SFU path.
- **Geo-fencing.** Haversine containment, cached fences, enter/exit alerting with emit throttling, and per-fix rate limiting.
- **Operational integration.** Brevo transactional email with 18 templates and an HMAC-verified webhook, Web Push via VAPID, Cloudinary uploads, external career-source sync with retry and a Mongo lock.

### 2.2 What is incomplete or risky

- **Payroll** has no backend module — the page reads salaries from `/users`.
- **Onboarding** backend is complete, but the routed page is a static mock; a functional `OnboardingTable` exists but is not imported anywhere.
- **Offboarding** is backend-only — no route or navigation entry.
- **Audit logging** middleware exists but is never mounted; only auth and user management write audit entries.
- **Activation tokens** are written to a schema field that does not exist, so invitations cannot be activated.
- **Notification type enum** omits several types the code actually emits, risking validation errors.
- **Secrets are committed** in `.env` files; the deployed documentation (`DEPLOYMENT_GUIDE.md`) describes cookies/Redis/Node 18 that the code does not use.

### 2.3 Headline numbers

| Metric | Value |
|---|---|
| Functional modules documented | 36 |
| Backend domains | 39 |
| REST endpoints | 275 (+ `/api/health`) |
| Database collections | 54 |
| Frontend route entries | 65 |
| Socket events | 59 handler registrations |
| Fully implemented modules | 24 |
| Modules with documented caveats or gaps | 12 |
| Defects catalogued | 19 |
| Security items catalogued | 12 |
| Architecture/quality debt items | 15 |
| Mermaid diagrams | 14 |

---

## 3. Technology Stack

### 3.1 Backend

| Layer | Technology | Notes |
|---|---|---|
| Runtime | Node.js `>=22 <25` | Pinned in `package.json` engines |
| Framework | Express 4 | 39 routers mounted under `/api` plus an inline health route |
| Database | MongoDB via Mongoose 7 | Uses `MONGO_URI`; falls back to `mongodb://localhost:27017/hrms` only when the variable is unset |
| Auth | `jsonwebtoken`, `bcryptjs` | Stateless JWT, 7-day access / 30-day refresh |
| Validation | Manual, in controllers | No Joi/Zod/express-validator |
| Uploads | `multer` + Cloudinary | Disk/memory buffers, remote storage |
| Real-time | `socket.io` 4 | JWT handshake, 3 namespaces |
| Media | `mediasoup` 3.34.1 (vendored) | SFU for meeting audio/video; installed from `vendor/mediasoup` |
| Scheduling | `node-cron` | Midnight attendance auto-close |
| Push | `web-push` (VAPID) | Subscription cleanup on HTTP 410 |
| Email | Brevo (Sendinblue) HTTP API + Handlebars | 18 templates |
| PDF | `pdfkit` | Course certificates |
| Hardening | `helmet`, `express-rate-limit`, `cors` | Per-route limiter factory |
| Logging | `console` only | No request logger, no structured logging |

### 3.2 Frontend

| Layer | Technology | Notes |
|---|---|---|
| Framework | React 18 + TypeScript | Function components and hooks |
| Build | Vite 6 | Path alias configured for `@reduxjs/toolkit` though Redux is not a dependency |
| Routing | `react-router-dom` 6 | Single `main.tsx` route table |
| Styling | Tailwind CSS + Radix UI primitives | `shadcn`-style component layer |
| HTTP | `axios` instance + raw `fetch` | Mixed styles, see §21 |
| Charts | `recharts` | Dashboard and stats |
| Calendar | FullCalendar | Events and meetings |
| Rich text | CKEditor 5 | Blogs |
| Computer vision | `@mediapipe/tasks-vision` | Face-centering overlay before selfie capture |
| Maps | Leaflet + Google Maps | Tracking and geo-fence |
| Docs/export | `jspdf`, `xlsx` | Reports and exports |
| Realtime | `socket.io-client`, `mediasoup-client` | Chat, presence, meetings |
| State | React Context + local state | No Redux/Zustand store |

### 3.3 Enumerated stack facts that matter operationally

- Access/refresh tokens are stored in `localStorage` (`token`, `refreshToken`, `role`, `userId`, `userName`) — **not** HttpOnly cookies.
- The API base URL is `import.meta.env.VITE_API_URL`, falling back to `http://localhost:5000`; several components fall back to `http://localhost:5000` even when `VITE_API_URL` already includes `/api`, producing path drift.
- The backend serves uploaded legacy files statically from `/api/uploads`.
- No Redis, no message queue, no Dockerfiles, and no CI configuration exist in the repositories.

---

## 4. Project Structure

```
HRMSReactNode/
├── HRMS_COMPLETE_DOCUMENTATION.md      ← this document
├── DEPLOYMENT_GUIDE.md                 ← pre-existing guide (partially outdated)
├── AUDIT_REPORT.md
├── UI_REFINEMENT_REPORT.md
├── akash-hrms-backend/
│   ├── server.js                       ← app bootstrap, mounts, sockets, cron
│   ├── package.json
│   ├── .env / .env.example / .env.production
│   ├── config/                         ← Mongo connection, email/Brevo settings
│   ├── middleware/                     ← auth, authorize, optionalAuth, rateLimit, upload, attendanceUpload
│   ├── models/                         ← 53 schema files, 54 registered models
│   ├── controllers/                    ← 39 controllers
│   ├── routes/                         ← 39 routers
│   ├── services/                       ← trackingService, careerSyncService, auditService, chatPresence, email
│   ├── utils/                          ← transactions helper (Mongo session fallback)
│   ├── templates/                      ← 18 Handlebars email templates (17 + base layout)
│   └── tests/                          ← socket-integration, tracking-integration
└── akash-hrms-frontend/
    ├── package.json
    ├── vite.config.ts
    ├── .env
    ├── tests/browser-e2e.test.js
    └── src/
        ├── main.tsx                    ← 65 route declarations
        ├── utils/api.ts                ← axios instance + refresh queue
        ├── Common/                     ← shared helper components
        ├── components/                 ← 180 TSX components (common, Punch, chat, meetings, ui/)
        ├── hooks/                      ← tracking, mediasoup, meeting, push, toast hooks
        ├── lib/                        ← utility helpers
        ├── services/                   ← live tracking client service
        ├── types/                      ← TypeScript type declarations
        ├── pages/                      ← 55 page modules by domain
        └── index.css                   ← global styles
```

### 4.1 Backend layering

`server.js` → `routes/*.js` → `middleware` (auth, authorize, rate limit, upload) → `controllers/*.js` → `models/*.js` (+ `services/*`). Cross-cutting concerns - Socket.IO handlers, mediasoup workers, cron and VAPID setup - live inline in `server.js`; email rendering lives in `services/email` and location logic in `services/trackingService`.

### 4.2 Frontend layering

`main.tsx` (router + role gates) → `Layout` (sidebar, consent modal, socket lifecycle) → `pages/*` → `components/*` → `utils/api.ts`. Authorization on the client is advisory; the server is authoritative.

---

## 5. System Architecture

### 5.1 High-Level Architecture

```mermaid
flowchart TB
    subgraph Client["Browser / Mobile Web"]
        UI["React 18 SPA<br/>Vite + TypeScript"]
        CAM["Camera + Geolocation<br/>MediaPipe face check"]
        LS["localStorage<br/>token / refreshToken / role"]
        SOCK_C["socket.io-client"]
    end

    subgraph Edge["Reverse Proxy / TLS"]
        NG["HTTPS entry<br/>static SPA + /api"]
    end

    subgraph API["Express Application"]
        MW["helmet, cors, json, urlencoded"]
        AUTH["JWT authenticate / authorize"]
        RT["39 routers - 275 endpoints"]
        CTRL["39 controllers"]
        SVC["services: tracking, careerSync, audit, email"]
        CRON["node-cron midnight close-out"]
    end

    subgraph RTM["Socket.IO Server"]
        PRES["presence / typing / delivery"]
        MEET["/meeting namespace"]
        SFU["/mediasoup namespace (SFU)"]
    end

    subgraph Data["Persistence"]
        MONGO[("MongoDB<br/>54 collections")]
        UP["/api/uploads<br/>legacy static files"]
    end

    subgraph Ext["External Services"]
        CLOUD["Cloudinary<br/>media storage"]
        BREVO["Brevo<br/>transactional email"]
        PUSH["Web Push VAPID"]
        CAREER["Career source API"]
        MAPS["Google Maps / Leaflet tiles"]
        TURN["STUN / TURN<br/>ICE servers"]
    end

    UI --> LS
    UI --> NG
    CAM --> UI
    NG --> MW
    MW --> AUTH
    AUTH --> RT
    RT --> CTRL
    CTRL --> SVC
    CTRL --> MONGO
    SVC --> MONGO
    CRON --> MONGO
    CTRL --> CLOUD
    CTRL --> UP
    SVC --> BREVO
    CTRL --> PUSH
    SVC --> CAREER
    UI --> MAPS
    SOCK_C <--> PRES
    SOCK_C <--> MEET
    SOCK_C <--> SFU
    PRES --> MONGO
    MEET --> MONGO
    SFU --> TURN
    BREVO -. webhook .-> MW
```

### 5.2 Request Lifecycle

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant SPA as React SPA
    participant AX as axios (utils/api.ts)
    participant EX as Express
    participant AU as authenticate (JWT)
    participant AZ as authorize/authorizeRoles
    participant C as Controller
    participant DB as MongoDB

    U->>SPA: Action (e.g. apply leave)
    SPA->>AX: api.post('/leaves', payload)
    AX->>AX: attach Authorization: Bearer <token>
    AX->>EX: HTTPS request
    EX->>AU: verify signature + decode role
    alt token expired
        AU-->>AX: 401
        AX->>EX: POST /api/auth/refresh-token (single-flight queue)
        EX-->>AX: new access token
        AX->>EX: retry original request
    end
    AU-->>AZ: req.user
    AZ->>AZ: hierarchy (string) or exact membership (array)
    alt unauthorized
        AZ-->>SPA: 403
    else allowed
        AZ->>C: handler
        C->>DB: query / transaction
        C->>DB: audit log (only auth + users today)
        C-->>SPA: JSON
    end
```

### 5.3 Real-Time Architecture

```mermaid
flowchart LR
    subgraph Handshake
        H1["Client connects with auth.token"]
        H2["io.use: JWT verify + user lookup"]
        H3["socket.user = {id, role}"]
        H4["rooms derive from socket.user.id"]
    end
    subgraph DefaultNS["Default namespace"]
        E1["update-presence, user:presence:update, user:section:update"]
        E2["chat:typing:start / stop"]
        E3["chat:message:delivered / chat:message:read / newMessage"]
        E4["call:initiate/accept/reject/end/offer/answer/ice"]
        E5["notification:new, punch-in, punch-out, new_login, logout"]
        E6["reportCreated, tracking:start/stop, chat:presence:sync"]
    end
    subgraph MeetingNS["/meeting"]
        M1["meeting:leave, toggle-audio/video, screen-share"]
        M2["meeting:moderate, mute-all, raise-hand"]
        M3["meeting:chat:send / reaction"]
        M4["transfer-host, cohost, lock, settings:update"]
    end
    subgraph MediaNS["/mediasoup"]
        R1["getRouterRtpCapabilities"]
        R2["createProducerTransport / connectProducerTransport"]
        R3["produce / consume / resumeConsumer"]
    end
    H1-->H2-->H3-->H4
    H4-->DefaultNS
    H4-->MeetingNS
    H4-->MediaNS
```

Presence uses a 30-second sweep on the server: any tracked socket whose heartbeat has lapsed is marked offline and its room membership cleaned. The client sends a heartbeat from `Layout`.

### 5.4 Attendance Punch Data Flow

```mermaid
sequenceDiagram
    autonumber
    participant E as Employee
    participant M as AttendanceVerificationModal
    participant B as POST /api/attendance/punch-in
    participant V as Validation
    participant T as trackingService
    participant DB as MongoDB
    participant IO as Socket.IO

    E->>M: Open punch screen
    M->>M: MediaPipe face-centering check (client only)
    M->>M: navigator.geolocation high accuracy (retry)
    M->>M: Camera capture selfie (JPEG/PNG/WebP)
    M->>B: multipart: selfie, lat, lng, accuracy
    B->>V: authenticate -> magic-byte image check
    V->>V: accuracy <= 250 m (PUNCH_IN_ACCURACY_THRESHOLD)
    V->>DB: find today's Attendance (one session per workday)
    alt already punched in
        V-->>E: 409 already punched in
    else new session
        V->>DB: transaction: create Attendance + legacy PunchTime
        V->>T: start tracking session (attendance source)
        V->>IO: global `punch-in` emit + `tracking:start` to tracking-admins
        V-->>E: 201 with session id
    end
    Note over B,DB: Falls back to non-transactional writes when the<br/>deployment is a standalone mongod without replica set.
```

### 5.5 Deployment Topology

```mermaid
flowchart TB
    subgraph Internet
        B1["Employee browser"]
        B2["Admin browser"]
        B3["Mobile web"]
    end
    subgraph Host["Single application host"]
        P1["Static SPA build (dist/)"]
        P2["Node 22 process :5000"]
        P3["Mediasoup workers UDP range"]
    end
    DB[("MongoDB Atlas or local mongod")]
    CDN["Cloudinary"]
    MAIL["Brevo API"]

    B1 --> P1
    B2 --> P1
    B3 --> P1
    P1 --> P2
    P2 --> DB
    P2 --> CDN
    P2 --> MAIL
    B1 -. WebRTC media .-> P3
    P2 --> P3
```

There is no containerisation, load balancer, or horizontal scaling configuration in the repositories; the process is designed to run as a single Node instance behind a TLS-terminating proxy. Note that mediasoup plus in-process Socket.IO state and the in-memory tracking buffers mean a multi-instance deployment would require sticky sessions and a shared adapter.

---

## 6. Frontend Architecture

### 6.1 Routing and guards

`src/main.tsx` declares 65 `<Route path=...>` entries. They are grouped as:

| Group | Examples | Guard |
|---|---|---|
| Public | `/login`, `/signup`, `/forgot-password`, `/reset-password/:token`, `/meeting/join/:meetingId`, `/certificate-verification/:certificateId?` | none |
| Shared authenticated | `/dashboard`, `/profile`, `/attendance`, `/leave`, `/reports`, `/chat`, `/meetings` | `ProtectedRoute` level 1 |
| Restricted | `/employees`, `/department`, `/shifts`, `/performance`, `/accounts`, `/onboarding` | `requiredRole` (`Admin`, `HR`, etc.) |

`ProtectedRoute` implements the same numeric hierarchy as the backend (`Employee` 1 … `SuperAdmin` 5) and blocks a user whose level is below the requirement. Because it compares levels, `requiredRole="Admin"` blocks `HR`, which conflicts with several navigation entries and backend policies (see §21).

### 6.2 Navigation

Navigation is data-driven in `components/common/RightSidebar.tsx`: an array of sections, each holding items with `name`, `path`, `icon` and an optional `roles` list. Items with `roles` are filtered by **exact** role match, so a `Manager` does not see Shifts (`['Admin','SuperAdmin','HR']`) or Chat (`['Admin','SuperAdmin','Employee']`) even though the backend permits those calls.

`SettingsSidebar.tsx` renders dashboard preference toggles (persisted through `/api/users/dashboard-preferences`) plus a "today's activities" panel assembled from `/api/breaks` and `/api/punches`.

### 6.3 Layout responsibilities

`Layout.tsx` is the authenticated shell and owns the socket connection. On mount it:

1. Reads `token` from `localStorage` and opens the Socket.IO connection.
2. Restores attendance tracking if a punch-in is active (`/api/attendance/today`).
3. Registers the location-consent modal when consent is not yet granted.
4. Starts a heartbeat interval.
5. On unmount/logout, stops tracking (`/api/location/session/stop`), disconnects the socket and clears storage.

### 6.4 Data-access patterns

| Pattern | Where | Consequence |
|---|---|---|
| Axios instance | `utils/api.ts` | Central base URL, bearer injection, 401 refresh queue with single retry |
| Raw `fetch` with `import.meta.env.VITE_API_URL` | Chat, tracking, meetings, accounts, quizzes and many tables (171 call sites) | Duplicated auth handling; fallback constants are inconsistent (some end in `/api`, some do not), and three URL builders append `/api/uploads` to a base that already ends in `/api`, yielding `/api/api/uploads` for some avatars and resumes |
| Socket.IO client | Chat, meetings, notifications, tracking | Real-time updates bypass the REST cache |

The axios response interceptor distinguishes "session expired" (refresh failed or refresh token missing) and invokes a global handler that clears storage and redirects to `/login`. Credential endpoints (`/auth/login`, `/auth/refresh-token`, `/auth/forgot-password`, `/auth/reset-password`) are excluded from the retry queue.

### 6.5 Component inventory by domain

| Domain | Representative components |
|---|---|
| Layout/navigation | `Layout`, `RightSidebar`, `SettingsSidebar`, `ProtectedRoute`, `Header`, `LocationConsentModal` |
| Attendance | `Punch/PunchTime`, `Punch/AttendanceVerificationModal`, `Punch/SecureSelfie`, `Punch/LocationMap`, `Punch/AttendanceDetailModal` |
| Chat | `Chat/ChatMain` |
| Meetings | `MeetingRoom`, `MeetingPreJoin`, `MeetingWaitingRoom`, `ChatPanel`, `MeetingCreateDialog`, `MeetingDetailDialog`, `MeetingJoinDialog` |
| Learning | `Courses/CoursesPage`, `Courses/CourseLearn`, `Courses/CourseLearnPlayer`, `Courses/CoursesAddEdit`, `Courses/CourseAddEditModal`, `Courses/CourseViewModal` |
| Admin tables | `employee/EmployeeTable`, `common/LeaveTable`, `ticket/TicketTable`, `accounts/elements/AccountTable`, `PaymentTable`, `ExpenseTable`, `common/PayrollTable`, `common/CandidateTable`, `common/TeamTable` |
| Dashboard widgets | `dashboard/DashboardLeaves`, `DashboardTickets`, `DashboardPerformance`, `EmployeeTodos`, `TeamDashboard`, `DashboardTable` |
| UI primitives | `components/ui/*` (button, dialog, table, select, tabs, toast, …) |

### 6.6 Frontend-only or mock surfaces

| Surface | File | Reality |
|---|---|---|
| Dashboard mock | `pages/dashboard/Dashboard.tsx` | Static random data, not routed |
| Onboarding page | `pages/onboarding/OnboardingPage.tsx` | Static table with mock rows |
| `OnboardingTable` | `components/onboarding/OnboardingTable.tsx` | Real fetch/delete implementation, but not imported by any route (dead code) |
| Duplicate page files | `pages/common/LeavePage.tsx` vs `pages/leave/LeavePage.tsx`; `pages/common/ReportsPage.tsx` vs `pages/reports/ReportsPage.tsx`; `pages/holiday/HolidayPage.tsx` vs `HolidaysPage.tsx` | Two implementations of several screens; only one is routed |
| Payroll | `pages/common/PayrollPage.tsx` | Read-only salary column sourced from `/api/users` |

---

## 7. Backend Architecture

### 7.1 Bootstrap sequence (`server.js`)

1. `dotenv` load, Express app creation.
2. `helmet`, `cors` (origin allow-list from env with localhost defaults), `express.json`, `express.urlencoded`.
3. Static mount `/api/uploads` for legacy files; `attendance-uploads` served through controllers.
4. MongoDB connection using `MONGO_URI` (or `mongodb://localhost:27017/hrms` when unset); a failed connect never exits the process, it retries the same URI every 5 seconds and `/api/health` reports the real state.
5. VAPID keys loaded for Web Push.
6. Call registry initialised (`call:*` events, 30-second answer timeout from env).
7. 39 domain routers are mounted under `/api`, plus the inline health route.
8. `/api/health` returns process and DB state.
9. 404 handler, then central error handler.
10. HTTP server + Socket.IO with JWT handshake middleware; presence, typing, delivery, calls; `/meeting` and `/mediasoup` namespaces.
11. 30-second presence sweep; midnight cron `0 0 * * *`.
12. Graceful shutdown on `SIGTERM`/`SIGINT`: stop cron, close sockets, close HTTP server, disconnect Mongo.

### 7.2 Router mount map

| Prefix | Router file | Endpoints |
|---|---|---|
| `/api/auth` | `auth.js` | 5 |
| `/api/users` | `users.js` | 10 |
| `/api/departments` | `departments.js` | 5 |
| `/api/holidays` | `holidays.js` | 6 |
| `/api/saturdays` | `saturdays.js` | 6 |
| `/api/events` | `events.js` | 5 |
| `/api/clients` | `clients.js` | 5 |
| `/api/projects` | `projects.js` | 5 |
| `/api/teams` | `teams.js` | 3 |
| `/api/todos` | `todos.js` | 6 |
| `/api/tickets` | `tickets.js` | 5 |
| `/api/comments` | `comments.js` | 3 |
| `/api/uploads` | `uploads.js` | 5 |
| `/api/breaks` | `breaks.js` | 6 |
| `/api/reports` | `reports.js` | 6 |
| `/api/links` | `links.js` | 5 |
| `/api/leaves` | `leaves.js` | 5 |
| `/api/punches` | `punches.js` | 4 |
| `/api/candidates` | `candidates.js` | 4 |
| `/api/notifications` | `notifications.js` | 5 |
| `/api/invoices` | `invoices.js` | 5 |
| `/api/payments` | `payments.js` | 5 |
| `/api/blogs` | `blogs.js` | 5 |
| `/api/expenses` | `expenses.js` | 5 |
| `/api/categories` | `categories.js` | 5 |
| `/api/courses` | `courses.js` | 23 |
| `/api/chats` | `chats.js` | 12 |
| `/api/appraisals` | `appraisals.js` | 7 |
| `/api/onboarding` | `onboarding.js` | 7 |
| `/api/offboarding` | `offboarding.js` | 7 |
| `/api/quiz` | `quiz.js` | 12 |
| `/api/location` | `location.js` | 16 |
| `/api/geofence` | `geofence.js` | 9 |
| `/api/attendance` | `attendance.js` | 10 |
| `/api/attendance-regularization` | `attendanceRegularization.js` | 5 |
| `/api/shifts` | `shifts.js` | 9 |
| `/api/audit-logs` | `auditLogs.js` | 4 |
| `/api/webhooks` | `webhooks.js` | 1 |
| `/api/meetings` | `meetings.js` | 24 |
| `/api/health` | inline in `server.js` | 1 |

### 7.3 Controller responsibilities and notable patterns

| Controller | Responsibility | Notable implementation detail |
|---|---|---|
| `authController` | signup, login, refresh, forgot/reset | Numeric employee-code allocation with retry; audit of login success/failure; broadcasts `login-notification-<id>` to all employees |
| `userController` | CRUD, self-service vs admin fields, soft delete | Field whitelists `SELF_SERVICE_FIELDS` / `ADMIN_MANAGED_FIELDS`; soft delete into `DeletedEmployee` then hard delete; emits forced `logout` |
| `attendanceController` | punch in/out, history, selfie streaming | Magic-byte image validation; 250 m accuracy gate; one session per workday |
| `attendanceRegularizationController` | correction requests | Types `missed_punch_in`, `missed_punch_out`, `wrong_time`, `location_correction`; manager scoped to own team |
| `locationController` | live fix ingestion, consent, admin views | Rejects stale fixes, requires active punch-in for attendance-sourced updates |
| `geofenceController` | fence CRUD, alert lifecycle | Alerts have read/resolve transitions |
| `chatController` | 1:1 messaging, reactions, calls | Deterministic ICE-server builder with TTL and cache |
| `meetingController` | meeting lifecycle, waiting room, attendance export | 24 endpoints; public join by meeting code |
| `courseController` | courses, modules, videos, notes, certificates | Progress = completed videos / total videos; PDF certificate |
| `quizController` | questions, assignments, submissions | Score = number of correct answers; no pass mark |
| `projectController` | projects with team scoping | Users with role `Employee` see only projects where they appear in `teamMembers`; HR, Manager, Admin and SuperAdmin see all |
| `invoiceController` / `paymentController` / `expenseController` | accounts ledger | Sequential human-readable IDs per year |
| `reportController` | daily work reports | One report per employee per day |
| `trackingController` | session lifecycle + admin dashboards | Start on login/attendance, stop on logout |
| `auditLogs` (route-level) | query, stats, CSV export | Admin/SuperAdmin only |

### 7.4 Services

| Service | File | Function |
|---|---|---|
| Tracking | `services/trackingService.js` | Fix freshness (120 s), history sampling (≥20 m or ≥60 s), buffered `bulkWrite`, 60 s fence cache, haversine distance, enter/exit alerts with emit throttle, stale-session sweep |
| Career sync | `services/careerSyncService.js` | Pull from `CAREER_SOURCE_API_URL` with `X-Career-Sync-Api-Key`, 3 retries, 30 s timeout, upsert by `externalCareerId`, 10-minute Mongo lock |
| Audit | `services/auditService.js` | `logAudit()` and an `auditMiddleware` that is exported but never mounted |
| Email | `services/email/emailService.js` | Brevo transactional send, Handlebars rendering, 18 templates |

### 7.5 Error and response conventions

Controllers return JSON with either a resource payload or `{ message }`. Validation failures use `400`, authentication `401`, authorization `403`, missing resources `404`, conflicts (duplicate punch, duplicate report, duplicate quiz submission) `409`, and unhandled errors `500` through the central handler. There is no response envelope/versioning scheme.

---

## 8. Authentication and Authorization

### 8.1 Roles

| Role | Level | Typical use |
|---|---|---|
| `Employee` | 1 | Self-service: attendance, leave, reports, courses, chat |
| `HR` | 2 | People operations, onboarding, shifts, org data |
| `Manager` | 3 | Team approvals, appraisals, team views |
| `Admin` | 4 | Configuration and administrative CRUD |
| `SuperAdmin` | 5 | Destructive operations (deletes), full visibility |

### 8.2 Signup and provisioning

- `POST /api/auth/signup` always creates the account with role `Employee`, regardless of payload. Higher roles are assigned afterwards by an Admin through user management.
- Employee codes are generated numerically by aggregation with a retry loop on collision.
- Admin-created users can be emailed a welcome message plus an invitation; the invitation path writes `activationToken`/`activationTokenExpires`, which the `User` schema does not declare, so under Mongoose strict mode those values are dropped and the activation link cannot succeed. This is recorded as a defect in §21.

### 8.3 Login, tokens and refresh

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant A as POST /api/auth/login
    participant DB as MongoDB
    participant IO as Socket.IO

    C->>A: email + password
    A->>DB: find user (reject DeletedEmployee)
    A->>A: bcrypt.compare
    alt invalid
        A->>DB: audit failed login
        A-->>C: 401
    else valid
        A->>DB: audit successful login
        A->>A: sign access (7d) + refresh (30d)
        A->>IO: emit `login-notification-<id>` to all sockets
        A->>IO: emit `logout` (new_login) to the user's previous room
        A-->>C: user + accessToken + refreshToken
        C->>C: persist in localStorage
    end
```

Key properties:

- JWTs are **stateless**. Refresh issues a new access token without consulting a revocation list and **without re-checking `DeletedEmployee`**, so a deleted user can keep refreshing until the refresh token expires (30 days).
- There is no refresh-token rotation, no per-device session list, and no "logout everywhere" endpoint.
- Logout is client-side (clear storage + disconnect socket) plus a server-side `logout` emit used to force-disconnect a deleted user.

### 8.4 Password reset

`forgot-password` creates a random token, stores only its SHA-256 hash with an expiry, and emails a reset link. `reset-password` hashes the presented token and matches. Responses are deliberately generic to avoid account enumeration.

### 8.5 Authorization middleware

| Middleware | Behaviour |
|---|---|
| `authenticate` | Requires `Authorization: Bearer <jwt>`; verifies signature/expiry; loads `req.user` from token claims |
| `optionalAuth` | Populates `req.user` if a valid token exists, otherwise continues anonymously (used for public meeting join and certificate endpoints) |
| `authorize('Admin')` | String mode = numeric hierarchy, so `Admin` also admits `SuperAdmin` |
| `authorize(['Admin','HR'])` | Array mode = exact membership, so `HR` and `Admin` only, not `Manager` or `SuperAdmin` |
| `rateLimit({name, max, windowMs})` | Named in-memory limiter factory applied to login, signup, forgot-password, location updates and meeting joins |

### 8.6 Session-expiry handling on the client

The axios interceptor queues concurrent 401s behind a single refresh call, retries each original request once on success, and on failure emits a session-expiry event that clears storage and routes to `/login`. Socket reconnection after refresh re-reads the new token.

### 8.7 Authorization gaps observed

- Client-side `ProtectedRoute` and sidebar filters do not mirror server policies, producing both over-restriction (HR blocked from shifts/learning/performance pages) and under-restriction in presentation (items hidden but API allowed).
- Meetings grant every authenticated role full lifecycle control, including `end`, `lock`, `transfer-host` and `moderate`; host/co-host checks exist inside the controller but the route layer is role-only.
- `/api/audit-logs/*` is correctly gated at router level with `router.use(authenticate, authorizeRoles(['Admin','SuperAdmin']))`.

---

## 9. Module Directory

| # | Module | Domain prefix | Endpoints | Primary collections | Status |
|---|---|---|---|---|---|
| 1 | Authentication and Session | `/api/auth` | 5 | `User`, `AuditLog`, `EmailLog` | Full |
| 2 | Employee and User Management | `/api/users` | 10 | `User`, `DeletedEmployee` | Full |
| 3 | Departments | `/api/departments` | 5 | `Department`, `User` | Full |
| 4 | Shifts and Assignments | `/api/shifts` | 9 | `Shift`, `ShiftAssignment`, `User` | Full |
| 5 | Attendance and Punch | `/api/attendance`, `/api/punches` | 14 | `Attendance`, `PunchTime` | Full |
| 6 | Attendance Regularization | `/api/attendance-regularization` | 5 | `AttendanceRegularization`, `Attendance` | Full |
| 7 | Breaks | `/api/breaks` | 6 | `Break` | Full |
| 8 | Leave Management | `/api/leaves` | 5 | `Leave`, `User` | Full |
| 9 | Holidays | `/api/holidays` | 6 | `Holiday` | Full |
| 10 | Saturdays and Calendar | `/api/saturdays` | 6 | `Saturday` | Full |
| 11 | Daily Work Reports | `/api/reports` | 6 | `Report`, `Attendance` | Full |
| 12 | Live Location Tracking | `/api/location` | 16 | `TrackingSession`, `EmployeeLocation`, `Location` | Full |
| 13 | Geo-fencing and Alerts | `/api/geofence` | 9 | `GeoFence`, `GeoFenceAlert` | Full |
| 14 | Projects | `/api/projects` | 5 | `Project`, `Client`, `User` | Full |
| 15 | Clients | `/api/clients` | 5 | `Client` | Full |
| 16 | Teams | `/api/teams` | 3 | `Team`, `Project`, `User` | Partial (no edit) |
| 17 | Tickets and Comments | `/api/tickets`, `/api/comments` | 8 | `Ticket`, `Comment` | Full |
| 18 | Todos | `/api/todos` | 6 | `Todo` | Full |
| 19 | Recruitment and Career Sync | `/api/candidates` | 4 | `Candidate`, `CareerSyncHistory`, `CareerSyncLock` | Full |
| 20 | Onboarding | `/api/onboarding` | 7 | `Onboarding` | Backend full / UI mock |
| 21 | Offboarding | `/api/offboarding` | 7 | `Offboarding` | Backend only |
| 22 | Appraisals | `/api/appraisals` | 7 | `Appraisal` | Full |
| 23 | Learning and Certificates | `/api/courses` | 23 | `Course`, `CourseProgress`, `CourseNotes`, `VideoProgress` | Full |
| 24 | Quizzes | `/api/quiz` | 12 | `Question`, `QuizAssignment`, `QuizScore`, `QuizSubmission` | Full |
| 25 | Chat and Calls | `/api/chats` | 12 | `Message`, `Call` | Full |
| 26 | Meetings | `/api/meetings` | 24 | `Meeting`, `MeetingParticipant`, `MeetingMessage`, `MeetingActivity` | Full |
| 27 | Notifications and Push | `/api/notifications`, `/api/webhooks` | 6 | `Notification`, `EmailLog` | Full |
| 28 | Blogs and Categories | `/api/blogs`, `/api/categories` | 10 | `Blog`, `Category` | Full |
| 29 | Events | `/api/events` | 5 | `Event` | Full |
| 30 | Important Links | `/api/links` | 5 | `Link` | Full |
| 31 | Invoices | `/api/invoices` | 5 | `Invoice`, `Client` | Full |
| 32 | Payments | `/api/payments` | 5 | `Payment`, `User` | Full |
| 33 | Expenses | `/api/expenses` | 5 | `Expense` | Full |
| 34 | Payroll | *(none)* | 0 | `User` (salary field only) | Read-only view |
| 35 | Audit Logs | `/api/audit-logs` | 4 | `AuditLog` | Partial coverage |
| 36 | Media Uploads and Shell | `/api/uploads` | 5 | `User` (photo arrays) | Full |

---

## 10. Module Documentation

Each module below uses the same twelve-part structure: Overview, Business purpose, Key features, Frontend, Backend, Database, Workflow, API relationships, RBAC, Dependencies, Business benefits, Implementation status.

### 10.1 Authentication and Session Management

**1. Overview.** Email/password authentication issuing stateless JWTs, with signup, refresh, forgot-password and reset-password. All other modules depend on the token produced here.

**2. Business purpose.** Give every employee a single identity, allow self-registration into a low-privilege account, and let administrators escalate roles safely after verification.

**3. Key features.** Signup forced to `Employee`; numeric employee-code allocation with collision retry; bcrypt hashing; 7-day access token and 30-day refresh token; SHA-256-hashed reset tokens with expiry; audit entries for successful and failed logins; forced `logout` emit when an account is deleted; a global `login-notification-<userId>` emit plus a `logout` (`reason: 'new_login'`) to the user's previous sessions.

**4. Frontend.** `pages/auth/LoginPage.tsx`, `SignupPage.tsx`, `ForgotPasswordPage.tsx`, `ResetPasswordPage.tsx`. On success the client stores `token`, `refreshToken`, `role`, `userId`, `userName` in `localStorage` and redirects by role. The axios interceptor owns refresh and expiry handling.

**5. Backend.** `routes/auth.js`, `controllers/authController.js`. Rate limiters on signup, login and forgot-password. Refresh re-signs an access token from the refresh token's claims; it does **not** consult the database or a revocation list.

**6. Database.** `User` (email unique, password hash, role, status, employeeCode), `DeletedEmployee` (blocked from login), `AuditLog` (login events), `EmailLog` (reset mail).

**7. Workflow.** Submit credentials → lookup and reject deleted accounts → bcrypt compare → audit → issue tokens → emit the user-specific login event and force older sessions out → client stores tokens → subsequent requests carry `Bearer` → 401 triggers refresh → refresh failure clears session.

**8. API relationships.** `/auth/signup`, `/auth/login`, `/auth/refresh-token`, `/auth/forgot-password`, `/auth/reset-password`. Consumed by every protected route through `authenticate`.

**9. RBAC.** Public: signup, login, refresh, forgot, reset. All other endpoints require a valid token. Signup cannot self-assign a role.

**10. Dependencies.** MongoDB, bcryptjs, jsonwebtoken, email service (reset mail), audit service, Socket.IO (login broadcast).

**11. Business benefits.** Zero-cost stateless scaling of auth checks, no server session store, immediate auditability of access attempts.

**12. Implementation status.** Full, with weaknesses: non-revocable refresh tokens, deleted users able to refresh, and an activation-token field that does not exist in the schema.

### 10.2 Employee and User Management

**1. Overview.** The employee master record: creation, profile maintenance, role and status changes, directory views, soft deletion, profile pictures, dashboard preferences and push subscriptions.

**2. Business purpose.** Provide a single source of truth for who works here, in which department and role, and what they are allowed to see.

**3. Key features.** Directory vs personnel projections; self-service field whitelist; admin-managed field whitelist; SuperAdmin accounts protected from modification by lower roles; self-role change blocked; status restricted to `Active`/`Inactive`; change detection for audit; soft delete into `DeletedEmployee` followed by hard delete; welcome and invitation emails; forced socket logout; per-user dashboard preferences; Web Push subscribe/unsubscribe.

**4. Frontend.** `pages/employee/*` (list, add, edit, view), `components/employee/EmployeeTable.tsx`, `components/user/ProfileManagement.tsx` (routed at `/profile`), `SettingsSidebar` toggles. The directory endpoint drives dropdowns throughout the app.

**5. Backend.** `routes/users.js`, `controllers/userController.js`. `GET /users` is open to `Employee` level because the directory is needed everywhere; writes are role-gated. `PUT /users/:id` is technically open to `Employee` at the route layer but the controller enforces self-or-privileged logic.

**6. Database.** `User` (`department` ref, profile photo arrays, `pushSubscriptions`, `salaryDetails`, `trackingEnabled`, `locationConsent`, `locationPermission`); project/team membership lives on `Project.teamMembers` and `Team.teamMembers`, not on `User`; `DeletedEmployee` snapshot; `AuditLog` entries for role/status/password/profile/delete; `EmailLog`.

**7. Workflow.** Create → validate uniqueness → allocate employee code → hash password → optional welcome/invitation email → audit. Update → compute changed fields → reject privilege escalation → persist → notify the affected user (socket + email) → audit. Delete → snapshot to `DeletedEmployee` → hard delete → emit `logout`.

**8. API relationships.** `/users/me`, `/users`, `/users/:id`, `/users/dashboard-preferences`, `/users/subscribe-push`, `/users/unsubscribe-push`. Read by projects, teams, tickets, todos, appraisals, attendance, payroll view.

**9. RBAC.** Directory read: all authenticated. Create: `Admin` (string mode, so SuperAdmin as well). Update: route allows all authenticated users but the controller enforces "self or privileged" field rules. Delete: `SuperAdmin` only (string mode with the highest role).

**10. Dependencies.** Auth, departments, shifts, uploads (Cloudinary), email, notifications, audit.

**11. Business benefits.** Accurate org data, controlled privilege escalation, auditable changes, immediate revocation of access on exit.

**12. Implementation status.** Full. Defects: invitation activation token not persisted; audit coverage limited to this module and auth.

### 10.3 Departments

**1. Overview.** Org-unit master data used to group employees and drive directory filters.

**2. Business purpose.** Model the company hierarchy so reporting, leave visibility and administrative scoping can be organised.

**3. Key features.** CRUD; unique department names; list readable by every employee; detail restricted to `Admin`; delete guarded against departments still in use.

**4. Frontend.** `pages/department/DepartmentPage.tsx` with a table and modal form; department selection appears in the employee form and filters.

**5. Backend.** `routes/departments.js`, `controllers/departmentController.js`. List uses `authorizeRoles('Employee')` (all roles); detail and writes use `'Admin'` (hierarchy, so SuperAdmin included).

**6. Database.** `Department` (`name` unique, `head`, timestamps); referenced by `User.department` and `DeletedEmployee.department`.

**7. Workflow.** Admin creates a department → employees are assigned during user create/update → lists and filters reflect the assignment.

**8. API relationships.** `/departments` (GET/POST), `/departments/:id` (GET/PUT/DELETE); consumed by `/users`.

**9. RBAC.** Read list: everyone. Read one, create, update, delete: `Admin` and above.

**10. Dependencies.** Users module.

**11. Business benefits.** Clean org segmentation, consistent reporting labels.

**12. Implementation status.** Full.

### 10.4 Shifts and Shift Assignments

**1. Overview.** Shift definitions plus employee-to-shift assignment with date ranges, overlap handling and a "my shift" view.

**2. Business purpose.** Support multiple working windows (general, night, etc.) and record which window applies to each employee at any time.

**3. Key features.** Shift CRUD with time and grace validation; assignment creation; overlapping assignments for the same employee are deactivated rather than duplicated; assignment deactivation endpoint; `GET /shifts/my-shift` resolves the currently effective shift for the caller.

**4. Frontend.** `pages/shifts/ShiftsPage.tsx` (tabs for shifts and assignments). The route is guarded with `requiredRole="Admin"`, which unintentionally excludes HR.

**5. Backend.** `routes/shifts.js`, `controllers/shiftController.js`. `my-shift` has no role middleware because it is inherently self-scoped.

**6. Database.** `Shift` (`name`, `description`, `startTime`, `endTime`, `gracePeriodMinutes`, `earlyDepartureMinutes`, `maxOvertimeMinutes`, `workingDays[]`, `isNightShift`, `color`, `isActive`, `createdBy`); `ShiftAssignment` (`employee`, `shift`, `effectiveFrom`, `effectiveTo`, `assignedBy`, `isActive`). There is no `shift` field on `User`.

**7. Workflow.** Admin/HR defines shifts → assigns an employee with an effective date → prior overlapping assignment deactivated → employee sees the active shift on the dashboard → attendance can be interpreted against shift hours.

**8. API relationships.** `/shifts` CRUD, `/shifts/assign`, `/shifts/assignments`, `/shifts/assignments/:id`, `/shifts/my-shift`.

**9. RBAC.** List/create/update: `Admin`, `SuperAdmin`, `HR` (exact array). Delete: `Admin`, `SuperAdmin`. Assign: `Admin`, `SuperAdmin`, `HR`. Read assignments: also `Manager`. Deactivate: also `Manager`. `my-shift`: any authenticated user.

**10. Dependencies.** Users, attendance (for interpretation).

**11. Business benefits.** Supports staggered and night operations without changing attendance code.

**12. Implementation status.** Full, with a frontend guard mismatch.

### 10.5 Attendance and Punch

**1. Overview.** The largest operational module: punch in/out with selfie and GPS, one work session per workday, today/history views, selfie retrieval, and the legacy `PunchTime` compatibility layer.

**2. Business purpose.** Produce trustworthy proof of presence and working duration for payroll, compliance and reporting.

**3. Key features.** Multipart selfie capture; magic-byte JPEG/PNG/WebP validation; GPS accuracy threshold of 250 m configurable via `PUNCH_IN_ACCURACY_THRESHOLD`; duplicate punch-in rejection with `409`; conditional punch-out; transactional write with automatic fallback when no replica set; legacy `PunchTime` created and closed in sync; socket emits `punch-in` / `punch-out`; starts and stops tracking sessions; automatically closes open sessions at midnight with `autoPunchOut: true`; streams stored selfies through a proxy endpoint rather than exposing raw URLs; history supports filters, search and pagination.

**4. Frontend.** `components/Punch/PunchTime.tsx` (status card, punch buttons, timer), `components/Punch/AttendanceVerificationModal.tsx` (MediaPipe face-centering, high-accuracy geolocation with retry, camera capture), `pages/common/AttendancePage.tsx` (today, history, calendar). `SettingsSidebar` shows today's punches via `/api/punches`.

**5. Backend.** `routes/attendance.js` + `routes/punches.js` (aliases), `controllers/attendanceController.js`, `controllers/punchController.js`. Selfie upload middleware is separate from the general upload middleware and validates type and size before the controller runs.

**6. Database.** `Attendance` (`employeeId`, `date` plus `dateKey`, `punchInTime`/`punchOutTime`, `punchInSelfie`/`punchOutSelfie`, embedded `punchInLocation`/`punchOutLocation` with accuracy, `totalWorkingMinutes`, `status` `punched-in`|`punched-out`, `autoPunchOut`, `verificationStatus`, `deviceInfo`), `PunchTime` (legacy mirror: `employee`, times, `totalDuration`), `TrackingSession` (which stores `attendanceSessionId`), `User`.

**7. Workflow.** Open punch screen → face-centering and geolocation → capture selfie → POST punch-in → validate image bytes and accuracy → look up today's session → create attendance + legacy punch → start tracking → emit events. Punch-out mirrors this, closes both records, stops tracking and notifies. At 00:00 the cron closes anything still open.

**8. API relationships.** `/attendance/punch-in`, `/punch-out`, `/in`, `/out` (aliases), `/today`, `/history`, `/my-attendance`, `/current-location`, `/:id/selfie/:type`, `/:id`; `/punches/in`, `/punches/out`, `/punches`, `/punches/status`.

**9. RBAC.** All attendance endpoints require authentication; no role middleware beyond that, because records are scoped to `req.user` (self) and administrators read aggregated history through the same endpoints with server-side scoping.

**10. Dependencies.** Users, shifts, tracking service, Socket.IO, Cloudinary/disk storage, MongoDB transactions, node-cron.

**11. Business benefits.** Defensible presence records, fewer manual corrections, automatic overnight close-out, and a data source for reports and payroll.

**12. Implementation status.** Full. Caveats: face detection is client-side only and the server does not enforce liveness; the midnight cron writes a hardcoded `workingHours: '07:00'` for auto-closed legacy records.

### 10.6 Attendance Regularization

**1. Overview.** A request-and-approval flow that corrects attendance when a punch was missed, recorded at the wrong time, or recorded at the wrong location.

**2. Business purpose.** Let employees repair genuine attendance errors without giving them direct write access to attendance records.

**3. Key features.** Four request types: `missed_punch_in`, `missed_punch_out`, `wrong_time`, `location_correction`; optional supporting document upload; duplicate-request guard; manager approval scoped to the manager's own team; approval applies the correction to `Attendance` inside a transaction with the legacy `PunchTime` sync; notifications and socket events on submission and decision; the requester can cancel a pending request.

**4. Frontend.** `pages/attendance/AttendanceRegularizationPage.tsx` (own requests, new-request modal) plus an approval queue for managers and HR.

**5. Backend.** `routes/attendanceRegularization.js`, `controllers/attendanceRegularizationController.js`. `POST /` and `GET /` are authenticated and self-scoped; `PUT /:id/status` is limited to `Admin`, `SuperAdmin`, `HR`, `Manager`; `DELETE /:id` uses string `'Employee'` so any authenticated employee can call it, with ownership enforced in the controller.

**6. Database.** `AttendanceRegularization` (`employee`, `date`, `type`, `requestedPunchIn`/`requestedPunchOut`, `requestedLocation`, `reason`, `supportingDocument`, `status`, `reviewedBy`, `reviewedAt`, `reviewComments`, `originalAttendance`), `Attendance`, `PunchTime`, `Notification`.

**7. Workflow.** Employee submits with reason and optional document → duplicate check → status `Pending` → notification to managers → manager/HR reviews → approval writes corrected times to attendance and legacy punch, emits socket update and notifies the employee → or rejection with note.

**8. API relationships.** `POST /attendance-regularization`, `GET /attendance-regularization`, `GET /:id`, `PUT /:id/status`, `DELETE /:id`.

**9. RBAC.** Submit/list/cancel: authenticated, self-scoped. Decide: `Admin`, `SuperAdmin`, `HR`, `Manager` (exact array); managers additionally limited to their team by controller logic.

**10. Dependencies.** Attendance, users (manager resolution), uploads, notifications, Socket.IO, MongoDB transactions.

**11. Business benefits.** Auditable corrections, reduced payroll disputes, clear separation between request and approval.

**12. Implementation status.** Full.

### 10.7 Breaks

**1. Overview.** Short-break tracking with employee-initiated and admin-initiated records, duration and current status.

**2. Business purpose.** Account for non-working intervals inside a shift so effective working time is measurable.

**3. Key features.** Start a break (employee); create a break on behalf of an employee (admin); list breaks with scoping; employee picker for admins; total duration; current status.

**4. Frontend.** Break controls on the attendance/punch surface, break history table, `SettingsSidebar` "today's activities" reads `/api/breaks`.

**5. Backend.** `routes/breaks.js`, `controllers/breakController.js`.

**6. Database.** `Break` (`employee`, `action` `Break In`|`Break Out`, `reason` required on Break In, `timestamp`, `date` as a `YYYY-MM-DD` string, `addedBy` for admin-created rows). Pairs are derived from consecutive events; the schema stores no duration.

**7. Workflow.** Employee starts a break → a `Break In` row is written → ends the break → a `Break Out` row is written → the controller pairs the rows to compute elapsed time for today's activities and reports.

**8. API relationships.** `POST /breaks`, `POST /breaks/admin`, `GET /breaks`, `GET /breaks/employees`, `GET /breaks/duration`, `GET /breaks/status`.

**9. RBAC.** Employee actions: string `'Employee'` (all roles). Admin actions: exact `Admin`, `SuperAdmin`.

**10. Dependencies.** Users, attendance context.

**11. Business benefits.** More accurate productive-hour measurement.

**12. Implementation status.** Full, but there is no automatic break enforcement against shift rules.

### 10.8 Leave Management

**1. Overview.** Leave request, listing, approval/rejection, administrative edit and deletion, with balance deduction on approval.

**2. Business purpose.** Formalise time-off so staffing can be planned and balances tracked.

**3. Key features.** Leave request with type, date range and reason; types include Casual and Earned, mapped internally to `personal` and `vacation`; listing scoped by role; approval by Admin/SuperAdmin/Manager; approval deducts from the balance and fails with an insufficient-balance error; notification plus socket event on decision; Admin can edit; SuperAdmin can delete.

**4. Frontend.** `pages/common/LeavePage.tsx` (my leaves, team approvals; a second `pages/leave/LeavePage.tsx` exists), `components/common/LeaveTable.tsx`, and the request/edit/view modals under `components/common/modals/`.

**5. Backend.** `routes/leaves.js`, `controllers/leaveController.js`. Notably, **no balance validation happens at request time** — an over-balance request is accepted and only fails at approval.

**6. Database.** `Leave` (`employee`, `leaveType` enum Casual/Sick/Earned/Vacation/Personal, `startDate`, `endDate`, `daysRequested`, `reason`, `status` Pending/Approved/Rejected, `approvedBy`, `rejectedBy`, `comments`), `User` (balances).

**7. Workflow.** Employee requests → status `Pending` → approver sees it (manager limited to team) → approval deducts balance and notifies → rejection records the reason → both paths emit socket updates.

**8. API relationships.** `POST /leaves`, `GET /leaves`, `PUT /leaves/:id/status`, `PUT /leaves/:id`, `DELETE /leaves/:id`.

**9. RBAC.** Request/list: all authenticated (self-scoped). Approve: exact `Admin`, `SuperAdmin`, `Manager` — note `HR` is **not** in this array and therefore cannot approve leave. Edit: `Admin`. Delete: `SuperAdmin`.

**10. Dependencies.** Users, notifications, Socket.IO, holidays/saturdays (for working-day interpretation).

**11. Business benefits.** Transparent approvals and a recorded balance history.

**12. Implementation status.** Full, with the HR-exclusion and late-validation caveats above.

### 10.9 Holidays

**1. Overview.** Company holiday calendar plus a test push-notification endpoint.

**2. Business purpose.** Publish non-working days used by leave and attendance interpretation, and notify staff of upcoming holidays.

**3. Key features.** CRUD; read for all employees; write for Admin; `POST /holidays/test-push` to verify push delivery; push notifications on holiday creation, update and removal.

**4. Frontend.** `pages/holiday/HolidaysPage.tsx` (plus a legacy `HolidayPage.tsx`) with calendar and table; holiday markers appear in attendance and leave views.

**5. Backend.** `routes/holidays.js`, `controllers/holidayController.js`, Web Push helper.

**6. Database.** `Holiday` (`name`, `date` only), `Notification`.

**7. Workflow.** Admin adds a holiday → record saved → push sent to subscribed devices → calendar views render the date → later edits and deletions trigger further pushes.

**8. API relationships.** `GET /holidays`, `GET /holidays/:id`, `POST /holidays`, `PUT /holidays/:id`, `DELETE /holidays/:id`, `POST /holidays/test-push`.

**9. RBAC.** Read: all authenticated. Write: string `'Admin'` (so SuperAdmin included). Test push: `'Admin'`.

**10. Dependencies.** Web Push (VAPID), notifications.

**11. Business benefits.** Fewer scheduling mistakes, single calendar source.

**12. Implementation status.** Full.

### 10.10 Saturdays and Working-Day Calendar

**1. Overview.** Configuration of which Saturdays are non-working, including bulk updates, so the calendar reflects a five-day or alternating-Saturday policy.

**2. Business purpose.** Make attendance and leave calculations match the actual company working calendar.

**3. Key features.** Current-month view, full list, create-or-update by date, update by id, delete, and bulk update of multiple Saturdays in one call.

**4. Frontend.** Saturday configuration panel inside the holidays/calendar area with month selector and per-date toggles; duplicate route entries exist in `main.tsx`.

**5. Backend.** `routes/saturdays.js`, `controllers/saturdayController.js`.

**6. Database.** `Saturday` (`date`, `isWeekend`, `year`, `month`). A document with `isWeekend: true` marks that Saturday as off; the bulk endpoint deletes documents for dates marked working, so "working Saturday" means "no record".

**7. Workflow.** Admin marks Saturdays as off (or clears the mark) → bulk update writes/deletes records for a range → calendar and leave calculations consume the flags.

**8. API relationships.** `GET /saturdays`, `GET /saturdays/all`, `POST /saturdays`, `PUT /saturdays/:id`, `DELETE /saturdays/:id`, `POST /saturdays/bulk-update`.

**9. RBAC.** Read: all authenticated. Create/update/bulk: `'Admin'`. Delete: `'SuperAdmin'`.

**10. Dependencies.** Holidays, attendance, leave.

**11. Business benefits.** Correct payable days and fewer manual corrections.

**12. Implementation status.** Full.

### 10.11 Daily Work Reports

**1. Overview.** A per-day work report where an employee records start time, end time, working hours, total hours and a description of work done, linked to that day's attendance.

**2. Business purpose.** Give managers a daily account of effort that complements presence data.

**3. Key features.** One report per employee per day (duplicate rejected); HTML stripped from the description; required start/end/working/total hours; socket `reportCreated` event; list with filters; the attendance record for the day can be retrieved alongside the report; update and delete.

**4. Frontend.** The routed page is `pages/common/ReportsPage.tsx`; a second `pages/reports/ReportsPage.tsx` also exists. It provides a report form with time pickers and rich text, a filtered list and export.

**5. Backend.** `routes/reports.js`, `controllers/reportController.js`. `GET /:id/attendance` is declared before `/:id` to avoid path capture.

**6. Database.** `Report` (`employee`, `date` as a `YYYY-MM-DD` string, `startTime`, `endTime`, `breakDuration`, `workingHours`, `totalHours`, `description`, `note`, timestamps), `Attendance` (linked only by employee + date, not by reference).

**7. Workflow.** Employee fills the day's report → server verifies uniqueness for the date → saved → socket notification → managers review in the list → edits allowed by the owner.

**8. API relationships.** `POST /reports`, `GET /reports`, `GET /reports/:id/attendance`, `GET /reports/:id`, `PUT /reports/:id`, `DELETE /reports/:id`.

**9. RBAC.** All report endpoints use string `'Employee'`, i.e. every authenticated role; ownership is enforced in the controller.

**10. Dependencies.** Attendance, users, Socket.IO.

**11. Business benefits.** Effort visibility without a separate timesheet product.

**12. Implementation status.** Full.

### 10.12 Live Location Tracking

**1. Overview.** Continuous employee location capture during authenticated and punched-in periods, with consent management, session lifecycle, history sampling and administrator live views.

**2. Business purpose.** Provide field/remote workforce visibility and a location trail for attendance disputes, while keeping tracking explicit and consensual.

**3. Key features.** Session start/stop tied to login and punch events; consent give/revoke/read; device permission reporting that never transmits a coordinate; per-user rate limit of 60 fixes/minute (`LOCATION_UPDATE_RATE_LIMIT_PER_MIN`); fixes older than the stored latest by more than `LOCATION_STALE_TOLERANCE_MS` (2 s default) are rejected, while a 120 s freshness threshold (`LOCATION_FRESHNESS_THRESHOLD_MS`) drives online/stale classification; attendance-sourced updates rejected with `409` when there is no active punch-in; duplicate-window suppression (`LOCATION_DUPLICATE_WINDOW_MS`, 3 s); buffered `bulkWrite` history sampling at ≥20 m movement or ≥60 s (`LOCATION_HISTORY_MIN_DISTANCE_M`, `LOCATION_HISTORY_MIN_INTERVAL_MS`); 60-second geo-fence cache; admin live map, per-employee history, current location, status, stats and employee picker; stale-session sweep; offline queue flush on the client.

**4. Frontend.** `pages/tracking/TrackingPage.tsx` (self view at `/my-tracking`) and `pages/tracking/AdminTracking.tsx` (admin live map, employee list and history at `/employee-tracking`), map components, consent modal in `Layout`, and a background sender that batches fixes. The admin route is guarded by `requiredRole="Admin"`.

**5. Backend.** `routes/location.js`, `controllers/locationController.js`, `controllers/trackingController.js`, `services/trackingService.js`. Admin endpoints use exact `['Admin','SuperAdmin']`.

**6. Database.** `TrackingSession` (`employeeId`, `source` `login`|`attendance`, `attendanceSessionId`, `status` `active`|`stopped`, `startedAt`, `endedAt`, `stopReason`, `lastLocationAt`), `EmployeeLocation` (one document per employee: `employeeId` unique, coordinates, accuracy, altitude/heading/speed, `timestamp`, `address`, `trackingSource`, `sessionId`, `attendanceSessionId`, `trackingStatus`), `Location` (append-only history with `expiresAt` TTL and a legacy `isLatest` flag), `GeoFence`/`GeoFenceAlert` (for containment alerts).

**7. Workflow.** Login or punch-in starts a session → client requests permission → fixes posted to `/location/update` → controller validates freshness, consent context and attendance state → tracking service appends to the buffer and evaluates fences → admin map and history read from the collections → logout or punch-out stops the session → sweep closes abandoned sessions.

**8. API relationships.** `POST /location/session/start`, `/session/stop`, `/update`, `/stop`, `/permission`, `/consent/give`, `/consent/revoke`; `GET /my-location`, `/consent`, `/tracking-status`, `/live`, `/stats`, `/history/:employeeId`, `/current/:employeeId`, `/status/:employeeId`, `/employees`.

**9. RBAC.** Self endpoints: any authenticated user. Admin endpoints: exact `Admin`, `SuperAdmin`. Managers have **no** tracking visibility.

**10. Dependencies.** Geolocation API, geo-fence service, Socket.IO, MongoDB, users.

**11. Business benefits.** Field accountability, faster dispute resolution, geofence-driven compliance signals.

**12. Implementation status.** Full. Caveat: consent state is recorded but is not enforced as a hard gate on every ingestion path.

### 10.13 Geo-fencing and Alerts

**1. Overview.** Circular geo-fences with enter/exit detection and an alert inbox for administrators.

**2. Business purpose.** Detect when employees leave or enter defined work areas (office, site, client premises).

**3. Key features.** Fence CRUD with centre coordinate and radius; active/inactive flag; containment via haversine; enter/exit alert records; unread alert count; mark-read and resolve transitions; alert emission throttling to avoid notification storms; 60-second fence cache.

**4. Frontend.** Geo-fence configuration page with map circle editing, and an alert bell/list showing unread counts and resolve actions.

**5. Backend.** `routes/geofence.js` (`getAlerts`, `getUnreadAlertCount`, `markAlertAsRead`, `resolveAlert`, `createGeoFence`, `getGeoFences`, `getGeoFence`, `updateGeoFence`, `deleteGeoFence`), `controllers/geofenceController.js`, evaluation inside `services/trackingService.js`.

**6. Database.** `GeoFence` (`name`, `centerLatitude`, `centerLongitude`, `radius`, `description`, `color`, `isActive`, `createdBy`, `alertOnEnter`, `alertOnExit`), `GeoFenceAlert` (`employeeId`, `geoFenceId`, `geoFenceName`, `alertType` ENTER/EXIT, `employeeLatitude`/`employeeLongitude`, `distance`, `isRead`, `isResolved`, `resolvedAt`, `resolvedBy`, `notes`, timestamps).

**7. Workflow.** Admin draws a fence → tracking ingests a fix → service checks cached fences → on transition creates an alert and emits a socket notification → admin resolves it from the inbox.

**8. API relationships.** `GET /geofence/alerts`, `/alerts/count`, `PUT /alerts/:id/read`, `/alerts/:id/resolve`, `POST /geofence/create`, `GET /geofence`, `GET /geofence/:id`, `PUT /geofence/:id`, `DELETE /geofence/:id`.

**9. RBAC.** All nine endpoints use string `'Admin'`, so Admin and SuperAdmin only.

**10. Dependencies.** Live location tracking, users, notifications, Socket.IO.

**11. Business benefits.** Site-compliance monitoring and evidence for client billing or field audits.

**12. Implementation status.** Full.

### 10.14 Projects

**1. Overview.** Client projects with technology stack, dates, status and a member list; employees see only the projects they belong to.

**2. Business purpose.** Organise delivery work, connect people to engagements, and feed teams, tickets and appraisals.

**3. Key features.** Project CRUD; required client link; comma-separated technology field; status `Active`, `Completed`, `On Hold`; `teamMembers` array; listing filtered to `teamMembers: req.user._id` for the `Employee` role only; notifications on create/update/delete.

**4. Frontend.** `pages/project/ProjectPage.tsx` project cards/table, member management, status filters; project selection appears in teams and tickets.

**5. Backend.** `routes/projects.js`, `controllers/projectController.js`.

**6. Database.** `Project` (name, description, technology, client → `Client`, startDate, status, teamMembers → `User[]`), `Team`.

**7. Workflow.** Admin creates a project and picks a client → assigns members → members see it in their list → teams can be formed against it → tickets and todos reference the work.

**8. API relationships.** `GET /projects`, `GET /projects/:id`, `POST /projects`, `PUT /projects/:id`, `DELETE /projects/:id`.

**9. RBAC.** Read: exact `'Employee'` string → every authenticated role with scoping. Create/update: `'Admin'`. Delete: `'SuperAdmin'`.

**10. Dependencies.** Clients, users, teams, notifications.

**11. Business benefits.** Clear delivery ownership and client traceability.

**12. Implementation status.** Full.

### 10.15 Clients

**1. Overview.** Client master data used by projects and invoices.

**2. Business purpose.** Maintain a single record of customers, their contact details and active status.

**3. Key features.** CRUD with a `profile` image/attachment upload; unique email; `Active`/`Inactive` status; detail view; delete restricted to SuperAdmin.

**4. Frontend.** `pages/client/ClientPage.tsx` with cards, status filter and client form; used as a selector in projects and invoices.

**5. Backend.** `routes/clients.js`, `controllers/clientController.js`, multipart `cpUpload` accepting the `profile` field.

**6. Database.** `Client` (`profile`, `name`, `email` unique, `about`, `country`, `state`, `city`, `status`). There is no phone or street-address field.

**7. Workflow.** Admin creates a client → attaches a profile image → associates projects and invoices → deactivates rather than deletes when history must be preserved.

**8. API relationships.** `GET /clients`, `GET /clients/:id`, `POST /clients`, `PUT /clients/:id`, `DELETE /clients/:id`.

**9. RBAC.** Read/create/update: string `'Admin'`. Delete: `'SuperAdmin'`.

**10. Dependencies.** Cloudinary uploads, projects, invoices.

**11. Business benefits.** Consistent customer data across delivery and billing.

**12. Implementation status.** Full.

### 10.16 Teams

**1. Overview.** Lightweight team records formed from a manager, a project and a validated member list, with automatic naming.

**2. Business purpose.** Represent delivery squads so managers and members have a shared group identity.

**3. Key features.** List, create, delete only; team name auto-generated as `${manager} - ${project}`; member validity checked against users; notifications to members on creation and removal on deletion.

**4. Frontend.** Team section inside the projects area; member avatars and manager label.

**5. Backend.** `routes/teams.js`, `controllers/teamController.js`. There is **no update endpoint**, so a team must be deleted and recreated to change its composition.

**6. Database.** `Team` (`name`, `manager` → `User`, `project` → `Project`, `teamMembers` → `User[]`, `status` `Active`/`Inactive`).

**7. Workflow.** Admin selects a manager, project and members → server validates and names the team → members notified → deletion cleans up and notifies.

**8. API relationships.** `GET /teams`, `POST /teams`, `DELETE /teams/:id`.

**9. RBAC.** Read: authenticated. Create/delete: string `'Admin'`.

**10. Dependencies.** Users, projects, notifications.

**11. Business benefits.** Simple squad grouping without a heavy org model.

**12. Implementation status.** Partial — no edit endpoint, no per-team detail route.

### 10.17 Tickets and Comments

**1. Overview.** Task tickets assigned to an employee with priority, due date, description and a progress log, plus threaded comments with attachments.

**2. Business purpose.** Track delegated work and its incremental progress separately from daily reports.

**3. Key features.** Ticket CRUD; priority `Low`/`Medium`/`High`; required due date and description; progress entries capturing date, working hours, percent and the updater; `currentProgress` mirror for quick reads; comment threads per ticket with up to 10 attachments; comment deletion; attachment serving through the upload pipeline.

**4. Frontend.** `pages/ticket/TicketPage.tsx` (with add/edit/view pages) and `components/ticket/TicketTable.tsx`; the view page hosts the progress timeline and comment composer.

**5. Backend.** `routes/tickets.js`, `routes/comments.js`, `controllers/ticketController.js`, `controllers/commentController.js`.

**6. Database.** `Ticket` (`title`, `employee` → `User`, `priority`, `dueDate`, `description`, `progress[]` with date/workingHours/progress/updatedBy, `currentProgress`), `Comment` (`ticket` → `Ticket`, `user` → `User`, `message`, embedded `attachments[]` with filename/originalname/mimetype/size).

**7. Workflow.** Admin creates a ticket for an employee → employee updates progress (percent and hours) → progress entries accumulate and `currentProgress` updates → discussion happens in comments with attachments → completion is expressed by progress reaching 100 (no separate status field).

**8. API relationships.** `GET /tickets`, `GET /tickets/:id`, `POST /tickets`, `PUT /tickets/:id`, `DELETE /tickets/:id`; `GET /comments/:ticketId`, `POST /comments/:ticketId`, `DELETE /comments/:commentId`.

**9. RBAC.** Ticket read: all authenticated (scoped). Create: `'Admin'`. Update: all authenticated (assignee or privileged, enforced in controller). Delete: `'SuperAdmin'`. Comments: any authenticated user with access to the ticket.

**10. Dependencies.** Users, projects (contextual), uploads, notifications.

**11. Business benefits.** Delegation transparency and a progress trail for reviews.

**12. Implementation status.** Full for tickets; comments exist only as a ticket sub-feature with no standalone module.

### 10.18 Todos

**1. Overview.** Personal and assigned to-do items with employee scoping.

**2. Business purpose.** Capture small actionable items that do not warrant a ticket.

**3. Key features.** List own/all (controller-scoped), list by employee, read one, create (Admin), update (any authenticated employee, scoped), delete (Admin); `status` enum `Pending`/`In Progress`/`Completed`, `priority` Low/Medium/High, `dueDate`, `createdBy`.

**4. Frontend.** Todo widget/panel and a dedicated todo list page with employee filter.

**5. Backend.** `routes/todos.js`, `controllers/todoController.js`.

**6. Database.** `Todo` (`title`, `description`, `employee` → `User`, `priority`, `status`, `dueDate`, `createdBy`, `createdAt`, `updatedAt`). Completion is `status: 'Completed'`; there is no boolean `completed` field.

**7. Workflow.** Admin assigns a todo to an employee → employee sees it in the list → sets status to Completed → completion is visible to the assigner.

**8. API relationships.** `GET /todos`, `GET /todos/employee/:employeeId`, `GET /todos/:id`, `POST /todos`, `PUT /todos/:id`, `DELETE /todos/:id`.

**9. RBAC.** All routes use string `'Employee'`; creation and deletion are restricted to `'Admin'`, updates are open with ownership checks in the controller.

**10. Dependencies.** Users, notifications.

**11. Business benefits.** Low-friction task capture inside the same tool.

**12. Implementation status.** Full.

### 10.19 Recruitment and Career Sync

**1. Overview.** A candidate pipeline populated by pulling applications from an external careers API, plus manual status progression.

**2. Business purpose.** Bring inbound applicants into the HRMS without double entry and track them through hiring stages.

**3. Key features.** External fetch-and-save; explicit sync trigger; candidate listing; status update per candidate; one-way upsert keyed on `externalCareerId`; 3 retries with a 30-second timeout; `X-Career-Sync-Api-Key` header authentication against the source; 10-minute Mongo lock to prevent concurrent syncs; sync history records; no delete propagation from the source.

**4. Frontend.** `pages/common/RecruitmentPage.tsx` candidate table with status dropdown, sync button and source badges.

**5. Backend.** `routes/candidates.js` (all four endpoints restricted to exact `['Admin','SuperAdmin']`), `controllers/candidateController.js`, `services/careerSyncService.js`.

**6. Database.** `Candidate` (`externalCareerId` unique/sparse, `name`, `email`, `phone`, `position`, `currentCompany`, `experience`, `expectedSalary`, `noticePeriod`, `coverLetter`, `resume` {contentType, filename}, `status` default `pending`, `isDeleted`, `deletedAt`), `CareerSyncHistory` (`syncDate`, `status`, `totalFetched`, `newRecords`, `updatedRecords`, `deletedRecords`, `unchangedRecords`, error text, `triggeredBy`), `CareerSyncLock` (`lockedAt`, `lockedBy`).

**7. Workflow.** Admin triggers sync → service acquires lock → fetches page(s) from `CAREER_SOURCE_API_URL` → upserts by external id → writes history → releases lock → admin moves candidates through statuses.

**8. API relationships.** `GET /candidates/fetch-save`, `POST /candidates/sync`, `GET /candidates`, `PUT /candidates/:id/status`.

**9. RBAC.** Exact `Admin`, `SuperAdmin` for all four endpoints. HR cannot access recruitment through the API.

**10. Dependencies.** External careers API, MongoDB lock, network retry logic.

**11. Business benefits.** Removes manual re-keying of applicants and keeps a single hiring funnel.

**12. Implementation status.** Full for the sync path; no interview scheduling, offer management or source-side deletion handling.

### 10.20 Onboarding

**1. Overview.** A structured new-joiner programme with a task checklist, assigned manager and HR contact and status transitions.

**2. Business purpose.** Ensure every new employee completes documentation, induction and setup in a repeatable, auditable way.

**3. Key features.** Onboarding record per employee; task list where each task has a title, assignee and completion flag; status `Not Started`, `In Progress`, `Completed`, `Cancelled`; manager and HR contact fields; per-task completion endpoint; adding tasks after creation; document checklist entries with required/uploaded flags; notifications on assignment. No progress percentage is computed by the API.

**4. Frontend.** The routed page is **a static mock**. `pages/onboarding/OnboardingPage.tsx` renders mock statistics and rows with `Math.random()` and never calls the API. A functional `components/onboarding/OnboardingTable.tsx` exists (fetch, pagination, delete, detail modal) but is not imported by any page or route, so there is **no working onboarding UI** despite a complete backend.

**5. Backend.** `routes/onboarding.js`, `controllers/onboardingController.js`. List is restricted to exact `['Admin','SuperAdmin','HR','Manager']`; create to `['Admin','SuperAdmin','HR']`; task completion is open down to `Employee` for the assignee.

**6. Database.** `Onboarding` (`employee` → `User`, `startDate`, `endDate`, `status`, `tasks[]` with title/assignedTo/dueDate/completed, `welcomeMessage`, `manager`, `hrContact`, `documents[]` with name/url/required/uploaded, `notes`). There is no `progress` field in the schema.

**7. Workflow.** HR creates an onboarding for the new employee → tasks assigned → assignees complete tasks → HR marks the record complete → notifications accompany assignment and completion.

**8. API relationships.** `GET /onboarding`, `GET /onboarding/:id`, `POST /onboarding`, `PUT /onboarding/:id`, `DELETE /onboarding/:id`, `PUT /onboarding/:id/tasks/:taskId`, `POST /onboarding/:id/tasks`.

**9. RBAC.** Read list: Admin, SuperAdmin, HR, Manager (exact). Read one: also Employee. Create/delete: Admin, SuperAdmin, HR. Update: plus Manager. Task add: Admin, SuperAdmin, HR, Manager. Task complete: all roles including Employee.

**10. Dependencies.** Users, notifications, uploads (documents).

**11. Business benefits.** Consistent induction, fewer missed compliance steps, visible progress.

**12. Implementation status.** Backend full, frontend effectively missing.

### 10.21 Offboarding

**1. Overview.** An exit workflow mirroring onboarding: reason, last working day, clearance tasks, exit interview flag and status progression.

**2. Business purpose.** Ensure assets are returned, access is revoked and knowledge is handed over when someone leaves.

**3. Key features.** Offboarding record with reason `Resignation`, `Termination`, `Retirement`, `Other`; status `Initiated`, `In Progress`, `Completed`, `Cancelled`; task checklist with per-task completion; task addition; exit-interview and clearance flags; manager/HR ownership; notifications.

**4. Frontend.** **None.** There is no page, no route in `main.tsx`, and no sidebar entry, so the module is not reachable from the product UI.

**5. Backend.** `routes/offboarding.js`, `controllers/offboardingController.js`. All seven endpoints are role-gated with exact arrays.

**6. Database.** `Offboarding` (`employee` → `User`, `resignationDate`, `lastWorkingDate`, `reason` enum Resignation/Termination/Retirement/Other, `reasonDetails`, `status` Initiated/In Progress/Completed/Cancelled, `tasks[]`, `exitInterview` {scheduled, date, interviewer, notes, feedback}, `handover` {completed, notes, documents[]}, `manager`, `hrContact`, `notes`).

**7. Workflow.** HR initiates offboarding → tasks assigned → manager and employee complete items → HR verifies → status `Completed` → (manual) user deactivation follows through user management.

**8. API relationships.** `GET /offboarding`, `GET /offboarding/:id`, `POST /offboarding`, `PUT /offboarding/:id`, `DELETE /offboarding/:id`, `PUT /offboarding/:id/tasks/:taskId`, `POST /offboarding/:id/tasks`.

**9. RBAC.** List: Admin, HR, Manager. Read one: plus Employee. Create/delete: Admin, HR. Update: Admin, HR, Manager. Task add: same. Task complete: all four roles.

**10. Dependencies.** Users, notifications, user deactivation (manual).

**11. Business benefits.** Auditable exits and reduced security exposure after departure.

**12. Implementation status.** Backend only — frontend work required.

### 10.22 Appraisals and Performance

**1. Overview.** Periodic performance reviews with a reviewer, a review period, per-criterion ratings and a submission/review lifecycle.

**2. Business purpose.** Formalise performance feedback and keep a historical record for promotion and compensation decisions.

**3. Key features.** Appraisal list/read for all roles (scoped); create by Admin, SuperAdmin, HR or Manager; edit; delete by Admin/SuperAdmin/HR; employee self-submission endpoint; reviewer endpoint; period start/end dates; per-category ratings 1–5 with comments; goals with status and progress; strengths/areas for improvement; `overallRating`; status `Draft`, `Submitted`, `Under Review`, `Approved`, `Rejected`.

**4. Frontend.** `pages/performance/PerformancePage.tsx` with appraisal cards, rating inputs and a review drawer. The route is guarded with `requiredRole="Admin"`, which blocks HR and Manager despite backend permission.

**5. Backend.** `routes/appraisals.js`, `controllers/appraisalController.js`.

**6. Database.** `Appraisal` (`employee` → `User`, `reviewer` → `User`, `period` {startDate, endDate}, `overallRating` 1–5, `categories[]` {name, rating, comments}, `goals[]` {title, description, status, targetDate, progress}, `strengths[]`, `areasForImprovement[]`, `developmentPlan`, `comments`, `status`, `submittedAt`, `reviewedAt`).

**7. Workflow.** Manager/HR creates an appraisal for a period → employee submits a self-assessment → reviewer evaluates → status progresses to Under Review → approval or rejection with comments.

**8. API relationships.** `GET /appraisals`, `GET /appraisals/:id`, `POST /appraisals`, `PUT /appraisals/:id`, `DELETE /appraisals/:id`, `POST /appraisals/:id/submit`, `POST /appraisals/:id/review`.

**9. RBAC.** Read/update/submit: all five roles (exact list). Create: Admin, SuperAdmin, HR, Manager. Review: Admin, SuperAdmin, HR, Manager. Delete: Admin, SuperAdmin, HR.

**10. Dependencies.** Users, departments, notifications.

**11. Business benefits.** Structured, comparable reviews with an audit trail.

**12. Implementation status.** Full backend and working page, with a frontend guard mismatch.

### 10.23 Learning and Certificates

**1. Overview.** An e-learning engine with courses, ordered modules, videos, per-video progress, personal notes, enrolment and PDF certificates with public verification.

**2. Business purpose.** Deliver internal training and produce verifiable proof of completion.

**3. Key features.** Course CRUD with thumbnail upload; modules and videos as nested documents; add/update/delete module; add/update/delete video with video upload; enrol/unenrol; course progress = completed videos / total videos; per-video progress read/write; personal notes CRUD per course; certificate generation as a PDF via `pdfkit`; certificate verification by id; public certificate download; employee listing.

**4. Frontend.** `pages/learning/LearningPage.tsx` (catalogue at `/learning`), `components/Courses/CourseLearn.tsx` (`/learn`), `pages/courses/CourseLearnPage.tsx` (`/learn/:id`) for playback, notes and progress, `pages/courses/CertificateVerificationPage.tsx` for public verification, and `pages/courses/CoursesPage.tsx` (`/admin-course-panel`) plus `components/Courses/CoursesAddEdit.tsx` for authoring.

**5. Backend.** `routes/courses.js` (23 endpoints), `controllers/courseController.js`. Video uploads use a dedicated `courseUpload` middleware; `videoUpload` for video assets.

**6. Database.** `Course` (title, description, duration, `status` `Published|Draft`, `category` → `Category`, `createdBy`, `thumbnailImage`, `views`, `likes`, `enrolledUsers[]`, `modules[]` with embedded videos), `CourseProgress` (`user`, `course`, `progress` percentage, `watchedTime`, `totalDuration`, `completed`, `certificateId`), `VideoProgress` (`user`, `course`, `moduleId`, `videoId`, `progress`, `watchedTime`, `completed`), `CourseNotes` (`user`, `course`, `notes[]`).

**7. Workflow.** Admin creates a course → adds modules → adds videos → employee enrols → watches videos, which updates `VideoProgress` → course percentage recalculates → at 100% the employee requests a certificate → server renders a PDF with a certificate id → verification endpoint confirms authenticity via public lookup.

**8. API relationships.** 23 endpoints under `/courses` covering CRUD, enrolment, module/video management, progress, notes, certificate generation and public `POST /courses/verify-certificate` / `GET /courses/download-certificate/:certificateId`.

**9. RBAC.** Read/enrol/progress/notes/certificate: all authenticated (string `'Employee'`). Create/update course and module/video management: `'Admin'`. Delete course: `'SuperAdmin'`. Verification and download: public.

**10. Dependencies.** Cloudinary/video storage, pdfkit, users, notifications.

**11. Business benefits.** Low-cost internal training with verifiable certification.

**12. Implementation status.** Full across backend and frontend. Caveats: the certificate PDF contains a hardcoded signatory name and title; videos are served as stored files with no transcoding, DRM or signed URLs.

### 10.24 Quizzes and Assessments

**1. Overview.** Question bank, quiz assignment to employees by module/category, employee submission and score reporting.

**2. Business purpose.** Assess training retention and record scores against employees.

**3. Key features.** 12 endpoints split between admin and employee; question CRUD with options and correct answer; assignment by category/module; duplicate-assignment prevention; employee sees only assigned quizzes; submission validates assignment and blocks double submission; score = number of correct answers; score listing for self and (Admin) per employee; assignment update/delete.

**4. Frontend.** `pages/quiz/EmployeeQuizPage.tsx` (assigned list), `components/Quiz/TakeQuiz.tsx` (runner), `pages/quiz/QuizAdminPage.tsx` with `components/AdminPanel/elements/QuizAddEdit.tsx` and `QuizAssign.tsx`, plus score tables.

**5. Backend.** `routes/quiz.js`, `controllers/quizController.js`.

**6. Database.** `Question` (`question_text`, `option_a`–`option_d`, `correct_option` A–D, `difficulty`, `category`), `QuizAssignment` (`employee_id`, `question_id`, `assigned_on`, `due_date`), `QuizSubmission` (`employee_id`, `question_id`, `selected_option`, `submitted_on`), `QuizScore` (`employee_id`, `score`, `total_questions`, `submitted_on`). Assignments and submissions are stored **per question**, even when the admin assigns a whole category in one action.

**7. Workflow.** Admin adds questions under a category → assigns the category to employees → employee opens assigned quizzes → submits → server grades and writes submission plus score → results visible to the employee and admins.

**8. API relationships.** Admin: `POST /quiz/admin/question`, `GET /quiz/admin/questions`, `PUT/DELETE /quiz/admin/question/:id`, `POST /quiz/admin/assign-quiz`, `GET /quiz/admin/assignments`, `PUT/DELETE /quiz/admin/assignment/:id`. Employee: `GET /quiz/employee/quizzes`, `POST /quiz/employee/submit-quiz`. Scores: `GET /quiz/scores`, `GET /quiz/scores/:employee_id`.

**9. RBAC.** Admin endpoints: string `'Admin'`. Employee endpoints: string `'Employee'`. `GET /quiz/scores` is authenticated without a role restriction; the per-employee variant is `'Admin'`.

**10. Dependencies.** Users, courses/categories, notifications.

**11. Business benefits.** Measurable training outcomes with minimal tooling.

**12. Implementation status.** Full, but there is no pass mark, time limit, attempt limit, or randomised question selection.

### 10.25 Chat and Calls

**1. Overview.** One-to-one internal messaging with file attachments, emoji reactions, read receipts, delete-for-me/for-everyone, user search, call history, and STUN/TURN credential issuance for audio/video calls.

**2. Business purpose.** Keep work conversations inside the platform with presence and history instead of relying on personal messaging apps.

**3. Key features.** Send text or file messages; conversation history by peer; chat user list with unread counts; authoritative unread count endpoint; mark-as-read with socket receipts; reaction toggle with validation; delete for me and delete for everyone; user search; paginated call history; ICE server builder (default STUN, then TURN provider credentials, then HMAC time-limited credentials, 3600-second TTL, 30-second cache); notification suppression when the recipient is actively viewing the conversation; dedupe key `chat:<messageId>:<recipientId>` to prevent duplicate notifications.

**4. Frontend.** `pages/chat/ChatPage.tsx` and `components/Chat/ChatMain.tsx`. Socket events drive presence and receipts; REST is used for history and mutations.

**5. Backend.** `routes/chats.js`, `controllers/chatController.js`. Sockets carry `chat:typing:start/stop`, `chat:message:delivered`, `chat:message:read`, `chat:unread:update`, `newMessage`, `messageDeleted`, `messageReactionUpdated`, conversation open/close and presence sync, plus `call:*` signalling with a 30-second answer timeout.

**6. Database.** `Message` (`sender`, `receiver`, `message`, `read`, `file` {name, path, type, size}, `reactions[]` {userId, emoji, createdAt}, `deletedForSender`, `deletedForReceiver`, `isDeletedForEveryone`), `Call` (`callerId`, `receiverId`, `callType` voice/video, `callStatus` calling/ringing/connected/rejected/cancelled/busy/missed/ended/failed, `startedAt`, `answeredAt`, `endedAt`, `duration` seconds, `missedAt`, `rejectedAt`), `Notification`.

**7. Workflow.** Sender posts or emits a message → persisted → delivered to the receiver's room → notification created unless the receiver is viewing → receiver opens the conversation → `markAsRead` → sender receives read receipts. Calls follow offer/answer/ICE exchange, with history written on completion.

**8. API relationships.** `POST /chats/send`, `GET /chats/messages/:userId`, `GET /chats/users`, `GET /chats/unread-count`, `GET /chats/user/:userId`, `PUT /chats/read/:userId`, `POST /chats/react/:messageId`, `GET /chats/search-users`, `GET /chats/calls`, `DELETE /chats/delete-for-me/:messageId`, `DELETE /chats/delete-for-everyone/:messageId`, `GET /chats/ice-servers`.

**9. RBAC.** Every endpoint uses string `'Employee'`, i.e. any authenticated user. The sidebar, however, shows Chat only to exact roles, so some roles have API access without navigation.

**10. Dependencies.** Socket.IO, uploads, notifications, Web Push, STUN/TURN, users.

**11. Business benefits.** Faster coordination, retained institutional conversations, no third-party chat licence.

**12. Implementation status.** Full. Calls are peer-to-peer WebRTC with server signalling; group chat is not implemented.

### 10.26 Meetings and Video Conferencing

**1. Overview.** Scheduled, instant and personal meetings with a waiting room, host controls, participant management, in-meeting chat, attendance tracking with CSV export, and mediasoup-based SFU media.

**2. Business purpose.** Run internal and client meetings without an external conferencing subscription, with attendance evidence.

**3. Key features.** Create/list/history/read/update/delete meetings; join by meeting id or public code; waiting room with admit, admit-all and reject; start and end; participant listing and live participant status; in-meeting messages; attendance list and export; host transfer; co-host management; participant moderation (mute, camera, remove); meeting lock; per-meeting settings for guest access, waiting room, chat, screen share, self-unmute, camera publish, join-before-host, mute-on-entry, video-on-entry, recording and a maximum of 100 participants; ICE server endpoint; dedicated namespaces for signalling and media.

**4. Frontend.** `pages/meetings/MeetingsPage.tsx`, `MeetingJoinPage.tsx`, `MeetingHistoryPage.tsx`, plus `components/meetings/MeetingRoom.tsx`, `MeetingPreJoin.tsx`, `MeetingWaitingRoom.tsx`, `ChatPanel.tsx`, `MeetingCreateDialog.tsx`, `MeetingDetailDialog.tsx` and `MeetingJoinDialog.tsx`.

**5. Backend.** `routes/meetings.js` (24 endpoints), `controllers/meetingController.js`, `/meeting` namespace for state, `/mediasoup` namespace for transports, producers and consumers. Public join routes use `optionalAuth` plus a join rate limiter.

**6. Database.** `Meeting` (title, description, `hostId`, `coHosts[]`, `invitedUsers[]`, `meetingId`, `personalMeetingId`, `accessTokenHash`, `meetingPasswordHash`, `meetingType` `instant|scheduled|personal`, scheduledAt, startedAt, endedAt, duration, status `scheduled|waiting|live|ended|cancelled|expired`, settings subdocument, timeZone), `MeetingParticipant` (`meetingId`, `userId` or `guestName`, `participantType`, `participantTokenHash`, per-participant permissions, joinedAt/leftAt/leaveReason, mic/camera/screen/hand state), `MeetingMessage` (`meetingId`, `participantId`, senderName, message, reactions), `MeetingActivity` (`meetingId`, `actorId`, action, target, metadata).

**7. Workflow.** Host schedules or starts a meeting → participants join and wait in the waiting room if enabled → host admits → mediasoup transports are created and media flows → chat and moderation occur → host ends the meeting → attendance rows are finalised → export produces CSV.

**8. API relationships.** `GET /meetings`, `/meetings/history`, `/meetings/ice-servers`, `/meetings/:meetingId`, `POST /meetings`, `PUT/DELETE /meetings/:meetingId`, `POST /meetings/:meetingId/join|leave|start|end|admit|admit-all|reject|transfer-host|cohost|moderate|lock`, `GET /meetings/:meetingId/participants|messages|attendance|attendance/export`, `GET /meetings/code/:meetingId`, `GET /meetings/:meetingId/participant-status`.

**9. RBAC.** All lifecycle routes allow every authenticated role (exact list of all five). Join, participant status, leave and messages use `optionalAuth` so guests can participate. Host/co-host authority is enforced inside the controller, not at the route layer.

**10. Dependencies.** mediasoup, Socket.IO, STUN/TURN, users, notifications.

**11. Business benefits.** Zero licence cost, attendance evidence, integrated scheduling.

**12. Implementation status.** Full. Recording is a settings flag only — no recording pipeline is implemented.

### 10.27 Notifications and Push

**1. Overview.** In-app notifications with per-user unread counts, mark-read operations, cleanup, and Web Push delivery to subscribed browsers, plus the shared helper functions other modules use to target recipients.

**2. Business purpose.** Keep employees informed of approvals, assignments and messages without polling.

**3. Key features.** Per-user list and unread count; mark one read; mark all read; cleanup of old records; helper strategies: specific users, all except actor, roles except actor, admins/superadmins except actor, assigned employee, manager chain; notification suppression when the actor is the recipient; chat-specific dedupe; push subscription registration and removal; dead subscriptions (HTTP 410) pruned automatically.

**4. Frontend.** Notification bell in `components/common/Header.tsx` with unread badge, a paginated dropdown, toast/socket handling for `notification:new`, and a push-permission prompt. There is no standalone notifications page or route.

**5. Backend.** `routes/notifications.js`, `controllers/notificationController.js`, VAPID setup inline in `server.js` and `web-push`. Socket rooms are per user id, so a notification emit reaches every open tab.

**6. Database.** `Notification` (`user` → `User`, `type` enum, `title`, `message`, `actor`, `actorName`, `entityType`, `entityId`, `data`, `read`, `readAt`, `dedupeKey` unique/sparse), `User.pushSubscriptions[]`.

**7. Workflow.** Business action occurs → controller chooses a targeting helper → notifications persisted in bulk → socket emit to each recipient room → push sent to stored subscriptions → client marks read → unread count recomputed from the database (authoritative).

**8. API relationships.** `GET /notifications/user/:userId`, `GET /notifications/user/:userId/unread-count`, `PUT /notifications/:notificationId/read`, `PUT /notifications/user/:userId/read-all`, `DELETE /notifications/cleanup`.

**9. RBAC.** `router.use(auth)` requires a valid token. User-facing endpoints enforce strict self-access: `canAccessUserNotifications` allows only `String(req.user._id) === String(userId)`, with no Admin/SuperAdmin override, and `markAsRead` scopes the update by `{_id, user: req.user._id}`. `DELETE /notifications/cleanup` is the exception: it is restricted in the controller to Admin and SuperAdmin and deletes read notifications older than `days` (default 30).

**10. Dependencies.** Socket.IO, Web Push/VAPID, users.

**11. Business benefits.** Timely awareness of approvals and messages, reduced email noise.

**12. Implementation status.** Full. Defect: the `type` enum omits several values the code emits (for example `attendance_regularization_requested`, `attendance_regularization_status`, `shift_assigned`, `test_notification`), so those inserts can fail validation silently.

### 10.28 Blogs and Categories

**1. Overview.** An internal publishing module: rich-text blog posts with images, draft/published status, unique slugs and public-style reading by authenticated staff, plus a reusable category taxonomy.

**2. Business purpose.** Share announcements, policies and knowledge internally.

**3. Key features.** Blog create with CKEditor HTML content; cover/gallery uploads via `cpUpload`; slug generation with uniqueness; `Published`/`Draft` status; read by slug; update and delete; author attribution from the token; categories with name, description and `Active`/`Inactive` status; category deletion reserved for SuperAdmin.

**4. Frontend.** `pages/blog/BlogPage.tsx` (grid), `BlogAddPage.tsx` (CKEditor), `BlogViewPage.tsx`, and the blog element inside `components/AdminPanel`; duplicate blog route entries exist in `main.tsx`.

**5. Backend.** `routes/blogs.js`, `routes/categories.js`, `controllers/blogController.js`, `controllers/categoryController.js`.

**6. Database.** `Blog` (`title`, `excerpt`, `content`, `featuredImage`, `sections[]` with heading/content/image, `status` Published/Draft, `tags[]`, `author` → `User`, `slug` unique), `Category` (`name` unique, `description`, `status`, `createdBy`). Categories are referenced by `Course.category`; quiz questions store a free-text `category` string, not a reference.

**7. Workflow.** Admin writes a post → uploads media → saves as Draft or Published → staff read by slug → edit or delete. Categories are created independently and used by courses.

**8. API relationships.** `GET /blogs`, `GET /blogs/:slug`, `POST /blogs`, `PUT /blogs/:slug`, `DELETE /blogs/:slug`; `GET /categories`, `GET /categories/:id`, `POST /categories`, `PUT /categories/:id`, `DELETE /categories/:id`.

**9. RBAC.** Read: all authenticated. Write blogs/categories: string `'Admin'`. Delete blog: `'Admin'`; delete category: `'SuperAdmin'`.

**10. Dependencies.** CKEditor, Cloudinary uploads, users.

**11. Business benefits.** Central internal communication without a separate CMS.

**12. Implementation status.** Full.

### 10.29 Events

**1. Overview.** A company event calendar with a name and a date, rendered in a calendar and list.

**2. Business purpose.** Publicise company-wide events and keep them visible alongside holidays.

**3. Key features.** Event CRUD; read for all employees; create/update by Admin; delete by SuperAdmin; calendar rendering via FullCalendar; event detail view; notifications on create, update and delete.

**4. Frontend.** `pages/event/EventsPage.tsx` (plus `EventPage.tsx`) with FullCalendar month/week views and an event modal.

**5. Backend.** `routes/events.js`, `controllers/eventController.js`. The model is intentionally minimal: only `name` and `date`.

**6. Database.** `Event` (`name`, `date`, timestamps). There is no description, location or creator field.

**7. Workflow.** Admin creates an event → appears on the calendar → staff view details → updates propagate → SuperAdmin removes obsolete events.

**8. API relationships.** `GET /events`, `GET /events/:id`, `POST /events`, `PUT /events/:id`, `DELETE /events/:id`.

**9. RBAC.** Read: all authenticated. Write: `'Admin'`. Delete: `'SuperAdmin'`.

**10. Dependencies.** FullCalendar, notifications.

**11. Business benefits.** Shared awareness of company dates.

**12. Implementation status.** Full.

### 10.30 Important Links

**1. Overview.** A curated directory of useful links and uploaded documents for staff.

**2. Business purpose.** Centralise policy documents, portals and reference material that would otherwise be scattered.

**3. Key features.** CRUD; file upload alongside a URL; read for all employees; write for Admin; delete for SuperAdmin; a `type` enum `git`/`excel`/`codebase` for grouping.

**4. Frontend.** Links board with cards, open-in-new-tab and file download.

**5. Backend.** `routes/links.js` with `upload.single('file')` on create/update, `controllers/linkController.js`.

**6. Database.** `Link` (`type` git/excel/codebase, `title`, `url`, `image`, `file`).

**7. Workflow.** Admin adds a link or uploads a document → staff browse and open it → updates replace the file or metadata.

**8. API relationships.** `GET /links`, `GET /links/:id`, `POST /links`, `PUT /links/:id`, `DELETE /links/:id`.

**9. RBAC.** Read: all authenticated. Write: `'Admin'`. Delete: `'SuperAdmin'`.

**10. Dependencies.** Local/Cloudinary file storage.

**11. Business benefits.** Single place for policies and tools; less duplicate sharing.

**12. Implementation status.** Full.

### 10.31 Invoices

**1. Overview.** Client invoices recorded in the HRMS accounts area with a generated invoice number, client reference, date and amount, plus full CRUD.

**2. Business purpose.** Keep a simple receivable ledger next to delivery data without adopting a full accounting system.

**3. Key features.** Invoice list and detail; create with client selection; update; delete by SuperAdmin; human-readable invoice numbers in the `INV-YYYY-####` format generated per year; payment type enum `Cash`, `Online`, `UPI`, `CARD`, `Crypto`; status enum `Pending`, `Approved`, `Hold`; client linkage so invoices can be traced to projects.

**4. Frontend.** `components/accounts/AccountPage.tsx` at `/accounts`; the invoice tab uses `AccountTable`, `AccountAddEditModal` and `AccountViewModal`.

**5. Backend.** `routes/invoices.js`, `controllers/invoiceController.js`. All routes use string `'Admin'` except delete, which uses `'SuperAdmin'`.

**6. Database.** `Invoice` (`invoiceNo` unique, client → `Client`, date, type, status, amount), `Client`.

**7. Workflow.** Admin selects a client → enters invoice details (type, status, amount, date) → server allocates the next number for the year → invoice appears in the ledger → SuperAdmin removes erroneous entries. Invoices are not automatically settled by `Payment` records.

**8. API relationships.** `GET /invoices`, `GET /invoices/:id`, `POST /invoices`, `PUT /invoices/:id`, `DELETE /invoices/:id`.

**9. RBAC.** Read/create/update: `Admin` and `SuperAdmin`. Delete: `SuperAdmin` only. HR, Manager and Employee have no access.

**10. Dependencies.** Clients, users (creator), sequence generation.

**11. Business benefits.** Basic billing traceability inside the same system as project delivery.

**12. Implementation status.** Full for CRUD, but there is no PDF invoice generation, tax engine, or automatic reconciliation with payments.

### 10.32 Payments

**1. Overview.** Employee payment records with a generated payment id, linked employee, reason, date, payment type and amount.

**2. Business purpose.** Record money paid to employees (salary, reimbursement or advance) in the same ledger as invoices and expenses.

**3. Key features.** List and detail; create; update; delete by SuperAdmin; IDs in the `PFL-YYYY-###` format; required employee reference; free-text reason; type enum `Cash`, `Online`, `UPI`, `Net Banking`; non-negative amount. There is **no status or approval field** on this collection.

**4. Frontend.** `components/accounts/AccountPage.tsx`, Payments tab, using `PaymentTable`, `PaymentAddEditModal` and `PaymentViewModal`.

**5. Backend.** `routes/payments.js`, `controllers/paymentController.js`.

**6. Database.** `Payment` (`paymentId` unique, employee → `User`, reason, date, type, amount).

**7. Workflow.** Admin selects an employee → records the amount, type, date and reason → the entry appears immediately in the ledger (no approval step) → updates and deletes are administrative corrections.

**8. API relationships.** `GET /payments`, `GET /payments/:id`, `POST /payments`, `PUT /payments/:id`, `DELETE /payments/:id`.

**9. RBAC.** Read/create/update: string `'Admin'`. Delete: `'SuperAdmin'`.

**10. Dependencies.** Clients/invoices (reference context), users.

**11. Business benefits.** Simple cash-flow visibility.

**12. Implementation status.** Full CRUD. There is no gateway integration, refund flow, or automatic invoice settlement.

### 10.33 Expenses

**1. Overview.** Expense entries with a generated expense id, item, ordering party, source, date, amount, type and approval status.

**2. Business purpose.** Track company spending and reimburse or reject claims.

**3. Key features.** List and detail; create; update; delete by SuperAdmin; type enum `Online`, `UPI`, `Cash`, `Card`, `Net Banking`; status enum `Approved`, `Pending`, `Reject`; IDs in the `EXP-YYYY-###` format.

**4. Frontend.** `components/accounts/AccountPage.tsx`, Expenses tab, using `ExpenseTable`, `ExpenseAddEditModal` and `ExpenseViewModal`.

**5. Backend.** `routes/expenses.js`, `controllers/expenseController.js`.

**6. Database.** `Expense` (`expenseId`, item, orderBy, from, date, amount, type, status).

**7. Workflow.** Admin records an expense → it starts Pending → status is updated after review → rejected entries remain for audit rather than being deleted.

**8. API relationships.** `GET /expenses`, `GET /expenses/:id`, `POST /expenses`, `PUT /expenses/:id`, `DELETE /expenses/:id`.

**9. RBAC.** Read/create/update: `Admin`. Delete: `SuperAdmin`. Employees cannot submit their own expenses.

**10. Dependencies.** Users, accounts ledger.

**11. Business benefits.** Spend visibility and a simple approval record.

**12. Implementation status.** Full CRUD, but employee self-submission and receipt upload are not implemented.

### 10.34 Payroll (Read-Only)

**1. Overview.** A payroll **view**, not a payroll engine. `pages/common/PayrollPage.tsx` renders `components/common/PayrollTable.tsx`, which fetches active employees from `/api/users` and displays their `salary` field. There are no payroll routes, controllers, models or payslip records in the backend.

**2. Business purpose.** Give administrators a single screen showing monthly salary per active employee.

**3. Key features.** Paginated employee fetch (`/users?page=&limit=&role=Employee&status=Active`), monthly salary column, employee detail modal, loading and error states.

**4. Frontend.** `pages/common/PayrollPage.tsx` and `components/common/PayrollTable.tsx` using raw `fetch` with a `VITE_API_URL` fallback of `http://localhost:5000`.

**5. Backend.** None. The only data source is `GET /api/users`.

**6. Database.** `User.salary` (a single number) plus a `salaryDetails` subdocument. There are no payroll, payslip, deduction, tax or disbursement collections.

**7. Workflow.** Admin opens Payroll → table lists active employees and salaries → detail modal shows employee information. No run, approval, deduction or export exists.

**8. API relationships.** Only `GET /api/users`.

**9. RBAC.** The page is guarded by `requiredRole="Admin"`. Server-side, `/users` applies a directory projection that omits `salary` for non-personnel roles; only `Admin`, `SuperAdmin` and `HR` receive the full record. There is no payroll-specific authorisation because there is no payroll API.

**10. Dependencies.** Users module only.

**11. Business benefits.** Quick reference of salary commitments.

**12. Implementation status.** Read-only view. This is the largest functional gap in the product.

### 10.35 Audit Logs

**1. Overview.** Query access to the `AuditLog` collection with filtering, a summary of statistics and CSV export. The shared `auditMiddleware` exists in `services/auditService.js` but is **never mounted** on any router.

**2. Business purpose.** Provide traceability for security-sensitive actions and support investigations.

**3. Key features.** Paginated list with filters; single-entry detail; aggregate statistics; CSV export. Routes are defined with inline async handlers rather than a controller module.

**4. Frontend.** **None.** No audit-log page or route exists in `main.tsx`; the API must be called directly to read entries.

**5. Backend.** `routes/auditLogs.js` (4 endpoints). The router applies `router.use(authenticate, authorizeRoles(['Admin','SuperAdmin']))`, so access control is centralised at the router rather than repeated per handler.

**6. Database.** `AuditLog` (`actor` → `User`, `actorName`, `actorRole`, `actorIp`, `actorUserAgent`, `action` enum, `description`, `entityType`, `entityId`, `entityName`, `changes` {before, after, fields}, `metadata`, `severity`, `status`, `errorMessage`, request context, timestamps) with compound indexes on actor/action/entity/date.

**7. Workflow.** Actions in auth and user management call `logAudit()` → entries accumulate → admins filter and export. Other modules produce no audit entries.

**8. API relationships.** `GET /audit-logs`, `GET /audit-logs/:id`, `GET /audit-logs/stats/summary`, `GET /audit-logs/export/csv`.

**9. RBAC.** Admin and SuperAdmin, enforced once via router-level middleware.

**10. Dependencies.** Users, Mongo aggregation.

**11. Business benefits.** Basic forensic capability.

**12. Implementation status.** Partial — the data model and read API are complete, but write coverage is limited to login events and user-management changes. No IP allow-listing or tamper protection.

### 10.36 Media Uploads and Dashboard Shell

**1. Overview.** Shared media handling (generic images, profile pictures, galleries, admin-wide gallery) plus the authenticated application shell: sidebar navigation, dashboard widgets, profile, notification centre and statistics screens.

**2. Business purpose.** Provide consistent file handling and a single navigation frame for all modules.

**3. Key features.** Image upload for rich-text content; profile picture upload with per-user storage; per-user gallery listing; admin listing of all gallery images; profile picture deletion; Cloudinary-backed storage with local `/api/uploads` static fallback; sidebar with role-filtered sections; dashboard preference persistence; global socket lifecycle, consent modal and attendance restore; statistics pages for admin insight.

**4. Frontend.** `components/common/Layout.tsx`, `RightSidebar.tsx`, `SettingsSidebar.tsx`, `Header.tsx` (notification bell), `dashboard/Dashboard*.tsx`, `pages/common/StatisticsPage.tsx`, `components/user/ProfileManagement.tsx`, `pages/common/GalleryPage.tsx`.

**5. Backend.** `routes/uploads.js`, `controllers/uploadController.js`; shell behaviour is supported by `/users/me`, `/users/dashboard-preferences`, `/notifications/*` and `/location/*`.

**6. Database.** `User.profilePictures[]`, plus Cloudinary asset references. No dedicated media collection.

**7. Workflow.** Upload from an editor or profile screen → multer parses → Cloudinary stores → URL persisted on the owning record → gallery endpoints list assets → deletion removes the asset reference and the remote file where supported.

**8. API relationships.** `POST /uploads/image`, `POST /uploads/profile-picture/:userId?`, `GET /uploads/gallery/:userId?`, `GET /uploads/gallery-all`, `DELETE /uploads/profile-picture/:userId/:pictureUrl`.

**9. RBAC.** Any authenticated user can upload to their own profile; `gallery-all` is string `'Admin'`; deletion is ownership-checked in the controller.

**10. Dependencies.** Cloudinary, multer, users.

**11. Business benefits.** Reusable media pipeline and one consistent navigation experience.

**12. Implementation status.** Full. The dashboard mock component is not routed; real dashboard content is composed from live widgets in the shell.

---

## 11. End-to-End Workflows

### 11.1 Employee Onboarding to First Punch

```mermaid
flowchart LR
    A["HR creates user<br/>POST /users"] --> B["Welcome email + invite"]
    B --> C["Employee signs in<br/>POST /auth/login"]
    C --> D["Onboarding record<br/>POST /onboarding"]
    D --> E["Tasks assigned + notified"]
    E --> F["Employee completes tasks"]
    F --> G["Selfie + GPS punch-in<br/>POST /attendance/punch-in"]
    G --> H["Tracking session starts"]
    H --> I["Daily report<br/>POST /reports"]
```

Steps and owners: HR creates the account (employee code allocated, welcome mail sent) → the employee receives credentials and logs in → HR creates an onboarding record and assigns tasks across departments → assignees complete tasks (the API stores task flags but computes no progress percentage) → on the first working day the employee punches in with selfie and location → tracking starts → the employee files a daily report. The invitation link path is currently broken because the activation token is not a schema field (see §21, D1).

### 11.2 Attendance Correction

Employee misses a punch-out → opens Regularization → selects `missed_punch_out`, the date and the correct time → optionally uploads evidence → server rejects duplicates and stores `Pending` → manager (team-scoped) or HR approves → the controller applies the corrected time to `Attendance` and the legacy `PunchTime` in a transaction → both parties receive notifications and socket updates → the record now counts toward working hours.

### 11.3 Leave Request and Approval

```mermaid
sequenceDiagram
    participant E as Employee
    participant S as Server
    participant M as Manager/Admin
    participant DB as MongoDB
    E->>S: POST /leaves (type, dates, reason)
    S->>DB: insert Leave (Pending)
    S-->>M: notification + socket
    M->>S: PUT /leaves/:id/status (Approved)
    S->>DB: read balance
    alt sufficient
        S->>DB: deduct balance, set approved
        S-->>E: approved notification
    else insufficient
        S-->>M: 400 insufficient balance
    end
```

Note that balance is validated only at approval, so a request can sit pending and then fail.

### 11.4 Daily Attendance Close-Out

At 00:00 the cron runs: legacy `PunchTime` records still open are closed with a hardcoded `workingHours: '07:00'`; open `Attendance` records are closed with `autoPunchOut: true`; attendance tracking sessions are stopped with reason `server-idle`; history buffers are flushed. This guarantees no session spans two workdays, at the cost of inaccurate hours for forgotten punch-outs.

### 11.5 Live Tracking and Geofence Alert

Login or punch-in starts a tracking session → the browser reports permission state (never a coordinate) → fixes are posted to `/location/update`, capped at 60 per minute per user → stale fixes (beyond the tolerance window) are rejected and attendance-sourced fixes require an active punch-in → the tracking service upserts `EmployeeLocation`, buffers and bulk-writes `Location` history, evaluates cached fences and emits enter/exit alerts with throttling → admins see live positions, per-employee history and an alert inbox → logout or punch-out stops the session.

### 11.6 Internal Chat to Call

User searches for a colleague → opens the conversation → REST fetches history while the socket delivers new messages → typing and delivery receipts flow over the socket → recipient gets a notification unless already viewing → either party starts an audio/video call → server issues ICE servers → offer/answer/ICE are relayed → call outcome is written to `Call` and appears in paginated call history.

### 11.7 Meeting Lifecycle

Host creates an instant, scheduled or personal meeting → participants join by id or public code → waiting room holds them until admitted (or `joinBeforeHost` applies) → `/meeting` namespace tracks state and chat, `/mediasoup` creates transports and media → host can mute, remove, transfer host, assign co-host and lock → ending the meeting finalises participant times → attendance can be viewed and exported as CSV.

### 11.8 Course Completion and Certification

Admin creates a course → adds modules → uploads videos → employee enrols → each video completion updates `VideoProgress` and recalculates `CourseProgress` as completed/total → the learner can keep per-course notes → the certificate endpoint renders a PDF with a certificate id → anyone can verify by id or download publicly.

### 11.9 Quiz Assignment and Scoring

Admin builds a question bank under a category → assigns the category to employees (duplicates prevented) → the employee sees only assigned quizzes → submission is validated against the assignment and blocked if already submitted → the server grades by counting correct answers → a submission and score are stored → scores are visible to the employee and to admins per employee.

### 11.10 Recruitment Sync

Admin triggers sync → the service acquires a 10-minute Mongo lock → calls `CAREER_SOURCE_API_URL` with `X-Career-Sync-Api-Key` (3 retries, 30 s timeout) → upserts candidates by `externalCareerId` → writes `CareerSyncHistory` and releases the lock → admins advance candidate status. Deletions at the source are not propagated.

### 11.11 Employee Exit

HR initiates offboarding (reason, last working date) → clearance tasks are assigned and completed → the exit interview and handover flags are recorded → status reaches `Completed` → a SuperAdmin deletes the user in user management → the record is archived into `DeletedEmployee` and the user's sockets receive a `logout` event. Offboarding is not linked automatically to deactivation; both steps are manual.

### 11.12 Attendance, Project and Report Relationship

```mermaid
flowchart LR
    U["User"] --> A["Attendance"]
    U -->|"employee + date"| R["Report"]
    U --> P["Project (teamMembers)"]
    P --> T["Team (project ref)"]
    U --> TK["Ticket"]
    U --> TD["Todo"]
    U --> L["Leave"]
    U --> TR["TrackingSession"]
    TR --> EL["EmployeeLocation (sessionId)"]
    U --> GA["GeoFenceAlert"]
    GF["GeoFence"] --> GA
```

This is the practical backbone: identity drives attendance, location, work items and leave. The daily report is associated with attendance only by employee and `YYYY-MM-DD` date, and geo-fence alerts reference the employee and the fence, not an `EmployeeLocation` document.

---

## 12. Database Architecture

### 12.1 Overview

- **Engine:** MongoDB via Mongoose 7. No migrations; schemas are code.
- **Collections:** 54 registered models across 53 files (one file exports `Shift` and `ShiftAssignment`).
- **Referencing style:** `ObjectId` refs with `populate()`; a few embedded subdocuments (meeting settings, ticket progress, onboarding/offboarding tasks, course modules and videos, quiz answers).
- **Indexes:** declared on high-traffic lookups (unique email, unique slug, unique invoice/payment/expense ids, meeting `status + scheduledAt`, location queries).
- **Transactions:** used by attendance and regularization writes when the deployment supports them, with a documented fallback.
- **Naming:** PascalCase collection names derived from model names.

### 12.2 Collection catalogue by domain

| Group | Collections |
|---|---|
| Identity and org (15) | `User`, `Department`, `Shift`, `ShiftAssignment`, `DeletedEmployee`, `Candidate`, `Onboarding`, `Offboarding`, `Appraisal`, `Leave`, `Holiday`, `Saturday`, `Notification`, `AuditLog`, `EmailLog` |
| Attendance and location (10) | `Attendance`, `PunchTime`, `AttendanceRegularization`, `Break`, `TrackingSession`, `EmployeeLocation`, `Location`, `GeoFence`, `GeoFenceAlert`, `Report` |
| Work and collaboration (16) | `Project`, `Client`, `Team`, `Ticket`, `Comment`, `Todo`, `Event`, `Link`, `Blog`, `Category`, `Message`, `Call`, `Meeting`, `MeetingParticipant`, `MeetingMessage`, `MeetingActivity` |
| Learning and finance (13) | `Course`, `CourseProgress`, `CourseNotes`, `VideoProgress`, `Question`, `QuizAssignment`, `QuizSubmission`, `QuizScore`, `Invoice`, `Payment`, `Expense`, `CareerSyncHistory`, `CareerSyncLock` |

### 12.3 Core Identity and Organisation

```mermaid
erDiagram
    Department ||--o{ User : "groups"
    User ||--o{ ShiftAssignment : "assigned"
    Shift ||--o{ ShiftAssignment : "applies to"
    User ||--o{ Leave : "requests"
    User ||--o{ Attendance : "has"
    User ||--o{ Report : "writes"
    User ||--o{ Appraisal : "receives"
    User ||--o{ Notification : "receives"
    User ||--o{ AuditLog : "performs"
    User ||--o{ Onboarding : "onboards"
    User ||--o{ Offboarding : "exits"
    User ||--o| DeletedEmployee : "archived as"

    User {
        ObjectId _id
        string firstName
        string lastName
        string email
        string password
        string employeeCode
        string role
        string status
        number salary
        ObjectId department
        date joiningDate
        boolean trackingEnabled
    }
    Department {
        ObjectId _id
        string name
        string head
    }
    Shift {
        ObjectId _id
        string name
        string description
        string startTime
        string endTime
        number gracePeriodMinutes
        number earlyDepartureMinutes
        number maxOvertimeMinutes
        boolean isNightShift
        string color
        boolean isActive
        ObjectId createdBy
    }
    ShiftAssignment {
        ObjectId _id
        ObjectId employee
        ObjectId shift
        date effectiveFrom
        date effectiveTo
        ObjectId assignedBy
        boolean isActive
    }
    Leave {
        ObjectId _id
        ObjectId employee
        string leaveType
        date startDate
        date endDate
        number daysRequested
        string status
        ObjectId approvedBy
        ObjectId rejectedBy
        string comments
    }
    Holiday {
        ObjectId _id
        string name
        date date
    }
    Saturday {
        ObjectId _id
        date date
        boolean isWeekend
        number year
        number month
    }
    Appraisal {
        ObjectId _id
        ObjectId employee
        ObjectId reviewer
        object period
        number overallRating
        array categories
        array goals
        string status
    }
    Onboarding {
        ObjectId _id
        ObjectId employee
        date startDate
        date endDate
        string status
        array tasks
        string welcomeMessage
        ObjectId manager
        ObjectId hrContact
        array documents
    }
    Offboarding {
        ObjectId _id
        ObjectId employee
        date resignationDate
        date lastWorkingDate
        string reason
        string reasonDetails
        string status
        array tasks
        object exitInterview
        object handover
        ObjectId manager
        ObjectId hrContact
    }
    Notification {
        ObjectId _id
        ObjectId user
        string type
        string title
        string message
        ObjectId actor
        mixed data
        boolean read
        date readAt
        string dedupeKey
    }
    AuditLog {
        ObjectId _id
        ObjectId actor
        string actorName
        string action
        string entityType
        ObjectId entityId
        string severity
        string status
    }
    EmailLog {
        ObjectId _id
        string recipientEmail
        string subject
        string emailType
        string provider
        string messageId
        string status
        date sentAt
    }
    DeletedEmployee {
        ObjectId _id
        string email
        ObjectId originalUserId
        string firstName
        string lastName
        string role
        ObjectId department
        date deletionDate
        ObjectId deletedBy
        string reason
    }
    Candidate {
        ObjectId _id
        string externalCareerId
        string name
        string email
        string phone
        string position
        string status
        boolean isDeleted
    }
```

### 12.4 Attendance, Location and Daily Reporting

```mermaid
erDiagram
    User ||--o{ Attendance : "punches"
    User ||--o{ PunchTime : "legacy punches"
    User ||--o{ AttendanceRegularization : "requests"
    Attendance |o--o{ AttendanceRegularization : "originalAttendance"
    User ||--o{ Break : "takes"
    User ||--o{ TrackingSession : "opens"
    User ||--o| EmployeeLocation : "latest fix"
    User ||--o{ Location : "history"
    TrackingSession |o--o{ EmployeeLocation : "sessionId"
    TrackingSession |o--o{ Location : "sessionId"
    GeoFence ||--o{ GeoFenceAlert : "detects"
    User ||--o{ GeoFenceAlert : "involved in"
    User ||--o{ Report : "files"

    Attendance {
        ObjectId _id
        ObjectId employeeId
        date date
        string dateKey
        date punchInTime
        string punchInSelfie
        object punchInLocation
        date punchOutTime
        string punchOutSelfie
        object punchOutLocation
        number totalWorkingMinutes
        string status
        boolean autoPunchOut
        string verificationStatus
    }
    PunchTime {
        ObjectId _id
        ObjectId employee
        date punchInTime
        date punchOutTime
        number totalDuration
    }
    AttendanceRegularization {
        ObjectId _id
        ObjectId employee
        date date
        string type
        date requestedPunchIn
        date requestedPunchOut
        object requestedLocation
        string reason
        string status
        ObjectId reviewedBy
        string reviewComments
        ObjectId originalAttendance
    }
    Break {
        ObjectId _id
        ObjectId employee
        string action
        string reason
        date timestamp
        string date
        ObjectId addedBy
    }
    TrackingSession {
        ObjectId _id
        ObjectId employeeId
        string source
        ObjectId attendanceSessionId
        string status
        date startedAt
        date endedAt
        string stopReason
        date lastLocationAt
    }
    EmployeeLocation {
        ObjectId _id
        ObjectId employeeId
        number latitude
        number longitude
        number accuracy
        date timestamp
        string address
        string trackingSource
        ObjectId attendanceSessionId
        ObjectId sessionId
        string trackingStatus
    }
    Location {
        ObjectId _id
        ObjectId employeeId
        number latitude
        number longitude
        number accuracy
        date timestamp
        string trackingSource
        ObjectId attendanceSessionId
        ObjectId sessionId
        string trackingStatus
        date expiresAt
        boolean isLatest
    }
    GeoFence {
        ObjectId _id
        string name
        number centerLatitude
        number centerLongitude
        number radius
        string color
        boolean isActive
        ObjectId createdBy
        boolean alertOnEnter
        boolean alertOnExit
    }
    GeoFenceAlert {
        ObjectId _id
        ObjectId employeeId
        ObjectId geoFenceId
        string geoFenceName
        string alertType
        number employeeLatitude
        number employeeLongitude
        number distance
        boolean isRead
        boolean isResolved
    }
    Report {
        ObjectId _id
        ObjectId employee
        string description
        string startTime
        number breakDuration
        string endTime
        string workingHours
        string totalHours
        string date
        string note
    }
```

### 12.5 Work, Communication and Content

```mermaid
erDiagram
    Client ||--o{ Project : "owns"
    Project ||--o{ Team : "staffed by"
    Project }o--o{ User : "teamMembers"
    User ||--o{ Team : "manages"
    User ||--o{ Ticket : "assigned"
    Ticket ||--o{ Comment : "discussed in"
    User ||--o{ Todo : "owns"
    User ||--o{ Message : "sends"
    User ||--o{ Call : "places"
    User ||--o{ Meeting : "hosts"
    Meeting ||--o{ MeetingParticipant : "includes"
    Meeting ||--o{ MeetingMessage : "contains"
    Meeting ||--o{ MeetingActivity : "logs"
    User ||--o{ Blog : "authors"

    Client {
        ObjectId _id
        string profile
        string name
        string email
        string about
        string country
        string state
        string city
        string status
    }
    Project {
        ObjectId _id
        string name
        string description
        string technology
        ObjectId client
        array teamMembers
        date startDate
        string status
    }
    Team {
        ObjectId _id
        string name
        ObjectId manager
        array teamMembers
        ObjectId project
        string status
    }
    Ticket {
        ObjectId _id
        string title
        ObjectId employee
        string priority
        date dueDate
        string description
        array progress
        number currentProgress
    }
    Comment {
        ObjectId _id
        ObjectId ticket
        ObjectId user
        string message
        array attachments
    }
    Todo {
        ObjectId _id
        string title
        ObjectId employee
        date dueDate
        string priority
        string status
        string description
        ObjectId createdBy
    }
    Message {
        ObjectId _id
        ObjectId sender
        ObjectId receiver
        string message
        boolean read
        object file
        array reactions
        boolean deletedForSender
        boolean deletedForReceiver
        boolean isDeletedForEveryone
    }
    Call {
        ObjectId _id
        ObjectId callerId
        ObjectId receiverId
        string callType
        string callStatus
        date startedAt
        date answeredAt
        date endedAt
        number duration
    }
    Meeting {
        ObjectId _id
        string meetingId
        string title
        string description
        ObjectId hostId
        array coHosts
        array invitedUsers
        string meetingType
        date scheduledAt
        date startedAt
        date endedAt
        number duration
        string status
        object settings
    }
    MeetingParticipant {
        ObjectId _id
        ObjectId meetingId
        ObjectId userId
        string guestName
        string participantType
        date joinedAt
        date leftAt
        number duration
        string connectionState
    }
    MeetingMessage {
        ObjectId _id
        ObjectId meetingId
        ObjectId participantId
        string senderName
        string senderType
        string message
        string messageType
        boolean isDeleted
    }
    MeetingActivity {
        ObjectId _id
        ObjectId meetingId
        ObjectId actorId
        string action
        date createdAt
    }
    Event {
        ObjectId _id
        string name
        date date
    }
    Link {
        ObjectId _id
        string type
        string title
        string url
        string image
        string file
    }
    Blog {
        ObjectId _id
        string title
        string excerpt
        string content
        string featuredImage
        array sections
        string status
        array tags
        ObjectId author
        string slug
    }
    Category {
        ObjectId _id
        string name
        string description
        string status
        ObjectId createdBy
    }
```

### 12.6 Learning and Finance

```mermaid
erDiagram
    User ||--o{ CourseProgress : "enrolled"
    Course ||--o{ CourseProgress : "tracks"
    Course ||--o{ VideoProgress : "tracks"
    Course ||--o{ CourseNotes : "annotated by"
    User ||--o{ VideoProgress : "watches"
    User ||--o{ CourseNotes : "writes"
    User ||--o{ Course : "creates"
    Category ||--o{ Course : "classifies"
    User ||--o{ QuizAssignment : "assigned"
    Question ||--o{ QuizAssignment : "includes"
    Question ||--o{ QuizSubmission : "answered in"
    User ||--o{ QuizSubmission : "submits"
    User ||--o{ QuizScore : "earns"
    Client ||--o{ Invoice : "billed"
    User ||--o{ Payment : "receives"

    Course {
        ObjectId _id
        string title
        string description
        string thumbnailImage
        ObjectId category
        string status
        array enrolledUsers
        array modules
    }
    CourseProgress {
        ObjectId _id
        ObjectId user
        ObjectId course
        number progress
        number watchedTime
        number totalDuration
        boolean completed
        string certificateId
        date lastWatchedAt
    }
    VideoProgress {
        ObjectId _id
        ObjectId user
        ObjectId course
        string moduleId
        string videoId
        number progress
        number watchedTime
        number totalDuration
        boolean completed
    }
    CourseNotes {
        ObjectId _id
        ObjectId user
        ObjectId course
        array notes
    }
    Question {
        ObjectId _id
        string question_text
        string option_a
        string option_b
        string option_c
        string option_d
        string correct_option
        string difficulty
        string category
    }
    QuizAssignment {
        ObjectId _id
        ObjectId employee_id
        ObjectId question_id
        date assigned_on
        date due_date
    }
    QuizSubmission {
        ObjectId _id
        ObjectId employee_id
        ObjectId question_id
        string selected_option
        date submitted_on
    }
    QuizScore {
        ObjectId _id
        ObjectId employee_id
        number score
        number total_questions
        date submitted_on
    }
    Invoice {
        ObjectId _id
        string invoiceNo
        ObjectId client
        date date
        string type
        string status
        number amount
    }
    Payment {
        ObjectId _id
        string paymentId
        ObjectId employee
        string reason
        date date
        string type
        number amount
    }
    Expense {
        ObjectId _id
        string expenseId
        string item
        string orderBy
        string from
        date date
        string status
        string type
        number amount
    }
    CareerSyncHistory {
        ObjectId _id
        date syncDate
        string status
        number totalFetched
        number newRecords
        number updatedRecords
        number deletedRecords
        number unchangedRecords
        ObjectId triggeredBy
    }
    CareerSyncLock {
        ObjectId _id
        date lockedAt
        ObjectId lockedBy
    }
```

### 12.7 Data-integrity observations

- The legacy `PunchTime` collection duplicates `Attendance` and must be kept in sync by every attendance path, including the midnight cron. This is a standing consistency risk.
- `Attendance` has no `trackingSessionId`; the link is stored in the other direction as `TrackingSession.attendanceSessionId`. The doc-level "one attendance session per employee per workday" rule is enforced by a partial unique index on `{ dateKey, employeeId }`, so legacy documents without `dateKey` escape it.
- `EmployeeLocation` is a **latest-fix pointer**: exactly one document per employee (`employeeId` unique) and it is only overwritten when the incoming fix is newer (`upsertIfNewer`). `Location` is the append-only history with a TTL index on `expiresAt` (default 90 days) and a legacy `isLatest` flag. Both carry the same coordinates, so they can drift if a writer bypasses the service.
- `DeletedEmployee` is a snapshot keyed by email with `originalUserId`, not a foreign-keyed archive; restoring an employee requires manual work.
- Ticket completion has no status field — only `currentProgress` — so "done" is inferred from a number reaching 100.
- Quiz scores exist in both `QuizSubmission` and `QuizScore`, which can diverge if one write fails; `QuizScore` has no link back to `Question`.
- `Report.date` is a `YYYY-MM-DD` string, while `Attendance.date` is a `Date` plus a `YYYY-MM-DD` `dateKey`; joins between the two are string-format dependent.
- `Notification.type` enum omits values that controllers actually emit (for example `attendance_regularization_requested`, `attendance_regularization_status`, `shift_assigned`, `test_notification`). With Mongoose validation these inserts fail.
- No collection enforces a tenant/company boundary; the system is single-tenant by design.

---

## 13. API Documentation

All paths are relative to the server root and prefixed with `/api`. "Any auth" means a valid JWT for any role. "Admin+" means role hierarchy `Admin` or `SuperAdmin`.

### 13.1 Authentication (`/api/auth`)

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/auth/signup` | Public (rate limited) | Creates an `Employee`; optional file upload |
| POST | `/auth/login` | Public (rate limited) | Returns user + access + refresh tokens |
| POST | `/auth/refresh-token` | Public | Issues a new access token; no revocation check |
| POST | `/auth/forgot-password` | Public (rate limited) | Sends a reset link |
| POST | `/auth/reset-password` | Public | Consumes a SHA-256-hashed reset token |

### 13.2 Users (`/api/users`)

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/users/me` | Any auth | Current profile |
| GET | `/users` | Any auth | Directory projection; supports pagination/role/status filters |
| POST | `/users/dashboard-preferences` | Any auth | Saves widget preferences |
| GET | `/users/dashboard-preferences` | Any auth | Reads preferences |
| POST | `/users/subscribe-push` | Any auth | Stores a Web Push subscription |
| POST | `/users/unsubscribe-push` | Any auth | Removes a subscription |
| GET | `/users/:id` | Any auth | Personnel projection rules enforced in controller |
| POST | `/users` | Admin+ | Creates an employee; file upload |
| PUT | `/users/:id` | Any auth (self or privileged) | Field whitelists enforced in controller |
| DELETE | `/users/:id` | SuperAdmin | Soft-deletes then hard-deletes; forces logout |

### 13.3 Departments (`/api/departments`)

| Method | Path | Access |
|---|---|---|
| GET | `/departments` | Any auth |
| GET | `/departments/:id` | Admin+ |
| POST | `/departments` | Admin+ |
| PUT | `/departments/:id` | Admin+ |
| DELETE | `/departments/:id` | Admin+ |

### 13.4 Shifts (`/api/shifts`)

| Method | Path | Access |
|---|---|---|
| GET | `/shifts/my-shift` | Any auth |
| GET | `/shifts/assignments` | Admin, SuperAdmin, HR, Manager |
| POST | `/shifts/assign` | Admin, SuperAdmin, HR |
| DELETE | `/shifts/assignments/:id` | Admin, SuperAdmin, HR, Manager |
| GET | `/shifts` | Admin, SuperAdmin, HR |
| POST | `/shifts` | Admin, SuperAdmin, HR |
| GET | `/shifts/:id` | Admin, SuperAdmin, HR |
| PUT | `/shifts/:id` | Admin, SuperAdmin, HR |
| DELETE | `/shifts/:id` | Admin, SuperAdmin |

### 13.5 Attendance and Punch (`/api/attendance`, `/api/punches`)

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/attendance/punch-in` | Any auth | Multipart selfie + coordinates |
| POST | `/attendance/punch-out` | Any auth | Multipart selfie + coordinates |
| POST | `/attendance/in` | Any auth | Alias of punch-in |
| POST | `/attendance/out` | Any auth | Alias of punch-out |
| GET | `/attendance/today` | Any auth | Today's session |
| GET | `/attendance/history` | Any auth | Filters, search, pagination |
| GET | `/attendance/my-attendance` | Any auth | Self history |
| GET | `/attendance/current-location` | Any auth | Last known punch location |
| GET | `/attendance/:id/selfie/:type` | Any auth | Streams the stored image |
| GET | `/attendance/:id` | Any auth | Single record |
| POST | `/punches/in` | Any auth | Legacy-compatible punch-in |
| POST | `/punches/out` | Any auth | Legacy-compatible punch-out |
| GET | `/punches` | Any auth | Punch list |
| GET | `/punches/status` | Any auth | Current punch state |

### 13.6 Attendance Regularization (`/api/attendance-regularization`)

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/attendance-regularization` | Any auth | Optional `supportingDocument` upload |
| GET | `/attendance-regularization` | Any auth | Self or team scope |
| GET | `/attendance-regularization/:id` | Any auth | Ownership enforced |
| PUT | `/attendance-regularization/:id/status` | Admin, SuperAdmin, HR, Manager | Applies correction transactionally |
| DELETE | `/attendance-regularization/:id` | Any auth | Cancels own pending request |

### 13.7 Breaks (`/api/breaks`)

| Method | Path | Access |
|---|---|---|
| POST | `/breaks` | Any auth |
| POST | `/breaks/admin` | Admin, SuperAdmin |
| GET | `/breaks` | Any auth |
| GET | `/breaks/employees` | Admin, SuperAdmin |
| GET | `/breaks/duration` | Any auth |
| GET | `/breaks/status` | Any auth |

### 13.8 Leaves (`/api/leaves`)

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/leaves` | Any auth | No balance check at request time |
| GET | `/leaves` | Any auth | Scoped by role |
| PUT | `/leaves/:id/status` | Admin, SuperAdmin, Manager | HR is not permitted |
| PUT | `/leaves/:id` | Admin+ | Administrative edit |
| DELETE | `/leaves/:id` | SuperAdmin | |

### 13.9 Holidays (`/api/holidays`)

| Method | Path | Access |
|---|---|---|
| GET | `/holidays` | Any auth |
| GET | `/holidays/:id` | Any auth |
| POST | `/holidays` | Admin+ |
| PUT | `/holidays/:id` | Admin+ |
| DELETE | `/holidays/:id` | Admin+ |
| POST | `/holidays/test-push` | Admin+ |

### 13.10 Saturdays (`/api/saturdays`)

| Method | Path | Access |
|---|---|---|
| GET | `/saturdays` | Any auth |
| GET | `/saturdays/all` | Any auth |
| POST | `/saturdays` | Admin+ |
| PUT | `/saturdays/:id` | Admin+ |
| DELETE | `/saturdays/:id` | SuperAdmin |
| POST | `/saturdays/bulk-update` | Admin+ |

### 13.11 Daily Reports (`/api/reports`)

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/reports` | Any auth | One per employee per day |
| GET | `/reports` | Any auth | Filters and scoping |
| GET | `/reports/:id/attendance` | Any auth | Declared before `/:id` |
| GET | `/reports/:id` | Any auth | |
| PUT | `/reports/:id` | Any auth | Owner |
| DELETE | `/reports/:id` | Any auth | Owner |

### 13.12 Live Location (`/api/location`)

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/location/update` | Any auth | Rate limited (60/min default) |
| POST | `/location/stop` | Any auth | Stops tracking |
| GET | `/location/my-location` | Any auth | Own last position |
| POST | `/location/consent/give` | Any auth | Records consent |
| POST | `/location/consent/revoke` | Any auth | Revokes consent |
| GET | `/location/consent` | Any auth | Consent state |
| POST | `/location/session/start` | Any auth | Rate limited (30/min) |
| POST | `/location/session/stop` | Any auth | Ends session |
| POST | `/location/permission` | Any auth | Device permission state only |
| GET | `/location/tracking-status` | Any auth | Own status |
| GET | `/location/live` | Admin, SuperAdmin | Live map feed |
| GET | `/location/stats` | Admin, SuperAdmin | Aggregate statistics |
| GET | `/location/history/:employeeId` | Admin, SuperAdmin | Paginated samples |
| GET | `/location/current/:employeeId` | Admin, SuperAdmin | Latest fix |
| GET | `/location/status/:employeeId` | Admin, SuperAdmin | Tracking state |
| GET | `/location/employees` | Admin, SuperAdmin | Picker data |

### 13.13 Geo-fencing (`/api/geofence`)

| Method | Path | Access |
|---|---|---|
| GET | `/geofence/alerts` | Admin+ |
| GET | `/geofence/alerts/count` | Admin+ |
| PUT | `/geofence/alerts/:id/read` | Admin+ |
| PUT | `/geofence/alerts/:id/resolve` | Admin+ |
| POST | `/geofence/create` | Admin+ |
| GET | `/geofence` | Admin+ |
| GET | `/geofence/:id` | Admin+ |
| PUT | `/geofence/:id` | Admin+ |
| DELETE | `/geofence/:id` | Admin+ |

### 13.14 Projects and Clients

| Method | Path | Access |
|---|---|---|
| GET | `/projects` | Any auth (member-scoped) |
| GET | `/projects/:id` | Any auth |
| POST | `/projects` | Admin+ |
| PUT | `/projects/:id` | Admin+ |
| DELETE | `/projects/:id` | SuperAdmin |
| GET | `/clients` | Admin+ |
| GET | `/clients/:id` | Admin+ |
| POST | `/clients` | Admin+ |
| PUT | `/clients/:id` | Admin+ |
| DELETE | `/clients/:id` | SuperAdmin |

### 13.15 Teams

| Method | Path | Access |
|---|---|---|
| GET | `/teams` | Any auth |
| POST | `/teams` | Admin+ |
| DELETE | `/teams/:id` | Admin+ |

### 13.16 Tickets and Comments

| Method | Path | Access |
|---|---|---|
| GET | `/tickets` | Any auth |
| GET | `/tickets/:id` | Any auth |
| POST | `/tickets` | Admin+ |
| PUT | `/tickets/:id` | Any auth (assignee/privileged) |
| DELETE | `/tickets/:id` | SuperAdmin |
| GET | `/comments/:ticketId` | Any auth |
| POST | `/comments/:ticketId` | Any auth (up to 10 attachments) |
| DELETE | `/comments/:commentId` | Any auth (author/privileged) |

### 13.17 Todos

| Method | Path | Access |
|---|---|---|
| GET | `/todos` | Any auth |
| GET | `/todos/employee/:employeeId` | Any auth |
| GET | `/todos/:id` | Any auth |
| POST | `/todos` | Admin+ |
| PUT | `/todos/:id` | Any auth |
| DELETE | `/todos/:id` | Admin+ |

### 13.18 Recruitment (`/api/candidates`)

| Method | Path | Access |
|---|---|---|
| GET | `/candidates/fetch-save` | Admin+ |
| POST | `/candidates/sync` | Admin+ |
| GET | `/candidates` | Admin+ |
| PUT | `/candidates/:id/status` | Admin+ |

### 13.19 Onboarding (`/api/onboarding`)

| Method | Path | Access |
|---|---|---|
| GET | `/onboarding` | Admin, SuperAdmin, HR, Manager |
| GET | `/onboarding/:id` | Admin, SuperAdmin, HR, Manager, Employee |
| POST | `/onboarding` | Admin, SuperAdmin, HR |
| PUT | `/onboarding/:id` | Admin, SuperAdmin, HR, Manager |
| DELETE | `/onboarding/:id` | Admin, SuperAdmin, HR |
| PUT | `/onboarding/:id/tasks/:taskId` | All roles |
| POST | `/onboarding/:id/tasks` | Admin, SuperAdmin, HR, Manager |

### 13.20 Offboarding (`/api/offboarding`)

| Method | Path | Access |
|---|---|---|
| GET | `/offboarding` | Admin, HR, Manager |
| GET | `/offboarding/:id` | Admin, HR, Manager, Employee |
| POST | `/offboarding` | Admin, HR |
| PUT | `/offboarding/:id` | Admin, HR, Manager |
| DELETE | `/offboarding/:id` | Admin, HR |
| PUT | `/offboarding/:id/tasks/:taskId` | Admin, HR, Manager, Employee (SuperAdmin is not in this exact array) |
| POST | `/offboarding/:id/tasks` | Admin, HR, Manager |

### 13.21 Appraisals

| Method | Path | Access |
|---|---|---|
| GET | `/appraisals` | All roles |
| GET | `/appraisals/:id` | All roles |
| POST | `/appraisals` | Admin, SuperAdmin, HR, Manager |
| PUT | `/appraisals/:id` | All roles |
| DELETE | `/appraisals/:id` | Admin, SuperAdmin, HR |
| POST | `/appraisals/:id/submit` | All roles |
| POST | `/appraisals/:id/review` | Admin, SuperAdmin, HR, Manager |

### 13.22 Learning (`/api/courses`)

| Method | Path | Access |
|---|---|---|
| GET | `/courses` | Any auth |
| GET | `/courses/:id` | Any auth |
| POST | `/courses` | Admin+ |
| PUT | `/courses/:id` | Admin+ |
| DELETE | `/courses/:id` | SuperAdmin |
| POST | `/courses/:id/enroll` | Any auth |
| POST | `/courses/:id/unenroll` | Any auth |
| GET | `/courses/:id/progress` | Any auth |
| PUT | `/courses/:id/modules/:moduleId/videos/:videoId/progress` | Any auth |
| GET | `/courses/:id/modules/:moduleId/videos/:videoId/progress` | Any auth |
| GET | `/courses/:id/certificate` | Any auth |
| POST | `/courses/verify-certificate` | Public |
| GET | `/courses/download-certificate/:certificateId` | Public |
| GET | `/courses/:id/notes` | Any auth |
| POST | `/courses/:id/notes` | Any auth |
| PUT | `/courses/:id/notes/:noteId` | Any auth |
| DELETE | `/courses/:id/notes/:noteId` | Any auth |
| POST | `/courses/:id/modules` | Admin+ |
| PUT | `/courses/:id/modules/:moduleId` | Admin+ |
| DELETE | `/courses/:id/modules/:moduleId` | Admin+ |
| POST | `/courses/:id/modules/:moduleId/videos` | Admin+ |
| PUT | `/courses/:id/modules/:moduleId/videos/:videoId` | Admin+ |
| DELETE | `/courses/:id/modules/:moduleId/videos/:videoId` | Admin+ |

### 13.23 Quizzes (`/api/quiz`)

| Method | Path | Access |
|---|---|---|
| POST | `/quiz/admin/question` | Admin+ |
| GET | `/quiz/admin/questions` | Admin+ |
| PUT | `/quiz/admin/question/:id` | Admin+ |
| DELETE | `/quiz/admin/question/:id` | Admin+ |
| POST | `/quiz/admin/assign-quiz` | Admin+ |
| GET | `/quiz/admin/assignments` | Admin+ |
| PUT | `/quiz/admin/assignment/:id` | Admin+ |
| DELETE | `/quiz/admin/assignment/:id` | Admin+ |
| GET | `/quiz/employee/quizzes` | Any auth |
| POST | `/quiz/employee/submit-quiz` | Any auth |
| GET | `/quiz/scores` | Any auth |
| GET | `/quiz/scores/:employee_id` | Admin+ |

### 13.24 Chat (`/api/chats`)

| Method | Path | Access |
|---|---|---|
| POST | `/chats/send` | Any auth (file upload supported) |
| GET | `/chats/messages/:userId` | Any auth |
| GET | `/chats/users` | Any auth |
| GET | `/chats/unread-count` | Any auth |
| GET | `/chats/user/:userId` | Any auth |
| PUT | `/chats/read/:userId` | Any auth |
| POST | `/chats/react/:messageId` | Any auth |
| GET | `/chats/search-users` | Any auth |
| GET | `/chats/calls` | Any auth |
| DELETE | `/chats/delete-for-me/:messageId` | Any auth |
| DELETE | `/chats/delete-for-everyone/:messageId` | Any auth (sender) |
| GET | `/chats/ice-servers` | Any auth |

### 13.25 Meetings (`/api/meetings`)

| Method | Path | Access |
|---|---|---|
| GET | `/meetings/code/:meetingId` | Public |
| POST | `/meetings` | Any auth |
| GET | `/meetings` | Any auth |
| GET | `/meetings/history` | Any auth |
| GET | `/meetings/ice-servers` | Any auth |
| GET | `/meetings/:meetingId` | Any auth |
| PUT | `/meetings/:meetingId` | Any auth (host/privileged) |
| DELETE | `/meetings/:meetingId` | Any auth (host/privileged) |
| POST | `/meetings/:meetingId/join` | Public (rate limited) |
| GET | `/meetings/:meetingId/participant-status` | Public |
| POST | `/meetings/:meetingId/leave` | Public |
| POST | `/meetings/:meetingId/start` | Any auth (host) |
| POST | `/meetings/:meetingId/end` | Any auth (host) |
| POST | `/meetings/:meetingId/admit` | Any auth (host/cohost) |
| POST | `/meetings/:meetingId/admit-all` | Any auth (host/cohost) |
| POST | `/meetings/:meetingId/reject` | Any auth (host/cohost) |
| GET | `/meetings/:meetingId/participants` | Any auth |
| GET | `/meetings/:meetingId/messages` | Public |
| GET | `/meetings/:meetingId/attendance` | Any auth |
| GET | `/meetings/:meetingId/attendance/export` | Any auth (CSV) |
| POST | `/meetings/:meetingId/transfer-host` | Any auth (host) |
| POST | `/meetings/:meetingId/cohost` | Any auth (host) |
| POST | `/meetings/:meetingId/moderate` | Any auth (host/cohost) |
| POST | `/meetings/:meetingId/lock` | Any auth (host) |

### 13.26 Notifications (`/api/notifications`)

| Method | Path | Access |
|---|---|---|
| GET | `/notifications/user/:userId` | Any auth (self only) |
| GET | `/notifications/user/:userId/unread-count` | Any auth (self only) |
| PUT | `/notifications/:notificationId/read` | Any auth (own records) |
| PUT | `/notifications/user/:userId/read-all` | Any auth (self only) |
| DELETE | `/notifications/cleanup` | Admin, SuperAdmin (enforced in controller) |

### 13.27 Blogs and Categories

| Method | Path | Access |
|---|---|---|
| GET | `/blogs` | Any auth |
| GET | `/blogs/:slug` | Any auth |
| POST | `/blogs` | Admin+ |
| PUT | `/blogs/:slug` | Admin+ |
| DELETE | `/blogs/:slug` | Admin+ |
| GET | `/categories` | Any auth |
| GET | `/categories/:id` | Any auth |
| POST | `/categories` | Admin+ |
| PUT | `/categories/:id` | Admin+ |
| DELETE | `/categories/:id` | SuperAdmin |

### 13.28 Events and Links

| Method | Path | Access |
|---|---|---|
| GET | `/events` | Any auth |
| GET | `/events/:id` | Any auth |
| POST | `/events` | Admin+ |
| PUT | `/events/:id` | Admin+ |
| DELETE | `/events/:id` | SuperAdmin |
| GET | `/links` | Any auth |
| GET | `/links/:id` | Any auth |
| POST | `/links` | Admin+ (file upload) |
| PUT | `/links/:id` | Admin+ (file upload) |
| DELETE | `/links/:id` | SuperAdmin |

### 13.29 Accounts: Invoices, Payments, Expenses

| Method | Path | Access |
|---|---|---|
| GET | `/invoices` | Admin+ |
| GET | `/invoices/:id` | Admin+ |
| POST | `/invoices` | Admin+ |
| PUT | `/invoices/:id` | Admin+ |
| DELETE | `/invoices/:id` | SuperAdmin |
| GET | `/payments` | Admin+ |
| GET | `/payments/:id` | Admin+ |
| POST | `/payments` | Admin+ |
| PUT | `/payments/:id` | Admin+ |
| DELETE | `/payments/:id` | SuperAdmin |
| GET | `/expenses` | Admin+ |
| GET | `/expenses/:id` | Admin+ |
| POST | `/expenses` | Admin+ |
| PUT | `/expenses/:id` | Admin+ |
| DELETE | `/expenses/:id` | SuperAdmin |

### 13.30 Audit Logs and Uploads

| Method | Path | Access |
|---|---|---|
| GET | `/audit-logs` | Admin, SuperAdmin (router-level) |
| GET | `/audit-logs/:id` | Admin, SuperAdmin |
| GET | `/audit-logs/stats/summary` | Admin, SuperAdmin |
| GET | `/audit-logs/export/csv` | Admin, SuperAdmin |
| POST | `/uploads/image` | Any auth |
| POST | `/uploads/profile-picture/:userId?` | Any auth |
| GET | `/uploads/gallery/:userId?` | Any auth |
| GET | `/uploads/gallery-all` | Admin+ |
| DELETE | `/uploads/profile-picture/:userId/:pictureUrl` | Any auth (owner) |

### 13.31 Webhooks and Health

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/webhooks/brevo` | Public (HMAC verified when secret configured) | Email delivery events |
| GET | `/health` | Public | Process and database status |

### 13.32 Socket event surface

| Namespace / direction | Event | Purpose |
|---|---|---|
| default / client→server | `update-presence`, `user:presence:update`, `user:section:update`, `user:heartbeat`, `user:presence:offline`, `join` | Presence, section and heartbeat state |
| default / client→server | `tracking:join`, `tracking:start`, `tracking:stop` | Tracking room and session control |
| default / client→server | `chat:conversation:open`, `chat:conversation:close`, `chat:typing:start`, `chat:typing:stop`, `chat:message:delivered`, `chat:presence:sync` | Chat presence and receipts |
| default / client→server | `call:initiate`, `call:accept`, `call:reject`, `call:end`, `call:offer`, `call:answer`, `call:ice-candidate`, `call:ice-restart-request`, `call:probe` | Call lifecycle and WebRTC signalling |
| default / server→client | `notification:new`, `punch-in`, `punch-out`, `reportCreated`, `new_login`, `logout`, `newMessage`, `chat:message:read`, `chat:unread:update`, `messageDeleted`, `messageReactionUpdated` | Business and realtime events |
| `/meeting` / client→server | `meeting:leave`, `meeting:toggle-audio`, `meeting:toggle-video`, `meeting:screen-share:start`, `meeting:screen-share:stop`, `meeting:chat:send`, `meeting:chat:reaction`, `meeting:moderate`, `meeting:transfer-host`, `meeting:cohost`, `meeting:lock`, `meeting:settings:update`, `meeting:raise-hand`, `meeting:mute-all`, `meeting:reaction` | Meeting state and moderation |
| `/mediasoup` / client→server | `mediasoup:getRouterRtpCapabilities`, `mediasoup:createProducerTransport`, `mediasoup:connectProducerTransport`, `mediasoup:produce`, `mediasoup:createConsumerTransport`, `mediasoup:connectConsumerTransport`, `mediasoup:consume`, `mediasoup:resumeConsumer`, `mediasoup:getProducers`, `mediasoup:closeProducer`, `mediasoup:toggleProducer`, `mediasoup:leave` | SFU transports, producers and consumers |
| all namespaces | `disconnect` | Per-namespace cleanup (4 handlers) |

---

## 14. Roles and Permission Matrix

Legend: ✔ full access · ◐ scoped or conditional · ✖ no access · — not applicable.

| Module | Employee | HR | Manager | Admin | SuperAdmin |
|---|---|---|---|---|---|
| Auth / self profile | ✔ | ✔ | ✔ | ✔ | ✔ |
| Employee directory | ✔ read | ✔ | ✔ | ✔ | ✔ |
| Create/edit/delete user | ✖ | ✖ | ✖ | ✔ create/edit | ✔ + delete |
| Departments | read | read | read | ✔ | ✔ |
| Shifts (definition) | ✖ | ✔ | ✖ | ✔ | ✔ |
| Shift assignments | self view | ✔ | ◐ view/deactivate | ✔ | ✔ |
| Attendance punch | ✔ self | ✔ self | ✔ self | ✔ self | ✔ self |
| Attendance history | self | ◐ | ◐ team | ✔ | ✔ |
| Regularization | ✔ own | ✔ approve | ◐ team approve | ✔ | ✔ |
| Breaks | ✔ | ✔ | ✔ | ✔ + admin create | ✔ + admin create |
| Leaves | ✔ own | ✖ approve **¹** | ◐ team approve | ✔ | ✔ |
| Holidays | read | read | read | ✔ | ✔ |
| Saturdays | read | read | read | ✔ | ✔ |
| Daily reports | ✔ own | ✔ own | ✔ own | ✔ own | ✔ own |
| Live tracking | self consent | self | ✖ admin views | ✔ admin views | ✔ |
| Geo-fences / alerts | ✖ | ✖ | ✖ | ✔ | ✔ |
| Projects | ◐ member | ◐ | ◐ | ✔ | ✔ + delete |
| Clients | ✖ | ✖ | ✖ | ✔ | ✔ + delete |
| Teams | read | read | read | ✔ create/delete | ✔ |
| Tickets | ◐ assignee | ◐ | ◐ | ✔ create | ✔ + delete |
| Todos | ◐ own | ◐ | ◐ | ✔ create/delete | ✔ |
| Recruitment | ✖ | ✖ | ✖ | ✔ | ✔ |
| Onboarding | ◐ tasks | ✔ | ◐ | ✔ | ✔ |
| Offboarding | ◐ tasks | ✔ | ◐ | ✔ | ✔ |
| Appraisals | ◐ own | ✔ | ✔ | ✔ | ✔ |
| Courses (learn) | ✔ | ✔ | ✔ | ✔ | ✔ |
| Course authoring | ✖ | ✖ | ✖ | ✔ | ✔ + delete |
| Quizzes | ◐ assigned | ◐ | ◐ | ✔ admin | ✔ |
| Chat / calls | ✔ | ✔ | ✔ | ✔ | ✔ |
| Meetings | ✔ | ✔ | ✔ | ✔ | ✔ |
| Notifications | own | own | own | own | own |
| Blogs / categories | read | read | read | ✔ | ✔ delete category |
| Events | read | read | read | ✔ | ✔ + delete |
| Links | read | read | read | ✔ | ✔ + delete |
| Invoices / payments / expenses | ✖ | ✖ | ✖ | ✔ | ✔ + delete |
| Payroll view | ✖ | ✖ | ✖ | ✔ (frontend only) | ✔ (frontend only) |
| Audit logs | ✖ | ✖ | ✖ | ✔ | ✔ |
| Uploads | own | own | own | ✔ + all gallery | ✔ |

**¹** Leave approval uses the exact array `['Admin','SuperAdmin','Manager']`, which excludes `HR`. This is a genuine inconsistency with the HR role's other people-operations privileges.

### 14.1 Where frontend and backend disagree

| Capability | Backend allows | Frontend shows/permits |
|---|---|---|
| Chat | All roles | Hidden for some exact roles |
| Todos | All roles | Hidden for some exact roles |
| Blog read | All roles | Hidden for some exact roles |
| Shift management | HR allowed | `requiredRole="Admin"` blocks HR |
| Performance | HR/Manager allowed | `requiredRole="Admin"` blocks both |
| Offboarding | Admin/HR/Manager | No route at all |
| Payroll | Data is `/users` | Guarded as an Admin page only |

---

## 15. Integrations

### 15.1 Integration inventory

| Integration | Direction | Mechanism | Configuration (names only) | Failure handling |
|---|---|---|---|---|
| Brevo (email) | Outbound | HTTPS REST API, Handlebars templates | `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME` | Up to 3 in-process retries with exponential backoff on 429/5xx; failures logged to `EmailLog`; no durable queue |
| Brevo webhook | Inbound | `POST /api/webhooks/brevo`, HMAC signature | Webhook secret env var | Signature skipped if secret unset (insecure fallback) |
| Cloudinary | Outbound | SDK upload from multer buffers | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Falls back to local `/api/uploads` |
| Web Push | Outbound | VAPID + browser Push API | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | 410 responses delete the subscription |
| Career source API | Inbound pull | REST, `X-Career-Sync-Api-Key` | `CAREER_SOURCE_API_URL`, `CAREER_SYNC_API_KEY` | 3 retries, 30 s timeout, lock released |
| Google Maps | Frontend | JS SDK / tiles | `VITE_GOOGLE_MAPS_API_KEY` | Map fails silently if key invalid |
| Leaflet / OSM | Frontend | Tiles + GeoJSON | none | Depends on tile availability |
| STUN/TURN | Both | ICE configuration | `STUN_SERVER_URL`, `TURN_SERVER_URL`, `TURN_USERNAME`, `TURN_PASSWORD`, `TURN_STATIC_AUTH_SECRET` | Falls back to public STUN |
| mediasoup SFU | Internal | Worker processes over UDP | Worker/announced IP env vars | Media fails; signalling remains |
| MediaPipe | Frontend | WASM model in browser | none | Face check degrades gracefully |
| MongoDB | Internal | Mongoose driver | `MONGO_URI` | Localhost URI when unset; otherwise retries the configured URI every 5 s |

### 15.2 Integration characteristics

- **Email:** 17 content templates plus a base layout cover welcome, account verification, invitation, joining, onboarding, password reset/change, leave applied/approved/rejected, meeting invitation, offboarding, payroll/payslip notification, profile update, task assignment and attendance alerts. Delivery events flow back through the Brevo webhook and are recorded in `EmailLog`.
- **Push:** subscriptions are per user and per browser; stale endpoints are pruned on HTTP 410.
- **Career sync:** strictly one-way (source → HRMS). It never pushes status changes back and never deletes local candidates.
- **Payments:** there is **no** payment-gateway integration (no Stripe/Razorpay/PayPal); `Payment` records are manual.
- **Calendar:** there is no Google Calendar or Outlook synchronisation.
- **SSO:** there is no SAML/OIDC/Google login; authentication is local email + password only.
- **Accounting/Tally:** no integration.
- **Biometric devices:** no hardware integration; attendance is browser-based selfie + GPS.

---

## 16. Security

### 16.1 Implemented controls

| Control | Status | Detail |
|---|---|---|
| Password hashing | ✔ | bcrypt |
| JWT signature and expiry | ✔ | 7-day access, 30-day refresh |
| Route-level authorization | ✔ | Hierarchy and exact-array modes |
| Rate limiting | ✔ | Login, signup, forgot-password, location updates, meeting joins |
| Security headers | ✔ | `helmet` |
| CORS allow-list | ✔ | Origin list from env with localhost defaults |
| Upload type limits | ✔ | Dedicated attendance image validation; multer filters elsewhere |
| Selfie magic-byte validation | ✔ | Server-side JPEG/PNG/WebP check |
| Geo accuracy gating | ✔ | 250 m default |
| GPS consent capture | ✔ | Give/revoke/read endpoints |
| Audit trail | ◐ | Auth and user management only |
| Email webhook verification | ◐ | HMAC, but skipped when secret missing |
| Soft delete with archive | ✔ | `DeletedEmployee` |
| Forced logout on delete | ✔ | Socket `logout` emit |
| Input validation | ◐ | Manual per controller; no schema validation layer |

### 16.2 Weaknesses and attack surface

| # | Issue | Severity | Consequence | Evidence |
|---|---|---|---|---|
| 1 | Secrets committed in `.env` files | High | Credential exposure if repository is shared | `.env`, `.env.production` tracked in the project tree |
| 2 | Refresh tokens are stateless and non-revocable | High | Stolen refresh token valid for 30 days, even after password change | `authController.refreshToken` |
| 3 | Refresh ignores `DeletedEmployee` | High | Terminated user keeps getting access tokens | `authController.refreshToken` |
| 4 | Socket JWT checked only at handshake | Medium | A connected socket is not revalidated when its token expires or the account is disabled; it lives until disconnect | `server.js` `io.use` |
| 5 | Access and refresh tokens share one signing secret | Medium | A refresh token is structurally a valid access token; no audience/type separation | `controllers/authController.js` |
| 6 | Consent not enforced on every ingestion path | Medium | Location may be recorded without consent | `locationController` |
| 7 | No server-side liveness/anti-spoof for selfies | Medium | Static photo can satisfy attendance | `attendanceController` |
| 8 | Activation token field absent from schema | Medium | Invitations cannot be completed; dead code path | `userController` vs `models/User.js` |
| 9 | Files served from `/api/uploads` statically | Medium | Uploaded files may be publicly readable | `server.js` static mount |
| 10 | Audit middleware never mounted | Medium | Most sensitive mutations are untracked | `services/auditService.js` |
| 11 | Brevo webhook verification optional | Medium | Forged delivery events if secret unset | `routes/webhooks.js` |
| 12 | Payroll has no server-side module; salary is a freely editable number | Medium | No payslip, run history, or compensation audit trail | `User.salary`/`salaryDetails`, `/users` |
| 13 | Meeting host checks only in controller | Low | Any role can attempt lifecycle calls | `routes/meetings.js` |
| 14 | Tokens in `localStorage` | Medium | XSS escalates to full account takeover | `utils/api.ts` |
| 15 | No CSRF protection | Low | Bearer-token design reduces exposure, but state-changing GETs exist | `GET /candidates/fetch-save` writes to the database |
| 16 | No account lockout after repeated failures | Low | Rate limit only | `middleware/rateLimit.js` |
| 17 | Hardcoded certificate signatory | Low | Misattributed certification | `courseController` |
| 18 | Auto-close writes fabricated hours | Low | Payroll/report inaccuracy | `server.js` cron |

### 16.3 Security recommendations (summary)

1. Rotate and remove all committed secrets; move to a secret manager.
2. Persist refresh tokens (hashed) with device metadata, rotation and revocation; check `DeletedEmployee` on refresh.
3. Move tokens to HttpOnly, `SameSite` cookies with CSRF tokens, or shorten access-token lifetime dramatically.
4. Add token versioning so password change/reset and deactivation invalidate issued access and refresh tokens.
5. Enforce consent and an explicit tracking toggle server-side.
6. Mount `auditMiddleware` on all mutating routes and expand `logAudit` coverage.
7. Require the Brevo webhook secret and reject unsigned payloads.
8. Add schema-level validation (Zod/Joi) and a consistent error contract.
9. Add server-side liveness (or at least a second-frame check) and device binding.
10. Build payroll models, runs and payslips with compensation-specific permissions and audit on every change.

---

## 17. Deployment and Operations

### 17.1 Runtime requirements

| Component | Requirement |
|---|---|
| Node.js | `>=22 <25` (declared engines) |
| MongoDB | Replica set recommended (transactions); standalone supported with fallback |
| OS | Linux server (process-managed) or Windows host |
| Ports | HTTP API `PORT` (default 5000); mediasoup UDP range for WebRTC |
| TLS | Terminated by a reverse proxy; Socket.IO and WebRTC need HTTPS/WSS in production |
| Build tools | mediasoup requires a C++ toolchain at install time |

### 17.2 Environment variables (names only)

| Variable | Purpose |
|---|---|
| `PORT` | HTTP listen port |
| `MONGO_URI` | Primary Mongo connection string |
| `JWT_SECRET` | Signing key for **both** access and refresh tokens |
| `CORS_ORIGINS` | Allowed browser origins |
| `FRONTEND_URL` | Email-link and invitation base URL |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Media storage |
| `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME` | Transactional email |
| `BREVO_WEBHOOK_SECRET` | Webhook HMAC verification |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Web Push |
| `CAREER_SOURCE_API_URL`, `CAREER_SYNC_API_KEY` | Candidate sync |
| `STUN_SERVER_URL` | Default STUN URL |
| `TURN_SERVER_URL`, `TURN_USERNAME`, `TURN_PASSWORD`, `TURN_CREDENTIAL` | Static TURN credentials |
| `TURN_STATIC_AUTH_SECRET`, `TURN_CREDENTIAL_TTL_SECONDS` | Time-limited TURN credentials |
| `TURN_CREDENTIALS_URL`, `TURN_CREDENTIALS_API_KEY` | External TURN credential provider |
| `MEDIASOUP_ANNOUNCED_IP`, `MEDIASOUP_LISTEN_IP`, `MEDIASOUP_MIN_PORT`, `MEDIASOUP_MAX_PORT` | SFU networking |
| `PUNCH_IN_ACCURACY_THRESHOLD`, `ATTENDANCE_ACCURACY_THRESHOLD` | GPS accuracy gates |
| `LOCATION_UPDATE_RATE_LIMIT_PER_MIN` | Location ingestion limit |
| `LOCATION_STALE_TOLERANCE_MS`, `LOCATION_HISTORY_RETENTION_DAYS` | Fix freshness and retention |
| `CALL_ANSWER_TIMEOUT_MS` | Call ringing timeout |
| `VITE_API_URL`, `VITE_GOOGLE_MAPS_API_KEY`, `VITE_MAP_TILE_URL` | Frontend build-time settings |
| `VITE_TRACKING_INTERVAL_MS`, `VITE_TRACKING_MIN_MOVEMENT_METERS`, `VITE_TRACKING_HEARTBEAT_MS`, `VITE_TRACKING_POOR_ACCURACY_METERS`, `VITE_TRACKING_QUEUE_MAX`, `VITE_TRACKING_MIN_SEND_INTERVAL_MS` | Client-side tracking sampler and offline queue |

### 17.3 Build and run

```bash
# Backend
cd akash-hrms-backend
npm install
npm start            # node server.js
npm run dev          # nodemon, if configured

# Frontend
cd akash-hrms-frontend
npm install
npm run dev          # Vite dev server
npm run build        # production bundle in dist/
npm run preview      # local preview
```

### 17.4 Operational behaviours

| Behaviour | Detail |
|---|---|
| Health check | `GET /api/health` reports process and DB status |
| Static uploads | `/api/uploads` served by Express |
| Presence sweep | Every 30 s |
| Attendance close-out | Cron `0 0 * * *` (server local time) |
| Graceful shutdown | `SIGTERM`/`SIGINT` close cron, sockets, HTTP server, Mongo |
| Logging | `console` only; no request logger or central log pipeline |
| Error handling | Central middleware; no error tracker |
| Backups | Not implemented in code; must be provided by the database host |
| Migrations | None; schema changes are applied by code deployment |
| CI/CD | No pipeline configuration in the repositories |
| Containerisation | No Dockerfile or Compose file |

### 17.5 Deployment risks

- `DEPLOYMENT_GUIDE.md` states Node 18/20, HttpOnly cookies and Redis, none of which match the implementation (Node 22 target, `localStorage`, no Redis). Treat that guide as aspirational.
- A single Node process hosts HTTP, Socket.IO, cron and mediasoup workers. Scaling horizontally requires sticky sessions, a Socket.IO adapter, externalised cron and a mediasoup-aware topology.
- Long-lived JWTs plus `localStorage` mean a stolen browser profile remains valid for a week without any server-side kill switch.
- Because there are no migrations, a schema change that drops a field silently destroys data on the next write (as already happens with the activation token).

---

## 18. Dependencies

### 18.1 Backend

| Package | Role |
|---|---|
| `express` | HTTP framework |
| `mongoose` | ODM and schema layer |
| `jsonwebtoken` | JWT sign/verify |
| `bcryptjs` | Password hashing |
| `multer` | Multipart uploads |
| `multer-storage-cloudinary` | Cloudinary storage engine for multer |
| `socket.io` | Realtime transport |
| `mediasoup` | WebRTC SFU |
| `node-cron` | Scheduled jobs |
| `web-push` | Push notifications |
| `pdfkit` | Certificate PDFs |
| `axios` | HTTP client, including the Brevo email transport (no `nodemailer`) |
| `handlebars` | Email templating |
| `helmet` | Security headers |
| `express-rate-limit` | Rate limiting |
| `cors` | Origin control |
| `dotenv` | Environment loading |

### 18.2 Frontend

| Package | Role |
|---|---|
| `react`, `react-dom` | UI runtime |
| `react-router-dom` | Routing and guards |
| `typescript`, `vite` | Language and build |
| `tailwindcss` | Styling |
| `@radix-ui/*` | Accessible primitives |
| `axios` | HTTP client |
| `socket.io-client` | Realtime |
| `mediasoup-client` | SFU media |
| `@mediapipe/tasks-vision` | Face-centering check |
| `recharts` | Charts |
| `@fullcalendar/*` | Calendars |
| `@ckeditor/ckeditor5-*` | Rich text |
| `leaflet`, `@react-google-maps/api` | Maps |
| `jspdf`, `xlsx` | Client-side exports |
| `moment` | Date and time utilities |
| `lucide-react` | Icons |
| `sonner`/toast layer | Notifications UI |

### 18.3 Dependency risks

- `vite.config.ts` aliases `@reduxjs/toolkit` although the package is not a dependency, so any future import of that alias will fail to resolve.
- mediasoup is a native dependency and pins the build environment; version upgrades require worker rebuilds.
- Client-side PDF/XLSX generation duplicates server capability and increases bundle size.
- No lockfile auditing, Dependabot/Renovate, or SCA process was found.

---

## 19. Business Benefits

### 19.1 By stakeholder

| Stakeholder | Benefit | Module(s) |
|---|---|---|
| Employee | One place for attendance, leave, payslip visibility, learning, chat and reports | Attendance, Leave, Learning, Chat, Reports |
| Manager | Team approvals, progress visibility, appraisals, meeting control | Regularization, Leave, Tickets, Appraisals, Meetings |
| HR | Onboarding/offboarding workflows, org data, shifts, holidays, recruitment sync | Onboarding, Offboarding, Users, Shifts, Holidays, Candidates |
| Admin | Full operational control, accounts ledger, audit visibility | All administrative modules |
| Finance (Admin) | Invoice, payment and expense ledger alongside project data | Invoices, Payments, Expenses, Projects |
| Leadership | Presence and effort data, training completion, meeting attendance | Attendance, Tracking, Courses, Meetings, Reports |

### 19.2 Operational value

1. **Attendance integrity.** Selfie + GPS + accuracy gating + server validation is materially stronger than a click-to-punch system.
2. **Fewer manual corrections.** Regularization formalises fixes and keeps an approval trail.
3. **Single system of record.** Projects, clients, teams, tickets and reports share one identity model, avoiding duplicate entry.
4. **No third-party licence for chat or meetings.** Socket.IO + mediasoup replace paid conferencing for internal use.
5. **Training with proof.** Course progress and verifiable certificates support compliance and onboarding.
6. **Location accountability.** Geo-fenced alerts give field operations evidence without constant manual check-ins.
7. **Low operational cost.** Brevo, Cloudinary and Mongo Atlas free/low tiers can run a small company cheaply.

### 19.3 Value that is currently unrealised

- Payroll cannot be run, so salary processing still happens elsewhere.
- Onboarding and offboarding backends are not exposed to users, so their business value is not delivered.
- Audit coverage is too thin to support real compliance claims.
- Learning authoring requires direct API calls, limiting HR self-service.

---

## 20. Implementation Status

### 20.1 Module status

| # | Module | Status | Gap |
|---|---|---|---|
| 1 | Authentication | Full | Non-revocable refresh, activation bug |
| 2 | Users | Full | Audit coverage, invite activation |
| 3 | Departments | Full | — |
| 4 | Shifts | Full | Frontend guard blocks HR |
| 5 | Attendance | Full | Client-only liveness; fabricated auto-close hours |
| 6 | Regularization | Full | — |
| 7 | Breaks | Full | No shift-rule enforcement |
| 8 | Leaves | Full | HR cannot approve; late balance check |
| 9 | Holidays | Full | — |
| 10 | Saturdays | Full | Duplicate routes |
| 11 | Reports | Full | — |
| 12 | Tracking | Full | Consent not enforced everywhere |
| 13 | Geo-fencing | Full | — |
| 14 | Projects | Full | — |
| 15 | Clients | Full | — |
| 16 | Teams | Partial | No update, no detail route |
| 17 | Tickets | Full | No status field; comments only as sub-feature |
| 18 | Todos | Full | — |
| 19 | Recruitment | Full | One-way sync, no scheduling |
| 20 | Onboarding | Backend only | Static/mock UI, dead table component |
| 21 | Offboarding | Backend only | No route or navigation |
| 22 | Appraisals | Full | Frontend guard blocks HR/Manager |
| 23 | Learning | Full (with caveats) | Hardcoded signatory; no video protection |
| 24 | Quizzes | Full | No pass mark/timer/attempts |
| 25 | Chat | Full | 1:1 only; sidebar role filtering |
| 26 | Meetings | Full | No recording pipeline |
| 27 | Notifications | Full | `type` enum omits emitted values |
| 28 | Blogs/Categories | Full | Duplicate routes |
| 29 | Events | Full | — |
| 30 | Links | Full | — |
| 31 | Invoices | Full | No PDF/tax/reconciliation |
| 32 | Payments | Full | No gateway |
| 33 | Expenses | Full | No employee self-submission |
| 34 | Payroll | Read-only view | No backend module |
| 35 | Audit | Partial | Middleware not mounted; no frontend page |
| 36 | Uploads/Shell | Full | Dashboard mock unused |

### 20.2 Totals

| Category | Count | Modules |
|---|---|---|
| Fully implemented | 24 | 1, 2, 3, 4, 6, 9, 10, 11, 13, 14, 15, 17, 18, 19, 22, 24, 25, 28, 29, 30, 31, 32, 33, 36 |
| Implemented with documented caveats | 7 | 5, 7, 8, 12, 23, 26, 27 |
| Partially implemented | 2 | 16, 35 |
| Backend only (no usable UI) | 2 | 20, 21 |
| Read-only view | 1 | 34 |
| **Total** | **36** | |

### 20.3 Test coverage

| Area | Test files | Runner configured |
|---|---|---|
| Backend sockets | `tests/socket-integration.test.js` | No `test` script |
| Backend tracking | `tests/tracking-integration.test.js` | No `test` script |
| Frontend E2E | `tests/browser-e2e.test.js` | No runner |

There is no unit-test suite, no coverage reporting, and no CI test gate.

---

## 21. Known Issues and Technical Debt

### 21.1 Defects with functional impact

| ID | Issue | Severity | Impact | Location | Suggested fix |
|---|---|---|---|---|---|
| D1 | Activation token fields not in `User` schema | High | Invitation links cannot work; users must be given passwords manually | `controllers/userController.js`, `models/User.js` | Add `activationToken`, `activationTokenExpires` (select:false) and an activation endpoint |
| D2 | Notification `type` enum missing emitted values | High | Notification inserts can fail validation, silently losing alerts | `models/Notification.js`, controllers | Replace enum with a validated string or extend the enum centrally |
| D3 | Functional onboarding table is orphaned | Medium | Working list/delete UI is unreachable | `components/onboarding/OnboardingTable.tsx` | Import it from the onboarding page |
| D4 | Onboarding page is static mock data | High | HR cannot use the onboarding backend | `pages/onboarding/OnboardingPage.tsx` | Wire to `/onboarding` |
| D5 | Offboarding has no UI | High | Exit workflow unusable by HR | `main.tsx`, sidebar | Add list/detail/routes |
| D6 | Payroll is a read-only salary column | High | No payroll processing | `pages/common/PayrollPage.tsx`, `components/common/PayrollTable.tsx` | Build payroll module |
| D7 | Duplicate page implementations (`common/` vs domain folders) | Low | Confusing routing and inconsistent behaviour | `pages/common/LeavePage.tsx` vs `pages/leave/LeavePage.tsx` (also Reports, Holidays) | Consolidate to one implementation |
| D8 | Leave approval excludes HR | Medium | HR cannot approve leave | `routes/leaves.js` | Add `HR` to the authorized array |
| D9 | Leave balance checked only on approval | Medium | Requests accepted then fail late | `controllers/leaveController.js` | Validate at request time |
| D10 | Auto-close fabricates `07:00` hours | Medium | Wrong working hours in payroll/report inputs | `server.js` cron | Compute from punch-in or leave blank with a flag |
| D11 | Certificate signatory hardcoded | Low | Certificates misattribute the signer | `controllers/courseController.js` | Store signatory config in DB/env |
| D12 | Duplicate route declarations | Low | Ambiguous matching, maintenance confusion | `main.tsx` | Remove duplicates |
| D13 | Dashboard mock component unused | Low | Dead code and bundle weight | `pages/dashboard/Dashboard.tsx` | Delete or adopt |
| D14 | `@reduxjs/toolkit` alias without dependency | Low | Build failure if imported | `vite.config.ts` | Remove alias or add dependency |
| D15 | Mixed axios and raw `fetch` (171 sites) with inconsistent base URLs; `/api/uploads` appended to a base that already includes `/api` | Medium | Avatar/resume links can 404 in deployed builds; fallback bases behave differently when `VITE_API_URL` is unset | Multiple components, e.g. `CandidateTable.tsx`, `OnboardingTable.tsx`, `AppraisalTable.tsx` | Standardise on `utils/api.ts` and derive file URLs from one helper |
| D16 | Sidebar exact-role filtering | Medium | Roles lose access to features they are allowed to use | `RightSidebar.tsx` | Use hierarchy-aware checks |
| D17 | `requiredRole="Admin"` on HR-allowed pages | Medium | HR blocked from shifts, learning, performance | `main.tsx` | Correct minimum roles |
| D18 | Audit middleware never mounted | Medium | Most mutations untracked | `services/auditService.js` | Mount globally on mutating methods |
| D19 | Webhook verification optional | Medium | Forged events when secret unset | `routes/webhooks.js` | Fail closed |

### 21.2 Security and compliance debt

| ID | Issue | Severity |
|---|---|---|
| S1 | Real secrets committed in `.env` and `.env.production` | Critical |
| S2 | Refresh tokens stateless, non-revocable, no rotation, same signing secret as access tokens | High |
| S3 | Deleted users can refresh tokens | High |
| S4 | Tokens in `localStorage` (XSS → takeover) | High |
| S5 | No HttpOnly cookies despite documentation claiming so | Medium |
| S6 | `/api/uploads` static serving exposes uploaded files | Medium |
| S7 | Location consent not enforced on all ingestion paths | Medium |
| S8 | Client-only liveness detection for attendance selfies | Medium |
| S9 | Password change/reset does not invalidate existing access or refresh tokens | Medium |
| S10 | No account lockout/step-up auth for SuperAdmin | Low |
| S11 | No CSP beyond helmet defaults | Low |
| S12 | No dependency scanning or secret scanning | Medium |

### 21.3 Architecture and quality debt

| ID | Issue | Impact |
|---|---|---|
| A1 | 2,400-line `server.js` owning HTTP, sockets, cron, SFU wiring | Hard to test and review |
| A2 | No service/domain layer between controllers and models | Business rules duplicated |
| A3 | No request schema validation | Inconsistent 500s and dirty data |
| A4 | In-memory rate limiting | Breaks under multi-instance |
| A5 | In-memory tracking buffers | Data loss on crash; single-instance only |
| A6 | Dual attendance stores (`Attendance` + `PunchTime`) | Consistency bugs |
| A7 | No migrations | Silent data loss on schema change |
| A8 | No structured logging or tracing | Slow incident diagnosis |
| A9 | No test runner or CI | Regressions reach production |
| A10 | Documentation drift (`DEPLOYMENT_GUIDE.md`) | Misleading operations |
| A11 | No pagination on several list endpoints | Memory/latency risk at scale |
| A12 | Heavy `populate()` chains | N+1-style query cost |
| A13 | Duplicated score storage (`QuizSubmission` and `QuizScore`) | Divergence |
| A14 | No soft-delete policy outside users | Irreversible deletes |
| A15 | Frontend bundle includes xlsx/jspdf/CKEditor everywhere | Slow first load |

### 21.4 Documentation drift observed

| Claim in existing docs | Reality |
|---|---|
| "Node.js 18/20" | `engines` requires 22–24 |
| "HttpOnly cookies" | `localStorage` bearer tokens |
| "Redis for sessions/queues" | No Redis dependency |
| Implied CI/CD | No pipeline files |
| Implied complete payroll | Read-only view |
| Implied working onboarding UI | Static mock |

---

## 22. Future Enhancements Roadmap

Complexity scale: **S** ≤ 1 week · **M** 2–4 weeks · **L** 1–3 months · **XL** 3+ months.
Priority: **P0** security/correctness · **P1** missing core function · **P2** quality/scale · **P3** differentiation.

### Phase 0 — Stabilise (0–3 weeks)

| # | Feature | Frontend change | Backend change | DB change | Complexity | Priority |
|---|---|---|---|---|---|---|
| 0.1 | Secret hygiene | None | Move config to env/secret store; rotate keys | None | S | P0 |
| 0.2 | Refresh-token revocation | Send refresh token, handle forced re-login | Persist hashed refresh tokens with device + expiry; check `DeletedEmployee`; add logout-all | New `Session` collection or fields on `User` | M | P0 |
| 0.3 | Token invalidation | Forced re-login handling | Token version / `tokenValidAfter` checked by `authenticate`; bump on password change/reset and deactivation | Field on `User` | M | P0 |
| 0.4 | Notification type enum | None | Single shared constant, validation at creation | Update `Notification.type` | S | P0 |
| 0.5 | Activation flow | Activation screen | Persist token, add `POST /auth/activate` | Add token fields | S | P0 |
| 0.6 | Fix role gates | Correct `requiredRole` values and sidebar filters | None | None | S | P1 |
| 0.7 | Standardise API base URLs | Replace raw `fetch` fallbacks with the axios instance | None | None | S | P1 |
| 0.8 | Remove duplicate routes/dead code | Delete duplicates and mock dashboard | None | None | S | P2 |
| 0.9 | Mount audit middleware | None | Mount on mutating routes; broaden `logAudit` | None | M | P1 |
| 0.10 | Brevo webhook fail-closed | None | Require secret | None | S | P0 |

### Phase 1 — Complete the lifecycle (1–3 months)

| # | Feature | Frontend | Backend | DB | Complexity | Priority |
|---|---|---|---|---|---|---|
| 1.1 | Onboarding UI | Replace mock with list/detail/task board wired to `/onboarding` | Add progress recalculation hooks and document upload endpoints | Add document metadata if missing | M | P1 |
| 1.2 | Offboarding UI | List/detail/task views + routes + nav | Link completion to user deactivation | None | M | P1 |
| 1.3 | Payroll v1 | Payroll runs, payslip preview, export | Salary structure, run generation, deductions, approval, payslip PDF | `SalaryStructure`, `PayrollRun`, `Payslip`, `Deduction` | XL | P1 |
| 1.4 | Learning authoring hardening | Reordering, bulk upload, richer editor | Server-side validation of module/video payloads | None | M | P2 |
| 1.5 | Leave balances at request | Show available balance in the form | Validate before insert; expose balance endpoint | Optional ledger `LeaveLedger` | S | P1 |
| 1.6 | HR leave approval | Unchanged UI | Add `HR` to approvers | None | S | P1 |
| 1.7 | Teams edit | Edit form | `PUT /teams/:id`, `GET /teams/:id` | None | S | P2 |
| 1.8 | Employee expense claims | Self-service form + receipt upload | Employee-scoped create/read; approval flow | Add `employee`, `receipts[]` to `Expense` | M | P2 |

### Phase 2 — Trust, insight and quality (3–6 months)

| # | Feature | Frontend | Backend | DB | Complexity | Priority |
|---|---|---|---|---|---|---|
| 2.1 | Analytics dashboard | Live widgets, filters, drilldowns | Aggregation endpoints for attendance, leave, projects, learning | Optional materialised summaries | L | P2 |
| 2.2 | Payroll v2 (statutory) | Tax/PF/ESI screens, payslip portal | Statutory rule engine, arrears, reimbursements | `StatutoryRule`, `PayrollAdjustment` | XL | P2 |
| 2.3 | Shift-aware attendance | Shift context on punch screen | Compare punches to shift windows; late/early flags | Add `lateMinutes`, `overtimeMinutes` to `Attendance` | M | P1 |
| 2.4 | Accurate auto-close | Show auto-closed badge | Compute missing punch-out from shift end or mark `incomplete` | Reprocess flag on `Attendance` | S | P1 |
| 2.5 | Notification preferences | Per-category toggles | Preference-aware dispatch | `NotificationPreference` | M | P2 |
| 2.6 | Comment threads v2 | Mentions, resolve, edit | `@mention` parsing, edit history | `CommentEdit` or array | M | P2 |
| 2.7 | Standalone reports/export centre | Unified export UI | Server-side XLSX/CSV generation | None | M | P2 |
| 2.8 | Test suite and CI | Component tests | API integration tests, coverage gate | Test fixtures | L | P0/P2 |
| 2.9 | Structured logging + tracing | None | Pino + request ids; Sentry/OTel | None | M | P2 |
| 2.10 | Schema validation layer | Shared types generated | Zod schemas per route | None | L | P2 |

### Phase 3 — Platform and scale (6–12 months)

| # | Feature | Frontend | Backend | DB | Complexity | Priority |
|---|---|---|---|---|---|---|
| 3.1 | SSO / OIDC | Provider buttons, callback route | OIDC verification, account linking | `IdentityProvider` link on `User` | L | P2 |
| 3.2 | PWA / mobile packaging | Offline attendance queue, install prompt | Idempotent punch endpoint | Client-side queue | M | P2 |
| 3.3 | Horizontal scaling | None | Socket.IO Redis adapter, externalised cron, shared rate-limit store, mediasoup workers per node | Redis | L | P2 |
| 3.4 | Biometric/device attendance | Device enrolment UI | Device registry, signed punch tokens | `Device`, `PunchToken` | L | P3 |
| 3.5 | Meeting recording | Player + consent banner | Recording pipeline, storage lifecycle | `Recording` | XL | P3 |
| 3.6 | Workflow engine | Configurable approval builder | Generic state machine for leave/expense/onboarding | `Workflow`, `WorkflowStep` | XL | P3 |
| 3.7 | Multi-entity support | Entity switcher | Tenant scoping middleware everywhere | `tenantId` on all collections | XL | P3 |
| 3.8 | AI assistance (policy Q&A, JD drafting) | Assistant panel | Retrieval over internal docs | Vector index | XL | P3 |

### 22.1 Recommended sequencing

1. **Phase 0 first.** Every week of delay keeps committed secrets and non-revocable tokens in production.
2. **Then payroll and the lifecycle UIs.** These are the largest gaps between what the system promises and what it delivers.
3. **Then analytics and validation.** Insight without correct data is misleading; fix data quality before dashboards.
4. **Scale last.** The current single-instance design is adequate for a mid-sized company; optimise when load justifies it.

---

## 23. Scalability and Performance

### 23.1 Current characteristics

| Dimension | Current design | Practical limit |
|---|---|---|
| HTTP | Single Node process, no clustering | Vertical scaling only |
| Realtime | In-process Socket.IO, no adapter | One instance; sticky sessions required otherwise |
| Media | mediasoup workers on the same host | CPU and UDP-port bound |
| Rate limiting | In-memory per process | Inconsistent across instances |
| Tracking buffers | In-memory, periodic flush | Crash loses buffer window |
| Cron | In-process `node-cron` | Duplicate runs if multiple instances |
| Database | Indexed core queries, some unpaginated lists | Query cost grows with history |
| Sessions | Stateless JWT | No shared session store needed, which helps |
| File storage | Cloudinary (offloaded) | Good |
| Email | Brevo (offloaded) | Good |

### 23.2 Known hot spots

1. **Location ingestion.** Up to 60 fixes/minute/user with buffered writes and fence checks. This is the heaviest write path and the first to degrade.
2. **Attendance history.** Filters plus search plus pagination over a large collection; needs compound indexes on `(employee, date)` and `(date)`.
3. **Chat messages.** Conversation queries need `(sender, receiver, createdAt)` and `(receiver, readAt)` indexes.
4. **Directory listing.** `/users` with populate chains is called by many screens and is a frequent repeat query; caching would help.
5. **Meeting attendance export.** In-request CSV generation for large meetings can block the event loop.
6. **Dashboard aggregation.** Client-side chart computation from large payloads; server-side aggregation is preferable.

### 23.3 Recommended scaling path

```mermaid
flowchart LR
    A["Single Node<br/>current"] --> B["Add indexes<br/>+ pagination<br/>+ caching"]
    B --> C["Split media workers<br/>+ Redis adapter"]
    C --> D["Stateless API replicas<br/>behind load balancer"]
    D --> E["Read replicas<br/>+ background workers"]
    E --> F["Event-driven services<br/>+ analytics store"]
```

Concrete steps:

1. Add compound indexes and enforce pagination defaults on every list endpoint.
2. Move rate limiting and presence to Redis; add the Socket.IO Redis adapter.
3. Externalise cron (a single scheduled job runner) and tracking flushes (queue or worker).
4. Serve media from a dedicated mediasoup host with its own announced IP and port range.
5. Introduce a background worker for email, push, PDF and export generation.
6. Add caching for directory, departments, holidays and geo-fences with short TTLs.
7. Add observability before scaling: request latency, queue depth, socket counts, SFU CPU.

### 23.4 Capacity estimate

For a company of roughly 200–500 employees, a single 4 vCPU / 8 GB host with Mongo Atlas M10-class storage is likely sufficient for HTTP and sockets, provided location writes are indexed and paginated. Video meetings are the limiting factor: each active SFU consumer costs CPU, so concurrent large meetings should run on a separate media host.

---

## 24. Glossary

| Term | Meaning in this system |
|---|---|
| **HRMS** | Human Resource Management System |
| **RBAC** | Role-based access control using the five-level hierarchy |
| **Punch in / out** | Start/end of a work session with selfie and GPS proof |
| **Workday session** | One `Attendance` record per employee per calendar day |
| **Regularization** | Formal correction request for a wrong or missing punch |
| **Geo-fence** | Circular geographic boundary producing enter/exit alerts |
| **Consent** | Employee permission for location tracking, recorded via `/location/consent` |
| **Tracking session** | A period of location capture, sourced from login or attendance |
| **JWT** | JSON Web Token used for stateless authentication |
| **Access / refresh token** | Short-lived request token / longer-lived token used to mint access tokens |
| **Soft delete** | Moving a user to `DeletedEmployee` before hard deletion |
| **Slug** | URL-safe unique identifier for a blog post |
| **SFU** | Selective Forwarding Unit (mediasoup) that routes media between participants |
| **ICE / STUN / TURN** | NAT traversal mechanisms for WebRTC |
| **VAPID** | Voluntary Application Server Identification keys for Web Push |
| **HMAC** | Hash-based message authentication used for webhook signatures |
| **Handlebars** | Templating engine for transactional email |
| **Populate** | Mongoose operation that resolves referenced documents |
| **Transaction fallback** | Non-transactional write path used when Mongo has no replica set |
| **Auto punch-out** | Midnight cron closure of sessions left open |
| **Mediasoup worker** | Native process handling WebRTC media |
| **MediaPipe** | Browser vision library used for face-centering before capture |
| **Exact-array authorization** | Role list matched literally, without hierarchy |
| **Hierarchy authorization** | String role matched by level, permitting higher roles |
| **PWA** | Progressive Web App (proposed, not implemented) |

---

## 25. Appendix: Verification Notes

### 25.1 Counts verified against source

| Item | Count | Verification source |
|---|---|---|
| Backend route files | 39 | `akash-hrms-backend/routes/*.js` |
| `router.<method>` declarations | 275 | Regex scan of all route files |
| Controllers | 39 | `controllers/*.js` |
| Mongoose models / collections | 54 | `models/*.js` (53 files; `Shift.js` exports two models) |
| Mounted API prefixes | 40 | `server.js` (39 routers + health) |
| Frontend route declarations | 65 | `src/main.tsx` |
| Frontend page modules | 55 | `src/pages/**` |
| Frontend components | 180 TSX components (187 files with helpers) | `src/components/**` |
| Socket handler registrations | 59 | `server.js` (56 `socket.on` + 3 namespace `connection` handlers) |
| Email templates | 18 | `templates/**/*.html` |
| Documented modules | 36 | This document, §10 |
| Mermaid diagrams | 14 | §5, §8, §11, §12, §23 |
| Test files | 3 | 2 backend, 1 frontend |

### 25.2 How this document was produced

1. Inventoried every file in both repositories, excluding `node_modules` and build output.
2. Read package manifests, build config and environment **variable names**.
3. Read `server.js` end to end for mounts, middleware order, sockets, cron and shutdown.
4. Enumerated all route declarations mechanically and cross-checked counts per file.
5. Read controllers and services for business rules, validations, notifications and side effects.
6. Read all models for fields, enums, references and indexes.
7. Read the frontend router, layout, sidebars, guards, API client and representative pages per module.
8. Compared frontend calls against backend routes to find mismatches and dead code.
9. Recorded every discrepancy rather than smoothing it over.

### 25.3 Items deliberately not asserted

- Exact library version numbers where the manifest uses ranges that may have drifted.
- Secret values, keys and connection strings.
- Business policies not encoded in software (for example actual leave entitlement rules).
- Performance figures; no benchmarks were run.
- Anything described as "future" or "recommended" is clearly separated from current behaviour.

### 25.4 Maintenance guidance

- Update §9, §10 and §13 whenever a route or module is added.
- Re-run the route regex and model count after refactors; the numbers in §25.1 are the baseline.
- When the activation, notification-enum and refresh-token issues are fixed, move them from §21 to a changelog section.
- Keep `DEPLOYMENT_GUIDE.md` aligned with §17 or retire it in favour of this document.

### 25.5 Document control

| Field | Value |
|---|---|
| Version | 1.0 |
| Basis commit | Working tree as provided in `HRMSReactNode` |
| Scope | Frontend + backend implementation, documentation only |
| Source changes made | None |
| Classification | Internal technical documentation |


