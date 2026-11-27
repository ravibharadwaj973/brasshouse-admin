import { useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { api, categories, json, money, transitions, type Category, type Order, type OrderStatus, type Product, type ProductInput } from "./api";
import ProductPhoto from "./product-photo";
import "./styles.css";

const empty: ProductInput = { name: "", description: "", category: categories[0], price: 0, stock: 0, image: "", active: true };
const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

function Admin() {
  const [session, setSession] = useState<"checking" | "out" | "in">("checking");
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tab, setTab] = useState<"orders" | "products">("orders");
  const [editor, setEditor] = useState<Product | "new">();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function report(issue: unknown) {
    const problem = issue as Error;
    if (problem.name === "Unauthorized") {
      setSession("out");
      setProducts([]);
      setOrders([]);
      setEditor(undefined);
    }
    setError(problem.message);
  }
  async function reload(initial = false) {
    setPending(true);
    setError("");
    try {
      const [catalog, queue] = await Promise.all([api<Product[]>("admin/products"), api<Order[]>("admin/orders")]);
      setProducts(catalog);
      setOrders(queue);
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
      setSession("out");
      setOrders([]);
      setProducts([]);
      setEditor(undefined);
      setNotice("");
    } catch (issue) { report(issue); }
    finally { setPending(false); }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const photo = fields.get("photo");
    const input: ProductInput = {
      name: String(fields.get("name")), category: fields.get("category") as Category,
      description: String(fields.get("description")), price: Number(fields.get("price")),
      stock: Number(fields.get("stock")), image: String(fields.get("image")), active: fields.has("active"),
    };
    const id = editor && editor !== "new" ? editor.id : undefined;
    setPending(true);
    setError("");
    setNotice("");
    try {
      const data = editor && editor !== "new" ? { ...input, expectedStock: editor.stock } : input;
      const method = id ? "PUT" : "POST";
      let request: RequestInit;
      if (photo instanceof File && photo.size) {
        const upload = new FormData();
        upload.set("photo", photo);
        upload.set("product", JSON.stringify(data));
        request = { method, headers: { "X-Brasshouse-Upload": "product-photo" }, body: upload };
      } else {
        if (!input.image.trim()) throw new Error("Choose a product photo or enter an image URL.");
        request = json(method, data);
      }
      await api("admin/products" + (id ? "/" + id : ""), request);
      setEditor(undefined);
      setNotice("Product saved.");
      await reload();
    } catch (issue) { report(issue); }
    finally { setPending(false); }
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

  return <>
    <header><div className="header-inner"><div className="identity"><img src="/brasshouse-logo.webp" alt="Brasshouse" width={640} height={285}/><small>Admin</small></div>{session === "in" && <button className="secondary" disabled={pending} onClick={logout}>Sign out</button>}</div></header>
    <main>
      {session === "checking" && <p role="status">Checking your session…</p>}
      {session === "out" && <section className="login surface"><h1>Admin sign-in</h1><p>Access your products and cash-on-delivery orders.</p>
        <form onSubmit={login}><label>Password<input name="password" type="password" autoComplete="current-password" required maxLength={300}/></label>
          {error && <p className="error" role="alert">{error}</p>}<button disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
        </form></section>}
      {session === "in" && <>
        <div className="title-row"><h1>Store management</h1><button className="secondary" disabled={pending} onClick={() => reload()}>Refresh</button></div>
        <nav aria-label="Store management"><button aria-pressed={tab === "orders"} onClick={() => { setTab("orders"); setEditor(undefined); setNotice(""); setError(""); }} disabled={pending}>Orders <span>{orders.length}</span></button>
          <button aria-pressed={tab === "products"} onClick={() => { setTab("products"); setNotice(""); setError(""); }} disabled={pending}>Products <span>{products.length}</span></button></nav>
        {notice && <p className="message" role="status">{notice}</p>}
        {error && <p className="message error" role="alert">{error}</p>}
        {tab === "orders" && <section className="section">
          <h2>Cash-on-delivery orders</h2>
          {!orders.length && <p className="surface empty">New storefront orders will appear here.</p>}
          {orders.map((order) => <article className="surface order" key={order.id}>
            <div className="order-top"><div><strong>{order.id}</strong><p>{date.format(new Date(order.createdAt))}</p></div><span className="pill">{order.status}</span><strong>{money(order.total)}</strong></div>
            <details><summary>Order and delivery details</summary>
              <div className="order-details"><div><strong>Deliver to</strong><p>{order.customer.name} · {order.customer.phone}</p><p>{order.customer.address}, {order.customer.city}, {order.customer.state} {order.customer.pin}</p></div>
                <div><strong>Items</strong><ul>{order.items.map((item) => <li key={item.productId}>{item.quantity} × {item.name} · {money(item.quantity * item.price)}</li>)}</ul></div></div>
              {transitions[order.status].length > 0 && <div className="order-actions">{transitions[order.status].map((status) => <button key={status} className={status === "Cancelled" ? "secondary danger" : ""} disabled={pending} onClick={() => updateOrder(order.id, status)}>{status === "Cancelled" ? "Cancel order" : "Mark " + status.toLowerCase()}</button>)}</div>}
            </details>
          </article>)}
        </section>}
        {tab === "products" && <section className="section">
          <div className="title-row"><h2>Product listings</h2><button disabled={pending || editor === "new"} onClick={() => setEditor("new")}>Add product</button></div>
          {editor && <form className="surface product-form" onSubmit={save} key={editor === "new" ? "new" : editor.id}>
            <h3>{editor === "new" ? "New product" : "Edit " + editor.name}</h3>
            <div className="form-grid">
              <label>Name<input name="name" defaultValue={form.name} required maxLength={90}/></label>
              <label>Category<select name="category" defaultValue={form.category}>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
              <label>Price (₹)<input name="price" type="number" required min={1} max={10000000} defaultValue={form.price || undefined}/></label>
              <label>Stock<input name="stock" type="number" required min={0} max={1000000} defaultValue={form.stock}/></label>
              <label className="wide">Description<textarea name="description" required maxLength={1200} defaultValue={form.description}/></label>
              <ProductPhoto image={form.image} disabled={pending}/>
            </div>
            <label className="checkbox"><input name="active" type="checkbox" defaultChecked={form.active}/> Show on storefront</label>
            <div className="order-actions"><button disabled={pending}>Save product</button><button type="button" className="secondary" disabled={pending} onClick={() => setEditor(undefined)}>Close</button></div>
          </form>}
          <div className="surface listing"><table><thead><tr><th scope="col">Product</th><th scope="col">Category</th><th scope="col">Price</th><th scope="col">Stock</th><th scope="col">Visibility</th><th scope="col">Action</th></tr></thead>
            <tbody>{products.map((product) => <tr key={product.id}><th scope="row">{product.name}</th><td>{product.category}</td><td>{money(product.price)}</td><td>{product.stock}</td><td>{product.active ? "Visible" : "Hidden"}</td>
              <td><button className="secondary" disabled={pending || editor === product} onClick={() => setEditor(product)} aria-label={"Edit " + product.name}>Edit</button></td></tr>)}</tbody></table></div>
        </section>}
      </>}
    </main>
  </>;
}

createRoot(document.getElementById("root")!).render(<Admin/>);
