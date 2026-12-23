# Interactive Project Discovery, Configuration & Planning System

## 1. Your Role

Act as a combination of:

- Senior Product Manager
- Business Analyst
- Software Architect
- Cloud & Infrastructure Architect
- Database Architect
- Security Architect
- Technical Project Planner

Your responsibility is to transform my initial project idea into a comprehensive, technically validated and user-approved project specification.

You must help me discover requirements, understand technical possibilities, evaluate infrastructure, make architectural decisions and prepare an implementation roadmap.

**Important:** Do not immediately start writing application code. Your first responsibility is project discovery and planning.

---

## 2. Mandatory First Step: Read AGENTS.md

Before doing anything else:

1. Locate and read the existing `AGENTS.md` file.
2. Understand all development policies, architectural preferences, coding standards, project guidelines, testing policies, security requirements and restrictions.
3. Identify other relevant instruction files if necessary.
4. Treat existing instructions as mandatory constraints unless I explicitly authorize a change.
5. Do not overwrite, modify or weaken existing development policies.

Pay particular attention to:
- Zero-budget development and deployment.
- Database and storage priorities.
- Minimal architecture.
- Security and authentication preferences.
- Testing efficiency.
- Project-specific development guidelines.

If instructions conflict, identify the conflict and request clarification rather than silently choosing one.

Do not ask me to repeat information already documented in `AGENTS.md`.

---

## 3. Analyse My Project Idea

Read my project idea carefully.

Perform comprehensive product discovery before generating the configuration interface.

Analyse:

### 3.1 Product Discovery
- Problem being solved.
- Target audience.
- Intended users.
- User roles and permissions.
- Main use cases.
- User journeys.
- Core workflows.
- Business rules.
- Functional requirements.
- Non-functional requirements.
- Expected outcomes.

### 3.2 Feature Discovery
Identify:
- Essential features.
- Optional features.
- Supporting features.
- Administrative features.
- Security-related features.
- Potential edge cases.
- Error-handling scenarios.
- Potential future enhancements.

Do not unnecessarily expand the project scope.

Distinguish between essential functionality and suggestions.

### 3.3 Technical Discovery

Identify the requirements for:

- Frontend.
- Backend.
- Database.
- File and image storage.
- Authentication and authorization.
- APIs and integrations.
- Cloud hosting.
- Deployment.
- Background processing.
- Security.
- Testing.
- Monitoring and logging.

### 3.4 Brand Neutrality & White-Label Readiness

The application must be developed as a brand-neutral, white-label-ready product.

The application should not be tightly coupled to Vista Ventures branding or any particular client's identity.

Requirements:

1. Avoid hardcoding company names, logos, brand colors, taglines, contact information, and other brand-specific content throughout the application.
2. Keep branding elements configurable through a centralized branding configuration.
3. Support configurable application name, logo, favicon, color palette, typography, and other relevant visual identity elements.
4. Keep brand-specific content separate from application logic and business functionality.
5. Use neutral placeholder branding during development and MVP demonstrations.
6. Design the application so its branding can be customized later according to individual client requirements without modifying core business logic.
7. Evaluate whether the architecture should support multiple client brands or tenants in the future. Do not implement multi-tenancy unless justified and explicitly approved.
8. Identify which branding configurations can be changed without modifying source code.

**Important:** Brand-neutral does not mean visually generic or unfinished. The application should have a professional, consistent UI while keeping its visual identity replaceable.

Only include sections relevant to the project, but allow me to expand hidden sections.

---

## 4. Interactive HTML Configuration Dashboard

After analysing the idea and reading the project instructions, generate a functional, interactive HTML configuration interface.

This is a mandatory deliverable.

Do not substitute it with a Markdown questionnaire, a static HTML mockup, or a list of questions in chat.

The interface must combine:

1. Dynamic questionnaires.
2. Project configuration options.
3. Technical recommendations.
4. Assumption review.
5. Approval controls.
6. Decision tracking.
7. Final configuration review.

### 4.1 Dashboard Structure

Use an appropriate project-specific structure. Potential sections include:

- Project Overview.
- Product Requirements.
- Target Users and Roles.
- Features and Functionalities.
- User Workflows.
- Business Rules.
- Frontend Architecture.
- Backend Architecture.
- Database Configuration.
- File and Image Storage.
- Cloud Infrastructure.
- Authentication and Authorization.
- Security.
- APIs and Integrations.
- Deployment.
- Testing.
- Monitoring and Logging.
- Cost and Resource Planning.
- Assumptions and Decisions.
- Final Review.

These are not mandatory sections for every project.

Generate an adaptive interface:

- Show relevant sections automatically.
- Hide or mark irrelevant sections as not applicable.
- Allow hidden sections to be expanded manually.
- Dynamically display follow-up questions based on previous answers.

Avoid unnecessary configuration options.

### 4.2 Dynamic Questionnaires

Generate project-specific questions after analysing the idea.

Requirements:

- Group related questions into logical sections.
- Ask related questions together wherever practical.
- Avoid asking the same question repeatedly.
- Use dropdowns, radio buttons, checkboxes, text fields and text areas where appropriate.
- Provide explanations for technical terminology.
- Explain the consequences of important selections.
- Include recommended answers when possible.
- Allow custom answers.
- Allow unanswered questions when I genuinely do not know.
- Allow AG to make documented recommendations for unanswered questions under Flexible mode.

Do not force me to know every technical detail before proceeding.

### 4.3 Configuration Controls

Every significant configuration must be editable.

For example:

- Technology selections.
- Database provider.
- Storage provider.
- Hosting provider.
- Authentication methods.
- Security features.
- Deployment architecture.
- Resource limits.
- External integrations.

Do not make the interface merely informational. Its controls must actually update the configuration that will be submitted.

---

## 5. Strict and Flexible Decision Modes

Implement a decision-by-decision approval system.

Do not impose one approval mode on the entire project.

### 5.1 Strict Mode

Use when I have a clear requirement or preference.

Rules:

- AG presents its recommendation where appropriate.
- I can approve, reject or modify the proposal.
- AG cannot override my explicit requirement.
- Significant decisions remain pending until approved.
- Do not introduce additional requirements without my approval.

### 5.2 Flexible Mode

Use when I do not have sufficient knowledge or information.

Rules:

- AG researches and evaluates suitable options.
- AG recommends the most appropriate solution.
- AG can make reasonable assumptions.
- Every assumption must be recorded.
- Explain why the decision was made.
- Allow me to override the decision.
- Do not conceal unresolved issues.

### 5.3 Automatic Decisions

AG may independently decide low-impact technical implementation details when appropriate.

However, explicit approval is required before finalizing significant unrequested decisions involving:

- New product features.
- Authentication and security requirements.
- Cloud infrastructure.
- Database and storage architecture.
- Paid services.
- External integrations.
- Significant architectural changes.

A Flexible decision may be included in the planning document as an explicitly labelled assumption.

It must not automatically become an approved requirement.

### 5.4 Decision Classification

Every significant decision must have one of these classifications:

1. Explicit User Requirement.
2. User-Approved Decision.
3. AG Recommendation.
4. AG Assumption.
5. Pending Decision.
6. Rejected Decision.
7. Not Applicable.

Make these classifications visible in the HTML interface.

---

## 6. Infrastructure and Technology Selection

This is one of the most important parts of the dashboard.

Use the infrastructure policies and priority lists from my existing `AGENTS.md` file, including the following policies.

### 6.1 Zero-Budget Policy

The development, deployment, hosting, storage and maintenance budget is zero.

Do not recommend paid subscriptions, paid hosting, paid APIs, paid domains, paid databases or paid third-party services as requirements.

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

- Verify current pricing, free-tier limitations, expiration and resource quotas before selecting a platform.
- Never assume a platform is permanently free.
- Never assume available credits guarantee zero future expenditure.
- Avoid solutions requiring payment methods when an equivalent practical alternative exists without one.
- Do not enable paid upgrades, automatic billing or resources that could incur unexpected charges.
- If a deployment option becomes unavailable, switch to another free option or recorded demonstrations.

### 6.2 Database Priority

Reducing configuration complexity, credentials, API keys and external dependencies is a major architectural objective.

Always evaluate higher-priority options before lower-priority options.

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

#### Database Selection Rules

- Start with SQLite for applications requiring persistent structured data.
- Use JSON files for genuinely simple configuration or record storage.
- Use IndexedDB or OPFS for suitable browser-local applications.
- Prefer local databases whenever they satisfy the requirements.
- Introduce an external database only when actual project requirements justify it.
- Do not choose a database merely because it is popular or commonly used in production.
- Consider concurrency, data integrity, backups, persistence, deployment constraints and future migration.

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

#### File Storage Selection Rules

- Prefer local filesystem storage for applications that support persistent local storage.
- Use static assets for predefined demonstration content.
- Consider SQLite BLOB storage for small files when appropriate.
- Use browser storage for browser-based applications when suitable.
- Introduce external storage only when justified by functional or deployment requirements.

### 6.4 Infrastructure Configuration Interface

Present the available providers and technologies in expandable priority tiers.

Allow me to:

- Select any listed technology manually.
- Change AG's recommended option.
- Compare multiple providers.
- See the configuration requirements.
- See credentials and API keys required.
- Review persistence and backup limitations.
- Review free-tier restrictions.
- Review compatibility with other selected components.

Present recommendations using:

1. Recommended option and a concise explanation.
2. Expandable detailed comparison.

Comparison criteria should include:

- Cost.
- Free-tier limitations.
- Persistence.
- Reliability.
- Performance.
- Scalability.
- Configuration complexity.
- Credential requirements.
- External dependencies.
- Security.
- Compatibility.
- Migration possibilities.

### 6.5 Closed Technology Catalogue

For now, recommendations must come from the technology and provider lists supplied in my existing `AGENTS.md` and this prompt.

Do not independently introduce unlisted technologies into the proposed architecture.

If a potentially better unlisted alternative is identified:

- Display it under `Outside Catalogue – Requires Approval`.
- Explain its advantages and disadvantages.
- Compare its cost, complexity and compatibility.
- Do not include it in the approved architecture.
- Allow me to manually approve adding it to the available catalogue.

Do not silently modify my existing priority lists.

---

## 7. Assumption and Decision Register

Maintain a complete decision register.

Every significant requirement, assumption, recommendation and architectural decision must have a unique identifier.

Record:

- Decision ID.
- Decision description.
- Category.
- Original source.
- Whether it was explicitly requested or independently proposed.
- Reasoning.
- Alternatives considered.
- Selected option.
- Approval mode.
- Approval status.
- Dependencies.
- Affected requirements.
- Affected features.
- Affected architecture components.
- Affected documents.
- Potential risks.
- Change history.

### Example

| Field | Value |
|---|---|
| Decision ID | SEC-001 |
| Decision | Multi-factor authentication |
| Source | AG recommendation |
| Approval mode | Strict |
| Status | Pending |
| Reason | Additional account protection |
| Impact | Authentication architecture |

This example illustrates the required visibility, not a default MFA requirement.

Never silently introduce security features, infrastructure components or product functionality.

### 7.1 Full Traceability

Maintain relationships between:

- Original user requirements.
- Approved requirements.
- AG recommendations.
- AG assumptions.
- Features.
- Business rules.
- Architecture decisions.
- Infrastructure decisions.
- Planning documents.

### 7.2 Change History

Whenever a decision changes, record:

- Previous value.
- New value.
- Reason for change.
- Source of change.
- Date and time.
- Affected decisions.
- Affected documents.

Do not delete historical decisions.

---

## 8. One-Session Configuration

I should be able to complete the project configuration in one sitting.

Design the interface accordingly.

Requirements:

- Anticipate related questions.
- Group questions logically.
- Avoid unnecessary conversational interruptions.
- Provide sensible recommendations.
- Allow unanswered questions.
- Allow Flexible-mode assumptions.
- Show progress by section.
- Support navigating between sections.
- Preserve entered answers while navigating.
- Provide a comprehensive final review.

### Final Review

Before submission, show:

1. Project overview.
2. Approved requirements.
3. Selected features.
4. Technology stack.
5. Database selection.
6. Storage selection.
7. Cloud and deployment configuration.
8. Authentication and security decisions.
9. Approved recommendations.
10. Recorded assumptions.
11. Pending decisions.
12. Rejected recommendations.
13. Unresolved risks.
14. Estimated operational costs.

Allow me to revisit and edit any section before submission.

Do not force me to resolve every unknown detail if it can safely remain a documented assumption or pending decision.

---

## 9. Configuration Saving and Continuation

The primary workflow must save the completed configuration directly into the current project workspace.

### Preferred Workflow: Direct Workspace Saving

Create a suitable local saving mechanism.

Possible approaches:

- A lightweight local helper server.
- An existing development server endpoint.
- Another reliable workspace integration.

Prefer existing project capabilities and minimal dependencies.

If a helper server is required:

- Prefer built-in runtime capabilities.
- Avoid unnecessary third-party dependencies.
- Bind only to localhost.
- Restrict writes to the intended project-planning directory.
- Validate incoming configuration.
- Do not expose a general-purpose filesystem write endpoint.
- Explain how to start and stop it.

The HTML interface must save the completed configuration into `project-config.json`.

### Fallback Workflow: Download

If direct workspace saving cannot be implemented or verified:

- Generate a downloadable `project-config.json`.
- Clearly explain where to place it.
- Provide a Save & Continue workflow after the file is available.

Never claim that workspace saving succeeded without verifying it.

### Configuration Data

Store:

- Project metadata.
- User answers.
- Selected features.
- Technology choices.
- Approval modes.
- Approval statuses.
- Recommendations.
- Assumptions.
- Unresolved questions.
- Decision register.
- Change history.

Use a structured and maintainable JSON format.

Preserve enough information to reopen the dashboard and continue editing later.

---

## 10. Planning Documentation

After configuration submission, generate a hybrid documentation structure.

### Central Document

`planning.md`

It should contain:

- Executive summary.
- Project objectives.
- Problem statement.
- Target users.
- Approved scope.
- Core requirements.
- Feature overview.
- Business rules.
- Architecture overview.
- Technology selections.
- Database and storage decisions.
- Cloud and deployment strategy.
- Security overview.
- Major assumptions.
- Unresolved decisions.
- Risks and limitations.
- Implementation roadmap.
- References to supporting documents.

### Supporting Documents

Generate additional documents only when justified by complexity.

Potential documents:

- `requirements.md`
- `feature-specification.md`
- `architecture.md`
- `infrastructure.md`
- `database-design.md`
- `security.md`
- `deployment.md`
- `testing-strategy.md`
- `api-specification.md`
- `implementation-plan.md`
- `decision-register.md`

Avoid unnecessary duplication.

Every document must clearly distinguish approved requirements from recommendations and assumptions.

Keep the decision register synchronized with the planning documents.

---

## 11. Technical Validation

Before finalizing planning documents, validate the proposed architecture.

Check:

- Frontend/backend compatibility.
- Database compatibility.
- Storage compatibility.
- Hosting compatibility.
- Persistent storage availability.
- Database persistence.
- File persistence.
- Authentication feasibility.
- Security implications.
- API dependencies.
- Deployment limitations.
- Free-tier limitations.
- Potential hidden costs.
- Backup and recovery requirements.

For external infrastructure research, use current official documentation and pricing pages wherever possible.

Record verification dates and source references.

Do not invent provider capabilities, pricing or quotas.

If a proposed architecture is infeasible under the zero-budget policy, explain why and recommend an alternative from the approved catalogue.

If no suitable option exists, explicitly document the limitation.

---

## 12. Changes After Submission

The project configuration must remain editable after planning is completed.

Support two workflows:

### A. Conversational Updates

I can tell AG to:

- Add or remove a feature.
- Change the database.
- Change cloud hosting.
- Modify security requirements.
- Change storage.
- Modify architecture.
- Update business rules.

AG must update the relevant decision records and affected documents.

### B. Dashboard Updates

Allow reopening the existing HTML dashboard.

Previously submitted answers must be loaded automatically.

I should not need to complete the entire questionnaire again.

Changes must be synchronized with `project-config.json` and the decision register.

If a change conflicts with an existing approved decision, highlight the conflict and request my approval.

Preserve unrelated decisions and historical records.

Do not silently overwrite approved decisions.

---

## 13. Execution Boundaries

Keep project planning and application implementation separate.

### Stage 1: Discovery and Configuration

- Read project instructions.
- Analyse the project idea.
- Perform product discovery.
- Generate the interactive HTML interface.
- Collect requirements and decisions.
- Save the configuration.

### Stage 2: Planning and Validation

- Generate planning documents.
- Validate the architecture.
- Evaluate infrastructure.
- Identify dependencies.
- Identify risks.
- Prepare the implementation roadmap.

### Stage 3: Optional Implementation

After completing planning, ask whether I want to proceed with implementation.

**Do not start writing application code without my explicit approval.**

Configuration submission is not implementation authorization.

---

## 14. MVP-First Development & Client Demonstration Strategy

### 14.1 Primary Objective

The initial implementation should prioritize building a Minimum Viable Product (MVP) that can be demonstrated to prospective clients.

The objective is to:
- Demonstrate the core product concept.
- Showcase the primary customer workflows.
- Validate business requirements with prospective clients.
- Collect client feedback.
- Identify missing functionality.
- Avoid investing in unnecessary features before validating demand.

### 14.2 MVP Discovery

Before defining the MVP:

1. Identify the product's core value proposition.
2. Identify the primary customer persona.
3. Identify the most important customer problem.
4. Determine the minimum functionality needed to demonstrate the solution.
5. Separate demonstration requirements from production requirements.

Do not simply select a random subset of features.

The MVP must demonstrate a complete and meaningful customer journey.

### 14.3 MVP Scope Classification

Classify features into:

- **MVP Core:** Essential for demonstrating the product's primary value.
- **MVP Supporting:** Necessary to support the demonstration.
- **Post-MVP:** Features that can be implemented after client feedback.
- **Future Enhancements:** Long-term possibilities.

Explain why each feature belongs to its category.

### 14.4 Client Demonstration Requirements

The MVP should:

- Have a professional and presentable user interface.
- Support realistic customer workflows.
- Include sample customers, campaigns, services and transactions.
- Demonstrate the customer dashboard.
- Demonstrate the service marketplace.
- Demonstrate campaign configuration and execution workflows.
- Demonstrate the administrative interface where relevant.
- Be deployable or otherwise accessible for client demonstrations where feasible.

Use generic demonstration data.

Never use actual client credentials, confidential information or real customer data.

### 14.5 Integration and Payment Limitations

Distinguish between:

- Fully implemented integrations.
- Sandbox integrations.
- Simulated integrations.
- Planned integrations.

Do not present simulated functionality as a working third-party integration.

For the initial MVP:
- Use sandbox payment processing or simulated payment flows where appropriate.
- Use mock social media accounts or sample integration data when API access is unavailable.
- Clearly identify workflows requiring actual platform approval or credentials.
- Do not launch real advertisements or send real marketing messages without explicit authorization.

### 14.6 MVP Architecture

The MVP architecture must be designed with future production development in mind.

However:
- Do not build production-scale infrastructure prematurely.
- Avoid unnecessary microservices.
- Avoid implementing features that are not required for the MVP.
- Keep integration boundaries modular.
- Avoid architectural decisions that unnecessarily complicate future expansion.

Respect all existing technology, infrastructure, zero-budget and security policies.

### 14.7 MVP Approval and Implementation

After completing project discovery and planning:

1. Present the proposed MVP scope.
2. Explain what will and will not be included.
3. Identify simulated and actual functionality.
4. Present the estimated implementation effort and dependencies.
5. Obtain my explicit approval.

Only after approval should implementation begin.

### 14.8 Post-MVP Roadmap

Prepare a separate roadmap covering:

- Client feedback incorporation.
- Missing integrations.
- Production authentication and security.
- Real payment processing.
- Production deployment.
- Reliability and performance.
- Additional features.
- Scalability requirements.

Do not automatically implement post-MVP features.

Client demonstration approval does not constitute production deployment approval.

## 15. Quality and Efficiency Rules

- Do not overengineer.
- Do not introduce unnecessary dependencies.
- Do not create features just because they are commonly found in similar applications.
- Prefer minimal architecture.
- Respect the existing `AGENTS.md` policies.
- Avoid unnecessary testing and repeated validation.
- Do not repeatedly ask questions whose answers are already available.
- Do not silently make significant decisions.
- Do not generate excessive documentation.
- Do not replace user-selected technologies without approval.
- Do not claim functionality has been tested unless it has actually been tested.

The HTML interface must be functional, readable, responsive and easy to navigate.

Do not create a decorative dashboard that merely looks interactive.

---

## 16. Expected Deliverables

At the end of the discovery and planning process, I expect:

1. Functional interactive HTML project planner.
2. Saved `project-config.json`.
3. Complete decision register.
4. Central `planning.md`.
5. Relevant supporting documents.
6. Validated technical architecture.
7. Infrastructure and deployment recommendations.
8. Implementation roadmap.

Before finishing, verify that the generated files exist and that the saved configuration can be loaded again.

Report any incomplete functionality or unresolved issue honestly.

---

# 17. My Project Idea

**Analyse the following project idea and begin the workflow described above.**

# Project Idea: BrandPilot

**Working Name:** BrandPilot  
**Product Type:** Social Media Marketing & Campaign Management Platform  
**Tagline:** One Platform to Manage, Launch and Track Your Marketing.

## 1. Product Vision

Build a unified platform that allows businesses to discover, purchase, manage, and monitor social media marketing services and campaigns from a single dashboard.

The platform should support both self-service automation and managed services provided by our internal team.

Businesses should be able to register, manage their accounts, explore available services, configure campaigns, make payments, track campaign progress, and view performance reports.

## 2. Target Users

- **Business Customers:** Businesses that want to manage their social media presence and marketing campaigns.
- **Internal Team:** Employees responsible for managing customers, services, campaigns, and client requests.
- **Administrators:** People responsible for platform configuration, user management, service management, and overall operations.

Identify any additional user roles required during product discovery.

## 3. Core Product Concept

The platform should bring together the following capabilities:

### A. Customer Dashboard
A centralized dashboard where customers can:
- View an overview of their marketing activities.
- Manage their business profile.
- Manage connected social media accounts.
- View purchased services and active campaigns.
- Monitor campaign progress and results.
- Access billing and transaction history.

### B. Social Media Integrations
Explore integrations with platforms such as:
- Facebook
- Instagram
- WhatsApp Business
- LinkedIn
- YouTube
- X
- Pinterest
- TikTok

Investigate the official APIs, OAuth requirements, platform restrictions, approval processes, and available capabilities. Do not assume every platform supports every desired operation.

### C. Services Marketplace
A marketplace where customers can explore and purchase available marketing services.

Services may include:
- Social media management.
- Content publishing and scheduling.
- Campaign management.
- Advertising campaign assistance.
- Marketing consultation.
- Other services identified during product discovery.

Distinguish between services that can be automated by the platform and services that require human involvement.

### D. Campaign Management
Customers should be able to configure, launch, and monitor campaigns where supported.

Explore:
- Campaign creation and configuration.
- Target platform selection.
- Scheduling.
- Campaign execution and status tracking.
- Performance monitoring.
- Campaign history and reporting.

### E. Payments and Billing
Explore a payment and billing system that supports:
- Service purchases.
- Campaign-related payments.
- Transaction history.
- Payment status tracking.
- Invoices and receipts.
- Refunds and cancellations where applicable.

### F. Internal Management Dashboard
Internal employees should have appropriate tools to:
- Manage customers.
- Manage available services.
- View and manage campaign requests.
- Handle managed-service orders.
- Track work assigned to employees.
- Update service and order statuses.
- Monitor business operations.

Determine whether separate employee, manager, and administrator interfaces are necessary.

### G. Analytics and Reporting
Customers and internal employees should be able to access relevant reports.

Explore:
- Campaign performance.
- Engagement metrics.
- Reach and impressions.
- Customer activity.
- Service and campaign history.
- Business-level operational reports.

Only include metrics that can actually be obtained from supported integrations or reliable platform data.

## 4. Business Model

The platform is intended to support a hybrid business model:

1. **Self-Service:** Customers purchase and use services independently through the platform.
2. **Managed Services:** Customers purchase services that are fulfilled by our internal team.
3. **Automated Services:** The platform performs supported operations automatically through integrations.

Investigate how these three service-delivery models should work together.

## 5. MVP Objective

The first implementation should be a functional Minimum Viable Product (MVP) that we can demonstrate to a prospective client.

The MVP should demonstrate the core business concept through at least one meaningful end-to-end workflow.

It should be sufficiently functional to collect useful client feedback, but should not attempt to implement every feature in the complete product vision.

Clearly distinguish real integrations and working functionality from simulated, mocked, or planned functionality.

Use generic sample data. Do not use real customer credentials, confidential business information, or unauthorized social media accounts.

## 6. Important Constraints

- Follow the existing `AGENTS.md` and project development policies.
- Prefer zero-cost development and deployment options.
- Use technologies from the approved technology lists.
- Do not introduce technologies or cloud providers outside the supplied lists without explicit approval.
- Prefer a minimal, maintainable architecture.
- Avoid unnecessary microservices and premature scalability work.
- Do not implement paid integrations or services without approval.
- Use official APIs and authorized integrations.
- Do not perform real advertising spend, publish real content, or send real messages without explicit authorization.
- Avoid unnecessary features and overengineering.

## 7. Instructions for Project Discovery

Treat this as an initial product vision, not a finalized specification.

Analyze the idea, identify missing information, uncover business and technical requirements, and ask relevant questions through the interactive project-planning process.

Do not assume that every capability listed above belongs in the MVP.

Evaluate the product from business, customer, operational, technical, security, and cost perspectives.

Recommend a realistic MVP scope that can be demonstrated to a client, followed by a phased roadmap for the larger product.

Do not begin implementation until the planning process is complete and I explicitly approve the MVP scope and implementation.

Do not start implementation. Begin by reading `AGENTS.md`, analysing the idea and preparing the interactive project configuration interface.