# Brasshouse admin

React and Vite frontend for managing products, uploading photos, and handling cash-on-delivery orders. The backend provides authentication and stores all changes.

Use Node.js 22.18 or later. From this repository, run `npm ci` and `npm run dev`, then open [localhost:3001](http://localhost:3001). The development proxy targets `http://127.0.0.1:4000` by default. Set `BACKEND_URL` in `.env.local` if the backend runs elsewhere.

Sign in with the backend’s `ADMIN_PASSWORD`. Open **Products** to create or edit a listing. The photo picker and drop area accept JPEG, PNG, or WebP files up to 8 MB.

Run `npm run build` and serve `dist/` from a static host. Proxy `/api/admin/*` and `/api/product-photos/*` from that same host to the backend. The same-origin proxy supports the admin session cookie and photo previews. Keep `src/api.ts` aligned with the backend contract when changing those routes.
