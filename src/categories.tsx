import { useState, type FormEvent } from "react";
import type { CatalogCategory } from "./api";

export function ProductCategories({ catalog, initialCategory, initialSubcategory }: {
  catalog: CatalogCategory[];
  initialCategory: string;
  initialSubcategory?: string;
}) {
  const [category, setCategory] = useState(initialCategory);
  const [subcategory, setSubcategory] = useState(initialSubcategory ?? "");
  const children = catalog.find((entry) => entry.name === category)?.subcategories ?? [];
  return <>
    <label>Category<select name="category" required value={category} onChange={(event) => {
      setCategory(event.target.value);
      setSubcategory("");
    }}>
      <option value="">Choose a category</option>
      {catalog.map(({ name }) => <option key={name}>{name}</option>)}
    </select></label>
    {children.length > 0 && <label>Subcategory<select name="subcategory" value={subcategory} onChange={(event) => setSubcategory(event.target.value)}>
      <option value="">None</option>
      {children.map((name) => <option key={name}>{name}</option>)}
    </select></label>}
  </>;
}

export function Categories({ catalog, pending, onCreate }: {
  catalog: CatalogCategory[];
  pending: boolean;
  onCreate: (name: string, parent?: string) => Promise<boolean>;
}) {
  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const parent = values.get("parent");
    if (await onCreate(String(values.get("name")), parent ? String(parent) : undefined)) form.reset();
  }
  return <section className="section" aria-labelledby="categories-title">
    <h2 id="categories-title">Categories</h2>
    <div className="form-grid">
      <form className="surface category-form" onSubmit={add}>
        <h3>Add category</h3>
        <label>Category name<input name="name" maxLength={60} required/></label>
        <button disabled={pending}>Add category</button>
      </form>
      <form className="surface category-form" onSubmit={add}>
        <h3>Add subcategory</h3>
        <label>Parent category<select name="parent" defaultValue="" required>
          <option value="">Choose a category</option>
          {catalog.map(({ name }) => <option key={name}>{name}</option>)}
        </select></label>
        <label>Subcategory name<input name="name" maxLength={60} required/></label>
        <button disabled={pending}>Add subcategory</button>
      </form>
    </div>
    <ul className="surface category-list">
      {catalog.map(({ name, subcategories }) => <li key={name}>
        <strong>{name}</strong>
        {subcategories.length > 0 && <ul>{subcategories.map((subcategory) => <li key={subcategory}>{subcategory}</li>)}</ul>}
      </li>)}
    </ul>
  </section>;
}
