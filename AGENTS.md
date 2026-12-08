# ReferMatch Project Guidelines

## Project Overview
ReferMatch is a mobile-first Web App (PWA) for trusted 1st- and 2nd-degree acquaintance skill matching (starting with local home services).
- **Source of Truth for Product Requirements**: `docs/PRD.md`
- **Architecture & Tech Stack**: `docs/ARCHITECTURE.md`

## Workflow Conventions
1. Read `docs/PRD.md` (and `docs/ARCHITECTURE.md` once created) before planning or implementing features.
2. Implement features in small vertical milestones with automated tests and runtime verification before committing.
3. Keep secrets out of version control (`.env` must be gitignored; maintain `.env.example`).
