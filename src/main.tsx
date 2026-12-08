import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { api, json, money, transitions, type CatalogCategory, type InventoryAction, type Order, type OrderStatus, type Product, type ProductInput } from "./api";
import { Categories, ProductCategories } from "./categories";
import ProductMediaEditor, { mediaLimit, type MediaDraft } from "./product-media";
import ProductVariants, { variantDrafts, type VariantDraft } from "./product-variants";
import Sales from "./sales";
import Analytics from "./analytics";
import FeaturedOrder from "./featured-order";
import Inventory from "./inventory";
import "./styles.css";

const empty: ProductInput = { name: "", description: "", category: "", price: 0, stock: 0, image: "", active: true };
const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
const inventoryNotices: Record<InventoryAction, string> = {
  hide: "Product hidden from the storefront.",
  show: "Product shown on the storefront.",
  sellOut: "Product marked sold out and removed from the storefront.",
  clearSoldOut: "Sold-out status cleared. Visibility depends on stock and the listing setting.",
  trash: "Product moved to Trash.",
  restore: "Product restored as hidden.",
};

function Admin() {
  const [session, setSession] = useState<"checking" | "out" | "in">("checking");
  const [products, setProducts] = useState<Product[]>([]);
  const [catalogCategories, setCatalogCategories] = useState<CatalogCategory[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tab, setTab] = useState<"orders" | "products" | "categories" | "sales" | "analytics" | "security">("orders");
  const [analyticsRefresh, setAnalyticsRefresh] = useState(0);
  const [editor, setEditor] = useState<Product | "new">();
  const [reordering, setReordering] = useState(false);
  const [media, setMedia] = useState<MediaDraft[]>([]);
  const [variants, setVariants] = useState<VariantDraft[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const clearSession = useCallback(() => {
    setSession("out");
    setProducts([]);
    setOrders([]);
    setCatalogCategories([]);
    setEditor(undefined);
    setReordering(false);
    setMedia([]);
    setVariants([]);
  }, []);

  const report = useCallback((issue: unknown) => {
    const problem = issue as Error;
    if (problem.name === "Unauthorized") clearSession();
    setError(problem.message);
  }, [clearSession]);
  async function reload(initial = false) {
    setPending(true);
    setError("");
    try {
      const [catalog, queue, categories] = await Promise.all([
        api<Product[]>("admin/products"), api<Order[]>("admin/orders"), api<CatalogCategory[]>("categories"),
      ]);
      setProducts(catalog);
      setOrders(queue);
      setCatalogCategories(categories);
      setSession("in");
    } catch (issue) {
      if (initial) {
        setSession("out");
        if ((issue as Error).name !== "Unauthorized") report(issue);
      } else {
        report(issue);
      }
    } finally {
      setPending(false);
    }
  }
  useEffect(() => { void reload(true); }, []);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setNotice("");
    try {
      const password = new FormData(event.currentTarget).get("password");
      await api("admin/session", json("POST", { password }));
      await reload();
    } catch (issue) { report(issue); }
    finally { setPending(false); }
  }
  async function logout() {
    setPending(true);
    setError("");
    try {
      await api("admin/session", { method: "DELETE" });
      clearSession();
      setNotice("");
    } catch (issue) { report(issue); }
    finally { setPending(false); }
  }
  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const currentPassword = fields.get("currentPassword");
    const newPassword = fields.get("newPassword");
    setError("");
    setNotice("");
    if (newPassword !== fields.get("confirmPassword")) {
      setError("The new passwords do not match.");
      return;
    }
    setPending(true);
    try {
      await api("admin/password", json("PUT", { currentPassword, newPassword }));
      form.reset();
      clearSession();
      setTab("orders");
      setNotice("Password changed. Sign in with your new password.");
    } catch (issue) { report(issue); }
    finally { setPending(false); }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const position = fields.get("displayPosition");
    const originalPrice = fields.get("originalPrice");
    const input: ProductInput = {
      name: String(fields.get("name")), category: String(fields.get("category")),
      subcategory: String(fields.get("subcategory") || ""),
      description: String(fields.get("description")),
      shortDescription: String(fields.get("shortDescription") ?? "").trim().replace(/\s+/g, " "),
      size: String(fields.get("size") ?? "").trim(),
      price: Number(fields.get("price")),
      originalPrice: originalPrice ? Number(originalPrice) : null,
      bestseller: fields.has("bestseller"),
      stock: Number(fields.get("stock")), image: "", active: fields.has("active"),
      displayPosition: position ? Number(position) : null,
    };
    const id = editor && editor !== "new" ? editor.id : undefined;
    setPending(true);
    setError("");
    setNotice("");
    try {
      if (!media.some(({ kind }) => kind === "image")) throw new Error("Add at least one photo for the product cover.");
      const upload = new FormData();
      let fileIndex = 0;
      let bytes = 0;
      function attach(file: File) {
        bytes += file.size;
        if (bytes > mediaLimit) throw new Error("Upload up to 40 MB per save across product media and variant photos.");
        upload.append("mediaFiles", file);
        return fileIndex++;
      }
      const gallery = media.map((item) => {
        if ("url" in item) return { kind: item.kind, url: item.url };
        return { kind: item.kind, upload: attach(item.file) };
      });
      const options = variants.map(({ id, size, design, price, originalPrice: original, stock, photo }) => ({
        id, size: size.trim(), design: design.trim(), price: Number(price),
        originalPrice: original ? Number(original) : null, stock: Number(stock),
        ...(photo === null ? { image: null } : photo && "file" in photo ? { image: { upload: attach(photo.file) } } : {}),
      }));
      const data = { ...input, media: gallery, variants: options, ...(editor && editor !== "new" ? {
        expectedStock: editor.stock,
        expectedVariants: (editor.variants ?? []).map(({ id: variantId, stock }) => ({ id: variantId, stock })),
      } : {}) };
      const method = id ? "PUT" : "POST";
      let request = json(method, data);
      if (fileIndex > 0) {
        upload.set("product", JSON.stringify(data));
        request = { method, headers: { "X-Brasshouse-Upload": "product-photo" }, body: upload };
      }
      const saved = await api<Product>("admin/products" + (id ? "/" + id : ""), request);
      const changedBestseller = input.bestseller === true || (editor && editor !== "new" && editor.bestseller === true);
      setEditor(undefined);
      await reload();
      if ((saved.variants?.length ?? 0) !== variants.length) {
        setError("The backend did not confirm the variants. Update the backend and reopen the product.");
      } else if ((saved.shortDescription ?? "") !== input.shortDescription) {
        setError("Product saved, but the backend did not confirm the short storefront description.");
      } else if (changedBestseller && saved.bestseller !== input.bestseller) {
        setError("Product saved, but the server did not confirm the bestseller setting. Reopen the product to check it.");
      } else {
        setNotice("Product saved.");
      }
    } catch (issue) { report(issue); }
    finally { setPending(false); }
  }
  function editProduct(product?: Product) {
    const gallery = product?.media?.length ? product.media : product?.image ? [{ kind: "image" as const, url: product.image }] : [];
    setMedia(gallery.map((item, index) => ({ ...item, id: "saved-" + index })));
    setVariants(variantDrafts(product?.variants));
    setEditor(product ?? "new");
  }
  async function saveOrder(ordered: Product[]) {
    setPending(true);
    setError("");
    setNotice("");
    try {
      const items = ordered.map(({ id, displayPosition }) => ({ id, previousPosition: displayPosition ?? null }));
      await api("admin/product-order", json("PUT", { items }));
      setReordering(false);
      setNotice("Featured order saved.");
      await reload();
    } catch (issue) {
      report(issue);
    } finally {
      setPending(false);
    }
  }
  async function changeAvailability(product: Product, action: InventoryAction) {
    setPending(true);
    setError("");
    setNotice("");
    try {
      await api("admin/products/" + product.id, json("PATCH", { action }));
      setNotice(inventoryNotices[action]);
      await reload();
      return true;
    } catch (issue) {
      report(issue);
      return false;
    } finally {
      setPending(false);
    }
  }
  async function addCategory(name: string, parent?: string) {
    setPending(true);
    setError("");
    setNotice("");
    try {
      await api("admin/categories", json("POST", { name, parent }));
      setNotice(parent ? "Subcategory added." : "Category added.");
      await reload();
      return true;
    } catch (issue) {
      report(issue);
      return false;
    } finally {
      setPending(false);
    }
  }
  async function updateOrder(id: string, status: OrderStatus) {
    setPending(true);
    setError("");
    setNotice("");
    try {
      await api("admin/orders/" + id, json("PATCH", { status }));
      setNotice("Order updated.");
      await reload();
    } catch (issue) { report(issue); }
    finally { setPending(false); }
  }
  const form = editor && editor !== "new" ? editor : empty;
  const reorderableProducts = products.filter((product) => !product.archivedAt);
  function selectTab(next: typeof tab) {
    if (next !== "products") {
      setEditor(undefined);
      setReordering(false);
    }
    setTab(next);
    setNotice("");
    setError("");
  }

  return <>
    <header><div className="header-inner"><div className="identity"><img src="/brasshouse-logo.webp" alt="Brasshouse" width={640} height={285}/><small>Admin</small></div>{session === "in" && <button className="secondary" disabled={pending} onClick={logout}>Sign out</button>}</div></header>
    <main>
      {session === "checking" && <p role="status">Checking your session…</p>}
      {session === "out" && <section className="login surface"><h1>Admin sign-in</h1><p>Access your products and cash-on-delivery orders.</p>
        {notice && <p role="status">{notice}</p>}
        <form onSubmit={login}><label>Password<input name="password" type="password" autoComplete="current-password" required maxLength={300}/></label>
          {error && <p className="error" role="alert">{error}</p>}<button disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
        </form></section>}
      {session === "in" && <>
        <div className="title-row"><h1>Store management</h1><button className="secondary" disabled={pending || reordering} onClick={() => {
          if (tab === "analytics") setAnalyticsRefresh((current) => current + 1);
          else void reload();
        }}>Refresh</button></div>
        <nav aria-label="Store management"><button aria-pressed={tab === "orders"} onClick={() => selectTab("orders")} disabled={pending}>Orders <span>{orders.length}</span></button>
          <button aria-pressed={tab === "products"} onClick={() => selectTab("products")} disabled={pending}>Products <span>{reorderableProducts.length}</span></button>
          <button aria-pressed={tab === "categories"} onClick={() => selectTab("categories")} disabled={pending}>Categories</button>
          <button aria-pressed={tab === "sales"} onClick={() => selectTab("sales")} disabled={pending}>Sales</button>
          <button aria-pressed={tab === "analytics"} onClick={() => selectTab("analytics")} disabled={pending}>Analytics</button>
          <button aria-pressed={tab === "security"} onClick={() => selectTab("security")} disabled={pending}>Security</button></nav>
        {notice && <p className="message" role="status">{notice}</p>}
        {error && <p className="message error" role="alert">{error}</p>}
        {tab === "orders" && <section className="section">
          <h2>Cash-on-delivery orders</h2>
          {!orders.length && <p className="surface empty">New storefront orders will appear here.</p>}
          {orders.map((order) => <article className="surface order" key={order.id}>
            <div className="order-top"><div><strong>{order.id}</strong><p>{date.format(new Date(order.createdAt))}</p></div><span className="pill">{order.status}</span><strong>{money(order.total)}</strong></div>
            <details><summary>Order and delivery details</summary>
              <div className="order-details"><div><strong>Deliver to</strong><p>{order.customer.name} · {order.customer.phone}</p><p>{order.customer.address}, {order.customer.city}, {order.customer.state} {order.customer.pin}</p>
                {order.customer.location && <p className="delivery-pin">
                  <a href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(order.customer.location.latitude + "," + order.customer.location.longitude)} target="_blank" rel="noreferrer">Open delivery pin in Google Maps</a>
                  {" · Accuracy ±" + Math.round(order.customer.location.accuracy) + " m"}
                </p>}
              </div>
                <div><strong>Items</strong><ul>{order.items.map((item) => <li key={item.productId + ":" + (item.variantId ?? "")}>
                  {item.quantity} × {item.name}{item.variantLabel ? " (" + item.variantLabel + ")" : ""} · {money(item.quantity * item.price)}
                </li>)}</ul></div></div>
              {transitions[order.status].length > 0 && <div className="order-actions">{transitions[order.status].map((status) => <button key={status} className={status === "Cancelled" ? "secondary danger" : ""} disabled={pending} onClick={() => updateOrder(order.id, status)}>{status === "Cancelled" ? "Cancel order" : "Mark " + status.toLowerCase()}</button>)}</div>}
            </details>
          </article>)}
        </section>}
        {tab === "products" && <section className="section">
          <div className="title-row"><h2>Product listings</h2>{!reordering && <div className="reorder-actions">
            <button className="secondary" disabled={pending || Boolean(editor) || reorderableProducts.length < 2} onClick={() => {
              setError(""); setNotice(""); setReordering(true);
            }}>Reorder Featured</button>
            <button disabled={pending || editor === "new"} onClick={() => editProduct()}>Add product</button>
          </div>}</div>
          {reordering && <FeaturedOrder products={reorderableProducts} pending={pending} onCancel={() => {
            setReordering(false); setError("");
          }} onSave={saveOrder}/>}
          {editor && <form className="surface product-form" onSubmit={save} key={editor === "new" ? "new" : editor.id}>
            <h3>{editor === "new" ? "New product" : "Edit " + editor.name}</h3>
            <div className="form-grid">
              <label>Name<input name="name" defaultValue={form.name} required maxLength={90}/></label>
              <ProductCategories catalog={catalogCategories} initialCategory={form.category} initialSubcategory={form.subcategory}/>
              <label>Current price (₹)<input name="price" type="number" required disabled={variants.length > 0} min={1} max={10000000} defaultValue={form.price || undefined}/></label>
              <label>Original price (₹)<input name="originalPrice" type="number" disabled={variants.length > 0} min={1} max={10000000} defaultValue={form.originalPrice ?? ""} aria-describedby="original-price-help"/>
                <span id="original-price-help" className="field-help">Optional. Enter a higher price to show it crossed out.</span></label>
              <label>Stock<input name="stock" type="number" required disabled={variants.length > 0} min={0} max={1000000} defaultValue={form.stock}/></label>
              <label>Storefront position<input name="displayPosition" type="number" min={1} max={1000000} step={1} defaultValue={form.displayPosition ?? ""} aria-describedby="position-help"/>
                <span id="position-help" className="field-help">Lower numbers show first in Featured. Leave blank for automatic order.</span></label>
              <label>Size<input name="size" maxLength={120} defaultValue={form.size ?? ""} placeholder="e.g. 46 cm W × 43 cm H"/></label>
              <label className="wide">Short storefront description
                <input name="shortDescription" maxLength={160} defaultValue={form.shortDescription ?? ""}
                  placeholder="Two gold-rimmed whisky tumblers with Art Deco–inspired fan detailing." aria-describedby="short-description-help"/>
                <span id="short-description-help" className="field-help">Shown on product cards. Use up to 160 characters.</span>
              </label>
              <label className="wide">Full description<textarea name="description" required maxLength={1200} defaultValue={form.description}/></label>
              <ProductVariants variants={variants} onChange={setVariants} disabled={pending}/>
              <ProductMediaEditor items={media} onChange={setMedia} disabled={pending}/>
            </div>
            <label className="checkbox"><input name="active" type="checkbox" defaultChecked={form.active}/> Show on storefront</label>
            <label className="checkbox"><input name="bestseller" type="checkbox" defaultChecked={form.bestseller ?? false}/> Feature in homepage Bestsellers</label>
            {editor !== "new" && editor.soldOut && <p className="field-help">Clear the sold-out status in Products to make this listing available again.</p>}
            <div className="order-actions"><button disabled={pending}>Save product</button><button type="button" className="secondary" disabled={pending} onClick={() => setEditor(undefined)}>Close</button></div>
          </form>}
          {!reordering && <Inventory products={products} pending={pending} editing={Boolean(editor)} onEdit={editProduct} onAction={changeAvailability}/>}
        </section>}
        {tab === "categories" && <Categories catalog={catalogCategories} pending={pending} onCreate={addCategory}/>}
        {tab === "sales" && <Sales products={products} deliveredOrders={orders.filter((order) => order.status === "Delivered").length}/>}
        {tab === "analytics" && <Analytics refresh={analyticsRefresh} onUnauthorized={report}/>}
        {tab === "security" && <section className="section" aria-labelledby="password-title">
          <h2 id="password-title">Change password</h2>
          <form className="surface password-form" onSubmit={changePassword}>
            <p className="field-help">Changing your password signs out every admin session.</p>
            <label>Current password<input name="currentPassword" type="password" autoComplete="current-password" required maxLength={300} disabled={pending}/></label>
            <label>New password<input name="newPassword" type="password" autoComplete="new-password" required minLength={15} maxLength={300} disabled={pending} aria-describedby="password-length"/></label>
            <p id="password-length" className="field-help">Use 15 to 300 characters.</p>
            <label>Confirm new password<input name="confirmPassword" type="password" autoComplete="new-password" required minLength={15} maxLength={300} disabled={pending}/></label>
            <button disabled={pending}>{pending ? "Changing password…" : "Change password"}</button>
          </form>
        </section>}
      </>}
    </main>
  </>;
}

createRoot(document.getElementById("root")!).render(<Admin/>);
