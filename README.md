<p align="center">
  <img src="./Logooo.png" alt="LiFNORY Logo" width="132" />
</p>

<h1 align="center">LiFNORY — Personal Life Management &amp; Sovereign Digital Vault</h1>

<p align="center">
  <strong>"Your Life. Securely in One Place."</strong>
</p>

<p align="center">
  <a href="#tech-stack"><img src="https://img.shields.io/badge/Java-21-007396?logo=openjdk&logoColor=white" alt="Java 21" /></a>
  <a href="#tech-stack"><img src="https://img.shields.io/badge/Spring%20Boot-4.2.0-6DB33F?logo=springboot&logoColor=white" alt="Spring Boot 4.2.0" /></a>
  <a href="#tech-stack"><img src="https://img.shields.io/badge/React%20Native-0.88.1-61DAFB?logo=react&logoColor=black" alt="React Native 0.88.1" /></a>
  <a href="#tech-stack"><img src="https://img.shields.io/badge/Expo%20SDK-58-000020?logo=expo&logoColor=white" alt="Expo SDK 58" /></a>
  <a href="#local-development--quickstart"><img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL 16" /></a>
  <a href="#local-development--quickstart"><img src="https://img.shields.io/badge/Object%20Storage-MinIO%20S3-C72E49" alt="MinIO S3" /></a>
</p>

LiFNORY is a privacy-first personal life management platform designed to organize critical life documents, track document renewals and personal reminders, secure account access with hardware-backed biometrics and TOTP 2FA, and enforce fail-safe, time-locked emergency handover protocols for trusted family nominees.

---

## Table of Contents

1. [Executive Summary & Architecture Principles](#executive-summary--architecture-principles)
2. [System Architecture](#system-architecture)
3. [Implemented Capabilities](#implemented-capabilities)
4. [Tech Stack](#tech-stack)
5. [Monorepo Structure](#monorepo-structure)
6. [Database Schema Evolution (Flyway)](#database-schema-evolution-flyway)
7. [REST API Reference](#rest-api-reference)
8. [Local Development & Quickstart](#local-development--quickstart)
9. [Verification & Testing](#verification--testing)
10. [Security Posture & Design Guarantees](#security-posture--design-guarantees)
11. [Delivery Roadmap](#delivery-roadmap)

---

## Executive Summary & Architecture Principles

LiFNORY addresses life-record fragmentation (paper folders, scattered email attachments, multiple cloud drives, and unreachable family records during emergencies) through a **modular monolith backend** paired with a **cross-platform Expo mobile client**:

* **Privacy by Design:** Collect and expose the minimum personal data required (including privacy-preserving SHA-256 contact matching).
* **Modular Monolith Boundaries:** Strong domain separation (`identity`, `vault`, `circle`, `shared`) inside a single deployable Spring Boot service (`com.lifnory`).
* **PostgreSQL as Source of Truth:** All transactional workflows and schema migrations (`V1`–`V7`) are strictly managed by Flyway with Hibernate `ddl-auto: validate`.
* **Private Binary Isolation:** Document binaries and profile avatars live outside the database in private S3-compatible object storage (MinIO locally, AWS S3 in cloud), accessed solely via short-lived pre-signed URLs.
* **No Implicit Trust:** Every vault document, renewal action, session, nominee relationship, and handover access request is authorized server-side.

---

## System Architecture

```mermaid
flowchart LR
    Mobile["Expo React Native Client\n(apps/mobile)"] -->|REST + JWT Bearer| API["Spring Boot API\n(services/api :8085)"]
    Mobile -->|Direct Pre-Signed PUT/GET| MinIO["MinIO / S3 Private Vault\n(:9000 / :9001)"]

    subgraph Modules["Modular Monolith Domains"]
        Identity["identity\nAuth, Sessions, TOTP MFA, Recovery"]
        Vault["vault\nCategories, Documents, Reminders"]
        Circle["circle\nNominees, Contact Match, Handover FSM"]
        Shared["shared\nJWT, AES-GCM, S3 Storage, Mail"]
    end

    API --> Modules
    Modules -->|Flyway + JPA| PG["PostgreSQL 16\n(:5435)"]
    Modules -->|Pre-Signed Signer & Head| MinIO
    Modules -->|SMTP| Mailpit["Mailpit\n(:1025 SMTP / :8025 Web UI)"]
    Redis["Redis 7\n(:6379)"] -.->|Cache & Rate Limiting Infra| API
```

---

## Implemented Capabilities

### 1. Identity, Account Recovery & Session Security (`identity`)
* **Authentication Flows:** Account registration, email/password login, forgot-password token issuance, and password reset via transactional email.
* **Two-Factor Authentication (TOTP MFA):** Authenticator setup (QR secret provisioning), OTP verification on login (`/login/verify-2fa`), MFA enable/disable, and regenerable single-use backup codes. TOTP secrets are encrypted at rest with AES-256-GCM (`AesGcmCryptoService`).
* **Recovery & Credentials:** Server-issued recovery keys (`/users/me/recovery-key/generate`), in-app password verification, and authenticated password rotation.
* **Multi-Session Management:** Track active device sessions (`/users/me/sessions`), terminate individual sessions, or revoke all other active sessions.
* **Profile & Avatar Pipeline:** Profile updates and direct-to-S3 pre-signed profile avatar upload, confirmation, and deletion.
* **Mobile Security Controls:** Local biometric authentication integration (`biometricService`) and explicit security gating for sensitive shares (`ShareSecurityModal`).

### 2. Sovereign Document Vault (`vault`)
* **Structured Vault Categories (`8` Categories):**
  * `finance` — Financial & Banking Records
  * `health` — Prescriptions, Lab Reports & Health Records
  * `insurance` — Policy Certificates & Coverage Terms
  * `legal` — Agreements, Deeds & Legal Filings
  * `identity` — Passports, IDs & Civil Records
  * `property` — Land Titles, RC Books & Ownership Papers
  * `digital` — Recovery Keys, Licenses & Digital Credentials
  * `travel` — Visas, Tickets & Travel Clearances
* **Direct-to-S3 Pre-Signed Upload Pipeline:**
  1. Client initiates upload session (`POST /api/v1/documents/upload-sessions`) and receives a pre-signed PUT URL.
  2. Binary uploads directly from the device to private MinIO/S3 storage without proxying file bytes through the API server.
  3. Client finalizes metadata (`POST /api/v1/documents/{documentId}/complete`) after server-side object verification.
* **Pre-Signed Document Retrieval & Management:** Short-lived pre-signed download URLs (900s default expiry), document metadata inspection, listing, and deletion.
* **Mobile UX (`apps/mobile`):** Expandable upload sheet (`upload-sheet.tsx`) supporting camera scan, gallery images, and document picker; hero-zoom card transitions (`HeroZoomContext`); QR code visualization (`QrCodeMatrix`); and category-scoped document browsing.

### 3. Automated Reminders & Expiry Renewal (`vault` / `reminders`)
* **Unified Reminder Feed:** Consolidated timeline feed (`GET /api/v1/reminders/feed`) combining user-created reminders and expiring vault documents.
* **Lifecycle Controls:** Create, edit, complete, snooze, and delete custom reminders.
* **Document Expiry Workflows:** Dedicated endpoints to snooze expiry alerts or renew document expiry dates directly (`POST /api/v1/reminders/documents/{documentId}/renew`).
* **Device Notifications:** Mobile notification scheduling via `notificationService`.

### 4. Trusted Circle & Time-Locked Emergency Handover (`circle`)
* **Phone Contacts Linking & Privacy-Safe Matching:**
  * Uses Expo SDK 58 `expo-contacts` (`Contact.getAllDetails`) and `expo-crypto` to normalize emails and 10-digit phone tails and hash them **on-device with SHA-256** before calling `POST /api/v1/circle/contacts/match`.
  * Highlights contacts already registered **On LiFNORY** without ever uploading the user's raw address book.
  * Supports linking nominees by email, phone number (`nominee_phone_e164`), or matched user ID, with automatic account linking when an invited phone/email contact signs up later, plus native OS share-sheet invites (`Share.share`) for unregistered contacts.
* **Scoped Nominee Permissions:** Owners assign relationship labels, permitted vault category scopes, and a configurable **Challenge Wait Window** (`24h` / `48h` / `72h`).
* **Emergency Handover State Machine (FSM):**
  * Verified nominees can initiate an emergency handover request (`POST /api/v1/circle/handovers/request`) with a mandatory reason.
  * The vault owner immediately receives an alert email and can either **Approve & Unlock Now** (`/approve`) or **Deny & Lock** (`/reject`) during the challenge window.
  * `HandoverScheduler` polls every `60s` (`@Scheduled(fixedDelay = 60_000)`) to automatically release uncontested countdown requests once `release_at` expires.
  * Released handovers grant scoped, read-only document listing and pre-signed download URLs strictly for permitted categories.

---

## Tech Stack

| Layer | Technology | Version / Notes |
| :--- | :--- | :--- |
| **Backend Runtime** | Java & Spring Boot | Java 21, Spring Boot 4.2.0 (Modular Monolith) |
| **Security & Auth** | Spring Security + JJWT + AES-GCM | `jjwt 0.12.6` (24h JWT), TOTP MFA encrypted via AES-256-GCM |
| **Persistence & Schema** | PostgreSQL 16 + Spring Data JPA + Flyway | `ddl-auto: validate`, HikariCP, Flyway `V1`–`V7` |
| **Object Storage** | AWS SDK v2 S3 Client (`software.amazon.awssdk:s3`) | `2.29.35` paired with MinIO (path-style access, 900s pre-signed URLs) |
| **Transactional Mail** | Spring Boot Mail + Mailpit | Local SMTP `:1025` / Web Inspector `:8025` |
| **Mobile Client** | React Native + Expo Router | React Native `0.88.1`, Expo `~58.0.26`, React `19.3.0`, TypeScript `~5.9.3` |
| **Native Capabilities** | Expo Modules | `expo-contacts` (`58.0.11`), `expo-crypto`, `expo-secure-store`, `expo-local-authentication`, `expo-notifications`, `expo-document-picker`, `expo-image-picker`, `expo-sharing`, `expo-video` |
| **UI & Animation** | Reanimated + Gesture Handler | `react-native-reanimated 4.7.1`, `react-native-gesture-handler`, `react-native-screen-transitions`, `react-native-svg`, `qrcode` |

---

## Monorepo Structure

```text
Lifinory/
├── apps/
│   └── mobile/                         # React Native + Expo Router client
│       ├── app/
│       │   ├── (tabs)/                 # vault, reminders, upload, circle, profile
│       │   ├── category/[id].tsx       # Category-filtered vault explorer
│       │   ├── circle/handover/[id].tsx# Emergency handover status & document viewer
│       │   ├── document/[id].tsx       # Document detail, preview & sharing
│       │   ├── security/               # recovery.tsx, sessions.tsx, two-factor.tsx
│       │   ├── login.tsx / register.tsx / forgot-password.tsx
│       │   └── upload-sheet.tsx        # Quick-upload sheet modal
│       └── src/
│           ├── components/             # ContactPickerModal, ShareSecurityModal, QrCodeMatrix, etc.
│           ├── context/                # AuthContext, HeroZoomContext
│           └── services/               # api.ts, biometricService.ts, notificationService.ts
├── services/
│   └── api/                            # Spring Boot Modular Monolith
│       ├── src/main/java/com/lifnory/
│       │   ├── identity/               # Auth, User, Session, MFA, Recovery, Mail
│       │   ├── vault/                  # Vault, Categories, Documents, Reminders
│       │   ├── circle/                 # TrustedNominee, Contact Match, Handover FSM & Scheduler
│       │   └── shared/                 # SecurityConfig, JWT, AES-GCM, TOTP, S3 Storage
│       └── src/main/resources/
│           ├── application.yaml
│           └── db/migration/           # Flyway SQL migrations (V1–V7)
├── infrastructure/
│   ├── docker/postgres/init.sql        # Local Postgres initialization
│   ├── k8s/                            # Planned Kubernetes manifests
│   ├── observability/                  # Planned Prometheus / Grafana / Loki configs
│   └── terraform/                      # Planned Cloud IaC
├── docs/                               # Specs & notes
├── architecture.md                     # Core system architecture baseline
├── docker-compose.yml                  # PostgreSQL, MinIO, Redis, Mailpit
├── .env.example                        # Environment configuration template
└── README.md
```

---

## Database Schema Evolution (Flyway)

| Migration | File | Summary |
| :--- | :--- | :--- |
| **V1** | `V1__init_auth_and_vault_schema.sql` | Core users, authentication sessions, and sovereign vault baseline tables |
| **V2** | `V2__init_documents_and_categories_schema.sql` | Vault categories, document metadata, and immutable document upload versions |
| **V3** | `V3__add_digital_and_travel_categories.sql` | Adds Digital Credentials and Travel & Visas vault categories (`8` total) |
| **V4** | `V4__security_recovery_and_2fa.sql` | Encrypted TOTP secrets, MFA backup codes, password reset & recovery key support |
| **V5** | `V5__reminders_and_notifications.sql` | Custom vault reminders and document expiry reminder/renewal tracking |
| **V6** | `V6__trusted_circle_and_emergency_handover.sql` | Trusted nominees, scoped category grants, and time-locked emergency handover state |
| **V7** | `V7__circle_contact_phone_linking.sql` | Nullable `nominee_email`, `nominee_phone_e164`, check constraint `chk_nominee_contact_present`, and phone lookup index `ix_trusted_nominees_phone` |

---

## REST API Reference

Base path: `/api/v1` (authenticated endpoints require `Authorization: Bearer <jwt>`).

### Identity & Auth (`/api/v1/auth`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Register account and create user vault |
| `POST` | `/api/v1/auth/login` | Authenticate credentials (returns JWT or MFA challenge) |
| `POST` | `/api/v1/auth/login/verify-2fa` | Complete login using TOTP code or backup code |
| `POST` | `/api/v1/auth/forgot-password` | Request password reset email |
| `POST` | `/api/v1/auth/reset-password` | Reset password with token |

### User Profile, Recovery & Sessions (`/api/v1/users`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` / `PATCH` | `/api/v1/users/me` | Fetch or update authenticated user profile |
| `POST` | `/api/v1/users/me/verify-password` | Re-verify current password for sensitive operations |
| `POST` | `/api/v1/users/me/change-password` | Change account password |
| `POST` | `/api/v1/users/me/recovery-key/generate` | Generate/rotate recovery key |
| `POST` | `/api/v1/users/me/avatar/upload-url` | Request pre-signed PUT URL for avatar |
| `POST` | `/api/v1/users/me/avatar/confirm` | Confirm avatar upload |
| `DELETE` | `/api/v1/users/me/avatar` | Remove user avatar |
| `GET` | `/api/v1/users/me/sessions` | List active sessions |
| `DELETE` | `/api/v1/users/me/sessions/other` | Revoke all other sessions |
| `DELETE` | `/api/v1/users/me/sessions/{sessionId}` | Revoke specific session |

### Multi-Factor Authentication (`/api/v1/users/me/2fa`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/v1/users/me/2fa/setup` | Generate TOTP provisioning secret |
| `POST` | `/api/v1/users/me/2fa/enable` | Verify OTP and enable 2FA (returns backup codes) |
| `POST` | `/api/v1/users/me/2fa/disable` | Disable 2FA |
| `POST` | `/api/v1/users/me/2fa/backup-codes/regenerate` | Regenerate single-use backup codes |

### Vault & Documents (`/api/v1/vault`, `/api/v1/documents`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/vault/categories` | List all seeded vault categories |
| `POST` | `/api/v1/documents/upload-sessions` | Create document record + pre-signed S3 upload URL |
| `POST` | `/api/v1/documents/{documentId}/complete` | Verify S3 upload completion and activate document |
| `GET` | `/api/v1/documents` | List documents (supports category filtering) |
| `GET` | `/api/v1/documents/{documentId}` | Fetch document metadata |
| `GET` | `/api/v1/documents/{documentId}/download-url` | Generate pre-signed read URL |
| `DELETE` | `/api/v1/documents/{documentId}` | Delete document |

### Reminders (`/api/v1/reminders`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/reminders/feed` | Get unified reminder & document expiry feed |
| `POST` | `/api/v1/reminders` | Create custom reminder |
| `PATCH` | `/api/v1/reminders/{reminderId}` | Update reminder |
| `POST` | `/api/v1/reminders/{reminderId}/complete` | Mark reminder completed |
| `POST` | `/api/v1/reminders/{reminderId}/snooze` | Snooze reminder |
| `DELETE` | `/api/v1/reminders/{reminderId}` | Delete reminder |
| `POST` | `/api/v1/reminders/documents/{documentId}/snooze` | Snooze document expiry alert |
| `POST` | `/api/v1/reminders/documents/{documentId}/renew` | Renew document expiry date |

### Trusted Circle & Emergency Handover (`/api/v1/circle`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/circle/overview` | Fetch "My Nominees", "My Nominations", and active handovers |
| `POST` | `/api/v1/circle/contacts/match` | Match SHA-256 hashed contact emails/phones against registered users |
| `POST` | `/api/v1/circle/nominees` | Add nominee by registered user ID, email, or phone |
| `PATCH` | `/api/v1/circle/nominees/{nomineeId}` | Update nominee permissions or challenge delay |
| `DELETE` | `/api/v1/circle/nominees/{nomineeId}` | Revoke/remove nominee |
| `POST` | `/api/v1/circle/nominations/{nomineeId}/accept` | Accept nomination as recipient |
| `POST` | `/api/v1/circle/handovers/request` | Initiate time-locked emergency handover request |
| `POST` | `/api/v1/circle/handovers/{handoverId}/approve` | Vault owner approves & unlocks handover immediately |
| `POST` | `/api/v1/circle/handovers/{handoverId}/reject` | Vault owner denies & locks handover request |
| `GET` | `/api/v1/circle/handovers/{handoverId}/documents` | List released documents in permitted categories |
| `GET` | `/api/v1/circle/handovers/{handoverId}/documents/{documentId}/download-url` | Fetch pre-signed download URL for released handover document |

---

## Local Development & Quickstart

### Prerequisites
* **Java 21+** (`java -version`)
* **Node.js 20+** (`node -v`) and npm
* **Docker & Docker Compose**

### 1. Start Core Infrastructure
Copy the environment template and launch PostgreSQL, MinIO, Redis, and Mailpit:

```bash
cp .env.example .env
docker compose up -d
```

#### Local Service Port Map
| Service | Endpoint / Port | Purpose |
| :--- | :--- | :--- |
| **Spring Boot API** | `http://localhost:8085` (or `SERVER_PORT` in `.env`) | Core REST API & `/actuator/health` |
| **PostgreSQL 16** | `localhost:5435` (`docker-compose.yml` default `DB_PORT`) | Primary database |
| **MinIO S3 API** | `http://localhost:9000` | Private S3 object storage (`lifnory-vault-private`) |
| **MinIO Console** | `http://localhost:9001` | Object storage web console |
| **Redis 7** | `localhost:6379` | Cache & rate-limiting store |
| **Mailpit SMTP / UI** | `localhost:1025` / `http://localhost:8025` | Intercepted transactional emails & HTML preview |

> **Configuration note:** Never commit `.env` with production or personal secrets. Adjust `SERVER_PORT`, `DB_*`, `OBJECT_STORAGE_*`, `JWT_SECRET`, and `TOTP_ENCRYPTION_KEY` via `.env` or runtime environment variables so the Spring Boot API and Docker Compose share matching credentials and ports.

### 2. Run the Spring Boot API
From `services/api`:

```bash
# Linux / macOS
./mvnw spring-boot:run

# Windows PowerShell
.\mvnw.cmd spring-boot:run
```

Verify health once started:

```bash
curl http://127.0.0.1:8085/actuator/health
# Expected: {"groups":["liveness","readiness"],"status":"UP"}
```

### 3. Run the Mobile Client (`apps/mobile`)
From `apps/mobile`:

```bash
npm install
npx expo start
```

* Mobile API connectivity resolves automatically via `Constants.expoConfig?.hostUri` in `apps/mobile/src/services/api.ts` (connecting physical devices on the same LAN to `<metro-host-ip>:8085/api/v1`, or `http://localhost:8085/api/v1` on web).
* Rebuild your Android dev client / APK whenever native plugin permissions change (such as `expo-contacts` `READ_CONTACTS` in `app.json`).

---

## Verification & Testing

### Backend Unit & Context Tests
From `services/api`:

```bash
# Run all Maven tests
.\mvnw.cmd -B test

# Run Trusted Circle & Contact Linking unit tests
.\mvnw.cmd -B test -Dtest=CircleServiceTest
```

### Mobile Typecheck & Bundle Verification
From `apps/mobile`:

```bash
# TypeScript static verification
npx tsc --noEmit

# Production Android JS bundle export check
npx expo export -p android --no-minify
```

---

## Security Posture & Design Guarantees

* **Server-Side Authorization Everywhere:** Ownership of documents, reminders, sessions, nominees, and emergency handovers is validated on every request via `UserPrincipal`.
* **No Silent Schema Mutation:** Hibernate runs in `validate` mode; all schema changes require explicit versioned Flyway scripts.
* **Encrypted Secrets at Rest:** User TOTP secrets are encrypted with AES-256-GCM before persistence; backup codes and recovery credentials are stored hashed.
* **Privacy-Preserving Contact Matching:** Mobile devices compute SHA-256 hashes of normalized contact emails and 10-digit phone tails before querying `/api/v1/circle/contacts/match`; raw address book entries never leave the device.
* **Honest Security Boundaries:** Vault files currently rely on server-authorized private S3 pre-signed URLs and TLS in transit; full client-side zero-knowledge envelope encryption is reserved for a later milestone rather than overclaimed prematurely.

---

## Delivery Roadmap

* [x] **Phase 0:** Infrastructure Blueprint, Monorepo Setup & Docker Compose Stack (PostgreSQL 16, MinIO, Redis, Mailpit)
* [x] **Phase 1:** Flyway Relational Modeling (`V1`–`V7`) & Spring Security Identity Engine (JWT, Sessions, Password Recovery, AES-GCM Encrypted TOTP MFA)
* [x] **Phase 2:** Direct-to-S3 Pre-Signed Upload Engine & 8-Category Document Vault
* [x] **Phase 3:** Cross-Platform Mobile Client (Expo Router, Camera/File Scanner, Biometrics, Hero-Zoom Transitions & Share Security)
* [x] **Phase 4:** Scheduled Expiry Reminders, Document Renewal & Transactional Email Dispatch
* [x] **Phase 5:** Trusted Circle, SHA-256 Phone Contact Linking & Time-Locked Emergency Handover FSM (`HandoverScheduler`)
* [ ] **Phase 6:** Production Terraform IaC, Kubernetes / Helm Manifests & Prometheus/Grafana/Loki Observability
