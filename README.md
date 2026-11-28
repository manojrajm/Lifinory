<p align="center">
  <img src="./Logooo.png" alt="LiFNORY Sovereign Vault Logo" width="136" />
</p>

<h1 align="center">LiFNORY</h1>

<p align="center">
  <strong>"Your Life. Securely in One Place."</strong><br/>
  <sub>Enterprise Sovereign Life Vault • Automated Expiry Governance • Privacy-Safe Trusted Circle • Time-Locked Emergency Handover</sub>
</p>

<p align="center">
  <a href="https://github.com/manojrajm/Lifinory/releases/latest">
    <img src="https://img.shields.io/badge/Download%20Android%20APK-v1.0.0%20(~112%20MB)-3DDC84?style=for-the-badge&logo=android&logoColor=white" alt="Download Android APK" />
  </a>
  <a href="https://github.com/manojrajm/Lifinory/releases">
    <img src="https://img.shields.io/github/v/release/manojrajm/Lifinory?style=for-the-badge&label=GitHub%20Release&color=0E4DA4" alt="GitHub Release" />
  </a>
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-F59E0B?style=for-the-badge" alt="MIT License" /></a>
  <a href="#complete-tech-stack"><img src="https://img.shields.io/badge/Java-21%20LTS-007396?style=for-the-badge&logo=openjdk&logoColor=white" alt="Java 21" /></a>
  <a href="#complete-tech-stack"><img src="https://img.shields.io/badge/Spring%20Boot-4.2.0-6DB33F?style=for-the-badge&logo=springboot&logoColor=white" alt="Spring Boot 4.2.0" /></a>
  <a href="#complete-tech-stack"><img src="https://img.shields.io/badge/React%20Native-0.88.1-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React Native 0.88.1" /></a>
  <a href="#complete-tech-stack"><img src="https://img.shields.io/badge/Expo%20SDK-58-000020?style=for-the-badge&logo=expo&logoColor=white" alt="Expo SDK 58" /></a>
</p>

<p align="center">
  <a href="#aws-cloud-infrastructure--terraform-iac"><img src="https://img.shields.io/badge/AWS-EC2%20%7C%20RDS%20%7C%20S3%20%7C%20IAM-FF9900?style=for-the-badge&logo=amazonaws&logoColor=white" alt="AWS Cloud" /></a>
  <a href="#aws-cloud-infrastructure--terraform-iac"><img src="https://img.shields.io/badge/Terraform-IaC%20Ready-844FBA?style=for-the-badge&logo=terraform&logoColor=white" alt="Terraform IaC" /></a>
  <a href="#observability--monitoring-prometheus--grafana"><img src="https://img.shields.io/badge/Grafana%20%2B%20Prometheus-Observability-F46800?style=for-the-badge&logo=grafana&logoColor=white" alt="Grafana and Prometheus" /></a>
  <a href="#docker-images--container-engineering"><img src="https://img.shields.io/badge/Docker-Multi--Stage%20Alpine-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" /></a>
  <a href="#cicd-automation--expo-eas-delivery"><img src="https://img.shields.io/badge/GitHub%20Actions-CI%2FCD%20%2B%20GHCR-2088FF?style=for-the-badge&logo=githubactions&logoColor=white" alt="GitHub Actions CI/CD" /></a>
</p>

---

## Platform KPI Snapshot

<table>
  <tr>
    <td width="33%" valign="top">
      <strong>Backend Modular Monolith</strong><br/>
      <h3><code>5</code> Domains • <code>128</code> Java Files</h3>
      <sub><code>identity</code>, <code>vault</code>, <code>sharing</code>, <code>circle</code>, <code>shared</code> on Java 21 + Spring Boot 4.2.0</sub>
    </td>
    <td width="33%" valign="top">
      <strong>Mobile Client Footprint</strong><br/>
      <h3><code>21</code> Screens • Expo SDK <code>58</code></h3>
      <sub>React Native 0.88.1, TypeScript, Biometrics, Custom Brand &amp; Notification Icons</sub>
    </td>
    <td width="33%" valign="top">
      <strong>Schema &amp; Data Integrity</strong><br/>
      <h3><code>8</code> Flyway Migrations (<code>V1</code>–<code>V8</code>)</h3>
      <sub>PostgreSQL 16 (RDS) with strict Hibernate <code>ddl-auto: validate</code></sub>
    </td>
  </tr>
  <tr>
    <td width="33%" valign="top">
      <strong>Cloud Runtime Efficiency</strong><br/>
      <h3><code>600 MB</code> Cap • <code>-Xmx420m</code></h3>
      <sub><code>SerialGC</code> non-root JRE Alpine container on AWS EC2 <code>t3.micro</code> + <code>2 GB</code> Swap</sub>
    </td>
    <td width="33%" valign="top">
      <strong>Zero-Proxy Object Storage</strong><br/>
      <h3><code>900s</code> SigV4 Presigned S3</h3>
      <sub>Private AWS S3 (<code>ap-southeast-2</code>) + SSE-S3 + least-privilege IAM</sub>
    </td>
    <td width="33%" valign="top">
      <strong>Observability &amp; Quality Gates</strong><br/>
      <h3><code>9</code> Live Grafana Panels • <code>14/14</code> Tests</h3>
      <sub>Micrometer Prometheus metrics, <code>tsc --noEmit</code> CI &amp; Terraform <code>prevent_destroy</code></sub>
    </td>
  </tr>
</table>

---

**LiFNORY** is a cloud-native, privacy-first personal life management and sovereign vault platform. It eliminates life-record fragmentation (scattered PDFs, paper folders, expired IDs, and inaccessible family documents during emergencies) through a **Java 21 / Spring Boot 4.2 modular monolith**, **AWS production infrastructure (`EC2`, `RDS`, `S3`, `IAM`, `Nginx + Let's Encrypt TLS`)**, **Terraform IaC**, **Prometheus + Grafana observability**, **automated GitHub Actions -> GHCR CI/CD**, and an **Expo React Native Android client** built via **Expo EAS**.

---

## Table of Contents

1. [Executive Engineering Principles](#executive-engineering-principles)
2. [Cloud Production & System Architecture](#cloud-production--system-architecture)
3. [Complete Tech Stack](#complete-tech-stack)
4. [Docker Images & Container Engineering](#docker-images--container-engineering)
5. [AWS Cloud Infrastructure & Terraform IaC](#aws-cloud-infrastructure--terraform-iac)
6. [Observability & Monitoring (Prometheus + Grafana)](#observability--monitoring-prometheus--grafana)
7. [CI/CD Automation & Expo EAS Delivery](#cicd-automation--expo-eas-delivery)
8. [Core Implemented Capabilities](#core-implemented-capabilities)
9. [Monorepo Structure](#monorepo-structure)
10. [Database Schema Evolution (Flyway V1–V8)](#database-schema-evolution-flyway-v1v8)
11. [REST API & Public Share Reference](#rest-api--public-share-reference)
12. [Operations & Quickstart Runbooks](#operations--quickstart-runbooks)
13. [Verification & Security Posture](#verification--security-posture)
14. [Delivery Roadmap](#delivery-roadmap)
15. [License](#license)

---

## Executive Engineering Principles

| Engineering Pillar | Production Implementation |
| :--- | :--- |
| **Zero-Proxy Binary Streaming** | Vault documents and profile avatars never flow through EC2 memory/bandwidth; the API issues short-lived (`900s`) AWS Signature V4 pre-signed `PUT`/`GET` URLs directly against private S3 (`ap-southeast-2`) or local MinIO. |
| **Free-Tier Memory Engineering** | Multi-stage Docker builds a lean `eclipse-temurin:21-jre-alpine` non-root container tuned with `-Xms160m -Xmx420m -XX:+UseSerialGC`, `mem_limit: 600m`, and a `2 GB` Linux swapfile so `t3.micro` (`1 GB RAM`) stays stable under load. |
| **Zero-Local-Build CI/CD** | Heavy Maven builds run strictly on GitHub Actions `ubuntu-latest` (`7 GB RAM`) runners; EC2 pulls immutable `:<git-sha>` and `:latest` runtime images from `ghcr.io` over SSH. |
| **Defense-in-Depth Networking** | Spring Boot binds strictly to `127.0.0.1:8085` behind Nginx (`80`/`443` Let's Encrypt TLS); `/actuator/prometheus` is blocked (`403`) externally by Nginx; RDS accepts `:5432` traffic solely from the EC2 security group with `sslmode=require`. |
| **Safe Infrastructure as Code** | Terraform definitions (`infrastructure/terraform/`) include `lifecycle { prevent_destroy = true }` on S3, RDS, EC2, and Elastic IP plus an adoption `terraform import` runbook for live resources. |
| **Privacy-First Cryptography** | TOTP MFA secrets are encrypted at rest using **AES-256-GCM**; device contacts are normalized and hashed **on-device with SHA-256** before matching against registered LiFNORY accounts. |

---

## Cloud Production & System Architecture

### 1. AWS Production, CI/CD & Observability Topology

```mermaid
flowchart TB
    Dev["Developer Workstation\nPush to main / eas build"] --> GH["GitHub Actions CI/CD\n1. JUnit Tests (14/14)\n2. Mobile tsc --noEmit\n3. Multi-Stage Docker Build"]
    Dev -->|"Expo EAS Cloud Build"| EAS["Expo EAS CLI\neas build -p android --profile preview\nEmbeds EXPO_PUBLIC_API_URL"]

    GH -->|"Push :latest & :sha"| GHCR["GitHub Container Registry\nghcr.io/manojrajm/lifnory-api"]
    EAS -.->|"Generates & Downloads .apk"| Mobile

    Mobile["Android App (com.lifnory.app)\nExpo SDK 58 • RN 0.88.1"] -->|"1. HTTPS REST + Bearer JWT"| DNS["DuckDNS + Let's Encrypt TLS\nlifnory-mr.duckdns.org"]
    ShareBrowser["External Browser\n(/share/{token})"] -->|"1. HTTPS Share Viewer"| DNS

    subgraph AWS["AWS Cloud (ap-southeast-2 Sydney) — Terraform Managed"]
        subgraph EC2["EC2 t3.micro (Ubuntu + UFW 22/80/443 + 2 GB Swap + Elastic IP)"]
            Nginx["Nginx Reverse Proxy\n:80 -> :443 TLS • 25M Body\nBlocks public /actuator/prometheus"]
            API["Docker: lifnory-api\n127.0.0.1:8085 • Non-Root JRE 21\nmem_limit: 600m • SerialGC"]
            Alloy["Grafana Alloy (~50 MB)\nScrapes :8085/actuator/prometheus"]
            Nginx -->|"Loopback HTTP Proxy"| API
            Alloy -.->|"Internal Scrape"| API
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
    Alloy -.->|"Remote Write"| GrafanaCloud["Grafana Cloud / Local Grafana (:3000)"]
```

### 2. Modular Monolith Domain Architecture

```mermaid
flowchart LR
    Mobile["Expo React Native App\n(apps/mobile)"] -->|REST + JWT| API["Spring Boot 4.2.0 API\n(:8085)"]
    Mobile -->|Pre-Signed PUT/GET| Storage["MinIO (Dev) / AWS S3 (Prod)"]

    subgraph Domains["com.lifnory Modular Monolith (128 Java Files)"]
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
| Layer | Technology | Exact Version / Engineering Notes |
| :--- | :--- | :--- |
| **Runtime & Framework** | Java LTS + Spring Boot | Java `21`, Spring Boot `4.2.0` (`spring-boot-starter-parent`) |
| **Web, Validation & Health** | Spring WebMVC, Validation, Actuator | `/api/v1/*` REST, `/actuator/health` (liveness, readiness, non-blocking `storage` indicator) |
| **Metrics & Telemetry** | Micrometer + Prometheus Registry | `io.micrometer:micrometer-registry-prometheus` (`/actuator/prometheus`, HTTP histograms) |
| **Authentication & JWT** | Spring Security + JJWT | `io.jsonwebtoken:jjwt` `0.12.6` (24-hour stateless Bearer tokens) |
| **Cryptography at Rest** | AES-256-GCM + BCrypt | `AesGcmCryptoService` for TOTP MFA secrets; hashed backup codes, recovery keys & share PINs |
| **Database & ORM** | PostgreSQL 16 + Spring Data JPA | Hibernate `ddl-auto: validate`, HikariCP (`LifnoryHikariCP`), `sslmode=require` on RDS |
| **Schema Migrations** | Flyway Core + PostgreSQL | Versioned SQL migrations `V1` through `V8` |
| **Object Storage SDK** | AWS SDK for Java v2 (`s3`) | `software.amazon.awssdk:s3` `2.29.35` (`S3Client` + cached `S3Presigner`) |
| **Transactional Email** | Spring Boot Mail | SMTP `:587` STARTTLS (Gmail App Password in prod; Mailpit in dev) |
| **Testing & Tooling** | Lombok, JUnit 5, Mockito | Unit & storage integration tests (`14` passing assertions) |

### Mobile Client (`apps/mobile`)
| Layer | Technology | Exact Version / Engineering Notes |
| :--- | :--- | :--- |
| **Framework & Language** | React Native + Expo SDK + TypeScript | React Native `0.88.1`, Expo `~58.0.26`, React `19.3.0`, TypeScript `~5.9.3` |
| **Routing & Motion** | Expo Router + Reanimated | `expo-router ~58.0.32`, `react-native-reanimated 4.7.1`, `react-native-screen-transitions ^4.2.0`, `react-native-gesture-handler ~3.3.0` |
| **Device Security & Crypto** | SecureStore + LocalAuth + Crypto | `expo-secure-store ~58.0.3`, `expo-local-authentication ~58.0.3`, `expo-crypto ~58.0.8` (on-device SHA-256) |
| **Files, Media & Sharing** | FileSystem, Pickers, Contacts, Sharing | `expo-file-system ~58.0.14` (`File.createUploadTask` + XML S3 error parsing), `expo-document-picker`, `expo-image-picker`, `expo-contacts ~58.0.11`, `expo-sharing` |
| **Alerts, Video & QR** | Notifications, Video, SVG, QRCode | `expo-notifications ~58.1.9` (custom white Android tray icon & channel), `expo-video ~58.0.14`, `react-native-svg 15.16.0`, `qrcode ^1.5.4` |
| **Cloud App Packaging** | Expo EAS CLI | [eas.json](file:///c:/Users/aravi/Downloads/Lifinory/apps/mobile/eas.json) (`development`, `preview` `.apk`, `production` `.aab`) |

### Cloud, Infrastructure & Observability
| Layer | Technology | Exact Version / Role |
| :--- | :--- | :--- |
| **Cloud Platform** | AWS (`ap-southeast-2` Sydney) | EC2 `t3.micro`, RDS PostgreSQL 16 `db.t4g.micro`, S3 Private Bucket, IAM, Security Groups, Elastic IP |
| **Infrastructure as Code** | Terraform (`hashicorp/aws`) | Terraform `>= 1.6.0`, AWS provider `~> 5.0` with `prevent_destroy` & live `import` runbook |
| **Reverse Proxy & TLS** | Nginx + Certbot + DuckDNS | Let's Encrypt TLS termination, forwarded headers, external `/actuator/prometheus` `403` guard |
| **Monitoring & Dashboards** | Prometheus + Grafana + Grafana Alloy | `prom/prometheus:v2.55.1`, `grafana/grafana:11.3.1` (`9` provisioned panels), `grafana/alloy:v1.5.1` |
| **CI/CD & Registry** | GitHub Actions + GHCR | Automated JUnit/tsc CI gates, multi-stage Docker push to `ghcr.io`, SSH EC2 deploy |

---

## Docker Images & Container Engineering

### 1. Production Runtime Image ([Dockerfile](file:///c:/Users/aravi/Downloads/Lifinory/services/api/Dockerfile) & [docker-compose.prod.yml](file:///c:/Users/aravi/Downloads/Lifinory/infrastructure/docker/docker-compose.prod.yml))
| Component | Image / Setting | Engineering Purpose |
| :--- | :--- | :--- |
| **Builder Stage** | `maven:3.9.9-eclipse-temurin-21-alpine` | Pre-fetches Maven dependencies (`dependency:go-offline`) and builds the Spring Boot fat JAR on GitHub's 7 GB CI runner. |
| **Runtime Stage** | `eclipse-temurin:21-jre-alpine` | Ultra-slim JRE image pushed to `ghcr.io/<owner>/lifnory-api:latest` & `:<git-sha>`. |
| **Least-Privilege Runtime** | Non-root user `lifnory` (`adduser -S`) | Never executes the JVM as container `root`. |
| **Memory & GC Cap** | `-Xms160m -Xmx420m -XX:+UseSerialGC` + `mem_limit: 600m` | Guarantees headroom alongside Nginx on a `1 GB RAM` EC2 `t3.micro`. |
| **Network Binding** | `127.0.0.1:8085:8085` | Exposes HTTP strictly on EC2 loopback; all external ingress enters via Nginx HTTPS (`443`). |
| **Healthcheck** | `wget -qO- http://127.0.0.1:8085/actuator/health` | Polls every `30s` (`start_period: 35s`, `retries: 3`). |

### 2. Local Development Stack ([docker-compose.yml](file:///c:/Users/aravi/Downloads/Lifinory/docker-compose.yml))
| Container | Docker Image | Port Mapping | Role |
| :--- | :--- | :--- | :--- |
| `lifnory-postgres` | `postgres:16-alpine` | `5435:5432` | Primary PostgreSQL 16 database with `init.sql` & persistent volume |
| `lifnory-minio` | `cgr.dev/chainguard/minio:latest` | `9000:9000`, `9001:9001` | Security-hardened Chainguard S3-compatible object storage + Console |
| `lifnory-redis` | `redis:7-alpine` | `6379:6379` | Distributed cache & rate-limit infrastructure store |
| `lifnory-mailpit` | `axllent/mailpit:v1.18` | `1025:1025`, `8025:8025` | Local SMTP capture & web email inspector |

### 3. Observability Containers ([docker-compose.observability.yml](file:///c:/Users/aravi/Downloads/Lifinory/infrastructure/observability/docker-compose.observability.yml) & [docker-compose.alloy.yml](file:///c:/Users/aravi/Downloads/Lifinory/infrastructure/observability/docker-compose.alloy.yml))
| Container | Docker Image | Port / Cap | Role |
| :--- | :--- | :--- | :--- |
| `lifnory-prometheus` | `prom/prometheus:v2.55.1` | `9090:9090` | Scrapes `/actuator/prometheus` every `15s` with `7d` local TSDB retention |
| `lifnory-grafana` | `grafana/grafana:11.3.1` | `3000:3000` | Pre-provisioned Grafana UI with `LiFNORY Sovereign Vault Overview` dashboard |
| `lifnory-alloy` | `grafana/alloy:v1.5.1` | `network_mode: host`, `mem_limit: 96m` | Lightweight (~`50 MB` RAM) agent shipping EC2 metrics to Grafana Cloud Free |

---

## AWS Cloud Infrastructure & Terraform IaC

All AWS resources in `ap-southeast-2` (Sydney) are codiﬁed under [infrastructure/terraform/](file:///c:/Users/aravi/Downloads/Lifinory/infrastructure/terraform/README.md) with **`lifecycle { prevent_destroy = true }`** guards so live production assets cannot be deleted or replaced unintentionally:

* **Compute (`ec2.tf` + `ec2-bootstrap.sh`):** EC2 `t3.micro` + Elastic IP (`2 GB` swapfile, UFW `22`/`80`/`443` only, Docker CE + Compose plugin, `/opt/lifnory/.env.prod` at `chmod 600`).
* **Network Isolation (`security.tf`):** `lifnory-ec2-sg` restricts `:22` to operator CIDR and opens `:80`/`:443` (port `:8085` remains closed externally); `lifnory-rds-sg` opens `:5432` **strictly to `lifnory-ec2-sg`**.
* **Managed PostgreSQL (`rds.tf`):** AWS RDS PostgreSQL 16 (`db.t4g.micro`, `20 GB`, Single-AZ, `publicly_accessible = false`, encrypted storage, automated backups).
* **Private Object Storage & IAM (`s3_iam.tf`):** S3 bucket with **Block All Public Access = ON**, **SSE-S3 (`AES256`)**, and CORS (`GET`/`PUT`/`HEAD`); IAM user `lifnory-api-s3` scoped exclusively to `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject`, `s3:ListBucket`, and `s3:GetBucketLocation` on that single bucket.
* **Safe Adoption (`terraform import`):** [infrastructure/terraform/README.md](file:///c:/Users/aravi/Downloads/Lifinory/infrastructure/terraform/README.md) documents exact `terraform import` commands to bring existing live AWS resources into `terraform.tfstate` with zero downtime.

---

## Observability & Monitoring (Prometheus + Grafana)

1. **Metrics Exposure:** `lifnory-api` exposes `/actuator/prometheus` via Micrometer (`http_server_requests_seconds` histograms, JVM Heap/GC, `process_uptime_seconds`, and `hikaricp_connections_*`).
2. **Nginx Edge Protection:** External requests to `https://lifnory-mr.duckdns.org/actuator/prometheus` receive `403`, keeping telemetry strictly private to EC2 loopback / SSH tunnels / Grafana Alloy.
3. **Auto-Provisioned Dashboard (`lifnory-overview.json`):** `9` live panels tracking API Availability (`UP`/`DOWN`), Process Uptime, HTTP RPS, HTTP 5xx Error Rate, HikariCP Active DB Connections, JVM Heap Used vs `-Xmx420m`, Endpoint p95 Latency (ms), Traffic by HTTP Status, and DB Pool + GC Pause Rate.

---

## CI/CD Automation & Expo EAS Delivery

### 1. GitHub Actions 3-Stage Pipeline ([ci-cd.yml](file:///c:/Users/aravi/Downloads/Lifinory/.github/workflows/ci-cd.yml))
Triggered automatically on pushes and pull requests to `main`:
1. **`backend-ci` (`ubuntu-latest`, Temurin JDK 21):** Executes Maven unit & storage verification (`S3ObjectStorageTest,CircleServiceTest,EmailServiceTest,SharingServiceTest`).
2. **`mobile-ci` (`ubuntu-latest`, Node.js 20):** Executes `npm ci && npx tsc --noEmit`.
3. **`build-and-deploy` (on push to `main` after both gates pass):** Builds `services/api/Dockerfile`, pushes `:latest` & `:${{ github.sha }}` to `ghcr.io`, copies `docker-compose.prod.yml` to EC2 over SSH (`EC2_HOST`, `EC2_USER`, `EC2_SSH_KEY`), pulls the new image, restarts `lifnory-api`, and prunes old images.

### 2. Expo EAS Mobile Build & Custom Brand Assets
* [eas.json](file:///c:/Users/aravi/Downloads/Lifinory/apps/mobile/eas.json) points `preview` (`.apk`) and `production` (`.aab`) directly to `https://lifnory-mr.duckdns.org/api/v1`.
* Custom icon assets generated from `Logooo.png` and wired into [app.json](file:///c:/Users/aravi/Downloads/Lifinory/apps/mobile/app.json): `app-icon.png` (`1024x1024`), Android adaptive `foregroundImage` + `backgroundImage` + Android 13+ `monochromeImage`, `splash-icon.png`, `favicon.png`, and Android Material all-white `expo-notifications` tray icon (`notification-icon.png`, `96x96`) + `notification-large-icon.png`.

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
  2. Mobile streams binary directly to AWS S3 / MinIO with live progress tracking and XML S3 `<Code>` diagnostics.
  3. `POST /api/v1/documents/{documentId}/complete` -> verifies object via `HeadObject` and marks the document `ACTIVE`.
* Supports camera scan, gallery images, PDFs, hero-zoom card transitions (`HeroZoomContext`), pre-signed downloads, and profile avatar upload/confirmation.

### 3. Time-Limited Secure Document Sharing (`sharing`)
* Owners create scoped share links (`POST /api/v1/shares`) with recipient label, expiry hours, download toggle, **hashed PIN protection**, and **single-view (`max_views`)** enforcement.
* Includes QR code visualization (`QrCodeMatrix`), instant revocation (`POST /api/v1/shares/{shareId}/revoke`), and a **responsive HTML web viewer** at `GET /share/{token}`.

### 4. Automated Reminders & Expiry Governance (`vault` / `reminders`)
* Unified feed (`GET /api/v1/reminders/feed`) combining custom user reminders and upcoming document expiries, with direct **Renew** and **Snooze** workflows synced to local device push alerts (`notificationService`).

### 5. Trusted Circle & Time-Locked Emergency Handover (`circle`)
* **On-Device SHA-256 Contact Matching:** Normalizes and hashes contact emails/10-digit phones locally before querying `/api/v1/circle/contacts/match`; raw contacts never leave the device.
* **Scoped Nominee Grants & Handover FSM:** Assign relationship, allowed vault categories, and challenge window (`24h` / `48h` / `72h`); `HandoverScheduler` (`@Scheduled(fixedDelay = 60_000)`) automatically releases uncontested expired requests with scoped read-only pre-signed downloads.

---

## Monorepo Structure

```text
Lifinory/
├── .github/workflows/ci-cd.yml                # JUnit CI, tsc CI, GHCR Docker push & EC2 SSH deploy
├── apps/mobile/                               # React Native 0.88.1 + Expo SDK 58 + Expo Router (21 screens)
│   ├── app/                                   # (tabs), category/[id], circle/handover/[id], document/[id], security/*
│   ├── assets/                                # logooo.png + generated app/adaptive/splash/notification icons
│   ├── src/                                   # components/, context/, services/ (api.ts, biometrics, notifications)
│   ├── app.json                               # Expo config, Android permissions & expo-notifications plugin
│   └── eas.json                               # EAS Cloud Build profiles (development, preview .apk, production .aab)
├── services/api/                              # Java 21 + Spring Boot 4.2.0 Modular Monolith (128 Java files)
│   ├── Dockerfile                             # Multi-stage Maven 3.9.9 -> Temurin 21 JRE Alpine (non-root, SerialGC)
│   ├── src/main/java/com/lifnory/             # identity/, vault/, sharing/, circle/, shared/
│   ├── src/main/resources/db/migration/       # Flyway SQL migrations (V1–V8)
│   └── src/test/java/com/lifnory/             # 4 JUnit suites (14 passing tests)
├── infrastructure/
│   ├── aws/ec2-bootstrap.sh                   # Automated EC2 setup (2 GB Swap, Docker, UFW, Nginx, Certbot)
│   ├── docker/                                # docker-compose.prod.yml, nginx/lifnory.conf, postgres/init.sql
│   ├── observability/                         # Prometheus, Grafana provisioning + 9-panel dashboard, Grafana Alloy
│   ├── terraform/                             # AWS IaC (versions, variables, security, s3_iam, rds, ec2, outputs)
│   └── k8s/                                   # Reserved Kubernetes manifests directory
├── docker-compose.yml                         # Local Dev Stack: PostgreSQL 16, Chainguard MinIO, Redis 7, Mailpit
├── LICENSE                                    # MIT License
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
<summary><strong>Click to expand complete endpoint catalog (Auth, Users/2FA/Audit, Vault/Documents, Sharing, Reminders, Circle, Actuator)</strong></summary>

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

### Reminders, Trusted Circle & Telemetry (`/api/v1/reminders`, `/api/v1/circle`, `/actuator`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/reminders/feed`, `/reminders`, `/{id}` | Unified reminder + expiry feed and reminder CRUD |
| `POST` | `/api/v1/reminders/{id}/complete`, `/{id}/snooze`, `/documents/{docId}/snooze`, `/documents/{docId}/renew` | Complete reminders or renew/snooze document expiries |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/circle/overview`, `/contacts/match`, `/nominees`, `/{nomineeId}`, `/accept` | Trusted Circle roster, SHA-256 contact matching & nominee scopes |
| `POST` / `GET` | `/api/v1/circle/handovers/request`, `/{id}/approve`, `/{id}/reject`, `/{id}/documents`, `/{docId}/download-url` | Emergency handover countdown FSM & scoped document release |
| `GET` | `/actuator/health`, `/actuator/prometheus` | App liveness/readiness + S3 health & internal Prometheus metrics |

</details>

---

## Operations & Quickstart Runbooks

### Option A — Local Development + Grafana Observability Stack
```bash
# 1. Configure env and launch PostgreSQL 16, MinIO, Redis 7, Mailpit, Prometheus (:9090) & Grafana (:3000)
cp .env.example .env
docker compose -f docker-compose.yml -f infrastructure/observability/docker-compose.observability.yml up -d

# 2. Start Spring Boot API (from services/api)
.\mvnw.cmd spring-boot:run      # Windows PowerShell (or ./mvnw spring-boot:run)

# 3. Inspect Grafana -> http://localhost:3000 (admin / lifnory_grafana_dev)
# 4. Start Expo Mobile Client (from apps/mobile)
npm install && npx expo start
```

### Option B — Production Cloud Deploy (`AWS EC2 + RDS + S3`) & `.apk` Build
```bash
# 1. One-time EC2 host bootstrap + TLS
sudo bash infrastructure/aws/ec2-bootstrap.sh lifnory-mr.duckdns.org
sudo certbot --nginx -d lifnory-mr.duckdns.org

# 2. Push to main -> GitHub Actions automatically builds GHCR image & deploys to EC2
# 3. Build cloud-connected Android .apk (from apps/mobile):
npx eas-cli build --platform android --profile preview
```

### Option C — Safe Terraform Adoption (`infrastructure/terraform/`)
```bash
cd infrastructure/terraform
cp terraform.tfvars.example terraform.tfvars
terraform init
# Import live AWS resources per infrastructure/terraform/README.md, then verify zero drift:
terraform plan
```

---

## Verification & Security Posture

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
  * Pre-signed S3 URLs isolate private files from EC2 bandwidth and public internet exposure; `/actuator/prometheus` is blocked (`403`) externally by Nginx.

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

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](./LICENSE) file for full details.
