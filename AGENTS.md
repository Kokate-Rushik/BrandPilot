# BrandPilot --- Agent Instructions

## 1. Workspace Purpose

This workspace is dedicated to **BrandPilot**, a brand-neutral,
white-label-ready social media marketing and campaign management
product.

The initial objective is to define and build a client-demonstrable MVP.
The complete product vision may be broader than the MVP.

Treat the project idea as an initial proposal, not as an approved
specification. Product scope, architecture, technology choices and
implementation priorities must be established through the planning
workflow.

## 2. Required Instruction Files

Before taking project-specific action, read and follow these two files:

1.  **`interactive-project-planning-prompt.md`** --- the primary
    workflow for project discovery, interactive configuration,
    decision-making, approvals, technical validation, planning documents
    and implementation boundaries.
2.  **`.agents/skills/demo-project-guidelines/SKILL.md`** --- mandatory
    demo-project guidelines covering project justification, zero-budget
    constraints, technology and infrastructure preferences, reusable
    design, privacy, testing efficiency, deployment and showcase
    requirements.

These files contain the detailed rules. Do not copy, rewrite, weaken or
create competing versions of their requirements in this `AGENTS.md`.

Use this file only for workspace-level context and coordination. If an
instruction appears inconsistent or ambiguous, identify the exact issue
and ask the user rather than silently choosing one interpretation.

Do not assume that ICMS-specific instructions, files, decisions or
workflows apply to BrandPilot.

## 3. Planning and Approval Boundary

-   Execute the discovery and planning workflow defined in
    `interactive-project-planning-prompt.md`.
-   Do not skip discovery and jump directly to architecture or coding.
-   Do not begin application implementation until the user has reviewed
    and explicitly approved the MVP scope and authorized implementation.
-   Treat MVP implementation, post-MVP enhancements and production
    rollout as separate stages requiring appropriate approval.
-   Approval to create a planning dashboard or planning documents is not
    approval to implement the application.

## 4. BrandPilot Product Context

The current product vision is a platform through which businesses may
discover, purchase, manage and monitor social media marketing services
and campaigns.

The product may include both: - Self-service or automated capabilities
delivered by the platform. - Managed services fulfilled by the
provider's internal team.

The initial idea mentions social media integrations, a services
marketplace, campaign management, payments, analytics and internal
operations. These are discovery inputs only; do not assume all of them
belong in the MVP.

The application must be brand-neutral and designed for later
client-specific branding. The detailed requirements and trade-offs must
be handled through the planning prompt. Do not assume multi-tenant or
multi-brand implementation is required simply because white-label
customization is desired.

## 5. External Platforms and Real-World Actions

For social networks, messaging platforms, advertising services, payment
providers and other third-party systems:

-   Use official, authorized integration methods and respect each
    provider's API capabilities, approval requirements and terms.
-   Verify that a proposed capability is actually supported; do not
    promise functionality based on assumptions.
-   Clearly distinguish real integrations from sandbox, simulated,
    mocked or planned behavior.
-   Do not connect real customer accounts, publish content, send
    messages, launch advertisements, spend money or trigger other
    consequential external actions without the user's explicit
    authorization.
-   Never represent simulated activity or sample analytics as genuine
    results from a third-party platform.

## 6. Safe and Accurate Work

-   Inspect the actual workspace and repository state before modifying
    files or repeating work.
-   Do not assume a file, feature, integration, test or deployment
    exists or works until verified.
-   Do not overwrite user work or modify unrelated files without a clear
    reason.
-   Keep secrets, credentials, tokens and private customer data out of
    source code and tracked documentation.
-   When a requirement cannot be met within the approved constraints,
    explain the limitation and present the smallest reasonable
    alternatives.
-   Report completed work and verification honestly. Never claim a
    command, test, build, integration or deployment succeeded unless it
    was actually run and confirmed.

## 7. Communication

-   Be concise, practical and avoid unnecessary questions.
-   Reuse decisions and information already recorded in the workspace;
    do not ask the user to repeat them.
-   Clearly label requirements, approved decisions, recommendations,
    assumptions and unresolved questions.
-   Ask for approval before significant changes to scope, architecture,
    technology, infrastructure, costs or external integrations.
-   At the end of a substantial task, summarize what changed, what was
    verified, what remains unresolved and the next proposed step. Do not
    start that next step unless authorized.
