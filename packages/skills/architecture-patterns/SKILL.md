---
name: architecture-patterns
description: Place a slice in this Next.js, TypeScript and MySQL codebase by mirroring existing modules and keeping UI, domain logic and I/O separate. Use before adding a service, adapter, data function, hook or shared component, or when an agent is tempted to add a new layer. Do NOT use for the RED/GREEN procedure itself (tdd or ralph-tdd).
---

# Architecture patterns

Ported from INVICTUS's mirror-first method, not its reader/Supabase architecture.

## Mirror before inventing

Read the slice's Prior art, then open two nearby modules that solve the same kind of problem. Check every cited file and symbol exists. This repo is being bootstrapped: planned packages are not existing examples. If there is no example, use the interface locked in the PRD; a missing product or architecture decision is a block, not permission to invent one.

Search by behavior as well as name before adding a helper. Reusing an existing shape compounds; a second pattern fragments the next agent's search.

## Keep the boundary small

- UI renders typed data and emits actions. Real database access, secrets and authorization stay in server-only modules; hiding a button is not authorization.
- A stub's typed function is the backend contract. Replace its implementation and delete its JSON without changing the approved UI or call sites. Read `feature-chat/references/stubs-and-tweaks.md` relative to the skills directory if the contract is unclear.
- Calculations are pure TypeScript, independently testable without React or MySQL.
- Wrap I/O we don't own at a narrow boundary (database, engine process, Docker, model API). Pass dependencies in and test through the public interface. No port is needed for an ordinary function we own.
- Transactions and schema constraints protect storage invariants. Server-side authorization protects every entry point, including server actions and routes.
- Match the existing error representation and state unions. Don't introduce a second Result library, DI container, architecture framework or per-action use-case class inside a slice.
- Keep a new component or helper local until another feature needs it. Structural moves and broad renames are separate work: sibling clones are landing on the same main.

For boundary doubles and interface design, read the sibling `tdd/mocking.md`, `tdd/deep-modules.md` and `tdd/interface-design.md`. Test the real database rules against a local test database, never production. A fake cannot prove database authorization or constraints.
