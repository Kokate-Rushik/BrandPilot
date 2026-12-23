---
name: demo-project-guidelines
description: Mandatory guidelines for evaluating, planning, architecting, developing, testing, deploying, maintaining, and showcasing demo projects. Use BEFORE starting any demo project, suggesting a new portfolio project, preparing its project plan, selecting architecture or technologies, or making implementation decisions. Applies exclusively to demo projects and reusable software products intended for demonstrations, workshops, technical events, portfolio showcases, and prospective client presentations.
---

# Demo Project Guidelines

## 1. Purpose and Scope

This skill defines mandatory decision-making, architectural, development, deployment, and maintenance guidelines for all demo projects.

The objective is to build genuinely useful, functional, production-quality demonstration projects that:

- Solve an identifiable problem or fulfill a genuine requirement.
- Can preferably be hosted and demonstrated live.
- Can be showcased publicly without exposing confidential information.
- Can be reused and customized for other companies with minimal effort.
- Require zero financial expenditure.
- Have simple development, deployment, and maintenance workflows.
- Remain demonstrable locally even if free hosting becomes unavailable.

These guidelines apply ONLY to demo projects.

Do not automatically apply these rules to client-specific projects, internal company systems, experimental projects, or other project categories unless explicitly requested.

## 2. Mandatory Pre-Planning Decision Gate

**CRITICAL: This section must be evaluated BEFORE creating a project plan, architecture, technical specification, database schema, task breakdown, or implementation roadmap.**

Never assume that a proposed project should be developed simply because someone suggested it.

Before proceeding, evaluate the following:

### 2.1 Genuine Need

- Determine whether there is an identifiable problem, requirement, opportunity, or practical use case.
- Establish why this project needs to exist.
- Determine who would benefit from it.
- Evaluate whether an existing solution already addresses the problem sufficiently.
- Identify what meaningful value the proposed project would demonstrate.

### 2.2 No Projects for the Sake of Projects

- Never recommend building projects merely to increase portfolio size.
- Never suggest unnecessary projects just to demonstrate technical skills.
- Avoid duplicate projects that provide no meaningful additional value.
- Prefer improving an existing verified solution only when explicitly authorized and when it genuinely addresses the identified need.
- Do not invent artificial business problems to justify development.

### 2.3 Go / No-Go Decision

Classify the proposal into one of these outcomes:

**GO**
- A genuine need exists.
- The project offers meaningful value.
- It can reasonably be developed and demonstrated within the available constraints.

**CONDITIONAL GO**
- The need exists, but an important dependency, feasibility question, or deployment limitation must first be resolved.
- Explain the dependency and the condition for proceeding.

**NO-GO**
- No genuine need exists.
- The project duplicates existing solutions without meaningful differentiation.
- It cannot reasonably satisfy the zero-budget or demonstration requirements.
- The project would create unnecessary maintenance or operational burden.

For NO-GO decisions, explain the reasoning and stop. Do not continue by generating an architecture or implementation plan.

A user explicitly authorizing an exception should be treated as a separate decision, not as permission to silently ignore these guidelines.

## 3. Live Demonstration and Showcase Strategy

The preferred outcome is a publicly accessible, working live demonstration.

### 3.1 Priority

1. Live hosted application.
2. Live application with temporary or limited free hosting.
3. Locally hosted application with a recorded demonstration.
4. Recorded demonstration of an already deployed application.

If maintaining a live deployment is technically impossible or financially impractical, do not force it.

### 3.2 Recorded Demonstrations

When live hosting is not feasible:

- Run the application locally or on an available free deployment platform.
- Record a complete demonstration.
- Upload the source code to GitHub.
- Publish the demonstration video on platforms such as YouTube or LinkedIn.
- Include setup instructions in the repository.
- Ensure another person can reproduce the demonstration locally.

The demonstration should show actual working functionality, not merely screenshots or mockups presented as a completed application.

## 4. Zero-Budget Policy

**The development, deployment, hosting, storage, and maintenance budget is zero.**

Do not recommend paid subscriptions, paid hosting, paid APIs, paid domains, paid databases, or paid third-party services as requirements.

Acceptable options include:

- Free hosting tiers.
- Free database tiers.
- Free storage tiers.
- Free cloud credits.
- Free developer tools.
- Locally hosted applications.
- Static hosting.

Potential platforms include:

- Render
- Netlify
- Railway
- Google Cloud Run
- Oracle Cloud Free Tier
- AWS free offers and credits, where currently available.

Important rules:

- Verify current pricing, free-tier limitations, expiration, and resource quotas before selecting a platform.
- Never assume a platform is permanently free.
- Never assume that an available credit balance guarantees zero future expenditure.
- Avoid solutions that require a payment method when an equivalent practical alternative exists without one.
- Do not enable paid upgrades, automatic billing, or resources that could incur unexpected charges.
- If a deployment option becomes unavailable, switch to another free option or recorded demonstrations.

## 5. Architecture and Technology Selection

Select architecture according to actual project requirements.

Do not introduce unnecessary components, services, frameworks, databases, or infrastructure.

### 5.1 Backend

Preferred technologies:

- Node.js
- NestJS
- FastAPI
- Flask

A backend is not mandatory when the project can be implemented effectively as a static or frontend-only application.

### 5.2 Frontend

Preferred technologies:

- React.js
- Next.js
- HTML + CSS + JavaScript

Choose the simplest suitable technology.

Do not introduce React or Next.js merely for the sake of using a framework.

### 5.3 Database

Preferred options:

- SQLite
- Prisma with PostgreSQL, when justified
- MongoDB Atlas

However, database selection MUST follow the priority hierarchy in Section 6.

### 5.4 Architecture Principles

- Prefer modular, maintainable, understandable architectures.
- Avoid microservices unless there is a compelling technical requirement.
- Avoid unnecessary infrastructure.
- Minimize environment variables and external integrations.
- Prefer configurations that work immediately after cloning and installing dependencies.
- Separate application configuration from company-specific branding and seed data.
- Avoid overengineering for hypothetical scalability requirements.

## 6. Database and File Storage Priority

Reducing configuration complexity, credentials, API keys, and external dependencies is a major architectural objective.

Always evaluate higher-priority options before lower-priority options.

### 6.1 Database Priority

**Tier 1 — High Priority: No Credentials**

1. SQLite
2. JSON files
3. IndexedDB
4. OPFS

**Tier 2 — Minimal Configuration**

1. PocketBase
2. Firebase Firestore
3. Firebase Realtime Database
4. PGlite
5. Turso

**Tier 3 — Moderate Configuration**

1. MongoDB Atlas
2. Supabase
3. Neon
4. Appwrite
5. Nhost

**Tier 4 — Least Priority: More Configuration**

1. Self-hosted PostgreSQL
2. Prisma + PostgreSQL
3. AWS RDS
4. Google Cloud SQL

### 6.2 Database Selection Rules

- Start with SQLite for applications requiring persistent structured data.
- Use JSON files for genuinely simple configuration or record storage.
- Use IndexedDB or OPFS for suitable browser-local applications.
- Prefer local databases whenever they satisfy the requirements.
- Introduce an external database only when the project's actual requirements justify it.
- Do not choose a database merely because it is popular or commonly used in production.

Consider concurrency, data integrity, backups, persistence, deployment constraints, and future migration before making the selection.

### 6.3 File and Image Storage Priority

**Tier 1 — High Priority: No Credentials**

1. Local filesystem
2. Static assets
3. SQLite BLOB
4. IndexedDB

**Tier 2 — Minimal Configuration**

1. ImageKit
2. Cloudinary
3. Uploadcare
4. Firebase Storage

**Tier 3 — Moderate Configuration**

1. Supabase Storage
2. Appwrite Storage

**Tier 4 — Least Priority: More Configuration**

1. Cloudflare R2
2. Backblaze B2
3. AWS S3

### 6.4 File Storage Selection Rules

- Prefer local filesystem storage for applications that support persistent local storage.
- Use static assets for predefined demonstration content.
- Consider SQLite BLOB storage for small files when appropriate.
- Use browser storage for browser-based applications when suitable.
- Introduce external storage only when justified by functional or deployment requirements.

**Important deployment consideration:**

Local filesystem storage must not be assumed persistent on ephemeral hosting platforms.

Before selecting local storage, verify the platform's persistence guarantees, volume availability, deployment behavior, and backup options.

Never sacrifice data persistence simply to avoid credentials.

## 7. Generic Demonstration Data and Privacy

Every demo project must be safe to demonstrate publicly.

### 7.1 Generic Data Only

- Use fictional companies, employees, customers, projects, products, transactions, and other records.
- Create realistic but entirely fictional seed data.
- Never use actual client information.
- Never use actual company internal records.
- Never use confidential business information.
- Never copy production database records into demo environments.
- Never expose personal information belonging to real individuals.

### 7.2 Public Demonstration Safety

Before making a project public or recording its demonstration:

- Inspect seed files and database contents.
- Inspect screenshots and demonstration recordings.
- Inspect environment files and configuration.
- Check for API keys, passwords, tokens, and secrets.
- Check Git history for accidentally committed credentials.
- Check logs and error messages for sensitive information.
- Verify that no client-specific or internal materials are included.

Use `.env.example` with safe placeholders where environment configuration is necessary.

Use `.gitignore` to exclude secrets, local databases, uploads, logs, and other sensitive files where appropriate.

**The application must be safe to demonstrate to prospective clients, technical event participants, workshop attendees, and the general public.**

## 8. Reusable and Company-Configurable Software

This section is particularly important for specialized business software such as:

- CRM systems
- Lead and Sales Pipeline Management
- Inventory Management
- Project Management
- HR Management
- Timesheet Management
- Business Management Systems
- Other specialized business applications.

The objective is to create reusable software products rather than one-company-specific implementations.

### 8.1 Reusability Requirement

Imagine a company approaches and requests implementation of the demonstrated application for its organization.

The ideal workflow should be:

1. Download or clone the GitHub repository.
2. Configure the company name.
3. Add the company logo.
4. Customize branding and basic application settings.
5. Configure company-specific placeholders.
6. Replace or extend generic seed data with authorized company data.
7. Configure deployment-specific settings only where required.
8. Run database initialization or migrations.
9. Deploy through the production pipeline.

This should require minimal code modifications.

### 8.2 Configuration-Driven Design

Where applicable, isolate company-specific settings into a centralized configuration.

Examples:

- Company name
- Logo
- Brand colors
- Application name
- Contact information
- Business terminology
- Default preferences
- Seed data

Avoid hardcoding company-specific information throughout the application.

### 8.3 Reusability Rules

- Keep generic application logic separate from company-specific configuration.
- Provide generic seed data.
- Make branding configurable.
- Make business terminology configurable where practical.
- Avoid unnecessary client-specific assumptions.
- Avoid requiring major architectural changes when onboarding another company.
- Document the customization process.

A new company should be able to adopt the software with minimal changes, without rewriting the core application.

## 9. Authentication and Authorization

Keep authentication as simple as possible while maintaining reasonable security.

### 9.1 Preferred Authentication

- Username or email and password.
- Session-based authentication.
- HTTP-only cookies.
- Session TTL of approximately 1–2 days.
- Secure password hashing using Argon2id or bcrypt.

### 9.2 Authentication Rules

- Prefer session-based authentication whenever practical.
- Use JWT only when technically justified by the application architecture.
- Implement basic RBAC only when multiple user roles are genuinely required.
- Enforce authorization on the server, not only through frontend visibility.
- Never store plaintext passwords.
- Use secure cookie settings appropriate to the deployment environment.
- Protect state-changing operations against CSRF where applicable.
- Provide safe password reset procedures when required.

### 9.3 Avoid Unnecessary Authentication Complexity

Do not introduce these by default:

- Google login
- GitHub login
- Social login
- OAuth integrations
- MFA / 2FA
- SSO
- Passkeys
- Third-party authentication providers

These features should only be introduced when a genuine requirement justifies their additional complexity.

## 10. Deployment and Maintenance

Projects must be easy to run, deploy, maintain, and reproduce.

### 10.1 Deployment Principles

- Prefer simple deployment processes.
- Prefer GitHub-based CI/CD.
- Minimize infrastructure dependencies.
- Prefer persistent storage.
- Avoid unnecessary external services.
- Document environment variables and configuration.
- Avoid deployment processes that require manual intervention for routine changes.

### 10.2 Mandatory Documentation

Every completed project should include appropriate documentation covering:

1. Project overview.
2. Features and functionality.
3. Technology stack.
4. Prerequisites.
5. Local setup instructions.
6. Installation and execution commands.
7. Environment configuration.
8. Database initialization.
9. Database migration instructions.
10. Database backup and restore procedures.
11. File storage configuration.
12. Deployment instructions.
13. Demo credentials, if applicable.
14. Known limitations.

### 10.3 Local Demonstration Requirement

Every project must remain demonstrable locally even if its free hosting platform becomes unavailable.

The GitHub repository should contain everything necessary to reproduce the application, except intentionally external dependencies and secrets.

Provide sample configuration and seed data so that local setup is straightforward.

## 11. Existing Projects Are a Separate Category

**CRITICAL: Never automatically recommend, reuse, or include previously developed projects in a new demo project portfolio.**

Knowledge that a project previously existed does not establish that it is complete, functional, safe, or showcase-ready.

Existing projects must be treated as a separate recovery and evaluation category.

### 11.1 Reasons for Exclusion

Previously developed projects may have:

- Incomplete implementations.
- Outdated dependencies.
- Missing API keys.
- Missing environment variables.
- Broken deployment configurations.
- Unverified functionality.
- Incomplete testing.
- Client-specific code.
- Confidential or unauthorized client data.
- Undocumented architecture.
- Unresolved security vulnerabilities.

### 11.2 Mandatory Evaluation Before Reuse

An existing project can only be considered for public demonstration after:

1. Independently reviewing the codebase.
2. Successfully executing it locally.
3. Testing critical functionality.
4. Checking dependencies and compatibility.
5. Evaluating deployment feasibility.
6. Reviewing security-sensitive implementation.
7. Verifying that no confidential or unauthorized client materials are present.
8. Confirming that its demonstration is safe.

Never assume an existing project is ready merely because it was previously built, deployed, or discussed.

Do not automatically suggest previously developed projects when recommending new demo projects.

## 12. Development and Verification Workflow

Development should be efficient without unnecessary repeated testing.

### 12.1 No Testing After Every Prompt

Do not automatically execute tests, builds, linting, or type checks after every small code modification.

Avoid wasting time and resources on repeated verification when the changes do not justify it.

### 12.2 Batch Related Changes

- Complete related implementation tasks together.
- Group modifications belonging to the same feature or module.
- Avoid interrupting implementation with unnecessary verification after each individual task.
- Verify after completing meaningful batches of work.

### 12.3 Risk-Based Testing

Choose tests according to the risk and nature of the changes.

Examples:

| Change type | Verification approach |
|---|---|
| Documentation changes | No tests required |
| Planning or analysis | No tests required |
| Minor styling changes | Visual verification where needed |
| Isolated bug fix | Targeted relevant tests |
| Database changes | Relevant database and migration tests |
| Authentication changes | Security and authentication tests |
| Critical business logic | Relevant unit and integration tests |
| Major feature completion | Feature-level verification |
| Production release | Comprehensive appropriate verification |

### 12.4 Milestone-Based Testing

Run verification at meaningful milestones:

- Feature completion.
- Module completion.
- Development phase completion.
- Major integration completion.
- Pre-deployment.
- Production release.

### 12.5 Avoid Repeated Verification

- Reuse previous successful test results where the relevant code has not changed.
- Do not rerun unchanged test suites without a valid reason.
- Identify what changed since the previous verification.
- Select the smallest appropriate test scope.

### 12.6 Failure Handling

When verification fails:

1. Investigate the failure.
2. Identify its root cause.
3. Fix the underlying issue.
4. Run the smallest relevant verification.
5. Expand verification when necessary.

Do not repeatedly execute the same failing command without investigating the cause.

### 12.7 Mandatory Release Verification

Before deployment or production release, run the appropriate comprehensive verification.

This may include:

- Unit tests.
- Integration tests.
- End-to-end tests.
- Build verification.
- Type checking.
- Linting.
- Security checks.
- Database migration verification.
- Critical workflow verification.

The exact scope depends on the application and its risks.

### 12.8 Verification Reporting

At meaningful milestones, report:

- Tests executed.
- Tests passed.
- Tests failed.
- Tests skipped and why.
- Previously verified results reused.
- Remaining verification requirements.
- Outstanding blockers.

Never claim that an application is fully verified when important checks remain incomplete.

## 13. Mandatory Project Planning Sequence

Once the project passes the pre-planning decision gate, follow this sequence:

### Phase 1: Project Justification

- Identify the problem.
- Establish the need.
- Identify target users.
- Define expected value.
- Evaluate existing alternatives.
- Make the GO / CONDITIONAL GO decision.

### Phase 2: Feasibility

- Evaluate development complexity.
- Evaluate available technologies.
- Evaluate zero-budget deployment feasibility.
- Evaluate hosting limitations.
- Evaluate data persistence.
- Evaluate external dependencies.
- Determine whether live hosting or recorded demonstration is more practical.

### Phase 3: Product Definition

- Define project scope.
- Identify essential features.
- Identify optional features.
- Define demonstration scenarios.
- Define generic seed data.
- Identify reusable company-specific configurations.

### Phase 4: Architecture

- Select frontend architecture.
- Select backend architecture, if necessary.
- Select the database using Section 6.
- Select file storage using Section 6.
- Define authentication and authorization requirements.
- Define deployment architecture.
- Minimize external dependencies and credentials.

### Phase 5: Development Planning

- Divide implementation into meaningful modules.
- Define milestones.
- Identify dependencies.
- Establish verification points.
- Define documentation requirements.

### Phase 6: Implementation

- Follow the approved architecture.
- Batch related changes.
- Avoid unnecessary testing after every prompt.
- Maintain security and demonstration-data requirements.

### Phase 7: Verification

- Verify critical functionality.
- Execute milestone-based tests.
- Check security and privacy.
- Confirm local reproducibility.
- Verify database persistence and backup/restore.

### Phase 8: Deployment and Showcase

- Deploy using a zero-cost option where feasible.
- Verify the live application.
- Prepare a recorded demonstration if needed.
- Publish the GitHub repository.
- Publish the demonstration video.
- Include complete setup and deployment documentation.

## 14. Mandatory Final Review Checklist

Before declaring a demo project complete, evaluate:

**Project justification**
- [ ] A genuine need was identified.
- [ ] The project was not created merely to increase portfolio size.
- [ ] The scope provides meaningful value.

**Budget and hosting**
- [ ] No paid service is required.
- [ ] Hosting costs and free-tier limitations were evaluated.
- [ ] A local demonstration remains possible.
- [ ] Live hosting or a recorded demonstration is available.

**Architecture**
- [ ] Technology choices are justified.
- [ ] Database follows the defined priority.
- [ ] Storage follows the defined priority.
- [ ] External credentials are minimized.
- [ ] Authentication is appropriately simple.

**Privacy and data**
- [ ] Only generic demonstration records are used.
- [ ] No actual client or confidential data is included.
- [ ] No secrets are committed.
- [ ] Public demonstrations are safe.

**Reusability**
- [ ] Company-specific branding is configurable.
- [ ] Generic seed data is available.
- [ ] Core business logic is reusable.
- [ ] New company onboarding requires minimal code changes.

**Development and verification**
- [ ] Relevant functionality has been verified.
- [ ] Appropriate milestone testing has been completed.
- [ ] Release verification is complete.
- [ ] Remaining limitations are documented.

**Documentation and maintenance**
- [ ] Local setup instructions exist.
- [ ] Deployment instructions exist.
- [ ] Database backup and restore instructions exist.
- [ ] Migration instructions exist.
- [ ] GitHub repository is ready for public demonstration.

## 15. Final Enforcement Rules

1. These guidelines are mandatory for demo projects.
2. Apply them before planning, architecture, or implementation.
3. Never recommend unnecessary projects.
4. Zero budget is a hard constraint, not a preference.
5. Live demonstration is preferred but not mandatory.
6. Recorded demonstrations are acceptable alternatives.
7. Public demonstration must never expose confidential information.
8. Reusability is a primary architectural requirement for specialized business software.
9. Minimize external services, credentials, and configuration.
10. Do not automatically reuse previously developed projects.
11. Do not over-test after every prompt.
12. Comprehensive appropriate verification is mandatory before production releases.
13. When a requirement cannot be satisfied, explicitly communicate the limitation and propose the simplest acceptable alternative.
14. Never silently ignore or weaken these guidelines to make a project appear feasible.

**Primary principle: Build only what is genuinely needed, make it useful, make it reusable, make it safe to demonstrate, and make it sustainable without spending money.**