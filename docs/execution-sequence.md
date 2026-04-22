# Implementation Sequence and Verification

## Phase order

1. Security hardening and secret relocation.
2. Backend gateway and production-safe routing shape.
3. Frontend maintainability refactor (module split).
4. Lint/test baseline establishment.
5. Delivery runbook and smoke checks.

## Verification checkpoints

1. `npm run lint`
2. `npm run test`
3. `npm run build`
4. `npm run dev`
5. Manual smoke test:
   - Open app at `http://localhost:5173`
   - Open settings and test connection
   - Run fetch flow for an employee/date range
   - Confirm flow cards progress through all 4 steps
   - Export CSV and verify download

## Rollback-safe strategy

- Keep all API contract changes internal (`/api/*` frontend boundary unchanged for UI users).
- Preserve all UI features and component props during refactor.
- Add tests before further behavior changes.
- Validate each phase before progressing to next.
