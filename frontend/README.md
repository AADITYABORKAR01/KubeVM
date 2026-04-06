# KubeVM Frontend

React + TypeScript + Vite frontend for the KubeVM application.

## Development

```bash
npm install
npm run dev
```

## Building

```bash
npm run build
```

## Route Type Regeneration

This project uses [TanStack Router](https://tanstack.com/router) with file-based routing. The
`src/routeTree.gen.ts` file is **auto-generated** and must be kept in sync with the route files
under `src/routes/`.

**When to regenerate:** Any time you add, remove, or rename a file under `src/routes/`, run:

```bash
npm run routes:generate
```

This invokes `tsr generate` (via `@tanstack/router-cli`) which scans `src/routes/` and rewrites
`src/routeTree.gen.ts` with up-to-date type declarations (`FileRoutesByPath`, `FileRoutesByTo`,
etc.). The TypeScript compiler uses these declarations to type-check `createFileRoute` path
arguments and `Link`/`navigate` destination strings.

> **Do not edit `src/routeTree.gen.ts` by hand.** Manual edits will be overwritten on the next
> `routes:generate` run and may cause type errors until the file is regenerated.

## Linting

```bash
npm run lint
```

