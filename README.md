# Brasshouse admin

React and Vite frontend for managing products, uploading photos, and handling cash-on-delivery orders. The backend provides authentication and stores all changes.

Use Node.js 22.18 or later. From this repository, run `npm ci` and `npm run dev`, then open [localhost:3001](http://localhost:3001). The development proxy targets `http://127.0.0.1:4000` by default. Set `BACKEND_URL` in `.env.local` if the backend runs elsewhere.

Sign in with the current admin password. Use **Security → Change password** to replace it and sign out all admin sessions. Use **Categories** to add categories and subcategories, then assign them when creating or editing a listing under **Products**. The photo picker and drop area accept JPEG, PNG, or WebP files up to 8 MB. Saving the product uploads the photo to Cloudinary through the backend. If a customer shares a delivery pin, it appears under **Orders** in their delivery details.

In **Products**, use **Product media** to upload up to eight photos and videos. Drag gallery items by their handles to reorder them. The first photo is the cover. Photos can be up to 8 MB and MP4 or WebM videos up to 20 MB, with 40 MB of new files per save. Use **Reorder Featured** to drag products into order, then click **Save order**. You can also use the move buttons or set a product’s **Storefront position** individually. A position of 1 displays before 2, and listings with no number follow in catalog order.

Open **Sales** for product ranks, units sold, and revenue from delivered orders. Each delivered unit adds one sales point. Products with the same point total share a rank.

Use the status filter in **Products** to find visible, hidden, sold-out, and trashed listings. Zero-stock products stay off the storefront until restocked. **Mark sold out** also hides a listing while preserving its stock. **Move to Trash** removes a listing and keeps its order history. Restored products start hidden, so you can review them before showing them again.

Run `npm run build` and serve `dist/` from a static host. Proxy `/api/admin/*`, `/api/categories`, and `/api/product-photos/*` from that same host to the backend. The same-origin proxy supports the admin session cookie and photo previews. Keep `src/api.ts` aligned with the backend contract when changing those routes.

For Vercel, set `BACKEND_URL` in the project’s Production environment to the backend’s public HTTPS origin. The `vercel.mjs` configuration generates these rewrites from that value. Redeploy after changing the variable. Set `ADMIN_URL` on the backend to this admin site’s production origin.
