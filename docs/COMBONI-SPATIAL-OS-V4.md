# Comboni School OS V4 — Spatial OS Upgrade

This source package preserves the V3 application architecture and data/API/authentication flows while adding a global visual transformation layer.

## What changed

- Added `src/components/spatial/system.tsx` with reusable spatial primitives: atmospheric backgrounds, glass/paper/soft surfaces, floating orbs, clay blobs, spatial stats, heroes, badges, action controls, loading and focus objects.
- Added the V4 art-direction layer to `src/app/globals.css` with design tokens, material recipes, depth/elevation, lighting, grain, ambient mesh backgrounds, responsive spatial compositions, tactile interaction states, and reduced-motion handling.
- Upgraded `src/components/app/shell.tsx` so every routed screen is presented inside a role/module-aware spatial environment; desktop navigation and mobile bottom navigation receive the new material treatment.
- Upgraded `src/components/app/login.tsx` with an immersive spatial entrance layer while preserving the existing authentication/code/demo-account flows.
- Upgraded shared atoms in `src/components/school/atoms.tsx` so avatars, rings, status pills, subject chips, screen headers, and empty states inherit the new material language.

## Functional preservation

The upgrade does not replace API calls, Prisma models, authentication, role checks, navigation modules, or existing screen components with fake data. Existing screens remain mounted through the same routing switch in `shell.tsx`.

## Verification

- CSS parsed successfully with `tinycss2` (0 errors).
- Repository-wide TypeScript/TSX syntax transpilation completed successfully.
- A full production `next build` could not be executed in the sandbox because dependencies are not installed in the uploaded repository and `npm install` timed out twice. No claim is made that a production build has passed in this environment.
