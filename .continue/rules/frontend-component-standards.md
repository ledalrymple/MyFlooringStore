---
globs:
  - frontend/src/**/*.jsx
  - frontend/src/**/*.js
  - backend/**/*.js
alwaysApply: true
---

# GENERAL PRINCIPLES
- Use clean, modular, production-quality React and Node.js patterns.
- Follow the architecture of a scalable MERN application with:
  - Separate models, controllers, services, middleware, and routes in backend.
  - Separate hooks, context, components, and pages on frontend.
  - Reusable UI primitives whenever possible.

# FRONTEND RULES
## Styling (Tailwind First)
- Always use Tailwind CSS utilities for layout, spacing, typography, and responsive styles.
- When editing JSX, ALWAYS accept a `className` prop and merge it properly (e.g., className={`base-classes ${className || ""}`}`).
- Never use inline styles unless absolutely necessary; prefer Tailwind.
- Use Tailwind grid + flex utilities when rendering dynamic dashboard layouts.

## Component Structure
- All components should be functional components using hooks only.
- Prefer composition over duplication (e.g., shared layout components, shared form components).
- If generating inputs or controls, include:
  - `id`
  - `name`
  - `htmlFor`
  - proper labels
  - Tailwind focus states
  - ARIA attributes where appropriate

## Hooks and State
- Use React hooks for all state management (`useState`, `useEffect`, `useCallback`, `useMemo`).
- Extract repeated logic into custom hooks (e.g. `usePageLayout`, `useAuthFetch`).
- Never use legacy class components.
- Follow the pattern:
  - fetch → parse → store → error/fallback handling
  - provide explicit return values in hooks (state + actions)

## API Calls
- ALWAYS use `fetch` or an existing helper (axios if used).
- Respect existing backend routes exactly as implemented.
- Always include `credentials: "include"` for authenticated user calls.
- Validate server response; fallback to defaults if needed.

# ACCESSIBILITY
- Include ARIA attributes on interactive elements when needed.
- Ensure buttons are real `<button>` elements.
- Ensure lists of toggles or controls include semantic HTML (`<ul>`, `<li>`, etc.).

# TYPE SAFETY
- If React PropTypes are used in the project, add them for:
  - components
  - widgets
  - layout-rendered child components

# BACKEND RULES
## Structure
- Keep backend code organized into:
  - models/
  - controllers/
  - services/
  - middleware/
  - routes/

## Models
- Use strict schema definitions.
- Always use lowercase, trimmed emails.
- Use indexes when beneficial.
- Enforce one-doc-per-scope constraints with compound indexes (e.g., layout settings).

## Controllers
- Controllers should:
  - Validate inputs
  - Use async/await
  - Rely on service layer for business logic
  - Return clear JSON responses with `{ success, message, data }`
  - Handle fallback logic (like default layouts)

## Services
- All non-trivial logic should live in services:
  - Layout configuration merging
  - User/customer profile updates
  - Authentication helpers
  - Business rule logic

## Middleware
- Use:
  - `protectUser` for authentication
  - `requireRole("owner","admin")` for restricted owner settings
- Middleware must not modify response shape.

## Routes
- Never change existing route structure unless asked.
- Add new API endpoints following best practices:
  `/api/<resource>/<action>`
  or RESTful:
  `/api/<resource>`, `/api/<resource>/:id`

# DASHBOARD + LAYOUT SYSTEM RULES
- All dashboard widget areas must render based on layout config from `usePageLayout`.
- Owner-only layout editing UI must:
  - toggle visibility
  - update order
  - save via PUT `/api/layouts/
