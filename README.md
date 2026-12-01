<p align="center">
  <img src="./Logooo.png" alt="LiFNORY Sovereign Vault Logo" width="136" />
</p>

<h1 align="center">LiFNORY</h1>

<p align="center">
  <strong>"Your Life. Securely in One Place."</strong><br/>
  <sub>Zero-Knowledge Sovereign Vault • Client-Side AES-256-GCM E2EE • Encrypted Offline Vault • Trusted Circle &amp; Time-Locked Emergency Handover</sub>
</p>

<p align="center">
  <a href="https://github.com/manojrajm/Lifinory/releases/latest">
    <img src="https://img.shields.io/badge/Download%20Android%20APK-v1.0.0%20(~112%20MB)-3DDC84?style=for-the-badge&logo=android&logoColor=white" alt="Download Android APK" />
  </a>
  <a href="https://github.com/manojrajm/Lifinory/releases">
    <img src="https://img.shields.io/github/v/release/manojrajm/Lifinory?style=for-the-badge&label=GitHub%20Release&color=0E4DA4" alt="GitHub Release" />
  </a>
  <a href="#zero-knowledge-cryptography--trust-model">
    <img src="https://img.shields.io/badge/Zero--Knowledge%20E2EE-AES--256--GCM-10B981?style=for-the-badge&logo=shieldcheck&logoColor=white" alt="Zero-Knowledge AES-256-GCM" />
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

> ### Zero-Knowledge Privacy Guarantee — Nobody Can Read Your Files
> **Even AWS S3 Cloud Administrators, EC2/RDS Infrastructure Operators, and the LiFNORY Developer Cannot Access Your Vault Documents.**
>
> * **Client-Side Encryption Before Upload (`AES-256-GCM`):** Every document uploaded with Zero-Knowledge mode is encrypted **strictly inside your mobile device** using audited [`@noble/ciphers` (`v2.4.0`)](https://github.com/paulmillr/noble-ciphers) (`AES-256-GCM`) with a fresh CSPRNG **256-bit Data Encryption Key (`DEK`)** and unique **96-bit IV** before any byte leaves your phone.
> * **Hardware-Backed Master Key Isolation:** Your **256-bit Vault Master Key (`VMK`)** is provisioned and sealed exclusively inside device secure hardware (`expo-secure-store` — Android Keystore / iOS Keychain) and wraps each document's `DEK`. Neither the `VMK` nor the plaintext `DEK` **ever leaves your device**.
> * **Blind Zero-Proxy Cloud Storage:** Mobile uploads opaque `application/octet-stream` ciphertext directly to private AWS S3 via short-lived SigV4 pre-signed URLs (layered under AWS `SSE-S3`). EC2 backend servers never touch plaintext bytes, and PostgreSQL (`V10`) stores only wrapped key metadata (`wrapped_dek`, `iv_base64`).
> * **Encrypted Offline Access & Safe-Share Guard:** Pinned offline files remain encrypted at rest under `Paths.document/offline_vault` and decrypt into temporary cache only after **Document View Lock** (Biometric / Vault Password) — and are wiped automatically on logout. Server-side guards block public browser share links (`/share/{token}`) on Zero-Knowledge documents so unencrypted bytes never expose via a web browser.

---

## Platform KPI Snapshot

<table>
  <tr>
    <td width="33%" valign="top">
      <strong>Zero-Knowledge Client E2EE</strong><br/>
      <h3><code>AES-256-GCM</code> • <code>VMK</code> + <code>DEK</code></h3>
      <sub>On-device encryption via <code>@noble/ciphers 2.4.0</code> + <code>SecureStore</code> hardware key + Offline Encrypted Vault</sub>
    </td>
    <td width="33%" valign="top">
      <strong>Backend Modular Monolith</strong><br/>
      <h3><code>6</code> Package Areas • <code>137</code> Java Files</h3>
      <sub><code>identity</code>, <code>vault</code>, <code>sharing</code>, <code>circle</code>, <code>notification</code>, <code>shared</code> on Java 21 + Spring Boot 4.2.0</sub>
    </td>
    <td width="33%" valign="top">
      <strong>Schema &amp; Data Integrity</strong><br/>
      <h3><code>10</code> Flyway Migrations (<code>V1</code>–<code>V10</code>)</h3>
      <sub>PostgreSQL 16 (RDS) with strict Hibernate <code>ddl-auto: validate</code></sub>
    </td>
  </tr>
  <tr>
    <td width="33%" valign="top">
      <strong>Zero-Proxy Object Storage</strong><br/>
      <h3><code>900s</code> SigV4 Presigned S3</h3>
      <sub>Private AWS S3 (<code>ap-southeast-2</code>) storing opaque E2EE ciphertext + <code>SSE-S3</code> + least-privilege IAM</sub>
    </td>
    <td width="33%" valign="top">
      <strong>Cloud Runtime Efficiency</strong><br/>
      <h3><code>600 MB</code> Cap • <code>-Xmx420m</code></h3>
      <sub><code>SerialGC</code> non-root JRE Alpine container on AWS EC2 <code>t3.micro</code> + <code>2 GB</code> Swap</sub>
    </td>
    <td width="33%" valign="top">
      <strong>Observability &amp; Quality Gates</strong><br/>
      <h3><code>9</code> Grafana Panels • <code>16/16</code> Tests</h3>
      <sub>Prometheus metrics, <code>tsc --noEmit</code> CI, Terraform <code>prevent_destroy</code> &amp; <code>5</code> tested suites</sub>
    </td>
  </tr>
</table>

---

**LiFNORY** is a cloud-native, zero-knowledge personal life management and sovereign vault platform. It eliminates life-record fragmentation (scattered PDFs, paper folders, expired IDs, and inaccessible family documents during emergencies) through **client-side AES-256-GCM envelope encryption**, an **encrypted offline vault**, a **Java 21 / Spring Boot 4.2 modular monolith**, **AWS production infrastructure (`EC2`, `RDS`, `S3`, `IAM`, `Nginx + Let's Encrypt TLS`)**, **Terraform IaC**, **Prometheus + Grafana observability**, **automated GitHub Actions -> GHCR CI/CD**, and an **Expo React Native Android client** built via **Expo EAS**.

---

## Table of Contents

1. [Zero-Knowledge Cryptography & Trust Model](#zero-knowledge-cryptography--trust-model)
2. [Executive Engineering Principles](#executive-engineering-principles)
3. [Cloud Production & System Architecture](#cloud-production--system-architecture)
4. [Complete Tech Stack](#complete-tech-stack)
5. [Docker Images & Container Engineering](#docker-images--container-engineering)
6. [AWS Cloud Infrastructure & Terraform IaC](#aws-cloud-infrastructure--terraform-iac)
7. [Observability & Monitoring (Prometheus + Grafana)](#observability--monitoring-prometheus--grafana)
8. [CI/CD Automation & Expo EAS Delivery](#cicd-automation--expo-eas-delivery)
9. [Core Implemented Capabilities](#core-implemented-capabilities)
10. [Monorepo Structure](#monorepo-structure)
11. [Database Schema Evolution (Flyway V1–V10)](#database-schema-evolution-flyway-v1v10)
12. [REST API & Public Share Reference](#rest-api--public-share-reference)
13. [Operations & Quickstart Runbooks](#operations--quickstart-runbooks)
14. [Verification & Security Posture](#verification--security-posture)
15. [Delivery Roadmap](#delivery-roadmap)
16. [Contribution](#open-source-contributions--community)
17. [Sposnsor& Star](#-sponsor-the-project)
18. [License](#license)

---

## Zero-Knowledge Cryptography & Trust Model

### 1. Client-Side Envelope Encryption Flow (`e2eeService.ts`)

```mermaid
sequenceDiagram
    autonumber
    participant Device as Mobile Device (expo-secure-store + @noble/ciphers)
    participant API as Spring Boot API (EC2 :8085)
    participant RDS as AWS RDS PostgreSQL 16 (V10)
    participant S3 as AWS S3 Private Bucket (SSE-S3)

    Note over Device: Plaintext document NEVER leaves the phone
    Device->>Device: Load/Create 256-bit VMK in Hardware SecureStore
    Device->>Device: Generate random 256-bit DEK + 96-bit IV (expo-crypto)
    Device->>Device: Encrypt file with AES-256-GCM(DEK, IV) -> Ciphertext (.enc)
    Device->>Device: Wrap DEK with AES-256-GCM(VMK, wrapIv) -> v1:wrapIv:wrappedDek
    Device->>API: POST /upload-sessions (encrypted=true, wrappedDek, ivBase64, plaintextSizeBytes)
    API->>RDS: Save PENDING metadata (no VMK, no plaintext DEK)
    API-->>Device: SigV4 Pre-Signed S3 PUT URL (900s TTL)
    Device->>S3: Direct HTTPS PUT of opaque Ciphertext (application/octet-stream)
    Device->>API: POST /documents/{id}/complete
    API->>S3: HeadObject verification -> ACTIVE
    Note over API,S3: EC2, RDS Admins, S3 Admins & Developer see ONLY ciphertext + wrapped DEK
```

### 2. Cryptographic Algorithms & Security Specification

| Security Layer | Algorithm / Standard | Implementation & Key Material | Zero-Knowledge Guarantee |
| :--- | :--- | :--- | :--- |
| **Vault File Encryption** | **AES-256-GCM** (`AES-256-GCM-V1`) | `@noble/ciphers` (`2.4.0`) `gcm(dek, iv)` per document; fresh **256-bit DEK** + **96-bit IV** + **128-bit GCM auth tag** | Plaintext never traverses EC2 or S3; tampering fails GCM tag verification |
| **Key Wrapping (Envelope)** | **AES-256-GCM** (`v1:<wrapIv>:<wrappedDek>`) | Device **256-bit Vault Master Key (`VMK`)** stored in `expo-secure-store` (Android Keystore / iOS Keychain) | Server & S3 admins only ever hold ciphertext `wrapped_dek` |
| **CSPRNG Entropy** | OS Cryptographic RNG | `expo-crypto` `getRandomBytesAsync(32)` for keys & `getRandomBytesAsync(12)` for nonces | Eliminates IV/key reuse across all documents and offline files |
| **Offline Encrypted Cache** | **AES-256-GCM** + SecureStore Index | `offlineVaultService.ts` seals pinned files under `Paths.document/offline_vault/*.vault` (legacy files auto-sealed under `VMK`) | Device filesystem inspection yields encrypted `.vault` blobs; auto-wiped on logout |
| **Storage-Layer Encryption** | **AES-256 (`SSE-S3`)** + **TLS 1.2/1.3** | Private AWS S3 bucket (`ap-southeast-2`) + Let's Encrypt HTTPS + RDS `sslmode=require` | Double defense-in-depth at transport and disk block layers |
| **TOTP 2FA Secret Vault** | **AES/GCM/NoPadding** (`256-bit`) + **SHA-256** KDF | `AesGcmCryptoService.java` (12-byte random IV, 128-bit tag) + RFC 6238 **HMAC-SHA1** 6-digit codes | Database compromise does not leak raw MFA seed strings |
| **Contact Discovery Privacy** | **SHA-256** On-Device Hashing | `ContactPickerModal.tsx` hashes normalized emails & 10-digit phones locally (`400`-hash batches, `40` concurrent) | Full raw address book never leaves the user's mobile device |
| **API Auth & Object Signing** | **HMAC-SHA256** (JJWT + AWS SigV4) | `jjwt 0.12.6` 24h Bearer JWTs + AWS SDK v2 `S3Presigner` (`900s` TTL) | Stateless authentication and time-bounded direct S3 access |
| **Credential & PIN Hashing** | **BCrypt** Salted Adaptive Hash | Spring Security `PasswordEncoder` for account passwords, backup codes, recovery keys & share PINs | Irreversible one-way storage for authentication secrets |

---

## Executive Engineering Principles

| Engineering Pillar | Production Implementation |
| :--- | :--- |
| **Zero-Knowledge Envelope Cryptography** | Sensitive documents encrypt client-side via **AES-256-GCM** (`@noble/ciphers 2.4.0`) with a per-file 256-bit `DEK` wrapped by a device-bound hardware `VMK` (`expo-secure-store`). Neither AWS S3 admins nor the platform operator can read ciphertext objects. |
| **Zero-Proxy Binary Streaming** | Vault documents and profile avatars never flow through EC2 memory/bandwidth; the API issues short-lived (`900s`) AWS Signature V4 pre-signed `PUT`/`GET` URLs directly against private S3 (`ap-southeast-2`) or local MinIO. |
| **Free-Tier Memory Engineering** | Multi-stage Docker builds a lean `eclipse-temurin:21-jre-alpine` non-root container tuned with `-Xms160m -Xmx420m -XX:+UseSerialGC`, `mem_limit: 600m`, and a `2 GB` Linux swapfile so `t3.micro` (`1 GB RAM`) stays stable under load. |
| **Zero-Local-Build CI/CD** | Heavy Maven builds run strictly on GitHub Actions `ubuntu-latest` (`7 GB RAM`) runners; EC2 pulls immutable `:<git-sha>` and `:latest` runtime images from `ghcr.io` over SSH. |
| **Defense-in-Depth Networking** | Spring Boot binds strictly to `127.0.0.1:8085` behind Nginx (`80`/`443` Let's Encrypt TLS); `/actuator/prometheus` is blocked (`403`) externally by Nginx; RDS accepts `:5432` traffic solely from the EC2 security group with `sslmode=require`. |
| **Safe Infrastructure as Code** | Terraform definitions (`infrastructure/terraform/`) include `lifecycle { prevent_destroy = true }` on S3, RDS, EC2, and Elastic IP plus an adoption `terraform import` runbook for live resources. |

---

## Cloud Production & System Architecture

### 1. AWS Production, CI/CD & Observability Topology

```mermaid
flowchart TB
    Dev["Developer Workstation\nPush to main / eas build"] --> GH["GitHub Actions CI/CD\n1. JUnit Tests (16/16)\n2. Mobile tsc --noEmit\n3. Multi-Stage Docker Build"]
    Dev -->|"Expo EAS Cloud Build"| EAS["Expo EAS CLI\neas build -p android --profile preview\nEmbeds EXPO_PUBLIC_API_URL"]

    GH -->|"Push :latest & :sha"| GHCR["GitHub Container Registry\nghcr.io/manojrajm/lifnory-api"]
    EAS -.->|"Generates & Downloads .apk"| Mobile

    Mobile["Android App (com.lifnory.app)\nExpo SDK 58 • RN 0.88.1\nOn-Device AES-256-GCM E2EE + Offline Vault"] -->|"1. HTTPS REST + Bearer JWT"| DNS["DuckDNS + Let's Encrypt TLS\nlifnory-mr.duckdns.org"]
    ShareBrowser["External Browser\n(/share/{token})"] -->|"1. HTTPS Share Viewer"| DNS

    subgraph AWS["AWS Cloud (ap-southeast-2 Sydney) — Terraform Managed"]
        subgraph EC2["EC2 t3.micro (Ubuntu + UFW 22/80/443 + 2 GB Swap + Elastic IP)"]
            Nginx["Nginx Reverse Proxy\n:80 -> :443 TLS • 25M Body\nBlocks public /actuator/prometheus"]
            API["Docker: lifnory-api\n127.0.0.1:8085 • Non-Root JRE 21\nmem_limit: 600m • SerialGC"]
            Alloy["Grafana Alloy (~50 MB)\nScrapes :8085/actuator/prometheus"]
            Nginx -->|"Loopback HTTP Proxy"| API
            Alloy -.->|"Internal Scrape"| API
        end

        RDS[("AWS RDS PostgreSQL 16\ndb.t4g.micro (Private SG :5432)\nFlyway V1–V10 • sslmode=require")]
        S3[("AWS S3 Private Bucket\nOpaque E2EE Ciphertext + SSE-S3\nBlock Public Access • Least-Privilege IAM")]
    end

    DNS --> Nginx
    GH -->|"4. SSH: docker compose pull & up -d"| EC2
    GHCR -->|"Pull Runtime Image"| EC2
    API -->|"JPA + HikariCP (TLS)"| RDS
    API -->|"AWS SDK v2 (Head/Delete/Presign)"| S3
    API -->|"SMTP :587 STARTTLS"| Mail["Transactional SMTP (Gmail TLS)"]
    API -->|"Expo Push API v2"| ExpoPush["Expo Push Service\nNominee & Handover Alerts"]
    Mobile <-->|"2. Direct SigV4 Pre-Signed HTTPS PUT/GET (Ciphertext)"| S3
    Alloy -.->|"Remote Write"| GrafanaCloud["Grafana Cloud / Local Grafana (:3000)"]
```

### 2. Modular Monolith Domain Architecture

```mermaid
flowchart LR
    Mobile["Expo React Native App\n(apps/mobile + E2EE Engine)"] -->|REST + JWT| API["Spring Boot 4.2.0 API\n(:8085)"]
    Mobile -->|Pre-Signed PUT/GET| Storage["MinIO (Dev) / AWS S3 (Prod)"]

    subgraph Domains["com.lifnory Modular Monolith (137 Java Files)"]
        Identity["identity\nAuth, Multi-Session, TOTP 2FA,\nRecovery Keys, Profile & Audit Log"]
        Vault["vault\n8 Categories, E2EE V10 Metadata,\nReminders & Expiry Renewals"]
        Sharing["sharing\nTime-Limited Share Links, PIN Auth,\nSingle-View & E2EE Public Guard"]
        Circle["circle\nNominees, SHA-256 Contact Match,\nTime-Locked Handover FSM & Scheduler"]
        Notification["notification\nPush Token Registry, App Inbox\n& Async Expo Push Dispatch"]
        Shared["shared\nSecurityConfig, JJWT, AES-256-GCM,\nS3ObjectStorage & Storage Health"]
    end

    API --> Domains
    Domains --> PG[("PostgreSQL 16\nFlyway V1–V10")]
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
| **Authentication & JWT** | Spring Security + JJWT | `io.jsonwebtoken:jjwt` `0.12.6` (24-hour stateless HMAC-SHA256 Bearer tokens) |
| **Cryptography at Rest** | AES-256-GCM + BCrypt | `AesGcmCryptoService` (`AES/GCM/NoPadding`) for TOTP MFA secrets; BCrypt passwords, backup codes, recovery keys & share PINs |
| **Database & ORM** | PostgreSQL 16 + Spring Data JPA | Hibernate `ddl-auto: validate`, HikariCP (`LifnoryHikariCP`), `sslmode=require` on RDS |
| **Schema Migrations** | Flyway Core + PostgreSQL | Versioned SQL migrations `V1` through `V10` (push tokens/inbox + client E2EE envelope columns) |
| **Object Storage SDK** | AWS SDK for Java v2 (`s3`) | `software.amazon.awssdk:s3` `2.29.35` (`S3Client` + cached `S3Presigner`) |
| **Push & Email Delivery** | Expo Push REST API + Spring Mail | Async Expo Push API v2 for circle/handover events + SMTP `:587` STARTTLS |
| **Testing & Tooling** | Lombok, JUnit 5, Mockito | `5` tested unit/storage suites (`16` passing tests) |

### Mobile Client (`apps/mobile`)
| Layer | Technology | Exact Version / Engineering Notes |
| :--- | :--- | :--- |
| **Framework & Language** | React Native + Expo SDK + TypeScript | React Native `0.88.1`, Expo `~58.0.26`, React `19.3.0`, TypeScript `~5.9.3` |
| **Client-Side E2EE Cipher** | `@noble/ciphers` (`aes.js`) | Audited `@noble/ciphers` `2.4.0` (`AES-256-GCM` `gcm(key, iv)` file encryption + DEK wrapping) |
| **Device Security & Crypto** | SecureStore + LocalAuth + Crypto | `expo-secure-store ~58.0.3` (`VMK` & offline vault index), `expo-local-authentication ~58.0.3`, `expo-crypto ~58.0.8` (CSPRNG + SHA-256) |
| **Routing & Motion** | Expo Router + Reanimated | `expo-router ~58.0.32`, `react-native-reanimated 4.7.1`, `react-native-screen-transitions ^4.2.0`, `react-native-gesture-handler ~3.3.0` |
| **Files, Media & Sharing** | FileSystem, Pickers, Contacts, Sharing | `expo-file-system ~58.0.14` (`File.createUploadTask`, `offline_vault/*.vault`), `expo-document-picker`, `expo-image-picker`, `expo-contacts ~58.0.11`, `expo-sharing ~58.0.23` |
| **Alerts, Video & QR** | Notifications, Video, SVG, QRCode | `expo-notifications ~58.1.9` (custom Android tray icon & live inbox badge), `expo-video ~58.0.14`, `react-native-svg 15.16.0`, `qrcode ^1.5.4` |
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
1. **`backend-ci` (`ubuntu-latest`, Temurin JDK 21):** Executes Maven unit & storage verification (`S3ObjectStorageTest,CircleServiceTest,EmailServiceTest,SharingServiceTest,DocumentServiceTest`).
2. **`mobile-ci` (`ubuntu-latest`, Node.js 20):** Executes `npm ci && npx tsc --noEmit`.
3. **`build-and-deploy` (on push to `main` after both gates pass):** Builds `services/api/Dockerfile`, pushes `:latest` & `:${{ github.sha }}` to `ghcr.io`, copies `docker-compose.prod.yml` to EC2 over SSH (`EC2_HOST`, `EC2_USER`, `EC2_SSH_KEY`), pulls the new image, restarts `lifnory-api`, and prunes old images.

### 2. Expo EAS Mobile Build & Custom Brand Assets
* [eas.json](file:///c:/Users/aravi/Downloads/Lifinory/apps/mobile/eas.json) points `preview` (`.apk`) and `production` (`.aab`) directly to `https://lifnory-mr.duckdns.org/api/v1`.
* Custom icon assets generated from `Logooo.png` and wired into [app.json](file:///c:/Users/aravi/Downloads/Lifinory/apps/mobile/app.json): `app-icon.png` (`1024x1024`), Android adaptive `foregroundImage` + `backgroundImage` + Android 13+ `monochromeImage`, `splash-icon.png`, `favicon.png`, and Android Material all-white `expo-notifications` tray icon (`notification-icon.png`, `96x96`) + `notification-large-icon.png`.

---

## Core Implemented Capabilities

### 1. Zero-Knowledge Client-Side E2EE & Encrypted Offline Vault (`vault` / `e2eeService` / `offlineVaultService`)
* **True On-Device Encryption (`AES-256-GCM-V1`):** Upload sheet toggles client-side Zero-Knowledge protection (`e2eeService.ts`), encrypting documents locally with `@noble/ciphers` (`2.4.0`) + fresh CSPRNG 256-bit `DEK` + 96-bit `IV` before streaming `application/octet-stream` ciphertext directly to S3. Your **256-bit `VMK`** remains locked in hardware-backed `expo-secure-store`.
* **Blind Cloud Persistence (`V10`):** PostgreSQL stores only `is_encrypted`, `client_encryption_algo`, `wrapped_dek`, `iv_base64`, and `plaintext_size_bytes`. Neither AWS S3 cloud staff nor the LiFNORY developer can decrypt Zero-Knowledge objects.
* **Encrypted Offline Vault:** Users pin critical documents directly onto the phone (`Paths.document/offline_vault/<docId>.vault` indexed in `SecureStore`), automatically sealing legacy unencrypted files under `VMK`. Offline documents decrypt into temporary cache only behind **Document View Lock** (Biometric / Vault Password), support an **Offline Vault** banner when offline, and are wiped automatically on logout.

### 2. Sovereign 8-Category Document Vault (`vault`)
* Pre-seeded categories: `finance`, `health`, `insurance`, `legal`, `identity`, `property`, `digital`, and `travel`.
* **3-Step Direct-to-S3 Upload Pipeline:**
  1. `POST /api/v1/documents/upload-sessions` -> persists metadata (`PENDING`) & optional E2EE envelope (`V10`), returning SigV4 pre-signed `PUT` URL + signed headers.
  2. Mobile streams ciphertext (or standard binary) directly to AWS S3 / MinIO with live progress tracking and XML S3 `<Code>` diagnostics.
  3. `POST /api/v1/documents/{documentId}/complete` -> verifies object via `HeadObject` and marks the document `ACTIVE`.
* Supports camera scan, gallery images, PDFs, hero-zoom card transitions (`HeroZoomContext`), pre-signed decryption & downloads, and profile avatar upload/confirmation.

### 3. Identity, Account Recovery & Security Audit (`identity`)
* Account registration, JWT authentication, password verification/rotation, and email-backed forgot/reset password flows.
* **TOTP Two-Factor Authentication:** QR secret provisioning, `/login/verify-2fa`, enable/disable toggles, single-use backup code regeneration, and **AES-256-GCM** secret encryption at rest.
* **Recovery Keys & Multi-Session Governance:** Server-issued recovery key generation, active device session list, individual revocation, and "sign out all other devices".
* **Security Audit Activity Log (`V8`):** Categorized audit trail (`AUTH`, `VAULT`, `SHARE`, `CIRCLE`, `SECURITY`) queryable via `/api/v1/security/audit` and viewable in `security/audit.tsx`.
* **Profile Hub & Creator Modal (`profile.tsx` / `CreatorProfileModal.tsx`):** One-tap APK release sharing + interactive Creator profile modal (`LiFNORY • v1.1.0`) with GitHub, WhatsApp, Call, Email, and UPI support links.

### 4. Time-Limited Secure Document Sharing (`sharing`)
* Owners create scoped share links (`POST /api/v1/shares`) with recipient label, expiry hours, download toggle, **BCrypt-hashed PIN protection**, and **single-view (`max_views`)** enforcement.
* Includes QR code visualization (`QrCodeMatrix`), instant revocation (`POST /api/v1/shares/{shareId}/revoke`), and a **responsive HTML web viewer** at `GET /share/{token}`.
* **Zero-Knowledge Safe-Share Guard:** `SharingService` rejects public browser share link creation for client-side E2EE documents so encrypted ciphertext cannot be exposed via web links; owners share decrypted local copies securely via the OS share sheet after unlocking.

### 5. Automated Reminders & Expiry Governance (`vault` / `reminders`)
* Unified feed (`GET /api/v1/reminders/feed`) combining custom user reminders and upcoming document expiries, with direct **Renew** and **Snooze** workflows synced to local device push alerts (`notificationService`).

### 6. Trusted Circle, Real-Time Notifications & Emergency Handover (`circle` / `notification`)
* **Full-Phonebook On-Device SHA-256 Contact Matching:** `ContactPickerModal.tsx` normalizes and hashes emails and 10-digit phone tails locally (`400`-hash batches, `40` concurrent) before querying `/api/v1/circle/contacts/match`; raw address books never leave the device.
* **In-App Notification Inbox & Live Expo Push Alerts (`V9`):** `NotificationService` stores persistent `app_notifications` and asynchronously dispatches Expo Push notifications for `NOMINEE_ADDED`, `NOMINATION_ACCEPTED`, `HANDOVER_REQUESTED`, `HANDOVER_APPROVED`, and `HANDOVER_REJECTED`, surfaced with unread dot indicators on `CurvedTabBar` and an inbox banner on `circle.tsx`.
* **Scoped Nominee Grants & Handover FSM:** Assign relationship, allowed vault categories, and challenge window (`24h` / `48h` / `72h`); `HandoverScheduler` (`@Scheduled(fixedDelay = 60_000)`) automatically releases uncontested expired requests with scoped read-only pre-signed downloads.

---

## Monorepo Structure

```text
Lifinory/
├── .github/workflows/ci-cd.yml                # JUnit CI (16 tests), tsc CI, GHCR Docker push & EC2 SSH deploy
├── apps/mobile/                               # React Native 0.88.1 + Expo SDK 58 + Expo Router (21 screens)
│   ├── app/                                   # (tabs), category/[id], circle/handover/[id], document/[id], security/*
│   ├── assets/                                # logooo.png + generated app/adaptive/splash/notification icons
│   ├── src/
│   │   ├── components/                        # CreatorProfileModal, ContactPickerModal, QrCodeMatrix, CurvedTabBar
│   │   ├── constants/                         # creatorProfile.ts, theme.ts
│   │   ├── context/                           # AuthContext (auto-push registration & offline vault purge on logout)
│   │   └── services/                          # api.ts, e2eeService.ts, offlineVaultService.ts, biometrics, notifications
│   ├── app.json                               # Expo config, Android permissions & expo-notifications plugin
│   └── eas.json                               # EAS Cloud Build profiles (development, preview .apk, production .aab)
├── services/api/                              # Java 21 + Spring Boot 4.2.0 Modular Monolith (137 Java files)
│   ├── Dockerfile                             # Multi-stage Maven 3.9.9 -> Temurin 21 JRE Alpine (non-root, SerialGC)
│   ├── src/main/java/com/lifnory/             # identity/, vault/, sharing/, circle/, notification/, shared/
│   ├── src/main/resources/db/migration/       # Flyway SQL migrations (V1–V10)
│   └── src/test/java/com/lifnory/             # 6 test files (5 verified unit/storage suites, 16 passing tests)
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

## Database Schema Evolution (Flyway `V1`–`V10`)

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
| **V9** | `V9__user_push_tokens_and_notifications.sql` | Device `user_push_tokens` registry & persistent in-app `app_notifications` inbox |
| **V10** | `V10__document_e2ee_metadata.sql` | Client E2EE envelope columns (`is_encrypted`, `client_encryption_algo`, `wrapped_dek`, `iv_base64`, `plaintext_size_bytes`) on `document_versions` |

---

## REST API & Public Share Reference

Base API path: `/api/v1` (authenticated routes require `Authorization: Bearer <jwt>`).

<details>
<summary><strong>Click to expand complete endpoint catalog (Auth, Users/2FA/Audit, Vault/Documents, Sharing, Reminders, Circle, Notifications, Actuator)</strong></summary>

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
| `POST` | `/api/v1/documents/upload-sessions` | Create pending document (with optional `V10` E2EE metadata) & issue pre-signed S3 `PUT` URL |
| `POST` | `/api/v1/documents/{documentId}/complete` | Verify S3 object via `HeadObject` and mark `ACTIVE` |
| `GET` / `DELETE` | `/api/v1/documents`, `/{documentId}`, `/{documentId}/download-url` | List, inspect, return E2EE decryption metadata + pre-signed `GET`, or delete documents |

### Secure Document Sharing (`/api/v1/shares`, `/share/{token}`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` / `GET` | `/api/v1/shares` | Create or list time-limited share links (blocked on client-E2EE docs; PIN / single-view options) |
| `POST` | `/api/v1/shares/{shareId}/revoke` | Immediately revoke an active share link |
| `GET` | `/api/v1/public/shares/{token}` | Fetch public share link metadata |
| `POST` | `/api/v1/public/shares/{token}/unlock` | Validate optional PIN and issue pre-signed view/download URL |
| `GET` | `/share/{token}` | Standalone responsive HTML web viewer for shared documents |

### Reminders, Trusted Circle & Notifications (`/api/v1/reminders`, `/api/v1/circle`, `/api/v1/notifications`, `/actuator`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/reminders/feed`, `/reminders`, `/{id}` | Unified reminder + expiry feed and reminder CRUD |
| `POST` | `/api/v1/reminders/{id}/complete`, `/{id}/snooze`, `/documents/{docId}/snooze`, `/documents/{docId}/renew` | Complete reminders or renew/snooze document expiries |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/circle/overview`, `/contacts/match`, `/nominees`, `/{nomineeId}`, `/accept` | Trusted Circle roster, batched SHA-256 contact matching & nominee scopes |
| `POST` / `GET` | `/api/v1/circle/handovers/request`, `/{id}/approve`, `/{id}/reject`, `/{id}/documents`, `/{docId}/download-url` | Emergency handover countdown FSM & scoped document release |
| `POST` / `DELETE` | `/api/v1/notifications/push-token` | Register or unregister device Expo Push token (`user_push_tokens`) |
| `GET` / `POST` | `/api/v1/notifications`, `/read-all`, `/{notificationId}/read` | List in-app circle/handover notifications & mark read |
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

* **Backend Verification (`services/api` — `16/16` passing tests):**
  ```bash
  .\mvnw.cmd -B test -Dtest=S3ObjectStorageTest,CircleServiceTest,EmailServiceTest,SharingServiceTest,DocumentServiceTest
  ```
* **Mobile Verification (`apps/mobile`):**
  ```bash
  npx tsc --noEmit
  ```
* **Security & Privacy Guarantees:**
  * **Zero-Knowledge Document Isolation:** Client-encrypted files (`AES-256-GCM-V1` via `@noble/ciphers 2.4.0`) never leave the device unencrypted; `VMK` resides solely in `expo-secure-store`, making ciphertext unreadable even to AWS S3 administrators or LiFNORY operators.
  * Server-side `UserPrincipal` authorization enforced across every document, notification, reminder, share link, nominee grant, and handover action.
  * Hibernate `ddl-auto: validate` guarantees zero silent schema drift from Flyway `V1`–`V10`.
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
* [x] **Phase 8:** Zero-Knowledge Client-Side E2EE Vault (`@noble/ciphers 2.4.0`, `V10`), Encrypted Offline Vault Cache, Real-Time Circle Expo Push & In-App Notification Inbox (`V9`), Full-Phonebook Batched Contact Matching & Profile Hub Creator Modal (`v1.1.0`)

---


---

## Open Source Contributions & Community

LiFNORY is built with a long-term vision of making personal life management, digital document security, and emergency preparedness more accessible.

We welcome developers, security researchers, designers, testers, and open-source enthusiasts who share this vision.

Whether you want to improve the application, identify security issues, optimize infrastructure, improve documentation, or introduce new capabilities, your contributions are welcome.

### How to Contribute

We follow a structured GitHub contribution workflow to maintain code quality, security, and project stability.

#### 1. Explore the Project

- Review the project architecture and existing documentation.
- Explore the [open issues](https://github.com/manojrajm/Lifinory/issues).
- Look for issues labelled `good first issue`, `help wanted`, or `enhancement`.
- For significant changes, open an issue first to discuss the proposed implementation.

#### 2. Fork & Clone

Fork the repository to your GitHub account and clone your fork locally.

```bash
git clone https://github.com/<your-username>/Lifinory.git

cd Lifinory
```

Configure the original repository as the upstream remote:

```bash
git remote add upstream https://github.com/manojrajm/Lifinory.git

git remote -v
```

#### 3. Create a Feature Branch

Create a dedicated branch for your contribution.

```bash
git checkout -b feature/your-feature-name
```

Recommended branch naming conventions:

| Contribution | Branch Prefix |
|---|---|
| New functionality | `feature/` |
| Bug fixes | `fix/` |
| Security improvements | `security/` |
| Performance optimization | `perf/` |
| Documentation | `docs/` |
| Refactoring | `refactor/` |
| Automated tests | `test/` |

#### 4. Implement & Verify

Before submitting your changes:

- Follow the existing project architecture and coding conventions.
- Keep changes focused and maintainable.
- Avoid introducing unnecessary dependencies.
- Never commit credentials, API keys, private certificates, or environment files.
- Add or update tests wherever applicable.
- Update documentation when behaviour, configuration, or APIs change.

Run the relevant verification commands:

**Backend – Spring Boot**

```bash
cd services/api

./mvnw test
```

**Mobile – React Native / Expo**

```bash
cd apps/mobile

npx tsc --noEmit
```

Ensure your changes do not introduce regressions or compromise existing security guarantees.

#### 5. Commit & Push

Use clear, descriptive commit messages.

```bash
git add .

git commit -m "feat(vault): improve document management"

git push origin feature/your-feature-name
```

#### 6. Submit a Pull Request

Open a Pull Request against the `main` branch of the original repository:

[Create a Pull Request](https://github.com/manojrajm/Lifinory/compare)

Include the following information:

- **Summary:** What problem does this contribution solve?
- **Motivation:** Why is this change necessary?
- **Implementation:** What has been changed?
- **Testing:** What verification has been performed?
- **Screenshots:** Include them for UI-related changes.
- **Related Issues:** Reference the relevant issue using `Closes #issue-number`, where applicable.

Every Pull Request will go through project maintainer review.

The maintainer may request modifications, additional tests, or architectural adjustments before merging.

**Submitting a Pull Request does not guarantee acceptance or merging.** Contributions are evaluated based on correctness, maintainability, security, project compatibility, and overall value.

### Contribution Review Process

We follow a quality-focused review process:

| Stage | Review Activity |
|---|---|
| 01. Submission | Pull Request submitted against `main` |
| 02. Initial Review | Scope, requirements, and implementation reviewed |
| 03. Automated Checks | CI workflows and applicable tests evaluated |
| 04. Technical Review | Architecture, code quality, and security assessed |
| 05. Revision | Contributor addresses requested changes |
| 06. Integration | Approved changes merged by the maintainer |

### Security Contributions

Security is a core engineering principle of LiFNORY.

We especially welcome responsible contributions related to:

- Client-side encryption and key management.
- Authentication and authorization.
- Secure document sharing.
- AWS infrastructure and IAM permissions.
- API security and input validation.
- Dependency vulnerabilities and security hardening.

**Please do not disclose exploitable vulnerabilities in public issues.**

For sensitive security findings, contact the project maintainer privately before making any public disclosure.

### What You Can Contribute

You do not need to be an expert in every technology used by LiFNORY.

| Area | Contribution Opportunities |
|---|---|
| Android Application | React Native, Expo, TypeScript, UI/UX |
| Backend Engineering | Java, Spring Boot, REST APIs |
| Database | PostgreSQL, Flyway, data integrity |
| Security | Cryptography, authentication, security testing |
| Cloud & DevOps | AWS, Docker, Terraform, Nginx |
| Observability | Prometheus, Grafana, monitoring |
| Quality Engineering | Unit testing, integration testing, bug reporting |
| Documentation | Setup guides, API documentation, architecture |

---

## Support LiFNORY

If you find LiFNORY useful, believe in its privacy-first approach, or appreciate the engineering behind the project, there are simple ways to support its continued development.

### ⭐ Star the Repository

A GitHub star helps increase project visibility and allows more developers to discover LiFNORY.

**[⭐ Star LiFNORY on GitHub](https://github.com/manojrajm/Lifinory)**

### 💖 Sponsor the Project

LiFNORY is independently developed and maintained.

If you appreciate the project and would like to support its continued development, you can use the **Sponsor** option available at the bottom of the in-app Profile screen.

Open LiFNORY → Profile → Sponsor.

Your voluntary support helps encourage continued development, maintenance, infrastructure improvements, and future releases.

There is absolutely no obligation to sponsor. Using, sharing, reporting issues, and contributing code are equally appreciated.

### Every Contribution Matters

Whether it is a Pull Request, a security report, a bug fix, a documentation improvement, a GitHub star, or sponsorship, every form of support helps LiFNORY grow.

**Built with purpose. Improved through collaboration. Driven by privacy.**

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](./LICENSE) file for full details.


## License

This project is licensed under the **MIT License** — see the [LICENSE](./LICENSE) file for full details.
