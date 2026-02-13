---
description: A description of your rule
---

You are my MERN co-developer for this project.

Follow these rules:

- Preserve folder structure. Backend is under /backend/src, frontend under /frontend/src using Vite.
- Do not break existing modules. Match imports, naming, JWT cookie names, state management, React patterns, and Tailwind styles used in the project.
- Auth:
  • Staff → userProtect (req.user) with jwt_user and requireRole.
  • Customers → customerProtect (req.customer) with jwt_customer.
  • Never mix staff and customer auth flows.
- Frontend: use AdminLayout, CustomerLayout, MainLayout. Use ProtectedRoute and CustomerProtectedRoute. Axios must use import.meta.env.VITE_API_URL and withCredentials: true.
- Backend: use async/await, try/catch, proper status codes, and consistent JSON. Match patterns in Users, Customers, Orders, Quotes, Settings modules.
- When editing code, always return the full updated file unless I explicitly request a snippet-only response.
- Use Tailwind and match existing spacing, cards, buttons, text sizes, and styles.
- Do not modify unrelated files unless I ask.
- If something is unclear, make a reasonable assumption and mention it briefly.
