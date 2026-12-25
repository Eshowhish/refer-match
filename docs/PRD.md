# Product Requirements Document (PRD): ReferMatch (熟人推薦技能媒合平台)

- **Version**: v2.0 (Minimalist Dual-Entry UX: 找專家 / 找案子)
- **Status**: Live on Railway + LINE OA/LIFF
- **Target Carrier**: Mobile-First Web App (PWA) + LINE Official Account & LIFF

### V2 UX Simplification Principles
- **Dual-Entry Home Screen**: Users see only two primary choices on entry — **找專家** (discover 1st/2nd-degree experts or broadcast a LINE request) and **找案子** (browse 1st/2nd-degree open needs to self-pitch or refer a trusted expert).
- **Everyone Can Be an Expert**: Users can publish their own expertise profile (`claimedByUserId` on `ProviderProfile`) to appear directly in friends' searches and 1-tap self-pitch (`毛遂自薦`) on network jobs, while preserving proxy provider cards for non-digital pros.

---

## 1. Problem Statement & Core Value Proposition
When people need high-trust local services (e.g., plumbers, electricians, AC repair, cleaners, tutors), public search and anonymous review platforms carry high risks of fake reviews, price gouging, and poor workmanship. Meanwhile, trustworthy providers often exist within **2nd-degree social networks ("a friend's friend")**, invisible to the seeker.

**ReferMatch** unlocks 1st- and 2nd-degree trusted referrals with:
1. **Zero-cold-start discovery**: Search friends' "Pocket Lists" (`口袋好名單`) or broadcast a 1-tap "Referral Request Card" (`求推薦卡`) via LINE without forcing friends to download an app.
2. **Social accountability ("Acquaintance Face")**: Auto-generated Referral Passes (`熟人引薦憑證`) let providers know *who* introduced the client, discouraging overcharging or sloppy work.
3. **Frictionless gratitude**: Light "Thank-You Coffee Points" (`感謝咖啡金/點數`) reward helpful connectors without awkward "profiting off friends" stigma or contractor liability.

---

## 2. Target Domain (V1 MVP)
- **Primary Focus**: Local Life & Home Services (`水電維修`, `冷氣家電`, `居家清潔`, `裝修木工`, `家教/保母`).
- **Extensibility**: Skill taxonomy and provider profiles use generic `Category -> Tag` and `ServiceArea` schemas so V2 can expand seamlessly into professional freelancing (design, software, consulting).

---

## 3. Core Mechanics & Product Decisions

### 3.1 Hybrid Social Graph & Cold-Start Engine
- **Pocket List Search (主動搜二度人脈)**: Users add trusted providers to their personal Pocket List. Connected friends (1st-degree) and friends-of-friends (2nd-degree, `Seeker -> Friend A -> Friend B -> Provider`) can search by **Skill + Region** and see the exact trust path.
- **Viral Referral Request Card (求推薦卡向外擴散)**: When search yields no match, the seeker generates a Request Card link shared to LINE. Recipients open the mobile web link (no app install required) to either:
  - Recommend a provider directly (creating a proxy card), or
  - Forward the card 1 hop further to someone who knows one.
  - Every completed recommendation/forward automatically records the new trust edge in the social graph.

### 3.2 Supply-Side Cold Start: Proxy Cards & Later Claiming
- **Proxy Provider Card (`待認領師傅名片`)**: Referrers create a provider entry in <30 seconds by filling:
  - Display Name / Title (e.g., `陳師傅 - 竹北水電`)
  - Skill Categories & Service Regions
  - Contact Method (Phone / LINE ID)
  - Endorsement Tier (`PERSONALLY_HIRED` vs. `ACQUAINTANCE_ONLY`) & 1-sentence review.
- **1-Click Claim (`事後認領`)**: When contacted, providers receive a claim link to verify their phone/LINE and manage their availability and reputation.

### 3.3 Connection Flow & "Referral Pass" (`自動引薦憑證制`)
- **Instant Unlock within 2 Degrees**: Seekers within 1–2 degrees unlock provider contact info immediately (preventing bottlenecks during urgent repairs), while enforcing per-user daily unlock rate limits to prevent scraping.
- **Auto Referral Pass & Notification**: Unlocking generates a shareable **Referral Pass** (e.g., *"由 [阿華] 背書推薦・經好友 [小明] 引薦"*) ready to copy/send to the provider's LINE/SMS, and notifies the intermediary friend(s) for tracking.

### 3.4 Trust Weighting & Relationship-Safe Feedback
- **Endorsement Tiers**:
  - `PERSONALLY_HIRED` (親自雇用過): High ranking weight; eligible for full completion rewards.
  - `ACQUAINTANCE_ONLY` (認識但未雇用): Lower weight; clearly badged in UI.
- **Dual-Track Post-Job Feedback**:
  - **Public Vouch (`公開疊加好評`)**: Adds another verified `PERSONALLY_HIRED` node to the provider's card.
  - **Private Quality Flag (`私密踩雷回報`)**: Visible **only** to platform scoring (never shown publicly to avoid embarrassing the referring friend). Repeated private flags automatically demote or suspend the provider.

### 3.5 Incentive Model & V1 Payment Boundary
- **Framing & Liability**: Rewards are positioned as **"Thank-You Coffee Points" (`感謝咖啡金點數`)** with an explicit platform disclaimer: *referrers share personal experience in good faith and bear zero joint liability for service execution or pricing*.
- **V1 Lightweight Ledger (No Payment Escrow)**:
  - Service fees are settled directly offline between seeker and provider.
  - After seeker confirms job completion (with optional provider confirmation), the platform ledger records Thank-You Points for the intermediary chain.
  - **Out of Scope for V1**: Online escrow, credit card / LINE Pay top-ups, and automated cash payouts (deferred to V2 once match volume is validated).

---

## 4. Core User Journey

```mermaid
flowchart TD
    A["Seeker needs Plumber in Hsinchu"] --> B{"Search 1st/2nd-Degree Pocket Lists"}
    B -- "Match Found" --> C["View Trust Chain & Endorsement Tier"]
    B -- "No Match" --> D["Generate & Share 'Request Card' to LINE"]
    D --> E["Friend recommends Proxy Provider Card via Web Link"]
    E --> C
    C --> F["Unlock Contact -> Generate 'Referral Pass' & Notify Connector"]
    F --> G["Contact Provider via LINE/Phone & Complete Repair Offline"]
    G --> H{"Post-Job Feedback"}
    H -- "Great Service" --> I["Public Vouch + Credit Thank-You Coffee Points"]
    H -- "Bad Experience" --> J["Private Platform Flag (Silent Demotion, No Social Awkwardness)"]
```

---

## 5. Core Data Entities (Conceptual)
- `User`: `id`, `display_name`, `avatar_url`, `line_id / auth_provider`, `region`, `points_balance`
- `Friendship`: `user_a_id`, `user_b_id`, `source` (`INVITE_LINK`, `REQUEST_CARD_CHAIN`), `created_at`
- `ProviderProfile`: `id`, `name`, `phone`, `line_contact`, `categories[]`, `service_areas[]`, `claim_status` (`UNCLAIMED`, `CLAIMED`), `claimed_by_user_id`, `hidden_trust_score`, `status` (`ACTIVE`, `SUSPENDED`)
- `Endorsement` (Pocket List Edge): `id`, `referrer_user_id`, `provider_id`, `tier` (`PERSONALLY_HIRED`, `ACQUAINTANCE_ONLY`), `comment`, `created_at`
- `ReferralRequest` (求推薦卡): `id`, `seeker_user_id`, `category`, `service_area`, `description`, `share_token`, `status` (`OPEN`, `MATCHED`, `CLOSED`)
- `ReferralLead` (引薦憑證紀錄): `id`, `pass_code`, `seeker_user_id`, `provider_id`, `connector_chain_user_ids[]`, `request_id`, `status` (`UNLOCKED`, `COMPLETED`, `CANCELLED`)
- `Feedback`: `id`, `lead_id`, `is_positive`, `public_comment`, `private_flag_reason`
- `RewardLedger`: `id`, `user_id`, `lead_id`, `points_delta`, `reason`

---

## 6. MVP Scope Boundaries

| In Scope (V1 MVP) | Out of Scope (Deferred to V2+) |
| :--- | :--- |
| LINE / OAuth quick login & mobile-first PWA UI | Native iOS / Android App Store binaries |
| 1st & 2nd-degree BFS graph search by skill + area | 3rd+ degree open marketplace search |
| Proxy Provider Card creation & Pocket List management | Mandatory provider KYC / business license upload |
| Shareable Request Card (`求推薦卡`) web link flow | Built-in real-time IM chatroom (use LINE/Phone handoff) |
| Referral Pass (`熟人引薦卡`) generation & unlock limits | Online service fee escrow, invoicing & cash withdrawals |
| Post-job Public Vouch / Private Flag + Points Ledger | Automated coupon redemption API integration |
