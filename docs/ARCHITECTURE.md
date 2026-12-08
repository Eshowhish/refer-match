# Technical Architecture Document: ReferMatch (V1 MVP)

- **Version**: v1.0
- **Status**: Approved (Option A: Next.js Full-Stack Modular Monolith + PostgreSQL)
- **Product Spec**: [PRD.md](./PRD.md)

---

## 1. Architectural Principles

1. **AI-Friendly, Single-Language Full-Stack**: End-to-end TypeScript in a single repository eliminates cross-repo contract drift and maximizes static verification (`tsc`, ESLint, Vitest, Playwright).
2. **Modular Monolith with Strict Boundaries**: Keep all business rules (2-hop search, unlock quotas, trust scoring, points ledger) inside `src/server/services/`. Route Handlers, Server Actions, and UI components are thin adapters only.
3. **LINE-First Viral Sharing**: Shareable links (`求推薦卡`, `熟人引薦憑證`) use Next.js Server-Side Rendering (SSR) with dynamic Open Graph metadata and OG images so LINE chats render rich preview cards.
4. **Privacy & Trust by Design**: Sensitive fields (`hidden_trust_score`, `private_flag_reason`, and un-unlocked provider `phone`/`line_contact`) are stripped at the Service/DTO layer and never serialized to the client.
5. **KISS & YAGNI**: Use PostgreSQL for 2-hop social graph queries, rate-limit accounting, and ACID ledger transactions. Defer Graph DBs, Redis clusters, and separate microservices until post-PMF scale demands them.

---

## 2. Tech Stack Summary

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Framework** | Next.js 15+ (App Router, React 19, TypeScript strict) | Unified full-stack, native SSR + dynamic OG image generation for LINE sharing, PWA support. |
| **UI & Styling** | Tailwind CSS + shadcn/ui | Rapid mobile-first UI (390px–430px primary viewport), accessible primitives, zero vendor lock-in. |
| **Database** | PostgreSQL 16 | ACID transactions for points ledger & unlock quotas; fast 2-hop SQL JOIN/CTE graph queries. |
| **ORM** | Prisma ORM | Highly readable `schema.prisma` for PM/architecture reviews; mature migrations; typed `$queryRaw` for 2-hop SQL. |
| **Authentication** | Auth.js (NextAuth v5) + Prisma Adapter | Native LINE Login OAuth provider + gated Dev Mock Credentials login for local/E2E testing. |
| **Validation** | Zod | Shared runtime validation for API payloads, Server Actions, and environment variables. |
| **Testing** | Vitest (Unit/Integration) + Playwright (Mobile E2E) | Fast feedback loop for domain logic and mobile user journeys. |
| **Deployment** | Docker (Next.js `standalone`) on Container PaaS (Zeabur / Railway) + Managed PostgreSQL | Predictable persistent Node.js runtime, no serverless cold-start or DB connection-pool headaches. |

---

## 3. System Architecture

```mermaid
flowchart LR
    subgraph Client["Mobile-First Client (PWA / LINE In-App Browser)"]
        UI["React UI (Server & Client Components)"]
    end

    subgraph App["Next.js Modular Monolith (Node.js Container)"]
        SSR["SSR Pages & Dynamic OG Image (/r/[token], /pass/[code])"]
        API["Route Handlers & Server Actions (Zod Validation)"]
        Auth["Auth.js (LINE OAuth + Dev Mock)"]
        Svc["Domain Services (GraphSearch, Unlock, RequestCard, Feedback, Ledger)"]
        ORM["Prisma Client & Typed Raw SQL"]
    end

    subgraph DB["PostgreSQL 16"]
        Tables["Relational Tables & Composite Indexes"]
    end

    UI --> SSR
    UI --> API
    UI --> Auth
    SSR --> Svc
    API --> Svc
    Auth --> ORM
    Svc --> ORM
    ORM --> Tables
```

---

## 4. Repository & Directory Structure

```text
refer-match/
├── docs/
│   ├── PRD.md
│   └── ARCHITECTURE.md
├── prisma/
│   ├── schema.prisma          # Single source of truth for data model
│   ├── migrations/            # Versioned SQL migrations
│   └── seed.ts                # Deterministic demo/test seed data
├── public/
│   ├── manifest.json          # PWA manifest
│   └── icons/                 # Mobile PWA icons
├── src/
│   ├── app/                   # Next.js App Router (pages, layouts, API routes)
│   │   ├── (main)/            # Authenticated mobile-first app shell (Bottom Nav)
│   │   ├── r/[token]/         # Public SSR Request Card + opengraph-image.tsx
│   │   ├── pass/[code]/       # Referral Pass view
│   │   ├── claim/[token]/     # Provider 1-click claim flow
│   │   └── api/               # REST Route Handlers (Auth, webhooks, health)
│   ├── components/            # Reusable UI components (shadcn/ui + feature components)
│   ├── lib/                   # Shared pure utilities (taxonomy, formatting, env validation)
│   └── server/
│       ├── auth.ts            # Auth.js configuration
│       ├── db.ts              # Prisma client singleton
│       ├── dto/               # Explicit response DTOs (privacy projection)
│       └── services/          # Core domain logic (purely testable)
│           ├── graph-search.service.ts
│           ├── provider.service.ts
│           ├── request-card.service.ts
│           ├── unlock-pass.service.ts
│           ├── feedback-ledger.service.ts
│           └── notification.service.ts
├── tests/
│   ├── integration/           # Vitest service + PostgreSQL tests
│   └── e2e/                   # Playwright mobile viewport E2E specs
├── docker-compose.yml         # Local PostgreSQL for dev & integration tests
├── Dockerfile                 # Production standalone build
├── .env.example               # Required environment variable template
└── AGENTS.md
```

### App Router Conventions (Preventing Boundary Chaos)
- **Server Components by default**: Fetch initial page data via `src/server/services/*` directly in Server Components.
- **Client Components (`"use client"`)**: Strictly for interactive forms, drawers, copy-to-clipboard, and optimistic UI.
- **Mutations**: Use Server Actions or Route Handlers that validate inputs with Zod, verify session via `auth()`, delegate to `src/server/services/*`, and return typed DTOs.

---

## 5. Data Model & Indexing Strategy

Mapped directly to [PRD.md Section 5](./PRD.md#5-core-data-entities-conceptual), with structural refinements for query speed and data integrity:

| Entity | Key Columns & Constraints | Indexing / Design Notes |
| :--- | :--- | :--- |
| `User` | `id`, `displayName`, `avatarUrl`, `lineUserId?` (unique), `region`, `pointsBalance` (int, default 0) | Auth.js `Account`/`Session` tables linked via `userId`. |
| `Friendship` | `userId`, `friendId`, `source` (`INVITE_LINK`, `REQUEST_CARD_CHAIN`), `createdAt` | **Bidirectional directed rows** (`(A,B)` and `(B,A)` inserted atomically in one transaction). `@@unique([userId, friendId])` enables fast, branch-free 2-hop SQL JOINs. |
| `ProviderProfile` | `id`, `name`, `phone?`, `lineContact?`, `categories` (`String[]`), `serviceAreas` (`String[]`), `claimStatus` (`UNCLAIMED`, `CLAIMED`), `claimedByUserId?`, `hiddenTrustScore` (int, default 100), `status` (`ACTIVE`, `SUSPENDED`) | PostgreSQL GIN indexes on `categories` and `serviceAreas`. `phone`/`lineContact` excluded from search DTOs until unlocked. |
| `ProviderClaimToken` | `id`, `providerId`, `token` (unique), `expiresAt`, `usedAt?` | Enables 1-click provider claim link verification. |
| `Endorsement` | `id`, `referrerUserId`, `providerId`, `tier` (`PERSONALLY_HIRED`, `ACQUAINTANCE_ONLY`), `comment`, `createdAt` | `@@unique([referrerUserId, providerId])`; index on `(referrerUserId)` and `(providerId)`. |
| `ReferralRequest` | `id`, `seekerUserId`, `category`, `serviceArea`, `description`, `shareToken` (unique), `status` (`OPEN`, `MATCHED`, `CLOSED`) | Indexed on `shareToken` for fast public SSR lookup. |
| `ReferralLead` | `id`, `passCode` (unique), `seekerUserId`, `providerId`, `connectorChainUserIds` (`String[]`), `requestId?`, `status` (`UNLOCKED`, `COMPLETED`, `CANCELLED`), `createdAt` | Composite index `(seekerUserId, createdAt)` for daily unlock quota enforcement. |
| `Feedback` | `id`, `leadId` (unique), `isPositive`, `publicComment?`, `privateFlagReason?`, `createdAt` | 1:1 with `ReferralLead`. `privateFlagReason` never returned to client APIs. |
| `RewardLedger` | `id`, `userId`, `leadId`, `pointsDelta`, `reason`, `idempotencyKey` (unique), `createdAt` | Append-only ledger; `idempotencyKey` prevents duplicate point credits. |
| `Notification` | `id`, `userId`, `type`, `payload` (JSONB), `readAt?`, `createdAt` | In-app notification center for connector alerts on pass unlock / completion. |

---

## 6. Core Technical Designs

### 6.1 1st & 2nd-Degree Graph Search (`GraphSearchService`)
Using bidirectional `Friendship` rows, a single parameterized PostgreSQL CTE resolves 1st- and 2nd-degree matches without `OR` scans:
1. **1st-degree candidates**: `Friendship (userId = :me)` -> `Endorsement` -> `ProviderProfile (status = 'ACTIVE' AND category/area match)`.
2. **2nd-degree candidates**: `Friendship f1 (f1.userId = :me)` -> `Friendship f2 (f2.userId = f1.friendId AND f2.friendId != :me)` -> `Endorsement` -> `ProviderProfile`.
3. **Deduplication & Ranking**: Group by `providerId`, keeping the shortest trust path (`degree = 1` over `2`) and highest `tier` (`PERSONALLY_HIRED` over `ACQUAINTANCE_ONLY`), then sort by:
   - `degree ASC`
   - `best_tier DESC` (`PERSONALLY_HIRED` first)
   - `hidden_trust_score DESC` (server-side ordering only; score omitted from response)
   - `endorsement_count DESC`

### 6.2 Contact Unlock, Rate Limiting & Referral Pass (`UnlockPassService`)
To prevent scraping and race conditions during urgent unlocks:
- Execute inside a PostgreSQL transaction with a per-user advisory lock (`pg_advisory_xact_lock(hashtext(userId))`).
- **Idempotent re-unlock**: If the seeker already unlocked this provider recently (e.g., active `ReferralLead`), return the existing pass without consuming quota.
- **Daily Quota**: Count `ReferralLead` rows created by `seekerUserId` in the last 24 hours. Reject with `429 Too Many Requests` if count >= `DAILY_UNLOCK_LIMIT` (default `5`, configurable via env).
- **Pass & Notification**: Create `ReferralLead` with short human-friendly `passCode`, generate copyable LINE/SMS referral text, and insert in-app `Notification` records for every user in `connectorChainUserIds`.

### 6.3 Viral Request Card & LINE OG Sharing (`RequestCardService`)
- Public SSR route `/r/[token]` renders the request summary (category, region, seeker display name, first-name only privacy option) with dynamic `generateMetadata` and `opengraph-image.tsx`.
- **LINE In-App Browser Flow**:
  - Viewing the card requires **no login**.
  - Clicking **"推薦認識的師傅"** (create proxy card) or **"幫轉傳給朋友"** triggers LINE OAuth with `callbackUrl=/r/[token]?action=...`.
  - Submitting a proxy recommendation or forwarding automatically records the `Friendship` edge (`source = REQUEST_CARD_CHAIN`) in a transaction.

### 6.4 Dual-Track Feedback, Silent Demotion & Points Ledger (`FeedbackLedgerService`)
- **Public Vouch (`isPositive = true`)**:
  - Transactionally marks `ReferralLead.status = 'COMPLETED'`, upserts seeker's `PERSONALLY_HIRED` `Endorsement`, and writes `RewardLedger` entries + increments `User.pointsBalance` for intermediary connector(s) using `idempotencyKey = "complete:{leadId}:{userId}"`.
  - Reward weight respects PRD rules: `PERSONALLY_HIRED` referrers receive full coffee points (e.g., `100`), `ACQUAINTANCE_ONLY` receive reduced points (e.g., `30`).
- **Private Quality Flag (`isPositive = false`)**:
  - Stores `privateFlagReason` strictly for internal scoring; never displayed to any user.
  - Decrements `ProviderProfile.hiddenTrustScore` (e.g., `-40`).
  - **Auto-Suspension Rule**: If `hiddenTrustScore <= 20` OR `>= 2` distinct seekers submit private flags for the same provider within 90 days, automatically set `ProviderProfile.status = 'SUSPENDED'`.

---

## 7. Security, Privacy & Configuration

- **LINE Integration V1 Boundary**:
  - Standard LINE Login OAuth 2.0 + Web Share API / LINE share intent URL (`https://line.me/R/msg/text/?...`) + dynamic SSR OG cards + in-app notifications.
  - LINE LIFF SDK and LINE Messaging API push notifications are deferred to V2.
- **Dev Mock Auth Guardrail**:
  - Local development supports instant switching between seeded personas (e.g., Seeker, Friend A, Friend B) via Auth.js Credentials Provider.
  - Strictly disabled unless `NODE_ENV !== "production"` AND `ENABLE_DEV_AUTH="true"`.
- **Secrets & Environment Validation**:
  - `.env` is gitignored; `.env.example` documents all variables (`DATABASE_URL`, `AUTH_SECRET`, `AUTH_LINE_ID`, `AUTH_LINE_SECRET`, `NEXT_PUBLIC_APP_URL`, `DAILY_UNLOCK_LIMIT`, `ENABLE_DEV_AUTH`).
  - `src/lib/env.ts` validates required env vars via Zod at startup.

---

## 8. Vertical Slice Implementation Roadmap

Each milestone is independently testable and verified with automated tests before committing:

| Milestone | Scope | Verification Criteria |
| :--- | :--- | :--- |
| **M1: Foundation** | Next.js + Tailwind/shadcn scaffold, `docker-compose.yml` Postgres, Prisma schema + seed, Auth.js (LINE + Dev Mock), Vitest & Playwright setup. | `tsc --noEmit`, build succeeds, Dev Mock login works in mobile viewport. |
| **M2: Pocket List & Proxy Cards** | Create/edit Proxy Provider Cards (<30s form), manage personal Pocket List, 1-click Provider Claim link (`/claim/[token]`). | Integration tests for CRUD + claim state transition; mobile E2E test. |
| **M3: Social Graph & 2-Hop Search** | Friend invite links (`Friendship` bidirectional edges), 1st/2nd-degree search by Category + Region with trust chain UI. | Integration tests verifying 1st/2nd degree ranking, 3rd-degree exclusion, and hidden contact privacy. |
| **M4: Viral Request Card & LINE OG** | Create Request Card, public SSR `/r/[token]` + dynamic OG image, web link recommend & 1-hop forward creating graph edges. | OG meta tags & image render verified; E2E flow from share link to new proxy card. |
| **M5: Unlock, Referral Pass & Alerts** | Rate-limited contact unlock, copyable Referral Pass (`/pass/[code]`), connector in-app notification center. | Concurrency/quota integration test (blocks >5/day); E2E unlock & copy pass flow. |
| **M6: Feedback, Demotion & Ledger** | Dual-track post-job feedback, atomic Thank-You Points ledger, silent auto-suspension on private flags, PWA manifest & polish. | Integration tests for idempotent points credit & auto-suspend threshold; full journey E2E. |
