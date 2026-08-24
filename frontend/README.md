# Frontend

React 18 + Vite + TypeScript SPA. Scaffolded in **M0**.

> Placeholder — the Vite app is generated in M0. This note records the intended
> stack so it's reviewable now.

## Stack

- **Build:** Vite, TypeScript, Node 20 LTS, **pnpm**.
- **Server state:** TanStack Query.
- **Client state:** Zustand.
- **Routing:** React Router v6.
- **UI:** Tailwind CSS + shadcn/ui.
- **Forms:** react-hook-form + Zod.
- **Charts:** Recharts (dashboards, M6).

## Key principle

Forms for configurable entities (Student, Subscription, Expense, …) are
**rendered dynamically** from `GET /config/fields/{entity}`. Never hardcode those
form fields in JSX — the field-configuration framework is the source of truth.
See [../docs/CONFIG.md](../docs/CONFIG.md).

## Planned (M0)

```bash
pnpm create vite@latest . --template react-ts
pnpm install
pnpm dev
```

Then Tailwind + shadcn/ui init, TanStack Query provider, router, and a demo
field-config renderer driving the tenant signup → owner login → field config UI.
