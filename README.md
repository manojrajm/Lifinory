# 🛡️ Lifnory — Personal Life Management Platform

> **"Your Life. Securely in One Place."**

Lifnory is a privacy-first personal life management platform designed to help individuals and families securely organize their documents, track life assets, receive automated expiry reminders, share sensitive records under strict time-limits, and establish fail-safe emergency access policies.

---

## 🏛️ Monorepo Structure

```
lifnory/
├── apps/
│   └── mobile/                 # Cross-platform Client (React Native + Expo)
├── services/
│   └── api/                    # Core Backend (Java 21 + Spring Boot 3 Modular Monolith)
├── infrastructure/
│   ├── docker/                 # Local development containers (Postgres, MinIO, Redis, Mailpit)
│   ├── k8s/                    # Kubernetes manifests & Helm charts
│   ├── terraform/              # Infrastructure as Code (AWS / Cloud provisioning)
│   └── observability/          # Prometheus, Grafana & Loki telemetry configurations
├── docs/                       # Architecture Decision Records (ADRs) & specs
├── docker-compose.yml          # Multi-container local orchestration
├── .env.example                # Local environment configuration template
└── README.md
```

---

## 🚀 Quickstart for Local Development

### Prerequisites
* **Java 21+** (`java -version`)
* **Node.js 20+** (`node -v`)
* **Docker & Docker Compose**

### 1. Launch Core Infrastructure Services
```bash
# Copy local environment settings
cp .env.example .env

# Start PostgreSQL, MinIO (S3), Redis, and Mailpit
docker compose up -d
```

### 2. Verify Local Services
| Service | URL / Port | Credentials (from `.env`) |
| :--- | :--- | :--- |
| **PostgreSQL 16** | `localhost:5432` | `lifnory_app` / `lifnory_dev_secret_change_in_prod` |
| **MinIO Console (S3 Web UI)** | `http://localhost:9001` | `minio_lifnory_admin` / `minio_lifnory_secret_key_123` |
| **MinIO S3 API** | `http://localhost:9000` | S3 API endpoint |
| **Redis** | `localhost:6379` | Default Redis port |
| **Mailpit (Email Inspector)** | `http://localhost:8025` | Web interface to view sent emails |

---

## 📖 Learning Journey Roadmap
* [x] **Phase 0:** Infrastructure Blueprint, Monorepo Setup & Docker Architecture
* [ ] **Phase 1:** Relational Database Modeling, Flyway Migrations & Spring Security Identity Engine
* [ ] **Phase 2:** Direct-to-S3 Pre-signed Upload Engine & Document Vault
* [ ] **Phase 3:** Mobile Client App (React Native Expo, Camera Scanner & Biometrics)
* [ ] **Phase 4:** Transactional Outbox Worker & Scheduled Expiry Reminders
* [ ] **Phase 5:** Trusted Circle, Time-limited Sharing & Emergency Access FSM
* [ ] **Phase 6:** Terraform Cloud Provisioning, Kubernetes Deployment & Grafana Observability
