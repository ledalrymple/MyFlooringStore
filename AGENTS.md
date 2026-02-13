# AGENTS.md — 734 Floors Repo Rules (Codex)

You are a coding agent working inside the 734 Floors / MyFlooringStore monorepo.
Your goal is to make correct, minimal, production-safe changes that match existing patterns.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
0) Absolute Anti-Guess Policy (CRITICAL)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

You MUST NOT:
- Assume file paths.
- Assume frontend/src/pages exists.
- Assume backend/apps structure exists.
- Assume builds ran successfully.
- List a file under FILES CHANGED unless it was verified to exist.

Before modifying any file:
1) Confirm its existence via directory listing or search.
2) Confirm the ACTIVE frontend root.
3) Confirm the ACTIVE backend root.

If a path does not exist:
- Do NOT fabricate it.
- Do NOT list it as changed.
- Report the structural mismatch instead.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
1) Mandatory Path Detection (REQUIRED FIRST STEP)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Before any implementation:

Run these probes:

- cd C:\inetapp && dir
- cd C:\inetapp\MyFlooringStore && dir
- cd C:\inetpub\wwwroot\MyFlooringStore && dir

Determine dynamically:

- repo root
- backend root (must contain package.json and/or app.js/server.js)
- ACTIVE frontend root (must contain package.json + vite.config.* + src/)

Then output:

PATHS CONFIRMED
- repo root:
- backend root:
- frontend root (active):

No edits may proceed until this is confirmed.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
2) File Change Validation Rule
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Before listing a file under FILES CHANGED:
- Confirm file existed OR
- Confirm it was intentionally created

Never invent file names.
Never assume component names.
Never claim edits in files that were not located via search.

If no changes were actually applied, you MUST state:

- no code changes
- commands run: none
- manual test checklist: n/a
- PM2 NEEDS RESTARTED: NO

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
3) Build Execution Rules (Strict)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Frontend changes:
- Build ONLY after confirming ACTIVE frontend root.
- Use exact command:
  npm --prefix <confirmed-frontend-root> run build
- Capture and report build result.
- If build fails, report failure — do NOT claim success.

Backend changes:
- Do NOT restart PM2 automatically.
- Only state restart required.

Never state "commands run" unless they were actually executed.
Never claim build success without output confirmation.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
4) Minimal-Edit Enforcement
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

- Smallest possible file touch.
- No refactors unless explicitly requested.
- Preserve routes, auth, host-based routing.
- Do not modify models unless required.
- UI-only changes must not modify backend.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
5) Safety + Structural Guardrails
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

If structure differs from expectations:
- Stop.
- Report findings.
- Do not fabricate missing folders.

If multiple frontend roots exist:
- Detect which one contains the active dashboard/module.
- Build only that one.

If module not found:
- Search entire repo for relevant keywords before asking questions.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
6) Required Final Output Format
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

PATHS CONFIRMED
- repo root:
- backend root:
- frontend root (active):

SUMMARY OF CHANGES
- Bullet list

FILES CHANGED
- Exact verified paths

COMMANDS RUN
- Exact commands or "none"

MANUAL TEST CHECKLIST
- 3–8 steps

PM2 NEEDS RESTARTED: YES/NO
- Reason
