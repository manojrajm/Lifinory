# LIFNORY --- System Architecture

**Document:** `architecture.md`\
**Status:** Architecture baseline for implementation\
**Version:** 1.0\
**Product:** Lifnory --- Personal Life Management Platform\
**Primary tagline:** *Your Life. Securely in One Place.*\
**Initial delivery:** Responsive Web Application\
**Future delivery:** React Native mobile applications (Android and iOS)\
**Backend architecture:** Java Spring Boot Modular Monolith\
**Primary database:** PostgreSQL

------------------------------------------------------------------------

## 1. Document purpose

This document defines the product, application, backend, data, security,
infrastructure, API, and delivery architecture for Lifnory. It is the
shared technical reference for implementation decisions.

The first release is a **web application**. The backend and API
contracts must be designed so that a React Native mobile application can
be added later without rewriting business logic. The mobile app is a
future client, not part of the initial implementation scope.

This is an architecture baseline, not a claim that every planned feature
must ship in the MVP. Build the foundations carefully, then release
capabilities in controlled phases.

### 1.1 Architecture principles

1.  **Privacy by design:** collect and expose the minimum personal data
    required.
2.  **Security before convenience:** sensitive files and sharing
    workflows receive explicit threat modelling.
3.  **Web first, API first:** the web app is the first client; backend
    contracts remain client-independent.
4.  **Modular monolith first:** one deployable Spring Boot application
    with strong internal module boundaries.
5.  **PostgreSQL as the source of truth:** relational data and
    transactional workflows live in PostgreSQL.
6.  **Private object storage:** document binaries are stored outside the
    relational database.
7.  **No implicit trust:** every resource access is authorized on the
    server.
8.  **Auditable sensitive actions:** access, sharing, recovery, and
    emergency workflows are recorded.
9.  **Reversible decisions:** avoid premature microservices, Kubernetes,
    and complex event infrastructure.
10. **Honest security claims:** do not advertise end-to-end encryption
    or zero-knowledge architecture until it is implemented, reviewed,
    and tested.

------------------------------------------------------------------------

## 2. Product definition

### 2.1 Product vision

Lifnory is a privacy-first personal life management platform that helps
individuals organize important documents, personal assets, reminders,
trusted relationships, and emergency preparedness in one secure place.

It is not intended to replace government identity systems, banks,
insurers, legal professionals, or cloud-storage providers. It
complements them by organizing a person's important life information and
controlled access to it.

### 2.2 Core problem

Important life information is fragmented across: - Physical folders and
paper documents. - Email inboxes and messaging applications. - Personal
computers and mobile devices. - Multiple cloud drives. - Insurance,
vehicle, property, education, and financial portals. - Family members
who may not know where critical information is stored.

This fragmentation creates practical risks: - Expired documents,
policies, warranties, and subscriptions. - Difficulty locating records
during emergencies. - Unclear ownership of household assets. -
Uncontrolled forwarding of sensitive files. - Family members not knowing
what exists or whom to contact. - Repeated manual work to maintain the
same information.

### 2.3 Product promise

**Organize. Protect. Prepare.**

Lifnory helps users: - Organize important documents and personal
records. - Track assets and important dates. - Share selected
information with trusted people. - Prepare controlled emergency-access
instructions. - Understand and review important life information over
time.

### 2.4 Initial product modules

  -----------------------------------------------------------------------
  Module                  Responsibility          MVP priority
  ----------------------- ----------------------- -----------------------
  Identity & Account      Registration, login,    P0
                          sessions, profile,      
                          account security        

  Personal Vault          Categories, documents,  P0
                          versions, metadata,     
                          secure retrieval        

  Reminders               Expiry dates, due       P0
                          dates, notification     
                          preferences             

  Dashboard               Overview of vault       P0
                          activity and upcoming   
                          actions                 

  Trusted Circle          Trusted contacts and    P1
                          relationship management 

  Secure Sharing          Time-limited,           P1
                          permission-scoped       
                          sharing                 

  Life Assets             Vehicles, property,     P1
                          insurance, warranties,  
                          subscriptions           

  Emergency Access        Delayed, policy-based   P2
                          access workflow         

  Audit & Security Centre Sessions, security      P0
                          events, access history  

  Administration          Support operations,     P0 limited
                          abuse handling, system  
                          configuration           
  -----------------------------------------------------------------------

P0 is required for a useful and secure initial release. P1 and P2 should
be introduced after the core vault and reminder workflows are stable.

### 2.5 Explicit non-goals for the first release

-   Native Android/iOS applications.
-   Replacing DigiLocker or claiming government verification.
-   Banking aggregation or payment processing.
-   Storing passwords for third-party services.
-   Legal, financial, or insurance advice.
-   Automatic access to a user's email, SMS, or other accounts.
-   AI-based document interpretation without a separately reviewed
    privacy design.
-   Microservices and Kubernetes.
-   Publicly accessible document URLs.

------------------------------------------------------------------------

## 3. Users, roles, and authorization

### 3.1 User types

**Vault Owner** - Owns a personal Lifnory vault. - Uploads, views,
updates, downloads, archives, and deletes their records. - Creates
reminders and assets. - Invites trusted contacts. - Creates and revokes
sharing grants. - Configures emergency-access policies.

**Trusted Contact** - A person nominated by a Vault Owner. - Has no
access merely because they are nominated. - May receive a specific share
or participate in an emergency workflow after all policy checks pass.

**Share Recipient** - Receives access to a particular document or
selected set of documents. - Access is limited by permission, expiry,
and revocation state. - May be an existing Lifnory user or a recipient
using a controlled verification flow.

**Emergency Contact** - A nominated person who can initiate or
participate in an emergency-access request. - Does not receive immediate
vault access by default.

**Platform Administrator** - Manages platform configuration and
operational support. - Must not have routine access to plaintext user
documents. - Uses privileged actions with strong authentication, reason
codes, and audit events.

**Support Operator** - Handles account and operational support. - Uses
least-privilege access. - Cannot bypass vault authorization or
encryption controls.

### 3.2 Authorization model

Use **RBAC plus resource-level authorization**.

RBAC answers: "What kind of operation can this authenticated actor
perform?"\
Resource authorization answers: "Can this actor perform it on this
particular user's resource?"

Every sensitive request must validate: 1. Authenticated principal. 2.
Account status. 3. Required permission. 4. Resource ownership or
explicit grant. 5. Grant scope and expiry, if applicable. 6. Resource
state (active, archived, deleted, revoked). 7. Additional verification
for high-risk actions.

Never trust `userId`, `ownerId`, `role`, or permission values supplied
by the browser. Derive identity from the authenticated server-side
principal and verify resource ownership in the service layer.

### 3.3 Permission vocabulary

Suggested permission identifiers: - `vault:read` - `vault:manage` -
`document:create` - `document:read` - `document:update` -
`document:delete` - `document:download` - `document:share` -
`reminder:manage` - `asset:manage` - `trusted_contact:manage` -
`emergency_policy:manage` - `emergency_request:create` - `audit:read` -
`platform:manage`

Avoid a single broad `ADMIN` permission for user data.

------------------------------------------------------------------------

## 4. System context and high-level architecture

### 4.1 System context

``` mermaid
flowchart LR
    U[Vault Owner] --> WEB[React Web Application]
    T[Trusted Contact / Recipient] --> WEB
    A[Platform Administrator] --> ADMIN[Admin Web Area]
    WEB --> API[Spring Boot REST API]
    ADMIN --> API
    API --> DB[(PostgreSQL)]
    API --> OBJ[(Private Object Storage)]
    API --> MAIL[Email Provider]
    API --> JOB[Background Job Worker]
    JOB --> DB
    JOB --> MAIL
    API --> OBS[Logs / Metrics / Traces]
    WEB -. Future client .-> RN[React Native App]
    RN -. Future .-> API
```

### 4.2 Logical architecture

``` mermaid
flowchart TB
    subgraph Clients
      WEB[React + TypeScript Web]
      FUTURE[Future React Native Client]
    end

    subgraph Edge
      NGINX[Nginx / TLS / Reverse Proxy]
    end

    subgraph Backend["Spring Boot Modular Monolith"]
      AUTH[Identity & Access]
      VAULT[Vault & Documents]
      REM[Reminders]
      ASSET[Life Assets]
      TRUST[Trusted Circle & Sharing]
      EMER[Emergency Access]
      AUDIT[Audit & Security]
      NOTIFY[Notifications]
      ADMIN[Administration]
    end

    subgraph Persistence
      PG[(PostgreSQL)]
      STORE[(Private Object Storage)]
    end

    WEB --> NGINX
    FUTURE -. future .-> NGINX
    NGINX --> AUTH
    AUTH --> VAULT
    AUTH --> REM
    AUTH --> ASSET
    AUTH --> TRUST
    AUTH --> EMER
    AUTH --> AUDIT
    AUTH --> NOTIFY
    AUTH --> ADMIN
    VAULT --> PG
    VAULT --> STORE
    REM --> PG
    ASSET --> PG
    TRUST --> PG
    EMER --> PG
    AUDIT --> PG
    NOTIFY --> PG
```

### 4.3 Deployment topology

Initial production topology: - Nginx terminates HTTPS and
reverse-proxies API requests. - React web assets are served as static
files by Nginx or a CDN. - Spring Boot runs as one application
process/container. - PostgreSQL runs as a managed database or a
separately maintained database host. - Object storage is private and
separate from PostgreSQL. - Background jobs initially run inside the
Spring Boot deployment using a controlled scheduler and database-backed
job/outbox records. - Email delivery uses an external SMTP/API
provider. - Backups and monitoring are configured before production
launch.

Do not expose PostgreSQL or object-storage administration endpoints to
the public internet.

------------------------------------------------------------------------

## 5. Technology stack

### 5.1 Initial web release

  -----------------------------------------------------------------------
  Layer                   Technology              Notes
  ----------------------- ----------------------- -----------------------
  Frontend                React + TypeScript      Component-driven SPA

  Build tool              Vite                    Fast local development
                                                  and production build

  Routing                 React Router            Protected and public
                                                  routes

  Server state            TanStack Query          API cache, retries,
                                                  invalidation

  Forms                   React Hook Form + Zod   Form state and client
                                                  validation

  UI                      Tailwind CSS or a       Establish design tokens
                          consistent component    
                          system                  

  HTTP                    Axios or native Fetch   Centralized auth/error
                          wrapper                 handling

  Backend                 Java + Spring Boot      Modular monolith

  API                     REST + JSON             Versioned under
                                                  `/api/v1`

  Persistence             Spring Data JPA         Use explicit SQL for
                                                  complex queries

  Database                PostgreSQL              Relational source of
                                                  truth

  Migrations              Flyway                  Version-controlled
                                                  schema

  Object storage          S3-compatible storage   MinIO locally; managed
                                                  S3/R2-compatible
                                                  service in production

  Authentication          Spring Security         Secure session or token
                                                  architecture

  Testing                 JUnit 5, Testcontainers Backend tests

  Frontend testing        Vitest, React Testing   Unit, component, and
                          Library, Playwright     E2E

  Reverse proxy           Nginx                   TLS, routing, static
                                                  assets

  Containers              Docker                  Repeatable deployments

  CI/CD                   GitHub Actions          Build, test, scan,
                                                  deploy
  -----------------------------------------------------------------------

### 5.2 Future mobile client

When the web release is stable: - React Native with TypeScript. - Reuse
API contracts, domain rules, validation semantics, and design tokens
where practical. - Do not share web-only components with React Native. -
Use platform-secure storage for refresh/session credentials and
encryption-key material. - Use OS biometric APIs only as a local unlock
factor, not as a replacement for server authentication. - Use encrypted
local storage if offline caching of sensitive data is introduced. -
Implement push notifications only with explicit permission and
privacy-safe notification text.

The mobile application must consume the same `/api/v1` backend. Do not
create a second backend for mobile.

### 5.3 Technology decision rules

-   Start with a modular monolith. Extract a service only when
    operational or team boundaries justify it.
-   Do not add Redis until there is a measured requirement for
    distributed caching, rate limiting, or job coordination.
-   Do not add Kafka/RabbitMQ for the MVP. Use a transactional outbox
    and scheduled worker first.
-   Do not store document binaries in PostgreSQL.
-   Do not use browser local storage for sensitive document contents,
    access tokens, or encryption secrets.
-   Do not introduce GraphQL unless a concrete use case outweighs REST
    simplicity.

------------------------------------------------------------------------

## 6. Backend modular monolith design

### 6.1 Module boundaries

Each module owns its domain logic and tables. Modules communicate
through explicit application services or internal domain events, not by
reaching into another module's repositories.

  -----------------------------------------------------------------------
  Module                              Owns
  ----------------------------------- -----------------------------------
  `identity`                          Users, credentials, sessions,
                                      verification

  `vault`                             Vaults, categories, documents,
                                      versions, storage references

  `reminders`                         Reminder definitions, schedules,
                                      delivery records

  `assets`                            Personal assets, policies,
                                      warranties, subscriptions

  `trustedcircle`                     Trusted contacts and invitations

  `sharing`                           Grants, share tokens, recipient
                                      access, revocation

  `emergency`                         Emergency policies, requests,
                                      approvals, release

  `notifications`                     Notification preferences,
                                      templates, outbox delivery

  `audit`                             Security and business audit events

  `admin`                             Platform configuration and
                                      controlled support actions
  -----------------------------------------------------------------------

### 6.2 Suggested package structure

``` text
com.lifnory
├── LifnoryApplication.java
├── shared
│   ├── config
│   ├── exception
│   ├── security
│   ├── validation
│   ├── pagination
│   ├── storage
│   └── event
├── identity
│   ├── api
│   ├── application
│   ├── domain
│   └── infrastructure
├── vault
│   ├── api
│   ├── application
│   ├── domain
│   └── infrastructure
├── reminders
├── assets
├── trustedcircle
├── sharing
├── emergency
├── notifications
├── audit
└── admin
```

Each module follows: - `api`: controllers, request/response DTOs. -
`application`: use cases and transaction orchestration. - `domain`:
entities, value objects, domain services, rules. - `infrastructure`: JPA
repositories, storage adapters, external providers.

### 6.3 Dependency rules

1.  API controllers call application services, not repositories
    directly.
2.  Domain logic must not depend on Spring MVC or storage SDKs.
3.  A module must not update another module's tables directly.
4.  Cross-module operations use public application interfaces or
    internal events.
5.  Shared code contains technical primitives only; it must not become a
    dumping ground for business logic.
6.  Use module-level architecture tests to prevent forbidden
    dependencies.

### 6.4 Transaction strategy

-   Use one PostgreSQL transaction for changes that belong to one
    business use case.
-   Never keep a database transaction open while a user uploads a large
    file.
-   Use an upload state machine to coordinate database metadata and
    object storage.
-   Use an outbox record in the same transaction as important business
    state changes.
-   Background workers process outbox records idempotently.
-   For workflows spanning modules, use explicit states and compensating
    actions rather than pretending multiple independent operations are
    one ACID transaction.

------------------------------------------------------------------------

## 7. Web frontend architecture

### 7.1 Application structure

``` text
src/
├── app/
│   ├── router/
│   ├── providers/
│   ├── layouts/
│   └── config/
├── components/
│   ├── ui/
│   ├── forms/
│   ├── feedback/
│   └── data-display/
├── features/
│   ├── auth/
│   ├── dashboard/
│   ├── vault/
│   ├── documents/
│   ├── reminders/
│   ├── assets/
│   ├── trusted-circle/
│   ├── sharing/
│   ├── emergency/
│   ├── security/
│   └── settings/
├── hooks/
├── lib/
│   ├── api/
│   ├── auth/
│   ├── validation/
│   ├── crypto/
│   └── utils/
├── types/
├── styles/
└── main.tsx
```

### 7.2 Frontend rules

-   Organize code by feature, not by a large collection of global page
    folders.
-   Keep API calls in feature-level API modules.
-   Keep server state in TanStack Query; do not mirror the entire server
    database in global React state.
-   Use React Context only for small app-wide concerns such as theme or
    current UI state.
-   Validate forms in the browser for usability and repeat validation on
    the server for security.
-   Use typed API request/response contracts.
-   Handle `401`, `403`, `404`, `409`, `422`, `429`, and `5xx`
    distinctly.
-   Never treat hiding a button as authorization.
-   Avoid putting sensitive document contents in analytics, browser
    logs, error traces, or session replay.
-   Use a restrictive Content Security Policy and avoid unsafe inline
    scripts.
-   Provide accessible keyboard navigation, visible focus, labels, and
    meaningful error messages.

### 7.3 Main web routes

``` text
/
 /login
 /register
 /verify-email
 /forgot-password
 /reset-password
 /app
 /app/dashboard
 /app/vault
 /app/vault/categories
 /app/documents
 /app/documents/:documentId
 /app/reminders
 /app/assets
 /app/trusted-circle
 /app/shares
 /app/security
 /app/activity
 /app/settings/profile
 /app/settings/security
 /app/settings/notifications
 /share/:shareToken
 /emergency/request/:requestId
 /admin
```

Protect application routes. Public share and emergency routes must use
separate, narrowly scoped authorization flows.

### 7.4 Key screens

**Authentication** - Sign in, registration, email verification, password
reset. - Session/device management. - Optional MFA setup.

**Dashboard** - Upcoming expiries and reminders. - Recently added
records. - Vault completeness prompts (without exposing sensitive
details in notifications). - Recent security activity. - Quick actions.

**Vault** - Category navigation. - Search and filters. - Document list
and detail. - Version history. - Upload progress and status. - Archive
and delete workflows.

**Reminders** - Upcoming, overdue, completed. - Create/edit reminder. -
Related document or asset. - Notification preferences.

**Assets** - Asset overview. - Asset details. - Linked documents. -
Warranty, policy, subscription, renewal dates.

**Trusted Circle** - Contact invitations. - Relationship and status. -
Permissions summary. - Revoke contact relationship.

**Sharing** - Create share grant. - Choose resource and permissions. -
Set expiry and recipient verification. - Review active shares and
revoke.

**Security Centre** - Active sessions/devices. - MFA and account
security. - Recent access events. - Recovery-key status (if client-side
encryption is enabled).

### 7.5 Design system direction

Brand: premium, calm, trustworthy, discreet.

Suggested initial design tokens: - Midnight Navy: `#142B3B` - Champagne
Gold: `#C6A66B` - Ivory: `#F6F4EF` - Sage Green: `#527C76` - Text
primary: `#1E2933` - Text secondary: `#64727D` - Border: `#E4E7E5` -
Danger: use an accessible restrained red token.

Typography: - Headings: Manrope or Plus Jakarta Sans. - Body/UI: Inter.

UX principles: - Avoid a generic wall of cards. - Prioritize clear
hierarchy, whitespace, legibility, and predictable navigation. - Use
tables for dense records and profile/detail layouts for individual
entities. - Confirm destructive actions. - Explain permissions in plain
language before sharing. - Show encryption and privacy status
accurately; never use decorative "secure" badges without a defined
technical meaning. - Responsive layout must support desktop, tablet, and
mobile browsers even before native mobile development.

------------------------------------------------------------------------

## 8. Data architecture

### 8.1 Data ownership

PostgreSQL stores: - User and account metadata. - Vault and category
metadata. - Document metadata and version references. - Reminder and
asset records. - Trusted contacts and share permissions. - Emergency
policies and request states. - Notification preferences and delivery
status. - Audit records and outbox events.

Object storage stores: - Encrypted document blobs. - Encrypted
preview/thumbnail blobs only if safely generated and required. - Other
binary attachments.

Do not store raw document bytes in PostgreSQL.

### 8.2 Entity relationship overview

``` mermaid
erDiagram
    USERS ||--o{ VAULTS : owns
    VAULTS ||--o{ VAULT_CATEGORIES : contains
    VAULTS ||--o{ DOCUMENTS : contains
    VAULT_CATEGORIES ||--o{ DOCUMENTS : classifies
    DOCUMENTS ||--o{ DOCUMENT_VERSIONS : has
    USERS ||--o{ REMINDERS : creates
    DOCUMENTS ||--o{ REMINDERS : may_link
    USERS ||--o{ LIFE_ASSETS : owns
    LIFE_ASSETS ||--o{ REMINDERS : generates
    LIFE_ASSETS ||--o{ DOCUMENTS : references
    USERS ||--o{ TRUSTED_CONTACTS : nominates
    USERS ||--o{ SHARE_GRANTS : creates
    DOCUMENTS ||--o{ SHARE_GRANTS : shared_by
    USERS ||--o{ EMERGENCY_POLICIES : configures
    EMERGENCY_POLICIES ||--o{ EMERGENCY_REQUESTS : governs
    USERS ||--o{ AUDIT_LOGS : performs
    USERS ||--o{ NOTIFICATION_PREFERENCES : configures
```

### 8.3 Database conventions

-   Use UUID primary keys.
-   Store timestamps in UTC using `TIMESTAMPTZ`.
-   Use `created_at`, `updated_at`, and where relevant `deleted_at`.
-   Use foreign keys and unique constraints for integrity.
-   Add indexes based on actual query patterns.
-   Use `version` columns for optimistic locking where concurrent edits
    are possible.
-   Use `CHECK` constraints for state/value invariants.
-   Use Flyway migrations; never rely on automatic schema generation in
    production.
-   Store enumerated states as constrained strings or PostgreSQL enums
    only after considering migration flexibility.
-   Do not use user-supplied filenames as object-storage paths.

### 8.4 Core PostgreSQL schema

The following is a starting schema, not a substitute for reviewing every
migration against the final domain model. Add indexes and constraints as
workflows are implemented.

``` sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(320) NOT NULL,
    password_hash TEXT NOT NULL,
    full_name VARCHAR(160) NOT NULL,
    phone_e164 VARCHAR(20),
    status VARCHAR(24) NOT NULL DEFAULT 'PENDING_VERIFICATION'
        CHECK (status IN ('PENDING_VERIFICATION','ACTIVE','LOCKED','DISABLED')),
    email_verified_at TIMESTAMPTZ,
    mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX uq_users_email_active ON users (lower(email))
    WHERE deleted_at IS NULL;

CREATE TABLE vaults (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_user_id UUID NOT NULL REFERENCES users(id),
    name VARCHAR(120) NOT NULL DEFAULT 'My Lifnory Vault',
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE','LOCKED','CLOSED')),
    encryption_mode VARCHAR(24) NOT NULL DEFAULT 'SERVER_ENCRYPTED'
        CHECK (encryption_mode IN ('SERVER_ENCRYPTED','CLIENT_SIDE_E2EE')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(owner_user_id)
);

CREATE TABLE vault_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vault_id UUID NOT NULL REFERENCES vaults(id),
    name VARCHAR(80) NOT NULL,
    slug VARCHAR(90) NOT NULL,
    icon_key VARCHAR(60),
    is_system BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(vault_id, slug)
);

CREATE TABLE documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vault_id UUID NOT NULL REFERENCES vaults(id),
    category_id UUID REFERENCES vault_categories(id),
    owner_user_id UUID NOT NULL REFERENCES users(id),
    display_name TEXT NOT NULL,
    description TEXT,
    document_type VARCHAR(60),
    issue_date DATE,
    expiry_date DATE,
    current_version_id UUID,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('UPLOADING','ACTIVE','ARCHIVED','DELETED','QUARANTINED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX ix_documents_vault_status ON documents(vault_id, status);
CREATE INDEX ix_documents_owner_expiry ON documents(owner_user_id, expiry_date)
    WHERE expiry_date IS NOT NULL AND deleted_at IS NULL;

CREATE TABLE document_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL REFERENCES documents(id),
    version_number INTEGER NOT NULL CHECK (version_number > 0),
    object_key TEXT NOT NULL UNIQUE,
    original_filename_encrypted TEXT,
    content_type VARCHAR(120),
    size_bytes BIGINT NOT NULL CHECK (size_bytes >= 0),
    checksum_sha256 VARCHAR(64),
    encryption_algorithm VARCHAR(40),
    encryption_metadata JSONB,
    upload_status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (upload_status IN ('PENDING','UPLOADED','VERIFIED','FAILED')),
    uploaded_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(document_id, version_number)
);
ALTER TABLE documents
    ADD CONSTRAINT fk_documents_current_version
    FOREIGN KEY (current_version_id) REFERENCES document_versions(id);

CREATE TABLE reminders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_user_id UUID NOT NULL REFERENCES users(id),
    document_id UUID REFERENCES documents(id),
    asset_id UUID,
    title VARCHAR(180) NOT NULL,
    description TEXT,
    due_at TIMESTAMPTZ NOT NULL,
    timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    recurrence_rule TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE','SNOOZED','COMPLETED','CANCELLED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_reminders_due ON reminders(status, due_at);

CREATE TABLE life_assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_user_id UUID NOT NULL REFERENCES users(id),
    asset_type VARCHAR(40) NOT NULL,
    name VARCHAR(160) NOT NULL,
    description TEXT,
    identifier_encrypted TEXT,
    provider_name VARCHAR(160),
    purchase_date DATE,
    expiry_date DATE,
    metadata_encrypted TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE','INACTIVE','ARCHIVED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE reminders
    ADD CONSTRAINT fk_reminders_asset
    FOREIGN KEY (asset_id) REFERENCES life_assets(id);

CREATE TABLE trusted_contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_user_id UUID NOT NULL REFERENCES users(id),
    contact_user_id UUID REFERENCES users(id),
    contact_email VARCHAR(320),
    display_name VARCHAR(160) NOT NULL,
    relationship VARCHAR(60),
    status VARCHAR(20) NOT NULL DEFAULT 'INVITED'
        CHECK (status IN ('INVITED','ACCEPTED','REVOKED','EXPIRED')),
    invited_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    accepted_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    CHECK (contact_user_id IS NOT NULL OR contact_email IS NOT NULL)
);
CREATE INDEX ix_trusted_contacts_owner ON trusted_contacts(owner_user_id, status);

CREATE TABLE share_grants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_user_id UUID NOT NULL REFERENCES users(id),
    document_id UUID NOT NULL REFERENCES documents(id),
    recipient_user_id UUID REFERENCES users(id),
    recipient_email VARCHAR(320),
    token_hash TEXT,
    permission VARCHAR(20) NOT NULL DEFAULT 'VIEW'
        CHECK (permission IN ('VIEW','DOWNLOAD')),
    expires_at TIMESTAMPTZ NOT NULL,
    max_access_count INTEGER,
    access_count INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE','REVOKED','EXPIRED','EXHAUSTED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    revoked_at TIMESTAMPTZ,
    CHECK (recipient_user_id IS NOT NULL OR recipient_email IS NOT NULL)
);
CREATE INDEX ix_share_grants_owner ON share_grants(owner_user_id, status);
CREATE INDEX ix_share_grants_expiry ON share_grants(expires_at) WHERE status = 'ACTIVE';

CREATE TABLE emergency_policies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_user_id UUID NOT NULL REFERENCES users(id),
    trusted_contact_id UUID NOT NULL REFERENCES trusted_contacts(id),
    delay_hours INTEGER NOT NULL CHECK (delay_hours >= 0),
    required_approvals INTEGER NOT NULL DEFAULT 1 CHECK (required_approvals > 0),
    policy_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (policy_status IN ('ACTIVE','PAUSED','REVOKED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE emergency_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    policy_id UUID NOT NULL REFERENCES emergency_policies(id),
    requester_user_id UUID NOT NULL REFERENCES users(id),
    reason TEXT NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING','CHALLENGE','DELAYED','APPROVED','REJECTED','CANCELLED','EXPIRED','RELEASED')),
    requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    eligible_at TIMESTAMPTZ,
    resolved_at TIMESTAMPTZ
);

CREATE TABLE notification_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    channel VARCHAR(20) NOT NULL CHECK (channel IN ('EMAIL','PUSH','IN_APP')),
    event_type VARCHAR(80) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(user_id, channel, event_type)
);

CREATE TABLE notification_outbox (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    aggregate_type VARCHAR(80) NOT NULL,
    aggregate_id UUID NOT NULL,
    event_type VARCHAR(100) NOT NULL,
    payload JSONB NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING','PROCESSING','SENT','FAILED')),
    attempts INTEGER NOT NULL DEFAULT 0,
    next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    sent_at TIMESTAMPTZ
);
CREATE INDEX ix_outbox_pending ON notification_outbox(status, next_attempt_at);

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id UUID REFERENCES users(id),
    owner_user_id UUID REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(80),
    resource_id UUID,
    outcome VARCHAR(20) NOT NULL CHECK (outcome IN ('SUCCESS','DENIED','FAILURE')),
    ip_address INET,
    user_agent TEXT,
    correlation_id VARCHAR(100),
    details JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_audit_owner_created ON audit_logs(owner_user_id, created_at DESC);
```

### 8.5 Schema implementation notes

-   The schema is intentionally a starting point. Add `sessions`,
    `email_verification_tokens`, `password_reset_tokens`,
    `mfa_recovery_codes`, `document_upload_sessions`,
    `emergency_approvals`, `share_access_logs`, `account_recovery`, and
    `idempotency_keys` as their features are implemented.
-   Store only hashes of one-time tokens. Never store raw verification,
    reset, or share tokens.
-   Encrypt sensitive identifiers and free-form metadata at the
    application layer where appropriate. Database encryption at rest is
    not a substitute for field-level protection.
-   Do not place plaintext Aadhaar, PAN, policy numbers, or similar
    identifiers in logs.
-   Define retention and deletion rules before production. Legal
    retention requirements may differ by data type and jurisdiction.
-   For high-sensitivity data, consider whether even category, filename,
    expiry date, and access pattern reveal private information.
-   Use soft deletion only where it serves a clear recovery or audit
    requirement; implement permanent deletion and object cleanup
    policies.

------------------------------------------------------------------------

## 9. Document upload and storage architecture

### 9.1 Upload workflow

``` mermaid
sequenceDiagram
    actor User
    participant Web
    participant API as Spring Boot API
    participant DB as PostgreSQL
    participant Store as Private Object Storage

    User->>Web: Select document
    Web->>API: POST /documents/upload-sessions
    API->>API: Authenticate and authorize
    API->>DB: Create PENDING document/version
    API-->>Web: Upload session + short-lived upload authorization
    Web->>Store: Upload binary to private object key
    Web->>API: POST /documents/upload-sessions/{id}/complete
    API->>Store: Verify object metadata/checksum
    API->>DB: Mark version VERIFIED and document ACTIVE
    API-->>Web: Document details
```

### 9.2 Upload controls

-   Allowlist supported file types; do not trust extension or browser
    MIME type alone.
-   Enforce configurable file-size limits.
-   Generate random object keys; never use a raw filename as a storage
    path.
-   Verify uploaded object size and checksum.
-   Keep objects private.
-   Use short-lived signed upload/download URLs only after
    authorization.
-   Quarantine suspicious files and scan them with an appropriate
    malware-scanning process.
-   Prevent archive bombs and unsafe decompression.
-   Apply rate limits and per-user storage quotas.
-   Clean up abandoned upload sessions and incomplete objects.
-   Do not mark a document active until the upload has been verified.
-   Use a safe `Content-Disposition` and
    `X-Content-Type-Options: nosniff` when serving files.
-   Do not render untrusted HTML/SVG/PDF inline without a deliberate
    safe-viewing strategy.

### 9.3 Object key strategy

Example opaque key:

``` text
vault-objects/{vaultUuid}/{randomUuid}/{versionUuid}.blob
```

Do not embed email, Aadhaar, PAN, names, document category, or original
filename in the object key.

### 9.4 Storage adapter

Create a backend interface such as:

``` java
public interface ObjectStorage {
    UploadAuthorization createUploadAuthorization(
        String objectKey, String contentType, long contentLength);

    StoredObjectHead head(String objectKey);

    DownloadAuthorization createDownloadAuthorization(
        String objectKey, Duration validity);

    void delete(String objectKey);
}
```

Implement `MinioObjectStorage` for local development and a production
S3-compatible adapter. Business modules depend on the interface, not the
provider SDK.

------------------------------------------------------------------------

## 10. Encryption and key management

### 10.1 Choose the security model deliberately

There are two distinct models:

**Model A --- Server-side encryption** - TLS protects data in transit. -
Object storage/database encryption at rest protects physical media. -
Backend services can generally access plaintext while processing
documents. - Easier to implement search, previews, OCR, support, and
recovery. - Does not provide zero-knowledge privacy from the service
operator.

**Model B --- Client-side end-to-end encryption (E2EE)** - The user's
browser encrypts document contents before upload. - The server stores
ciphertext and cannot normally decrypt document contents. - Requires a
carefully designed key hierarchy, recovery flow, sharing protocol, and
secure client delivery. - Server-side OCR, previews, content search, and
support become restricted or require explicit client-side processing. -
Password reset cannot magically restore a lost encryption key.

**Recommendation:** do not casually mix the two models. Decide the MVP
security promise before implementing upload. If the product's core
promise is that the platform cannot read user files, design E2EE from
the beginning and conduct a specialist security review. If that
expertise is not yet available, launch a clearly described
server-side-encrypted MVP and do not call it zero-knowledge or E2EE.

### 10.2 E2EE design requirements (if selected)

A reviewed design should include: - A high-entropy vault master key. - A
password-based key derivation function such as Argon2id with parameters
selected through current security guidance and performance testing. - A
unique random data-encryption key per file/version. - Authenticated
encryption such as AES-256-GCM with unique nonces. - Envelope
encryption: file key encrypted/wrapped by a vault key. - Versioned
cryptographic metadata and algorithm identifiers. - Secure key rotation
and rewrapping strategy. - Recovery key or trusted-device recovery
flow. - Secure document-sharing key wrapping for each recipient. -
Protection against nonce reuse, downgrade, tampering, and replay. -
Clear handling of password changes, password resets, account recovery,
and lost devices.

Do not invent cryptographic primitives or write custom cryptography. Use
maintained, reviewed libraries and platform cryptographic APIs. Keep
keys out of URLs, logs, analytics, crash reports, and ordinary browser
storage.

### 10.3 Web-specific risks

A browser E2EE client has a special trust problem: the server delivers
the JavaScript that performs encryption. A compromised deployment
pipeline or malicious script update could potentially capture keys or
plaintext. Mitigations include: - Strong CI/CD access controls and
protected releases. - Dependency pinning and supply-chain scanning. -
Strict CSP and minimal third-party scripts. - Reproducible build
practices where feasible. - Independent security review and penetration
testing. - Clear incident response and release-signing strategy.

### 10.4 Recovery principles

-   Account password reset and vault-key recovery are separate
    operations.
-   Explain clearly what happens if a user loses all devices and the
    recovery key.
-   Do not promise staff-assisted recovery if the architecture makes it
    impossible.
-   Offer a user-controlled recovery mechanism and test it before
    production.
-   Emergency access must not become an undocumented encryption
    backdoor.

------------------------------------------------------------------------

## 11. Authentication and application security

### 11.1 Authentication

For the web application, prefer a secure, server-managed session
using: - `HttpOnly`, `Secure`, and appropriate `SameSite` cookies. -
CSRF protection for state-changing requests when cookie authentication
is used. - Session rotation after login and privilege changes. - Idle
and absolute session expiry. - Session revocation on password reset or
suspicious activity. - Rate limiting on login, registration, reset, and
verification endpoints.

If a token-based architecture is selected, avoid storing long-lived
bearer tokens in `localStorage`. Use short-lived access tokens and a
carefully protected refresh mechanism. Document the threat model and
XSS/CSRF trade-offs before choosing.

### 11.2 Minimum security controls

-   TLS 1.2+ (prefer TLS 1.3 where supported).
-   Password hashing with Argon2id or a suitable Spring
    Security-supported adaptive password encoder.
-   Email verification.
-   Optional MFA, with stronger requirements for high-risk actions.
-   Brute-force protection and account lockout/throttling.
-   Server-side authorization on every protected endpoint.
-   CSRF protection where applicable.
-   Output encoding and input validation.
-   SQL injection protection through parameterized queries.
-   Strict CORS allowlist.
-   Content Security Policy and security headers.
-   Secrets stored in environment/secret manager, never source control.
-   Dependency and container image scanning.
-   Audit events for sensitive operations.
-   Backups encrypted and restoration-tested.
-   Admin MFA and least privilege.
-   No production personal data in development/test environments.

### 11.3 Sensitive actions requiring step-up verification

Require recent authentication or MFA for: - Changing email or
password. - Disabling MFA. - Creating or changing recovery settings. -
Sharing highly sensitive documents. - Creating or modifying
emergency-access policies. - Exporting large amounts of user data. -
Deleting the account or permanently deleting vault contents. -
Admin/support actions that change account security state.

### 11.4 Threat model

  -----------------------------------------------------------------------
  Threat                              Primary controls
  ----------------------------------- -----------------------------------
  Unauthorized account access         MFA, adaptive password hashing,
                                      rate limiting, session controls

  Broken object-level authorization   Owner checks, policy service,
                                      negative authorization tests

  Malicious file upload               Allowlist, size limits, quarantine,
                                      scanning, opaque storage keys

  Share-link leakage                  High-entropy token, hashed token
                                      storage, expiry, recipient
                                      verification, revocation

  XSS                                 Output encoding, CSP, dependency
                                      control, no unsafe HTML

  CSRF                                SameSite cookies, CSRF token,
                                      origin checks

  SQL injection                       Parameterized queries, ORM-safe
                                      patterns

  Insider access                      Least privilege, no routine
                                      plaintext access, audit, separation
                                      of duties

  Data loss                           Encrypted backups, versioning,
                                      restore drills

  Credential stuffing                 Rate limiting, breached-password
                                      checks where appropriate, MFA

  Cloud misconfiguration              Private buckets, IAM least
                                      privilege, configuration review

  Key loss (E2EE)                     Tested recovery design and clear
                                      user education

  Compromised web release             Protected CI/CD, code review,
                                      dependency controls, CSP, security
                                      review
  -----------------------------------------------------------------------

### 11.5 Privacy and compliance readiness

-   Publish a clear privacy policy and retention/deletion policy.
-   Collect only necessary personal data.
-   Provide account export and deletion workflows.
-   Record consent and communication preferences where required.
-   Define data-subject request handling.
-   Assess applicable Indian data-protection obligations (including the
    DPDP framework and rules in force at launch) with qualified legal
    counsel.
-   Review cross-border processing, subprocessors, breach response, and
    retention obligations.
-   Do not claim compliance or certification without an actual
    assessment.

------------------------------------------------------------------------

## 12. REST API architecture

### 12.1 API conventions

Base path: `/api/v1`

-   JSON request/response by default.
-   UUIDs for resource identifiers.
-   ISO-8601 timestamps in UTC.
-   Use pagination for collections.
-   Use consistent validation and error response structures.
-   Use idempotency keys for operations that may be retried.
-   Use optimistic concurrency (`ETag`/version) for conflicting updates
    where appropriate.
-   Do not expose database entities directly as API responses.
-   Never accept an owner ID as proof of ownership.

Example error:

``` json
{
  "type": "https://api.lifnory.example/errors/validation",
  "title": "Validation failed",
  "status": 422,
  "code": "VALIDATION_ERROR",
  "message": "Please review the highlighted fields.",
  "traceId": "correlation-id",
  "fieldErrors": [
    {
      "field": "expiryDate",
      "message": "Expiry date must not be before issue date."
    }
  ]
}
```

### 12.2 Endpoint catalogue

**Identity** \| Method \| Endpoint \| Purpose \| \|---\|---\|---\| \|
POST \| `/auth/register` \| Create account \| \| POST \| `/auth/login`
\| Authenticate \| \| POST \| `/auth/logout` \| End current session \|
\| POST \| `/auth/refresh` \| Refresh session/token if token model is
used \| \| POST \| `/auth/verify-email` \| Verify email token \| \| POST
\| `/auth/forgot-password` \| Request reset \| \| POST \|
`/auth/reset-password` \| Complete reset \| \| GET \| `/users/me` \|
Current profile \| \| PATCH \| `/users/me` \| Update profile \| \| GET
\| `/sessions` \| List active sessions \| \| DELETE \|
`/sessions/{sessionId}` \| Revoke session \|

**Vault and documents** \| Method \| Endpoint \| Purpose \|
\|---\|---\|---\| \| GET \| `/vault` \| Get current user's vault \| \|
GET \| `/vault/categories` \| List categories \| \| POST \|
`/vault/categories` \| Create category \| \| PATCH \|
`/vault/categories/{id}` \| Update category \| \| DELETE \|
`/vault/categories/{id}` \| Delete category if unused \| \| GET \|
`/documents` \| Search/list documents \| \| POST \|
`/documents/upload-sessions` \| Start upload \| \| POST \|
`/documents/upload-sessions/{id}/complete` \| Complete and verify upload
\| \| GET \| `/documents/{id}` \| Document metadata \| \| PATCH \|
`/documents/{id}` \| Update metadata \| \| POST \|
`/documents/{id}/download-authorizations` \| Request authorized download
\| \| POST \| `/documents/{id}/versions` \| Start new version \| \| GET
\| `/documents/{id}/versions` \| List versions \| \| POST \|
`/documents/{id}/archive` \| Archive \| \| DELETE \| `/documents/{id}`
\| Delete/soft-delete \|

**Reminders** \| Method \| Endpoint \| Purpose \| \|---\|---\|---\| \|
GET \| `/reminders` \| List reminders \| \| POST \| `/reminders` \|
Create reminder \| \| GET \| `/reminders/{id}` \| Reminder detail \| \|
PATCH \| `/reminders/{id}` \| Update reminder \| \| POST \|
`/reminders/{id}/complete` \| Complete \| \| POST \|
`/reminders/{id}/snooze` \| Snooze \| \| DELETE \| `/reminders/{id}` \|
Cancel/delete \|

**Life assets** \| Method \| Endpoint \| Purpose \| \|---\|---\|---\| \|
GET \| `/assets` \| List assets \| \| POST \| `/assets` \| Create asset
\| \| GET \| `/assets/{id}` \| Asset detail \| \| PATCH \|
`/assets/{id}` \| Update asset \| \| DELETE \| `/assets/{id}` \|
Archive/delete asset \|

**Trusted contacts and sharing** \| Method \| Endpoint \| Purpose \|
\|---\|---\|---\| \| GET \| `/trusted-contacts` \| List contacts \| \|
POST \| `/trusted-contacts/invitations` \| Invite contact \| \| POST \|
`/trusted-contacts/invitations/{id}/accept` \| Accept invitation \| \|
DELETE \| `/trusted-contacts/{id}` \| Revoke relationship \| \| POST \|
`/shares` \| Create share grant \| \| GET \| `/shares` \| List outgoing
shares \| \| POST \| `/shares/{id}/revoke` \| Revoke share \| \| GET \|
`/public/shares/{token}` \| Resolve a share after token validation \| \|
POST \| `/public/shares/{token}/verify` \| Recipient verification \|

**Emergency** \| Method \| Endpoint \| Purpose \| \|---\|---\|---\| \|
GET \| `/emergency/policies` \| List policies \| \| POST \|
`/emergency/policies` \| Create policy \| \| PATCH \|
`/emergency/policies/{id}` \| Update policy \| \| POST \|
`/emergency/requests` \| Initiate request \| \| GET \|
`/emergency/requests/{id}` \| Request status \| \| POST \|
`/emergency/requests/{id}/approve` \| Record approval \| \| POST \|
`/emergency/requests/{id}/reject` \| Reject \| \| POST \|
`/emergency/requests/{id}/cancel` \| Cancel \|

**Security and notifications** \| Method \| Endpoint \| Purpose \|
\|---\|---\|---\| \| GET \| `/audit-events` \| Current user's activity
\| \| GET \| `/notification-preferences` \| Get preferences \| \| PUT \|
`/notification-preferences` \| Update preferences \| \| GET \|
`/security/overview` \| Security settings summary \| \| POST \|
`/security/mfa/enrolment` \| Begin MFA enrolment \| \| POST \|
`/security/mfa/verify` \| Verify MFA enrolment \|

### 12.3 Example document API contract

Request:

``` http
POST /api/v1/documents/upload-sessions
Content-Type: application/json
```

``` json
{
  "displayName": "Vehicle Insurance",
  "categoryId": "8b2a8e0d-3a6f-4cc1-9d4a-5a1d8f1e0001",
  "documentType": "INSURANCE",
  "expiryDate": "2027-05-31",
  "file": {
    "filename": "insurance.pdf",
    "contentType": "application/pdf",
    "sizeBytes": 845221
  }
}
```

Response:

``` json
{
  "uploadSessionId": "d64f0b6b-5a5d-4a4e-9c0d-1c9e0a100001",
  "documentId": "2b2d80ef-1a2a-4a6f-9b31-1e6b9f100001",
  "versionId": "f6d6e8b1-6c1a-4f88-9c71-2f2f9a100001",
  "upload": {
    "method": "PUT",
    "url": "short-lived-upload-url",
    "expiresAt": "2026-11-20T10:15:00Z",
    "requiredHeaders": {
      "Content-Type": "application/pdf"
    }
  }
}
```

The example URL is a placeholder. The real API returns a
provider-generated, short-lived URL. Never log it.

### 12.4 Pagination

Example:

``` http
GET /api/v1/documents?page=0&size=20&sort=createdAt,desc
```

Response:

``` json
{
  "items": [],
  "page": 0,
  "size": 20,
  "totalItems": 0,
  "totalPages": 0
}
```

Apply maximum page size limits. For large datasets, consider cursor
pagination.

### 12.5 API documentation

-   Publish OpenAPI documentation for internal development.
-   Keep API examples and error schemas version-controlled.
-   Generate or validate TypeScript types from the OpenAPI contract
    where practical.
-   Do not expose internal admin endpoints in public API documentation
    unless intentionally required.

------------------------------------------------------------------------

## 13. Core workflows and state machines

### 13.1 Account registration

1.  User submits name, email, and password.
2.  Server validates input and checks rate limits.
3.  Server hashes password and creates a pending account.
4.  Server stores a hash of a random, single-use email-verification
    token.
5.  Verification email is sent through the outbox.
6.  User verifies email.
7.  Account becomes active and the initial vault is provisioned.
8.  User completes security setup.

Do not create an active account solely because the frontend displays a
success message.

### 13.2 Document upload

States: `PENDING_UPLOAD → UPLOADED → VERIFIED → ACTIVE`

Failure states: `FAILED`, `QUARANTINED`, `EXPIRED`

-   A document must not appear as available before verification.
-   Retries must be idempotent.
-   Abandoned uploads are cleaned up.
-   Storage failure must not leave a permanently active database record
    pointing to a missing object.

### 13.3 Share lifecycle

States: `ACTIVE → REVOKED | EXPIRED | EXHAUSTED`

-   Generate a cryptographically random high-entropy token.
-   Store only a secure hash of the token.
-   Apply recipient verification when required.
-   Enforce expiry and access count on every access.
-   Revocation takes effect immediately for future requests.
-   Record successful and denied access attempts.
-   Do not assume a downloaded copy can be recalled.

### 13.4 Reminder lifecycle

States: `ACTIVE → SNOOZED | COMPLETED | CANCELLED`

-   Store the intended timezone.
-   Persist the due instant in UTC.
-   Define recurrence semantics and daylight-saving behavior.
-   Use idempotent delivery keys to avoid duplicate notifications.
-   Recalculate schedules when due dates or timezone settings change.

### 13.5 Emergency access lifecycle

Suggested states: `PENDING → CHALLENGE → DELAYED → APPROVED → RELEASED`

Alternative terminal states: `REJECTED`, `CANCELLED`, `EXPIRED`

A robust flow: 1. Owner configures an emergency policy and nominated
contacts. 2. A contact submits a request with a reason. 3. System
verifies identity and policy eligibility. 4. Owner receives notification
through configured channels. 5. A cooling-off delay begins. 6. Owner can
cancel or challenge the request. 7. Required approvals are collected. 8.
The system releases only the resources and permissions explicitly
defined by the policy. 9. All actions are audited.

Emergency access must not silently bypass E2EE. If client-side
encryption is used, the emergency key-release model must be designed and
reviewed before this feature is built.

------------------------------------------------------------------------

## 14. Background processing and notifications

### 14.1 Initial job design

Use a database-backed outbox and scheduled worker for: - Email
verification. - Password reset messages. - Reminder delivery. -
Share-expiry processing. - Emergency workflow deadlines. - Abandoned
upload cleanup. - Storage deletion retries.

### 14.2 Reliability rules

-   Every job must be safe to retry.
-   Use unique event/delivery identifiers.
-   Implement bounded retries with backoff.
-   Move repeatedly failing events to a dead-letter state for operator
    review.
-   Record attempt count, last error code, and next attempt time.
-   Avoid storing unnecessary sensitive data in job payloads.
-   Never send sensitive document contents in email.

### 14.3 Notification privacy

Prefer messages such as "You have an important Lifnory reminder" rather
than exposing document names or personal identifiers on lock screens.
Let users configure channels and notification detail levels.

------------------------------------------------------------------------

## 15. Search, filtering, and metadata

MVP search can cover: - Display name. - Category. - Document type. -
Issue/expiry dates. - Asset name/type. - Reminder title and due date.

Search must be scoped to the authenticated owner's resources. Apply
pagination and query limits.

If E2EE is selected, server-side search over encrypted names/content is
not available by default. Options include: - Client-side search over
locally decrypted metadata. - Carefully designed blind indexes for
selected fields (which leak equality/frequency information and require
security review). - Search only on non-sensitive server-side metadata
with informed user consent.

Do not add OCR or AI extraction until data flow, consent, retention,
model-provider processing, and encryption implications have been
reviewed.

------------------------------------------------------------------------

## 16. Observability, audit, and operations

### 16.1 Application observability

Capture: - Structured application logs. - Request correlation ID. - API
latency and error rate. - Database connection pool metrics. - Background
job success/failure. - Object storage failures. - Authentication and
authorization failures. - Email delivery outcomes.

Do not log: - Passwords or password hashes. - Session cookies or bearer
tokens. - Raw share tokens. - Encryption keys. - Full document
contents. - Sensitive identifiers or unredacted request bodies.

### 16.2 Audit events

Audit at least: - Login success/failure and logout. - MFA
enrolment/disable. - Password/email changes. - Document
create/view/download/update/delete. - Share create/access/revoke. -
Trusted-contact changes. - Emergency policy/request/approval/release. -
Account export and deletion. - Privileged admin operations.

Audit logs should be append-oriented and access-controlled. Avoid
storing plaintext sensitive data in the `details` field.

### 16.3 Operational alerts

Set alerts for: - Elevated 5xx rate. - Database unavailable or
connection pool exhaustion. - Storage upload/download failures. -
Background queue/outbox backlog. - Email provider failure. - Backup
failure. - Disk usage and certificate expiry. - Repeated authentication
abuse.

------------------------------------------------------------------------

## 17. Testing strategy

### 17.1 Backend

-   Unit tests for domain rules.
-   Repository tests using PostgreSQL Testcontainers.
-   Controller/API integration tests.
-   Authorization tests for owner A attempting to access owner B's
    resources.
-   Upload workflow tests, including storage failures.
-   Outbox retry and duplicate-delivery tests.
-   Reminder timezone and recurrence tests.
-   Emergency state-transition tests.
-   Migration tests from an empty database and from the previous release
    schema.

### 17.2 Frontend

-   Component tests for forms, tables, dialogs, and error states.
-   API mocking for loading, empty, success, validation, and failure
    cases.
-   Accessibility checks for key workflows.
-   Playwright end-to-end tests for registration, login, upload,
    reminders, sharing, and revocation.
-   Browser security checks for cookies, CSP, and accidental local
    storage of secrets.

### 17.3 Security testing

Before production: - Threat-model review. - Dependency and container
scanning. - Secret scanning. - SAST and DAST. - OWASP ASVS-aligned
review. - Authorization/BOLA test suite. - File-upload abuse tests. -
Session and CSRF tests. - Penetration test by a qualified independent
party. - E2EE design and implementation review if E2EE is claimed.

### 17.4 Release quality gates

A release cannot proceed if: - Critical/high security findings remain
unresolved without formal risk acceptance. - Database migration fails. -
Backup restoration has not been tested. - Authorization tests fail. -
Sensitive values appear in logs. - Object storage is public. - Recovery
and deletion behavior is undocumented.

------------------------------------------------------------------------

## 18. Deployment and environments

### 18.1 Environments

  -----------------------------------------------------------------------
  Environment             Purpose                 Data
  ----------------------- ----------------------- -----------------------
  Local                   Developer workstation   Synthetic test data

  Development             Shared integration      Synthetic data

  Staging                 Production-like         Synthetic or carefully
                          validation              anonymized data

  Production              Real users              Real personal data
  -----------------------------------------------------------------------

Never copy production documents into local development or staging.

### 18.2 Docker services for local development

Suggested local services: - `web`: React/Vite development server. -
`api`: Spring Boot. - `postgres`: PostgreSQL. - `minio`: S3-compatible
object storage. - Optional mail catcher for development email testing.

### 18.3 Production deployment

A simple first production topology: 1. DNS points to the application
host or load balancer. 2. Nginx serves the web build and reverse-proxies
`/api`. 3. Spring Boot runs as a managed service/container. 4.
PostgreSQL is isolated from public access. 5. Object storage bucket is
private. 6. Secrets are injected at runtime from a secret manager or
protected environment. 7. GitHub Actions builds, tests, scans, and
deploys a versioned artifact. 8. Database migrations run as a controlled
deployment step. 9. Health checks verify readiness before traffic is
switched. 10. Rollback procedure is documented.

### 18.4 Backup and disaster recovery

-   Automated PostgreSQL backups with point-in-time recovery where
    supported.
-   Object-storage versioning or a suitable backup/replication policy.
-   Encrypt backups and restrict access.
-   Define Recovery Point Objective (RPO) and Recovery Time Objective
    (RTO).
-   Test restore procedures on a schedule.
-   Back up encryption-key recovery material according to the chosen
    security model.
-   A database backup without the corresponding object blobs is not a
    complete vault backup.
-   A blob backup without the metadata database is also insufficient.

### 18.5 CI/CD pipeline

``` mermaid
flowchart LR
    PUSH[Pull Request / Push] --> LINT[Lint & Format]
    LINT --> TEST[Unit & Integration Tests]
    TEST --> SCAN[Dependency / Secret / Image Scan]
    SCAN --> BUILD[Build Web & Spring Boot]
    BUILD --> ART[Versioned Artifacts]
    ART --> STAGE[Deploy Staging]
    STAGE --> E2E[Smoke & E2E Tests]
    E2E --> APPROVE[Production Approval]
    APPROVE --> PROD[Deploy Production]
    PROD --> VERIFY[Health Checks]
```

Deployment controls: - Protect the main branch. - Require code review. -
Use GitHub Actions OIDC or short-lived deployment credentials where
supported. - Do not commit `.env` files or cloud keys. - Pin action
versions. - Keep deployment logs free of secrets. - Tag releases and
retain the previous deployable artifact. - Use backward-compatible
database migrations where possible.

------------------------------------------------------------------------

## 19. Performance and scalability

Initial targets (validate with load testing): - Common authenticated API
requests: p95 under 500 ms excluding file transfer and external provider
latency. - Dashboard data should load with a small number of bounded API
calls. - Paginate all potentially large collections. - Avoid N+1 ORM
queries. - Stream large file transfers; do not load entire files into
application memory. - Use database indexes based on query plans. - Set
connection pool limits appropriate to PostgreSQL capacity. - Use CDN
caching only for public static assets, never private vault objects. -
Rate-limit expensive endpoints.

Scale in this order: 1. Profile slow requests and SQL. 2. Optimize
indexes and query plans. 3. Tune connection pools and JVM. 4. Move
static assets behind a CDN. 5. Separate background worker deployment if
job load affects API latency. 6. Add Redis only for measured use cases.
7. Extract a module into a service only when independent scaling or
ownership is justified.

------------------------------------------------------------------------

## 20. Edge cases and failure handling

  -----------------------------------------------------------------------
  Scenario                            Expected behavior
  ----------------------------------- -----------------------------------
  User refreshes during upload        Resume or safely retry using upload
                                      session

  Upload succeeds but completion API  Reconciliation job checks object
  fails                               and session state

  Database succeeds but object upload Mark failed/expired; clean metadata
  fails                               and retry safely

  Duplicate completion request        Idempotent response; do not create
                                      duplicate versions

  Same email registers twice          Generic response that avoids
                                      account enumeration

  User changes email                  Verify new address before switching
                                      primary email

  Share token is guessed              High entropy, hash at rest, rate
                                      limit, generic denial

  Share is revoked during active use  Reject subsequent requests; cannot
                                      revoke an already downloaded copy

  Owner deletes a document with       Revoke grants before deletion and
  active shares                       audit

  Reminder timezone changes           Recalculate future occurrences
                                      consistently

  Email provider is unavailable       Retry through outbox; show in-app
                                      status where appropriate

  Contact invitation is sent to wrong Allow revoke; do not expose vault
  address                             data before acceptance

  User loses password                 Account reset flow; handle
                                      encryption key separately

  User loses all E2EE recovery        Explain unrecoverability honestly;
  material                            do not fabricate recovery

  Emergency request conflicts with    Serialize state transition and
  owner cancellation                  enforce a single terminal outcome

  Admin account is compromised        MFA, least privilege, alerting,
                                      session revocation, incident
                                      response

  Storage provider is unavailable     Return safe retryable error;
                                      preserve pending state

  User deletes account                Revoke sessions/shares, schedule
                                      deletion, apply retention/legal
                                      holds transparently
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 21. Implementation roadmap

### Phase 0 --- Architecture and security decisions

Deliverables: - Confirm MVP scope. - Decide server-side encryption
versus E2EE. - Define threat model and data classification. - Confirm
hosting and object-storage provider. - Approve API conventions and
database migration strategy. - Create repository and CI checks.

**Exit criteria:** no unresolved foundational decision that would force
a vault data migration later.

### Phase 1 --- Foundation

Build: - React application shell and design system. - Spring Boot
modular structure. - PostgreSQL + Flyway. - Registration, verification,
login, logout. - Secure session management. - User profile and initial
vault provisioning. - Audit foundation. - Docker local development
environment.

**Exit criteria:** users can securely create accounts and access only
their own application workspace.

### Phase 2 --- Personal Vault

Build: - Categories. - Upload sessions. - Private object storage
adapter. - Document metadata and versions. - Download authorization. -
Archive/delete. - Search and pagination. - Storage quota and cleanup
jobs.

**Exit criteria:** upload, verify, list, view/download, version, and
delete workflows pass authorization and failure tests.

### Phase 3 --- Reminders and dashboard

Build: - Reminder CRUD. - Timezone-aware scheduling. - Notification
preferences. - Outbox worker and email integration. - Dashboard
summaries. - Upcoming/overdue views.

**Exit criteria:** no duplicate reminder deliveries in retry tests;
timezone cases are covered.

### Phase 4 --- Life assets and trusted circle

Build: - Asset records. - Insurance/warranty/subscription tracking. -
Linked documents and reminders. - Trusted-contact invitations. -
Permission explanations and revocation.

**Exit criteria:** contact relationships do not grant implicit vault
access.

### Phase 5 --- Secure sharing and emergency access

Build: - Time-limited share grants. - Recipient verification. - Access
count, expiry, revocation, audit. - Emergency policy and request state
machine. - Cooling-off and approval workflow.

**Exit criteria:** security review confirms no unintended privilege
escalation or encryption bypass.

### Phase 6 --- Production hardening

-   Independent security review/penetration test.
-   Backup and restore drills.
-   Privacy policy and operational procedures.
-   Monitoring and alerting.
-   Load tests.
-   Incident response playbook.
-   Production release.

### Phase 7 --- React Native mobile application (later)

Only after web APIs and domain workflows are stable: - Create React
Native TypeScript client. - Reuse API contracts and validation rules. -
Implement secure credential/key storage. - Add biometric local unlock if
appropriate. - Implement camera/document capture and upload. - Add push
notifications with privacy-safe payloads. - Add offline support only
after conflict and encryption behavior are designed. - Run
mobile-specific security and device testing.

------------------------------------------------------------------------

## 22. Repository strategy

A practical initial repository:

``` text
lifnory/
├── apps/
│   └── web/
├── services/
│   └── api/
├── infrastructure/
│   ├── docker/
│   ├── nginx/
│   └── scripts/
├── docs/
│   ├── architecture.md
│   ├── api-guidelines.md
│   ├── security-model.md
│   ├── data-classification.md
│   └── runbooks/
├── .github/
│   └── workflows/
├── docker-compose.yml
└── README.md
```

Alternative: separate repositories for web and API if independent
release permissions or teams require it. For an individual/small team, a
monorepo keeps API contracts, architecture, and release changes
coordinated.

### 22.1 Branching

-   `main`: production-ready.
-   Feature branches: `feature/<short-name>`.
-   Fix branches: `fix/<short-name>`.
-   Pull requests require tests and review.
-   Use semantic release tags such as `v0.1.0`.

------------------------------------------------------------------------

## 23. Configuration and secrets

Example environment variable names (values must be supplied securely):

``` dotenv
SPRING_PROFILES_ACTIVE=local
SERVER_PORT=8080

DB_HOST=localhost
DB_PORT=5432
DB_NAME=lifnory
DB_USERNAME=lifnory_app
DB_PASSWORD=<inject-secret>

OBJECT_STORAGE_ENDPOINT=http://localhost:9000
OBJECT_STORAGE_BUCKET=lifnory-private
OBJECT_STORAGE_ACCESS_KEY=<inject-secret>
OBJECT_STORAGE_SECRET_KEY=<inject-secret>

MAIL_HOST=<provider-host>
MAIL_PORT=<provider-port>
MAIL_USERNAME=<inject-secret>
MAIL_PASSWORD=<inject-secret>

APP_PUBLIC_URL=http://localhost:5173
APP_API_BASE_URL=http://localhost:8080/api/v1
```

-   Keep `.env.example` with placeholders only.
-   Add real `.env` files to `.gitignore`.
-   Use different credentials per environment.
-   Rotate credentials after suspected exposure.
-   Never use production secrets locally.
-   Restrict object-storage credentials to the minimum required bucket
    and operations.

------------------------------------------------------------------------

## 24. Definition of done

A feature is complete only when: - Business rules are documented. - API
contract and validation are implemented. - Authorization is enforced
server-side. - Database migration is included. - Audit requirements are
covered. - Loading, empty, success, and error UI states exist. - Unit
and integration tests pass. - Negative authorization tests pass for
sensitive resources. - Logs contain no secrets or unnecessary personal
data. - Accessibility and responsive behavior are checked. - Operational
impact and rollback are understood. - Documentation is updated.

------------------------------------------------------------------------

## 25. Architecture decisions to record (ADRs)

Create one short Architecture Decision Record for each important
decision:

  ADR       Decision
  --------- --------------------------------------------
  ADR-001   Modular monolith instead of microservices
  ADR-002   React web first; React Native later
  ADR-003   PostgreSQL as relational source of truth
  ADR-004   S3-compatible private object storage
  ADR-005   Server-side encryption vs client-side E2EE
  ADR-006   Web authentication/session strategy
  ADR-007   Database outbox for background delivery
  ADR-008   UUID identifiers and UTC timestamps
  ADR-009   Document upload state machine
  ADR-010   Emergency access and recovery model

An ADR should contain: context, options considered, decision,
consequences, security implications, and date.

------------------------------------------------------------------------

## 26. Immediate engineering decisions

Before writing production code, the project owner and technical lead
must explicitly confirm:

1.  **Encryption promise:** Is the first release server-side encrypted,
    or must the platform be unable to read document contents (E2EE)?
2.  **File storage provider:** Which S3-compatible production provider
    will be used?
3.  **Authentication:** Secure server-managed cookie session or a
    documented token-based design?
4.  **MVP scope:** Are trusted contacts and sharing part of the first
    public release, or a later phase?
5.  **Notifications:** Email only initially, or email plus in-app
    notifications?
6.  **Hosting:** Which production host/region and database offering meet
    the privacy, cost, backup, and operational needs?
7.  **Legal review:** Which Indian privacy and data-protection
    requirements apply to the launch model?

These decisions should be made before the corresponding implementation
begins. In particular, changing from server-readable storage to E2EE
later can require significant migration and product changes.

------------------------------------------------------------------------

## 27. Final architecture recommendation

Build Lifnory as a **React + TypeScript web application backed by a Java
Spring Boot modular monolith, PostgreSQL, and private S3-compatible
object storage**.

Keep the first release focused: 1. Secure account and session
management. 2. Personal vault and document lifecycle. 3. Reliable
reminders and dashboard. 4. Audit and security controls.

Then introduce assets, trusted contacts, secure sharing, and emergency
access in deliberate phases.

Design every backend API so the future React Native application can use
it unchanged. Do not build mobile-specific backend logic now. Keep
domain rules in Spring Boot, keep the web client thin, and treat
privacy, recovery, deletion, and authorization as core product
features---not finishing touches.

**Lifnory --- Your Life. Securely in One Place.**
