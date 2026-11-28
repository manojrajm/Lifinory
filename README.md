<p align="center">
  <img src="./Logooo.png" alt="LiFNORY Sovereign Vault Logo" width="136" />
</p>

<h1 align="center">LiFNORY</h1>

<p align="center">
  <strong>"Your Life. Securely in One Place."</strong><br/>
  <sub>Enterprise-Grade Personal Life Vault, Automated Expiry Governance, Privacy-Safe Trusted Circle &amp; Time-Locked Emergency Handover Platform</sub>
</p>

<p align="center">
  <a href="#complete-tech-stack"><img src="https://img.shields.io/badge/Java-21%20LTS-007396?style=for-the-badge&logo=openjdk&logoColor=white" alt="Java 21" /></a>
  <a href="#complete-tech-stack"><img src="https://img.shields.io/badge/Spring%20Boot-4.2.0-6DB33F?style=for-the-badge&logo=springboot&logoColor=white" alt="Spring Boot 4.2.0" /></a>
  <a href="#complete-tech-stack"><img src="https://img.shields.io/badge/React%20Native-0.88.1-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React Native 0.88.1" /></a>
  <a href="#complete-tech-stack"><img src="https://img.shields.io/badge/Expo%20SDK-58-000020?style=for-the-badge&logo=expo&logoColor=white" alt="Expo SDK 58" /></a>
  <a href="#database-schema-evolution-flyway-v1v8"><img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL 16" /></a>
</p>

<p align="center">
  <a href="#aws-cloud-architecture--deployment"><img src="https://img.shields.io/badge/AWS-EC2%20%7C%20RDS%20%7C%20S3%20%7C%20IAM-FF9900?style=for-the-badge&logo=amazonaws&logoColor=white" alt="AWS Cloud" /></a>
  <a href="#docker-images--container-engineering"><img src="https://img.shields.io/badge/Docker-Multi--Stage%20Alpine-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" /></a>
  <a href="#cicd-automation--expo-eas-delivery"><img src="https://img.shields.io/badge/GitHub%20Actions-CI%2FCD%20%2B%20GHCR-2088FF?style=for-the-badge&logo=githubactions&logoColor=white" alt="GitHub Actions CI/CD" /></a>
  <a href="#aws-cloud-architecture--deployment"><img src="https://img.shields.io/badge/Nginx%20%2B%20Certbot-HTTPS%20TLS-009639?style=for-the-badge&logo=nginx&logoColor=white" alt="Nginx TLS" /></a>
</p>

---

**LiFNORY** is a cloud-native, privacy-first personal life management and sovereign vault platform. It eliminates life-record fragmentation (scattered PDFs, paper folders, expired IDs, and inaccessible family documents during emergencies) by combining a **Java 21 / Spring Boot 4.2 modular monolith**, **AWS production infrastructure (EC2 + RDS + S3 + IAM + Nginx TLS)**, **automated GitHub Actions -> GHCR CI/CD**, and a **cross-platform Expo React Native mobile app** compiled via **Expo EAS**.

---

## Table of Contents

1. [Executive Engineering Highlights](#executive-engineering-highlights)
2. [Cloud Production & System Architecture](#cloud-production--system-architecture)
3. [Complete Tech Stack](#complete-tech-stack)
4. [Docker Images & Container Engineering](#docker-images--container-engineering)
5. [AWS Cloud Infrastructure & Hardening](#aws-cloud-infrastructure--hardening)
6. [CI/CD Automation & Expo EAS Delivery](#cicd-automation--expo-eas-delivery)
7. [Core Implemented Capabilities](#core-implemented-capabilities)
8. [Monorepo Structure](#monorepo-structure)
9. [Database Schema Evolution (Flyway V1–V8)](#database-schema-evolution-flyway-v1v8)
10. [REST API & Public Share Reference](#rest-api--public-share-reference)
11. [Local Development & Cloud Runbooks](#local-development--cloud-runbooks)
12. [Verification, Testing & Security Posture](#verification-testing--security-posture)
13. [Delivery Roadmap](#delivery-roadmap)

---

## Executive Engineering Highlights

| Engineering Pillar | Production Implementation |
| :--- | :--- |
| **Zero-Proxy Binary Streaming** | Documents and profile avatars never pass through EC2 memory/bandwidth; the API signs short-lived (`900s`) AWS Signature V4 pre-signed `PUT`/`GET` URLs directly against private S3 (`ap-southeast-2`) or local MinIO. |
| **Memory-Engineered Runtime (`600m`)** | Multi-stage Docker build ships a lean `eclipse-temurin:21-jre-alpine` non-root container tuned with `-Xms160m -Xmx420m -XX:+UseSerialGC` and a `2 GB` swapfile so `t3.micro` (`1 GB RAM`) runs smoothly with zero OOM kills. |
| **Zero-Local-Build CI/CD** | Heavy Maven compilation runs exclusively on GitHub Actions `ubuntu-latest` (`7 GB RAM`) runners; EC2 pulls immutable SHA-tagged / `latest` runtime images from `ghcr.io` over SSH. |
| **Defense-in-Depth Networking** | Spring Boot binds strictly to `127.0.0.1:8085` behind Nginx (`80`/`443` Let's Encrypt TLS); RDS PostgreSQL 16 accepts `:5432` traffic solely from the EC2 security group with `sslmode=require`; S3 blocks all public access. |
| **Strict Domain & Schema Discipline** | 5 clean domain modules (`identity`, `vault`, `circle`, `sharing`, `shared`) backed by Hibernate `ddl-auto: validate` and 8 versioned Flyway migrations (`V1`–`V8`). |
| **Privacy-First Cryptography** | TOTP MFA secrets are encrypted at rest with **AES-256-GCM**; device contacts are normalized and hashed **on-device with SHA-256** before matching against registered LiFNORY users. |

---

## Cloud Production & System Architecture

### 1. AWS Production Topology & CI/CD Delivery Flow

```mermaid
flowchart TB
    Dev["Developer Workstation\nPush to main / eas build"] --> GH["GitHub Actions CI/CD\n1. Backend JUnit Tests\n2. Mobile tsc --noEmit\n3. Multi-Stage Docker Build"]
    Dev -->|"Expo EAS Cloud Build"| EAS["Expo EAS CLI\neas build -p android --profile preview\nEmbeds EXPO_PUBLIC_API_URL"]

    GH -->|"Push :latest & :sha"| GHCR["GitHub Container Registry\nghcr.io/manojrajm/lifnory-api"]
    EAS -.->|"Generates & Downloads .apk"| Mobile

    Mobile["Android Mobile Client\n(com.lifnory.app .apk)"] -->|"1. HTTPS REST + Bearer JWT"| DNS["DuckDNS + Let's Encrypt TLS\nlifnory-mr.duckdns.org"]
    ShareBrowser["External Browser\n(/share/{token})"] -->|"1. HTTPS Share Viewer"| DNS

    subgraph AWS["AWS Cloud (ap-southeast-2) — Production Stack"]
        subgraph EC2["EC2 t3.micro (Ubuntu + UFW 22/80/443 + 2 GB Swap + Elastic IP)"]
            Nginx["Nginx Reverse Proxy\n:80 -> :443 TLS Termination\nX-Forwarded-* • 25M Body"]
            API["Docker Container: lifnory-api\n127.0.0.1:8085 • Non-Root JRE 21\nmem_limit: 600m • SerialGC"]
            Nginx -->|"Loopback HTTP Proxy"| API
        end

        RDS[("AWS RDS PostgreSQL 16\ndb.t4g.micro (Private SG :5432)\nFlyway V1–V8 • sslmode=require")]
        S3[("AWS S3 Private Bucket\nSSE-S3 • Block Public Access ON\nCORS • Least-Privilege IAM User")]
    end

    DNS --> Nginx
    GH -->|"4. SSH: docker compose pull & up -d"| EC2
    GHCR -->|"Pull Runtime Image"| EC2
    API -->|"JPA + HikariCP (TLS)"| RDS
    API -->|"AWS SDK v2 (Head/Delete/Presign)"| S3
    API -->|"SMTP :587 STARTTLS"| Mail["Transactional SMTP (Gmail TLS)"]
    Mobile <-->|"2. Direct SigV4 Pre-Signed HTTPS PUT/GET"| S3
```

### 2. Modular Monolith Domain Architecture

```mermaid
flowchart LR
    Mobile["Expo React Native App\n(apps/mobile)"] -->|REST + JWT| API["Spring Boot 4.2.0 API\n(:8085)"]
    Mobile -->|Pre-Signed PUT/GET| Storage["MinIO (Dev) / AWS S3 (Prod)"]

    subgraph Domains["com.lifnory Modular Monolith"]
        Identity["identity\nAuth, Multi-Session, TOTP 2FA,\nRecovery Keys, Profile & Audit Log"]
        Vault["vault\n8 Categories, Document Versions,\nReminders & Expiry Renewals"]
        Sharing["sharing\nTime-Limited Share Links,\nPIN Auth, Single-View & HTML Viewer"]
        Circle["circle\nNominees, SHA-256 Contact Match,\nTime-Locked Handover FSM & Scheduler"]
        Shared["shared\nSecurityConfig, JJWT, AES-256-GCM,\nS3ObjectStorage & Storage Health"]
    end

    API --> Domains
    Domains --> PG[("PostgreSQL 16\nFlyway V1–V8")]
    Domains --> Storage
```

---

## Complete Tech Stack

### Backend, Security & Persistence
| Category | Technology | Exact Version / Details |
| :--- | :--- | :--- |
| **Language & Framework** | Java LTS + Spring Boot | Java `21`, Spring Boot `4.2.0` (`spring-boot-starter-parent`) |
| **Web, Validation & Actuator** | Spring WebMVC, Validation, Actuator | REST `/api/v1/*`, `/actuator/health` (liveness, readiness, non-blocking `storage` indicator) |
| **Authentication & JWT** | Spring Security + JJWT | `io.jsonwebtoken:jjwt` `0.12.6` (24-hour stateless Bearer tokens) |
| **Cryptography at Rest** | AES-256-GCM + BCrypt | `AesGcmCryptoService` for TOTP MFA secrets; hashed backup codes, recovery keys & share PINs |
| **Database & ORM** | PostgreSQL 16 + Spring Data JPA | Hibernate `ddl-auto: validate`, HikariCP connection pooling, `sslmode=require` on RDS |
| **Schema Migrations** | Flyway Core + PostgreSQL | Versioned SQL migrations `V1` through `V8` |
| **Object Storage SDK** | AWS SDK for Java v2 (`s3`) | `software.amazon.awssdk:s3` `2.29.35` (`S3Client` + cached `S3Presigner`, native regional & MinIO LAN modes) |
| **Transactional Email** | Spring Boot Mail | SMTP `:587` STARTTLS (Gmail App Password in prod; Mailpit in dev) |
| **Code Generation & Test** | Lombok, JUnit 5, Mockito | Unit & Spring context verification tests |

### Mobile Client (`apps/mobile`)
| Category | Technology | Exact Version / Details |
| :--- | :--- | :--- |
| **Framework & Language** | React Native + Expo SDK + TypeScript | React Native `0.88.1`, Expo `~58.0.26`, React `19.3.0`, TypeScript `~5.9.3` |
| **Navigation & Transitions** | Expo Router + Screen Transitions | `expo-router ~58.0.32`, `react-native-screen-transitions ^4.2.0`, `react-native-reanimated 4.7.1`, `react-native-gesture-handler ~3.3.0` |
| **Device Security & Crypto** | SecureStore + LocalAuth + Crypto | `expo-secure-store ~58.0.3`, `expo-local-authentication ~58.0.3`, `expo-crypto ~58.0.8` (on-device SHA-256) |
| **Capture, Files & Sharing** | FileSystem, Picker, Contacts, Sharing | `expo-file-system ~58.0.14` (`File.createUploadTask`), `expo-document-picker`, `expo-image-picker`, `expo-contacts ~58.0.11`, `expo-sharing` |
| **Notifications, Video & QR** | Notifications, Video, SVG, QRCode | `expo-notifications ~58.1.9` (custom white status-bar icon + channel), `expo-video ~58.0.14`, `react-native-svg 15.16.0`, `qrcode ^1.5.4` |
| **Mobile Cloud Delivery** | Expo EAS CLI | `eas.json` (`development`, `preview` `.apk`, `production` `.aab` with `EXPO_PUBLIC_API_URL`) |

---

## Docker Images & Container Engineering

LiFNORY uses **purpose-built container images** separated cleanly between production AWS runtime and local developer emulation:

### Production Container Image ([Dockerfile](file:///c:/Users/aravi/Downloads/Lifinory/services/api/Dockerfile) & [docker-compose.prod.yml](file:///c:/Users/aravi/Downloads/Lifinory/infrastructure/docker/docker-compose.prod.yml))
| Stage / Config | Image / Setting | Engineering Purpose |
| :--- | :--- | :--- |
| **Stage 1 — Builder** | `maven:3.9.9-eclipse-temurin-21-alpine` | Caches dependencies (`dependency:go-offline`) and builds the Spring Boot fat JAR on GitHub's 7 GB runner. |
| **Stage 2 — Runtime** | `eclipse-temurin:21-jre-alpine` | Minimal JRE-only runtime published as `ghcr.io/<owner>/lifnory-api:latest` & `:<git-sha>`. |
| **Container Security** | Dedicated user `lifnory` (`adduser -S`) | Never runs the JVM as `root` inside the container. |
| **Memory & GC Tuning** | `-Xms160m -Xmx420m -XX:+UseSerialGC` + `mem_limit: 600m` | Keeps JVM RSS well inside a 1 GB EC2 instance alongside Nginx and OS buffers. |
| **Network Isolation** | `127.0.0.1:8085:8085` | Exposes port `8085` strictly on EC2 loopback; all external traffic must enter via Nginx HTTPS (`443`). |
| **Healthcheck** | `wget -qO- http://127.0.0.1:8085/actuator/health` | Polls every `30s` (`start_period: 35s`, `3` retries) for automated recovery. |

### Local Development Containers ([docker-compose.yml](file:///c:/Users/aravi/Downloads/Lifinory/docker-compose.yml))
| Container | Docker Image | Port Mapping | Role |
| :--- | :--- | :--- | :--- |
| `lifnory-postgres` | `postgres:16-alpine` | `5435:5432` | Primary PostgreSQL 16 database with persistent volume `lifnory_postgres_data` & `init.sql` |
| `lifnory-minio` | `cgr.dev/chainguard/minio:latest` | `9000:9000`, `9001:9001` | Security-hardened Chainguard S3-compatible object storage + Web Console |
| `lifnory-redis` | `redis:7-alpine` | `6379:6379` | Distributed cache & rate-limit infrastructure store |
| `lifnory-mailpit` | `axllent/mailpit:v1.18` | `1025:1025`, `8025:8025` | Local SMTP capture & browser email inspection UI |

---

## AWS Cloud Infrastructure & Hardening

Provisioned and automated via [ec2-bootstrap.sh](file:///c:/Users/aravi/Downloads/Lifinory/infrastructure/aws/ec2-bootstrap.sh) and [lifnory.conf](file:///c:/Users/aravi/Downloads/Lifinory/infrastructure/docker/nginx/lifnory.conf):

* **Compute (`AWS EC2 t3.micro` + Elastic IP):**
  * Bootstrapped via `ec2-bootstrap.sh` with a **`2 GB` Linux swapfile**, **Docker CE + Compose plugin**, **UFW firewall** (`22`, `80`, `443` only — `:8085` closed externally), and locked-down `/opt/lifnory/.env.prod` (`chmod 600`).
* **Edge TLS & Reverse Proxy (`DuckDNS` + `Nginx` + `Certbot`):**
  * Custom domain `lifnory-mr.duckdns.org` routes through Nginx with **Let's Encrypt SSL/TLS auto-renewal** (`certbot --nginx`), forwarding `X-Forwarded-Proto`, `X-Forwarded-Host`, and `client_max_body_size 25M` to `127.0.0.1:8085`.
* **Managed Database (`AWS RDS PostgreSQL 16` — `db.t4g.micro`):**
  * Public access **disabled**; RDS Security Group allows `:5432` ingress **strictly from the EC2 Security Group**; API connects with `sslmode=require`.
* **Private Object Storage (`AWS S3` + Least-Privilege `IAM`):**
  * Bucket (`ap-southeast-2`) configured with **Block All Public Access = ON**, **SSE-S3 encryption**, and **CORS** (`GET`, `PUT`, `HEAD`, exposing `ETag`).
  * Scoped IAM user (`lifnory-api-s3`) limited exclusively to `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` on `<bucket>/*` and `s3:ListBucket` on `<bucket>`.
  * `S3ObjectStorageConfig` natively resolves standard regional `*.amazonaws.com` virtual-hosted endpoints without `endpointOverride` quirks while preserving LAN `endpointOverride` for local MinIO development.

---

## CI/CD Automation & Expo EAS Delivery

### 1. GitHub Actions 3-Stage Pipeline ([ci-cd.yml](file:///c:/Users/aravi/Downloads/Lifinory/.github/workflows/ci-cd.yml))
Triggered automatically on pushes and pull requests to `main`:
1. **`backend-ci` (`ubuntu-latest`, Temurin JDK 21):** Runs Maven unit & storage verification (`S3ObjectStorageTest,CircleServiceTest,EmailServiceTest,SharingServiceTest`).
2. **`mobile-ci` (`ubuntu-latest`, Node.js 20):** Runs `npm ci` + `npx tsc --noEmit` across the Expo TypeScript codebase.
3. **`build-and-deploy` (on push to `main` after both CI gates pass):**
   * Logs into `ghcr.io` with `GITHUB_TOKEN`, builds `services/api/Dockerfile`, and pushes `:latest` + `:${{ github.sha }}`.
   * Connects to EC2 over SSH using GitHub Secrets (`EC2_HOST`, `EC2_USER`, `EC2_SSH_KEY`), syncs `docker-compose.prod.yml`, executes `docker compose pull && docker compose up -d`, and prunes dangling images.

### 2. Expo EAS Mobile Build & Custom Brand Assets
* Configured in [eas.json](file:///c:/Users/aravi/Downloads/Lifinory/apps/mobile/eas.json) with `EXPO_PUBLIC_API_URL=https://lifnory-mr.duckdns.org/api/v1` for both `preview` (installable `.apk`) and `production` (`.aab`).
* Full custom icon suite generated from `Logooo.png` and wired into [app.json](file:///c:/Users/aravi/Downloads/Lifinory/apps/mobile/app.json):
  * Full-bleed iOS/general launcher icon (`app-icon.png`), Android adaptive `foregroundImage` + `backgroundImage` + Android 13+ `monochromeImage`, splash badge (`splash-icon.png`), web `favicon.png`, and Android Material all-white `expo-notifications` status-bar `icon` (`notification-icon.png`) + `largeIcon` (`notification-large-icon.png`).

---

## Core Implemented Capabilities

### 1. Identity, Account Recovery & Security Audit (`identity`)
* Account registration, JWT authentication, password verification/rotation, and email-backed forgot/reset password flows.
* **TOTP Two-Factor Authentication:** QR secret provisioning, `/login/verify-2fa`, enable/disable toggles, single-use backup code regeneration, and **AES-256-GCM** secret encryption at rest.
* **Recovery Keys & Multi-Session Governance:** Server-issued recovery key generation, active device session list, individual revocation, and "sign out all other devices".
* **Security Audit Activity Log (`V8`):** Categorized audit trail (`AUTH`, `VAULT`, `SHARE`, `CIRCLE`, `SECURITY`) queryable via `/api/v1/security/audit` and viewable in `security/audit.tsx`.

### 2. Sovereign 8-Category Document Vault (`vault`)
* Pre-seeded categories: `finance`, `health`, `insurance`, `legal`, `identity`, `property`, `digital`, and `travel`.
* **3-Step Direct-to-S3 Upload Pipeline:**
  1. `POST /api/v1/documents/upload-sessions` -> persists metadata (`PENDING`) & returns SigV4 pre-signed `PUT` URL + signed headers.
  2. Mobile client streams binary directly to AWS S3 / MinIO with live progress tracking and XML S3 error diagnostics.
  3. `POST /api/v1/documents/{documentId}/complete` -> verifies object via `HeadObject` and marks the document `ACTIVE`.
* Supports PDF/image capture (camera scan, gallery, document picker), hero-zoom card transitions (`HeroZoomContext`), pre-signed download preview, and profile avatar upload/confirmation.

### 3. Time-Limited Secure Document Sharing (`sharing`)
* Owners generate scoped share links (`POST /api/v1/shares`) with recipient label, configurable expiry hours, optional download toggle, **PIN protection** (hashed server-side), and **single-view (`max_views`)** enforcement.
* Includes QR code visualization (`QrCodeMatrix`), instant revocation (`POST /api/v1/shares/{shareId}/revoke`), and a **standalone responsive HTML web viewer** at `GET /share/{token}` backed by `GET /api/v1/public/shares/{token}` and `POST /api/v1/public/shares/{token}/unlock`.

### 4. Automated Reminders & Expiry Governance (`vault` / `reminders`)
* Unified feed (`GET /api/v1/reminders/feed`) combining custom user reminders and upcoming document expiries.
* Direct document expiry **Renew** (`POST /api/v1/reminders/documents/{documentId}/renew`) and **Snooze** workflows, synced into on-device local push alerts (`notificationService` on channel `lifnory-expiry-alerts`).

### 5. Trusted Circle & Time-Locked Emergency Handover (`circle`)
* **Privacy-Preserving Contact Matching:** Mobile computes on-device **SHA-256** hashes of normalized emails and 10-digit phone numbers before calling `POST /api/v1/circle/contacts/match`; raw address books never leave the device.
* **Scoped Nominee Grants:** Assign relationship, allowed vault category IDs, and challenge delay (`24h` / `48h` / `72h`) via email, phone (`nominee_phone_e164`), or matched account.
* **Emergency Handover State Machine:** Verified nominees request handover with a reason -> owner receives an instant alert email to **Approve & Unlock Now** or **Deny & Lock** -> `HandoverScheduler` (`@Scheduled(fixedDelay = 60_000)`) automatically releases uncontested expired countdowns with scoped read-only pre-signed document downloads.

---

## Monorepo Structure

```text
Lifinory/
├── .github/
│   └── workflows/
│       └── ci-cd.yml                          # GitHub Actions: JUnit CI, tsc CI, GHCR Docker push & EC2 SSH deploy
├── apps/
│   └── mobile/                                # React Native 0.88.1 + Expo SDK 58 + Expo Router
│       ├── app/
│       │   ├── (tabs)/                        # vault, reminders, upload, circle, profile
│       │   ├── category/[id].tsx              # Category-filtered document explorer
│       │   ├── circle/handover/[id].tsx       # Emergency handover countdown & released docs
│       │   ├── document/[id].tsx              # Document preview, sharing & lifecycle actions
│       │   ├── security/                      # recovery, two-factor, sessions, shares, audit
│       │   ├── login.tsx / register.tsx / forgot-password.tsx
│       │   └── upload-sheet.tsx               # Camera, gallery & document upload modal
│       ├── assets/                            # logooo.png + generated app/adaptive/splash/notification icons
│       ├── src/
│       │   ├── components/                    # CloudUploadTransition, ContactPickerModal, ShareSecurityModal, QrCodeMatrix
│       │   ├── context/                       # AuthContext, HeroZoomContext
│       │   └── services/                      # api.ts, biometricService.ts, notificationService.ts
│       ├── app.json                           # Expo config, Android permissions & expo-notifications plugin
│       └── eas.json                           # EAS Cloud Build profiles (development, preview .apk, production .aab)
├── services/
│   └── api/                                   # Java 21 + Spring Boot 4.2.0 Modular Monolith
│       ├── Dockerfile                         # Multi-stage Maven 3.9.9 -> Temurin 21 JRE Alpine (non-root, SerialGC)
│       ├── src/main/java/com/lifnory/
│       │   ├── identity/                      # Auth, Profile, Sessions, TOTP 2FA, Recovery, Audit Log, Mail
│       │   ├── vault/                         # Vault, Categories, Documents, Reminders & Renewals
│       │   ├── sharing/                       # Share Links, PIN Unlock & Public Web Viewer (/share/{token})
│       │   ├── circle/                        # Nominees, SHA-256 Contact Match, Handover FSM & Scheduler
│       │   └── shared/                        # SecurityConfig, JJWT, AES-256-GCM, S3ObjectStorage & Health
│       └── src/main/resources/
│           ├── application.yaml
│           └── db/migration/                  # Flyway SQL migrations (V1–V8)
├── infrastructure/
│   ├── aws/
│   │   └── ec2-bootstrap.sh                   # Automated EC2 Ubuntu setup (2 GB Swap, Docker, UFW, Nginx, Certbot)
│   ├── docker/
│   │   ├── docker-compose.prod.yml            # Production EC2 runtime stack (GHCR image + 600m cap + healthcheck)
│   │   ├── nginx/lifnory.conf                 # Nginx reverse proxy template for DuckDNS + Certbot HTTPS
│   │   └── postgres/init.sql                  # Local Postgres bootstrap script
│   ├── observability/
│   │   ├── prometheus/prometheus.yml          # Scrapes /actuator/prometheus every 15s
│   │   ├── grafana/                           # Auto-provisioned Prometheus datasource & overview dashboard
│   │   ├── alloy/config.alloy                 # Lightweight ~50 MB Grafana Cloud Free agent for EC2 t3.micro
│   │   └── docker-compose.observability.yml   # Local Prometheus (:9090) + Grafana (:3000) stack
│   ├── terraform/                             # AWS IaC (versions, security, s3_iam, rds, ec2, outputs)
│   │   ├── README.md                          # Safe terraform import guide with prevent_destroy guardrails
│   │   └── *.tf                               # EC2, RDS PostgreSQL 16, Private S3, IAM & Security Groups
│   └── k8s/                                   # Reserved future Kubernetes manifests
├── architecture.md
├── docker-compose.yml                         # Local Dev Stack: PostgreSQL 16, Chainguard MinIO, Redis 7, Mailpit
├── .env.example
└── README.md
```

---

## Database Schema Evolution (Flyway `V1`–`V8`)

| Migration | Script | Schema Scope |
| :--- | :--- | :--- |
| **V1** | `V1__init_auth_and_vault_schema.sql` | Core `users`, `user_sessions`, and sovereign `vaults` tables |
| **V2** | `V2__init_documents_and_categories_schema.sql` | Seeded `categories`, `documents` metadata, and immutable `document_versions` |
| **V3** | `V3__add_digital_and_travel_categories.sql` | Expands vault taxonomy to `8` categories (`digital`, `travel`) |
| **V4** | `V4__security_recovery_and_2fa.sql` | Encrypted TOTP secrets, MFA backup codes, recovery keys & reset tokens |
| **V5** | `V5__reminders_and_notifications.sql` | Custom `reminders`, recurrence/lead-days & document expiry tracking |
| **V6** | `V6__trusted_circle_and_emergency_handover.sql` | `trusted_nominees`, category access grants & `handover_requests` state |
| **V7** | `V7__circle_contact_phone_linking.sql` | Phone nominee linking (`nominee_phone_e164`), contact check constraint & lookup index |
| **V8** | `V8__secure_sharing_and_audit_log.sql` | `document_share_links` (PIN, max views, status) & `security_audit_logs` |

---

## REST API & Public Share Reference

Base API path: `/api/v1` (authenticated routes require `Authorization: Bearer <jwt>`).

<details>
<summary><strong>Click to expand complete endpoint catalog (Auth, Users/2FA/Audit, Vault/Documents, Sharing, Reminders, Circle)</strong></summary>

### Identity, Auth & Security Audit (`/api/v1/auth`, `/api/v1/users`, `/api/v1/security`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Register account and provision sovereign vault |
| `POST` | `/api/v1/auth/login` | Authenticate credentials (returns JWT or TOTP 2FA challenge) |
| `POST` | `/api/v1/auth/login/verify-2fa` | Complete login via TOTP code or single-use backup code |
| `POST` | `/api/v1/auth/forgot-password` / `reset-password` | Request and complete email password reset |
| `GET` / `PATCH` | `/api/v1/users/me` | Fetch or update profile (`storageUsedBytes`, `activeSessions`, avatar URL) |
| `POST` | `/api/v1/users/me/verify-password` / `change-password` | Step-up password verification & rotation |
| `POST` | `/api/v1/users/me/recovery-key/generate` | Generate or rotate vault recovery key |
| `POST` / `DELETE` | `/api/v1/users/me/avatar/upload-url`, `/confirm`, `/avatar` | Pre-signed S3 avatar upload, head verification & deletion |
| `GET` / `DELETE` | `/api/v1/users/me/sessions`, `/other`, `/{sessionId}` | Inspect and terminate active device sessions |
| `POST` | `/api/v1/users/me/2fa/setup`, `/enable`, `/disable`, `/backup-codes/regenerate` | Full TOTP MFA lifecycle management |
| `GET` | `/api/v1/security/audit` | Query categorized security audit logs (`?category=`) |

### Vault & Documents (`/api/v1/vault`, `/api/v1/documents`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/vault/categories` | List all 8 vault categories |
| `POST` | `/api/v1/documents/upload-sessions` | Create pending document & issue pre-signed S3 `PUT` URL |
| `POST` | `/api/v1/documents/{documentId}/complete` | Verify S3 object via `HeadObject` and mark `ACTIVE` |
| `GET` / `DELETE` | `/api/v1/documents`, `/{documentId}`, `/{documentId}/download-url` | List, inspect, stream via pre-signed `GET`, or delete documents |

### Secure Document Sharing (`/api/v1/shares`, `/share/{token}`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` / `GET` | `/api/v1/shares` | Create or list time-limited share links (PIN / single-view options) |
| `POST` | `/api/v1/shares/{shareId}/revoke` | Immediately revoke an active share link |
| `GET` | `/api/v1/public/shares/{token}` | Fetch public share link metadata |
| `POST` | `/api/v1/public/shares/{token}/unlock` | Validate optional PIN and issue pre-signed view/download URL |
| `GET` | `/share/{token}` | Standalone responsive HTML web viewer for shared documents |

### Reminders & Trusted Circle (`/api/v1/reminders`, `/api/v1/circle`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/reminders/feed`, `/reminders`, `/{id}` | Unified reminder + expiry feed and reminder CRUD |
| `POST` | `/api/v1/reminders/{id}/complete`, `/{id}/snooze`, `/documents/{docId}/snooze`, `/documents/{docId}/renew` | Complete reminders or renew/snooze document expiries |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/circle/overview`, `/contacts/match`, `/nominees`, `/{nomineeId}`, `/accept` | Trusted Circle roster, SHA-256 contact matching & nominee scopes |
| `POST` / `GET` | `/api/v1/circle/handovers/request`, `/{id}/approve`, `/{id}/reject`, `/{id}/documents`, `/{docId}/download-url` | Emergency handover countdown FSM & scoped document release |

</details>

---

## Local Development & Cloud Runbooks

### Option A — Local Development Stack
```bash
# 1. Start PostgreSQL 16, Chainguard MinIO, Redis 7 & Mailpit
cp .env.example .env
docker compose up -d

# 2. Run Spring Boot API (from services/api)
./mvnw spring-boot:run          # macOS / Linux
.\mvnw.cmd spring-boot:run      # Windows PowerShell

# 3. Verify API & Storage health
curl http://127.0.0.1:8085/actuator/health

# 4. Run Mobile Client (from apps/mobile)
npm install
npx expo start
```

### Option B — Production Cloud Deploy (`AWS EC2 + RDS + S3`) & Android `.apk` Build
```bash
# On EC2 Ubuntu (one-time host bootstrap + Let's Encrypt TLS)
sudo bash infrastructure/aws/ec2-bootstrap.sh lifnory-mr.duckdns.org
sudo certbot --nginx -d lifnory-mr.duckdns.org

# Push to main -> GitHub Actions automatically builds GHCR image & deploys to EC2
# Then build cloud-connected Android .apk (from apps/mobile):
npx eas-cli build --platform android --profile preview
```

### Option C — Local Grafana & Prometheus Observability (`:3000` / `:9090`)
```bash
# Start Prometheus + pre-provisioned Grafana alongside the local dev stack
docker compose -f docker-compose.yml -f infrastructure/observability/docker-compose.observability.yml up -d
# Open Grafana -> http://localhost:3000 (LiFNORY Sovereign Vault Overview dashboard)
```

### Option D — Terraform Safe Adoption (`infrastructure/terraform/`)
```bash
cd infrastructure/terraform
cp terraform.tfvars.example terraform.tfvars
terraform init
# Import existing live AWS resources (see infrastructure/terraform/README.md), then verify zero drift:
terraform plan
```

---

## Verification, Testing & Security Posture

* **Backend Verification (`services/api`):**
  ```bash
  .\mvnw.cmd -B test -Dtest=S3ObjectStorageTest,CircleServiceTest,EmailServiceTest,SharingServiceTest
  ```
* **Mobile Verification (`apps/mobile`):**
  ```bash
  npx tsc --noEmit
  ```
* **Security Guarantees:**
  * Server-side `UserPrincipal` authorization enforced across every document, reminder, share link, nominee grant, and handover action.
  * Hibernate `ddl-auto: validate` guarantees zero silent schema drift from Flyway `V1`–`V8`.
  * Pre-signed S3 URLs isolate private user files from both EC2 memory and public internet access; S3 error codes (`AccessDenied`, `SignatureDoesNotMatch`) are surfaced cleanly without exposing credentials.
  * `/actuator/prometheus` is permitted internally for scraping and explicitly blocked (`403`) at Nginx on public HTTPS ingress.

---

## Delivery Roadmap

* [x] **Phase 0:** Infrastructure Blueprint, Monorepo Architecture & Docker Compose Dev Stack (`postgres:16-alpine`, `chainguard/minio`, `redis:7-alpine`, `mailpit:v1.18`)
* [x] **Phase 1:** Flyway Relational Modeling (`V1`–`V8`) & Spring Security Identity Engine (JWT, Sessions, Recovery Keys, AES-256-GCM TOTP 2FA)
* [x] **Phase 2:** Direct-to-S3 Pre-Signed Upload Pipeline, Avatar Storage & 8-Category Document Vault
* [x] **Phase 3:** Cross-Platform Expo React Native Client (Camera/Document Scanner, Biometrics, Hero-Zoom Transitions & Custom Brand/Notification Icons)
* [x] **Phase 4:** Unified Reminders, Document Expiry Renewals & Local Push Alerts (`expo-notifications`)
* [x] **Phase 5:** Trusted Circle, On-Device SHA-256 Contact Matching, Time-Locked Emergency Handover FSM & PIN-Protected Public Share Links (`/share/{token}`)
* [x] **Phase 6:** Production AWS Cloud (`EC2 t3.micro` + `RDS PostgreSQL 16` + `S3` + `IAM` + `Nginx/Certbot TLS`), Multi-Stage GHCR Containerization, GitHub Actions CI/CD & Expo EAS `.apk` Pipeline
* [x] **Phase 7:** Terraform AWS IaC (`prevent_destroy` + `import` runbook) & Prometheus / Grafana / Grafana Alloy Observability Stack
