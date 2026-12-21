import CouponManager from "@/components/CouponManager";
import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/use-auth";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Lock,
  LogOut,
  Package,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router";
import Orders from "@/pages/Orders";
import { cn } from "@/lib/utils";

// Shape the admin UI works with (mapped from the "keep_products" table).
type Product = {
  id: string;
  name: string;
  brand: string;
  category: string;
  description: string | null;
  sku: string | null;
  imageUrl: string | null;
  weight: string | null;
  servings: string | null;
  stockQuantity: number | null;
  price: number | null;
  mrp: number | null;
  inStock: boolean;
  featured: boolean;
  tags: string[] | null;
  expiryDate: string | null;
};

// Raw row shape of the Supabase "keep_products" table.
type KeepProductRow = {
  productID: string;
  productName: string | null;
  categoryName: string | null;
  brandName: string | null;
  shortDescription: string | null;
  longDescription: string | null;
  description: string | null;
  all_images_url: string | null;
  in_stock: boolean | null;
  stock_quantity: number | null;
  sku: string | null;
  featured: boolean | null;
  weight: string | null;
  servings: string | null;
  "100475-The Diet Store-Price": string | number | null;
  "100475-The Diet Store-MRP": string | number | null;
  expiry_date: string | null;
};
type ProductCategory = {
  id: string;
  name: string;
  group_name: string;
};

function toProduct(row: KeepProductRow): Product {
  return {
    id: row.productID,
    name: row.productName ?? "",
    brand: row.brandName ?? "",
    category: row.categoryName ?? "",
    description: row.description ?? row.shortDescription ?? null,
    sku: row.sku ?? null,
    imageUrl: row.all_images_url?.match(/https?:\/\/[^\s,|;"'[\]]+/)?.[0] ?? null,
    weight: row.weight ?? null,
    servings: row.servings ?? null,
    stockQuantity: row.stock_quantity ?? null,
    price: row["100475-The Diet Store-Price"] == null || row["100475-The Diet Store-Price"] === "" ? null : Number(row["100475-The Diet Store-Price"]),
    mrp: row["100475-The Diet Store-MRP"] == null || row["100475-The Diet Store-MRP"] === "" ? null : Number(row["100475-The Diet Store-MRP"]),
    inStock: row.in_stock ?? true,
    featured: row.featured ?? false,
    tags: null,
    expiryDate: row.expiry_date ?? null,
  };
}

export default function Admin() {
  const BASE = import.meta.env.BASE_URL || "/";
  const navigate = useNavigate();
  const {
    isLoading: authLoading,
    isAuthenticated,
    signIn,
    signOut,
  } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [products, setProducts] = useState<Product[] | undefined>(undefined);
  const [refreshKey, setRefreshKey] = useState(0);
  // Redirect the Orders account to its own dashboard.
    const [searchParams, setSearchParams] = useSearchParams();
  const [access, setAccess] = useState<{ products: boolean; orders: boolean } | null>(null);

  useEffect(() => {
    let active = true;

    async function checkAccess() {
      if (!isAuthenticated) {
        setAccess(null);
        return;
      }
      const [p, o] = await Promise.all([
        supabase.rpc("is_admin"),
        supabase.rpc("is_orders_admin"),
      ]);
      if (active) setAccess({ products: p.data === true, orders: o.data === true });
    }

    void checkAccess();
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editImage, setEditImage] = useState("");
  const [editWeight, setEditWeight] = useState("");
  const [editServings, setEditServings] = useState("");
  const [editStock, setEditStock] = useState("");
  const [editMrp, setEditMrp] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editFeatured, setEditFeatured] = useState(false);
  const [editExpiryDate, setEditExpiryDate] = useState("");

  // Add product form state
  // Categories loaded from Supabase
const [categories, setCategories] = useState<ProductCategory[]>([]);
const [categoriesLoading, setCategoriesLoading] = useState(true);
const [newCategoryName, setNewCategoryName] = useState("");
const [newCategoryGroup, setNewCategoryGroup] = useState("Other");
const [customCategoryGroup, setCustomCategoryGroup] = useState("");
const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newBrand, setNewBrand] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newSku, setNewSku] = useState("");
  const [newImageUrl, setNewImageUrl] = useState("");
  const [newWeight, setNewWeight] = useState("");
  const [newServings, setNewServings] = useState("");
  const [newExpiryDate, setNewExpiryDate] = useState("");
  const [newStock, setNewStock] = useState("0");
  const [newMrp, setNewMrp] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newFeatured, setNewFeatured] = useState(false);
  const [newTags, setNewTags] = useState("");
  const [newImageFile, setNewImageFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Search state
  const [searchQuery, setSearchQuery] = useState("");

  // Fetch products from Supabase
  useEffect(() => {
    if (!isAuthenticated) return;
    let isMounted = true;

    const fetchProducts = async () => {
      const { data, error } = await supabase
        .from("keep_products")
        .select("*")
        .order("productName", { ascending: true });

      if (!isMounted) return;

      if (error) {
        console.error("Error fetching products:", error);
        setProducts([]);
        return;
      }
      setProducts((data ?? []).map(toProduct));
    };

    fetchProducts();
    return () => {
      isMounted = false;
    };
  }, [refreshKey, isAuthenticated]);

  // Fetch product categories from Supabase
useEffect(() => {
  let active = true;

  async function fetchCategories() {
    setCategoriesLoading(true);

    const { data, error } = await supabase
      .from("product_categories")
      .select("id, name, group_name")
      .order("group_name", { ascending: true })
      .order("name", { ascending: true });

    if (!active) return;

    if (error) {
      console.error("Error fetching categories:", error);
      setCategories([]);
    } else {
      setCategories(data ?? []);
    }

    setCategoriesLoading(false);
  }

  void fetchCategories();

  return () => {
    active = false;
  };
}, []);

  const refetch = useCallback(() => setRefreshKey((k) => k + 1), []);

  const filteredProducts = useMemo(() => {
    if (!products) return products;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      [p.name, p.brand, p.category, p.sku ?? ""].some((field) =>
        field.toLowerCase().includes(q),
      ),
    );
  }, [products, searchQuery]);
const groupedCategories = useMemo(() => {
  const grouped: Record<string, ProductCategory[]> = {};

  categories.forEach((category) => {
    const group = category.group_name || "Other";

    if (!grouped[group]) {
      grouped[group] = [];
    }

    grouped[group].push(category);
  });

  return grouped;
}, [categories]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSigningIn(true);
    setLoginError("");

    try {
           await signIn(email, password);

      const [p, o] = await Promise.all([
        supabase.rpc("is_admin"),
        supabase.rpc("is_orders_admin"),
      ]);

      if (p.data !== true && o.data !== true) {
        await signOut();
        setLoginError("This account does not have admin dashboard access.");
      }
    } catch (err) {
      console.error("Sign-in error:", err);
      setLoginError("Invalid email or password.");
    } finally {
      setIsSigningIn(false);
    }
  };


  const handleLogout = async () => {
    await signOut();
  };

  const startEditing = (product: Product) => {
    setEditingId(product.id);
    setEditName(product.name);
    setEditImage(product.imageUrl || "");
    setEditWeight(product.weight ?? "");
    setEditServings(product.servings ?? "");
    setEditStock(String(product.stockQuantity ?? ""));
    setEditMrp(product.mrp == null ? "" : String(product.mrp));
    setEditPrice(product.price == null ? "" : String(product.price));
    setEditFeatured(product.featured);
    setEditExpiryDate(product.expiryDate ?? "");
  };

  
const saveEdit = async (productId: string) => {
  const stockValue = editStock.trim();

  if (
    stockValue === "" ||
    !Number.isFinite(Number(stockValue)) ||
    Number(stockValue) < 0
  ) {
    alert("Please enter a valid stock quantity.");
    return;
  }

  const quantity = Math.floor(Number(stockValue));

  if (
    quantity > 0 &&
    (editPrice.trim() === "" ||
      !Number.isFinite(Number(editPrice)) ||
      Number(editPrice) <= 0)
  ) {
    alert("Please enter a valid selling price above ₹0 for an in-stock product.");
    return;
  }

  const { data, error } = await supabase
    .from("keep_products")
    .update({
      productName: editName.trim(),
      all_images_url: editImage || null,
      weight: editWeight.trim() || null,
      servings: editServings.trim() || null,
      stock_quantity: quantity,
      in_stock: quantity > 0,
      "100475-The Diet Store-MRP":
        editMrp !== "" ? Number(editMrp) : null,
      "100475-The Diet Store-Price":
        editPrice !== "" ? Number(editPrice) : null,
      // Keep legacy prices column in sync; checkout may read it.
      prices: editPrice !== "" ? String(Number(editPrice)) : null,
      featured: editFeatured,
      expiry_date: editExpiryDate || null,
    })
    .eq("productID", productId)
    .select("productID, stock_quantity, in_stock")
    .maybeSingle();

  if (error) {
    console.error("Error updating product:", error);
    alert(`Failed to update product: ${error.message}`);
    return;
  }

  if (!data) {
    alert("No product was updated. Check the product ID and Supabase RLS UPDATE policy.");
    return;
  }

  console.log("Updated stock:", data);
  setEditingId(null);
  refetch();
};

  const resetAddForm = () => {
    setNewName(""); setNewBrand(""); setNewCategory(""); setNewDescription("");
    setNewSku("");
    setNewImageUrl(""); setNewWeight(""); setNewServings("");
    setNewStock("0"); setNewMrp(""); setNewPrice(""); setNewFeatured(false); setNewTags("");
    setNewImageFile(null);
    setIsUploading(false);
    setShowAddForm(false);
    setNewExpiryDate("");
  };

  const uploadImage = async (file: File): Promise<string | null> => {
    const fileExt = file.name.split(".").pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${fileExt}`;
    const filePath = `products/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from("product")
      .upload(filePath, file, { contentType: file.type, upsert: true });

    if (uploadError) {
      console.error("Upload error:", uploadError);
      alert(`Failed to upload image: ${uploadError.message}`);
      return null;
    }

    const { data } = supabase.storage.from("product").getPublicUrl(filePath);
    return data?.publicUrl ?? null;
  };

  const handleAddCategory = async (e: React.FormEvent) => {
  e.preventDefault();

  const name = newCategoryName.trim();
  const groupName =
  newCategoryGroup === "__custom__"
    ? customCategoryGroup.trim()
    : newCategoryGroup;

if (!groupName) {
  alert("Please enter a group name.");
  setIsAddingCategory(false);
  return;
}

  if (!name) return;

  setIsAddingCategory(true);

  const { data, error } = await supabase
    .from("product_categories")
    .insert({
      name,
      group_name: groupName,
    })
    .select("id, name, group_name")
    .single();

  setIsAddingCategory(false);

  if (error) {
    alert(
      error.code === "23505"
        ? "This category already exists."
        : `Failed to add category: ${error.message}`,
    );
    return;
  }

  setCategories((current) =>
    [...current, data].sort((a, b) =>
      a.name.localeCompare(b.name),
    ),
  );

  setNewCategoryName("");
  setNewCategoryGroup("Other");
setCustomCategoryGroup("");
  alert("Category added successfully!");
};

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName || !newBrand || !newCategory) return;

    setIsUploading(true);

    let imageUrl = newImageUrl || null;

    if (newImageFile) {
      const uploadedUrl = await uploadImage(newImageFile);
      if (uploadedUrl) {
        imageUrl = uploadedUrl;
      } else {
        setIsUploading(false);
        return;
      }
    }

    const { error } = await supabase.from("keep_products").insert({
      productID: crypto.randomUUID(),
      productName: newName,
      brandName: newBrand,
      categoryName: newCategory,
      description: newDescription || null,
      sku: newSku || null,
      all_images_url: imageUrl,
      weight: newWeight.trim() || null,
      servings: newServings.trim() || null,
      expiry_date: newExpiryDate || null,
      stock_quantity: Number(newStock),
      in_stock: Number(newStock) > 0,
      "100475-The Diet Store-MRP": newMrp !== "" ? Number(newMrp) : null,
      "100475-The Diet Store-Price": newPrice !== "" ? Number(newPrice) : null,
      prices: newPrice !== "" ? String(Number(newPrice)) : null,
      featured: newFeatured,
    });

    setIsUploading(false);

    if (error) {
      console.error("Error creating product:", error);
      alert(`Failed to create product: ${error.message}`);
      return;
    }

    resetAddForm();
    refetch();
  };

  const handleUnfeature = async (productId: string) => {
    const { error } = await supabase
      .from("keep_products")
      .update({ featured: false })
      .eq("productID", productId);

    if (error) {
      console.error("Error removing product from Hot Selling:", error);
      alert(`Failed to remove from Hot Selling: ${error.message}`);
      return;
    }

    refetch();
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!confirm("Delete this product?")) return;

    const { error } = await supabase
      .from("keep_products")
      .delete()
      .eq("productID", productId);

    if (error) {
      console.error("Error deleting product:", error);
      alert(`Failed to delete product: ${error.message}`);
      return;
    }

    refetch();
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <p className="text-sm text-[#999999]">Loading...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center px-6">
        <div className="w-full max-w-sm">
          <div className="text-center mb-8">
            <img
              src={`${BASE}logoo.png`}
              alt="TheDietStore"
              className="h-14 w-auto mx-auto mb-4 object-contain"
            />
            <h1 className="font-['Orbitron'] text-2xl font-normal tracking-[0.15em] uppercase">
              Admin Panel
            </h1>
            <p className="text-sm text-[#999999] mt-2">
              Sign in to manage products
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <Input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 bg-[#111111] border-[#2b2a27] text-white placeholder:text-[#999999] focus-visible:border-[#c2202f]/40"
                disabled={isSigningIn}
                required
              />
            </div>
            <div>
              <Input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 bg-[#111111] border-[#2b2a27] text-white placeholder:text-[#999999] focus-visible:border-[#c2202f]/40"
                disabled={isSigningIn}
                required
              />
            </div>
            {loginError && (
              <p className="text-sm text-[#c2202f]">{loginError}</p>
            )}
            <Button
              type="submit"
              className="w-full h-11 bg-[#c2202f] text-white hover:bg-[#de3746] font-medium cursor-pointer"
              disabled={isSigningIn}
            >
              <Lock className="h-4 w-4 mr-2" />
              {isSigningIn ? "Signing in..." : "Sign In"}
            </Button>
          </form>

          <button
            onClick={() => navigate("/")}
            className="mt-6 text-xs text-[#999999] hover:text-white cursor-pointer w-full text-center"
          >
            ← Back to home
          </button>
        </div>
      </div>
    );
  }
   if (access === null) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <p className="text-sm text-[#999999]">Verifying access...</p>
      </div>
    );
  }

  const tabs: { id: "products" | "orders"; label: string }[] = [];
  if (access.products) tabs.push({ id: "products", label: "Products" });
  if (access.orders) tabs.push({ id: "orders", label: "Orders" });

  if (tabs.length === 0) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-sm text-[#999999]">This account does not have admin access.</p>
        <Button onClick={handleLogout} className="bg-[#c2202f] text-white hover:bg-[#de3746]">
          Sign out
        </Button>
      </div>
    );
  }

  const requestedTab = searchParams.get("tab");
  const activeTab = tabs.some((t) => t.id === requestedTab) ? requestedTab : tabs[0].id;

  return (
    <div className="min-h-screen bg-black text-white">
      <header className="sticky top-0 z-40 border-b border-[#2b2a27] bg-black/90 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-6 h-16 flex items-center justify-between">
          <button
            onClick={() => navigate("/")}
            className="flex items-center gap-3 cursor-pointer"
          >
            <img
              src={`${BASE}logoo.png`}
              alt="TheDietStore"
              className="h-8 w-auto object-contain"
            />
            <span className="font-['Orbitron'] text-base font-normal tracking-[0.15em] uppercase">
              TheDietStore
            </span>
            <Badge className="bg-[#c2202f]/10 text-[#c2202f] border border-[#c2202f]/20 text-[10px] ml-1">
              Admin
            </Badge>
          </button>
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              className="text-[#999999] hover:text-white hover:bg-[#111111] cursor-pointer"
              onClick={() => navigate("/catalogue")}
            >
              View Catalogue
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-[#999999] hover:text-white hover:bg-[#111111] cursor-pointer"
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>
      <div className="border-b border-[#2b2a27] bg-black">
        <div className="mx-auto flex max-w-7xl gap-1 px-6">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setSearchParams({ tab: t.id })}
              className={cn(
                "cursor-pointer border-b-2 px-5 py-4 font-['Orbitron'] text-xs uppercase tracking-[0.15em] transition-colors",
                activeTab === t.id
                  ? "border-[#c2202f] text-white"
                  : "border-transparent text-[#999999] hover:text-white",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "orders" && <Orders embedded />}

      {activeTab === "products" && (
      <div className="mx-auto max-w-7xl px-6 py-8">
        {/* Header + Add Product button */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-['Orbitron'] text-2xl font-normal tracking-[0.15em] uppercase">
              Product Management
            </h1>
            <p className="text-sm text-[#999999] mt-1">
              Edit images, stock quantities, and availability for all products.
            </p>
          </div>
          <Button
            onClick={() => setShowAddForm(!showAddForm)}
            className="bg-[#c2202f] text-white hover:bg-[#de3746] font-medium cursor-pointer font-['Orbitron'] text-xs tracking-wider uppercase h-10 px-6"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Product
          </Button>
        </div>

        {/* Coupon Management */}
        <CouponManager />
        {/* Manage Categories */}
<div className="mb-8 border border-[#2b2a27] bg-[#0a0a0a] p-6">
  <h2 className="font-['Orbitron'] text-base tracking-[0.15em] uppercase mb-4">
    Manage Categories
  </h2>

  <form
    onSubmit={handleAddCategory}
    className="grid grid-cols-1 sm:grid-cols-3 gap-3"
  >
    <Input
      placeholder="New category name"
      value={newCategoryName}
      onChange={(e) => setNewCategoryName(e.target.value)}
      className="bg-[#111111] border-[#2b2a27] text-white"
      required
    />

    <div className="space-y-2">
  <select
    value={newCategoryGroup}
    onChange={(e) => {
      setNewCategoryGroup(e.target.value);
      setCustomCategoryGroup("");
    }}
    className="h-10 w-full bg-[#111111] border border-[#2b2a27] text-white px-3 text-sm"
  >
    <option value="Protein">Protein</option>
    <option value="Pre & Post Workout">Pre & Post Workout</option>
    <option value="Aminos & Recovery">Aminos & Recovery</option>
    <option value="Muscle & Strength">Muscle & Strength</option>
    <option value="Weight Management">Weight Management</option>
    <option value="Health & Wellness">Health & Wellness</option>
    <option value="Speciality">Speciality</option>
    <option value="Other">Other</option>
    <option value="__custom__">+ Create New Group</option>
  </select>

  {newCategoryGroup === "__custom__" && (
    <Input
      placeholder="Enter new group name"
      value={customCategoryGroup}
      onChange={(e) => setCustomCategoryGroup(e.target.value)}
      className="bg-[#111111] border-[#2b2a27] text-white"
    />
  )}
</div>

    <Button
      type="submit"
      disabled={isAddingCategory}
      className="bg-[#c2202f] text-white hover:bg-[#de3746]"
    >
      <Plus className="h-4 w-4 mr-2" />
      {isAddingCategory ? "Adding..." : "Add Category"}
    </Button>
  </form>

  <p className="text-xs text-[#999999] mt-3">
    Total categories: {categories.length}
  </p>
</div>
        {/* Add Product Form */}
        {showAddForm && (
          <form onSubmit={handleAddProduct} className="mb-8 border border-[#2b2a27] bg-[#0a0a0a] p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-['Orbitron'] text-base tracking-[0.15em] uppercase text-white">New Product</h2>
              <button type="button" onClick={resetAddForm} className="text-[#999999] hover:text-white cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <Input placeholder="Product Name *" value={newName} onChange={(e) => setNewName(e.target.value)} className="h-10 bg-[#111111] border-[#2b2a27] text-white placeholder:text-[#999999]/50" required />
              <Input placeholder="Brand *" value={newBrand} onChange={(e) => setNewBrand(e.target.value)} className="h-10 bg-[#111111] border-[#2b2a27] text-white placeholder:text-[#999999]/50" required />
              <select
  value={newCategory}
  onChange={(e) => setNewCategory(e.target.value)}
  className="h-10 bg-[#111111] border border-[#2b2a27] text-white text-sm px-3 focus:outline-none focus:border-[#c2202f]/40 cursor-pointer"
  required
  disabled={categoriesLoading}
>
  <option value="" disabled>
    {categoriesLoading ? "Loading categories..." : "Select Category *"}
  </option>

  {Object.entries(groupedCategories).map(([groupName, items]) => (
    <optgroup key={groupName} label={groupName}>
      {items.map((category) => (
        <option key={category.id} value={category.name}>
          {category.name}
        </option>
      ))}
    </optgroup>
  ))}
</select>
              <Input placeholder="SKU" value={newSku} onChange={(e) => setNewSku(e.target.value)} className="h-10 bg-[#111111] border-[#2b2a27] text-white placeholder:text-[#999999]/50" />
              <div className="flex flex-col gap-2">
                <Input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    setNewImageFile(file);
                    if (file) setNewImageUrl("");
                  }}
                  className="h-10 bg-[#111111] border-[#2b2a27] text-white placeholder:text-[#999999]/50 file:mr-3 file:py-1 file:px-3 file:border-0 file:bg-[#c2202f] file:text-white file:text-xs file:font-medium file:cursor-pointer"
                />
                <span className="text-[10px] text-[#999999]/50">— or paste URL below —</span>
                <Input placeholder="Image URL" value={newImageUrl} onChange={(e) => { setNewImageUrl(e.target.value); setNewImageFile(null); }} className="h-10 bg-[#111111] border-[#2b2a27] text-white placeholder:text-[#999999]/50" />
                {(newImageFile || newImageUrl) && (
                  <div className="mt-1">
                    <p className="text-[10px] text-[#999999]/50 mb-1">Preview:</p>
                    <img
                      src={newImageFile ? URL.createObjectURL(newImageFile) : newImageUrl}
                      alt="Preview"
                      className="h-20 w-20 object-contain border border-[#2b2a27]"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                    />
                  </div>
                )}
              </div>
              <Input placeholder="Weight" value={newWeight} onChange={(e) => setNewWeight(e.target.value)} className="h-10 bg-[#111111] border-[#2b2a27] text-white placeholder:text-[#999999]/50" />
              <Input placeholder="Servings" value={newServings} onChange={(e) => setNewServings(e.target.value)} className="h-10 bg-[#111111] border-[#2b2a27] text-white placeholder:text-[#999999]/50" />
              <div>
  <label className="text-xs text-[#999999] mb-1 block">
    Expiry Date
  </label>
  <Input
    type="date"
    value={newExpiryDate}
    onChange={(e) => setNewExpiryDate(e.target.value)}
    className="h-10 bg-[#111111] border-[#2b2a27] text-white"
  />
</div>
              <Input placeholder="MRP" type="number" min="0" step="0.01" value={newMrp} onChange={(e) => setNewMrp(e.target.value)} className="h-10 bg-[#111111] border-[#2b2a27] text-white placeholder:text-[#999999]/50" />
              <Input placeholder="Selling Price" type="number" min="0" step="0.01" value={newPrice} onChange={(e) => setNewPrice(e.target.value)} className="h-10 bg-[#111111] border-[#2b2a27] text-white placeholder:text-[#999999]/50" />
              <Input placeholder="Stock Quantity" type="number" min="0" value={newStock} onChange={(e) => setNewStock(e.target.value)} className="h-10 bg-[#111111] border-[#2b2a27] text-white placeholder:text-[#999999]/50" />
              <Input placeholder="Tags (comma-separated)" value={newTags} onChange={(e) => setNewTags(e.target.value)} className="h-10 bg-[#111111] border-[#2b2a27] text-white placeholder:text-[#999999]/50 sm:col-span-2 lg:col-span-1" />
              <textarea placeholder="Description" value={newDescription} onChange={(e) => setNewDescription(e.target.value)} className="h-10 bg-[#111111] border-[#2b2a27] text-white placeholder:text-[#999999]/50 px-3 py-2 text-sm resize-none sm:col-span-2 lg:col-span-3" rows={2} />
            </div>
            <div className="flex items-center gap-4 mt-4">
              <span className="text-[11px] text-[#999999]/60 italic">
                In Stock is set automatically from Stock Quantity
              </span>
              <label className="flex items-center gap-2 cursor-pointer">
                <button type="button" onClick={() => setNewFeatured(!newFeatured)} className={cn("h-6 w-10 transition-colors cursor-pointer relative rounded-full", newFeatured ? "bg-[#c2202f]" : "bg-[#2b2a27]")}>
                  <span className={cn("absolute top-0.5 h-5 w-5 bg-white transition-transform rounded-full shadow", newFeatured ? "translate-x-[20px]" : "translate-x-0.5")} />
                </button>
                <span className="text-xs text-[#999999]">Featured on Home</span>
              </label>
              <Button type="submit" className="bg-[#c2202f] text-white hover:bg-[#de3746] cursor-pointer font-['Orbitron'] text-xs tracking-wider uppercase ml-auto" disabled={isUploading}>
                {isUploading ? (
                  <><Upload className="h-3.5 w-3.5 mr-2 animate-spin" /> Uploading...</>
                ) : (
                  <><Save className="h-3.5 w-3.5 mr-2" /> Create Product</>
                )}
              </Button>
            </div>
          </form>
        )}

        {/* Hot Selling Products panel */}
        {products !== undefined && (
          <div className="mb-8 border border-[#c2202f]/30 bg-[#0a0a0a]">
            <div className="px-6 py-4 border-b border-[#2b2a27] flex items-center justify-between">
              <h2 className="font-['Orbitron'] text-sm tracking-[0.15em] uppercase text-white">
                Hot Selling Products
              </h2>
              <span className="text-[10px] text-[#999999] uppercase tracking-wider">
                {products.filter((p) => p.featured).length} featured
              </span>
            </div>
            {products.filter((p) => p.featured).length === 0 ? (
              <p className="px-6 py-6 text-sm text-[#999999]">
                No products marked as Hot Selling yet. Use the pencil icon below to feature one.
              </p>
            ) : (
              <div>
                {products
                  .filter((p) => p.featured)
                  .map((product) => (
                    <div
                      key={product.id}
                      className="flex items-center justify-between gap-4 px-6 py-3 border-t border-[#2b2a27] first:border-t-0"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-9 w-9 overflow-hidden bg-[#111111] flex-shrink-0">
                          {product.imageUrl ? (
                            <img
                              src={product.imageUrl}
                              alt={product.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="h-full w-full flex items-center justify-center">
                              <Package className="h-4 w-4 text-[#999999]/30" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-white truncate">
                            {product.name}
                          </p>
                          <p className="text-xs text-[#999999]/60">
                            {product.brand}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => handleUnfeature(product.id)}
                        className="flex-shrink-0 h-8 px-3 bg-[#c2202f]/10 text-[#c2202f] border border-[#c2202f]/20 text-[10px] font-bold uppercase tracking-wider hover:bg-[#c2202f]/20 cursor-pointer transition-colors"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* Search bar */}
        {products !== undefined && products.length > 0 && (
          <div className="mb-4 flex items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#999999]" />
              <Input
                type="text"
                placeholder="Search by name, brand, category, SKU..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-10 pl-9 bg-[#111111] border-[#2b2a27] text-white placeholder:text-[#999999]/50 focus-visible:border-[#c2202f]/40"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#999999] hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {searchQuery && (
              <span className="text-xs text-[#999999] whitespace-nowrap">
                {filteredProducts?.length ?? 0} of {products.length} products
              </span>
            )}
          </div>
        )}

        {products === undefined ? (
          <div className="text-center py-20 text-[#999999]">Loading products...</div>
        ) : products.length === 0 ? (
          <div className="text-center py-20 text-[#999999]">
            No products yet. Add one above.
          </div>
        ) : filteredProducts && filteredProducts.length === 0 ? (
          <div className="text-center py-20 text-[#999999]">
            No products match "{searchQuery}".
          </div>
        ) : (
          <div className="border border-[#2b2a27] overflow-hidden">
            {/* Table Header */}
<div className="hidden md:grid grid-cols-[auto_minmax(140px,1fr)_90px_100px_75px_75px_85px_78px_78px_60px_72px_65px_64px] gap-2 px-3 py-3 bg-[#111111] text-[10px] text-[#999999] uppercase tracking-wider font-medium border-b border-[#2b2a27]">
              <span></span>
              <span>Product</span>
              <span>Category</span>
              <span>Image URL</span>
              <span>Weight (lbs)</span>
              <span>Servings</span>
              <span>Expiry Date</span>
              <span className="text-right">MRP (₹)</span>
              <span className="text-right">Price (₹)</span>
              <span className="text-right">Stock</span>
              <span className="text-center">In Stock</span>
              <span className="text-center">Featured</span>
              <span className="text-center">Actions</span>
            </div>

            {(filteredProducts ?? products).map((product) => {
              const isEditing = editingId === product.id;
              return (
                <>
                  {/* Mobile product card */}
                  <div className={cn("md:hidden border-b border-[#2b2a27] p-4 space-y-4", isEditing && "bg-[#c2202f]/[0.04]")}>
                    <div className="flex items-start gap-3">
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-md bg-[#111111] border border-[#2b2a27]">
                        {(isEditing ? editImage : product.imageUrl) ? (
                          <img src={isEditing ? editImage : product.imageUrl ?? ""} alt={product.name} className="h-full w-full object-cover" />
                        ) : <div className="h-full w-full flex items-center justify-center"><Package className="h-6 w-6 text-[#999999]/40" /></div>}
                      </div>
                      <div className="min-w-0 flex-1">
                        {isEditing ? (
                          <Input value={editName} onChange={(e) => setEditName(e.target.value)} className="h-9 bg-black border-[#2b2a27] text-white" placeholder="Product name" />
                        ) : (
                          <p className="text-sm font-semibold text-white leading-snug">{product.name}</p>
                        )}
                        <p className="text-xs text-[#999999] mt-1">{product.brand} · {product.category}</p>
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <span className={cn("text-[10px] font-semibold px-2 py-1 rounded", product.inStock ? "bg-[#57a256]/10 text-[#57a256]" : "bg-[#c2202f]/10 text-[#c2202f]")}>{product.inStock ? "In Stock" : "Out of Stock"}</span>
                          {product.featured && <span className="text-[10px] font-semibold px-2 py-1 rounded bg-[#c2202f]/10 text-[#c2202f]">HOT</span>}
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-md bg-[#111111] p-3 min-w-0">
                        <p className="text-[10px] uppercase tracking-wider text-[#999999] mb-1">Weight (lbs)</p>
                        {isEditing ? <Input value={editWeight} onChange={(e) => setEditWeight(e.target.value)} className="h-9 bg-black border-[#2b2a27] text-white" placeholder="Weight in lbs" /> : <p className="text-sm font-semibold text-white">{product.weight ? `${product.weight} lbs` : "—"}</p>}
                      </div>
  <div className="rounded-md bg-[#111111] p-3 min-w-0">
  <p className="text-[10px] uppercase tracking-wider text-[#999999] mb-1">
    Expiry Date
  </p>
  {isEditing ? (
    <Input
      type="date"
      value={editExpiryDate}
      onChange={(e) => setEditExpiryDate(e.target.value)}
      className="h-9 bg-black border-[#2b2a27] text-white"
    />
  ) : (
    <p className="text-sm font-semibold text-white">
      {product.expiryDate || "—"}
    </p>
  )}
</div>
                      <div className="rounded-md bg-[#111111] p-3 min-w-0">
                        <p className="text-[10px] uppercase tracking-wider text-[#999999] mb-1">Servings</p>
                        {isEditing ? <Input value={editServings} onChange={(e) => setEditServings(e.target.value)} className="h-9 bg-black border-[#2b2a27] text-white" placeholder="Servings" /> : <p className="text-sm font-semibold text-white">{product.servings || "—"}</p>}
                      </div>
                      
                      <div className="rounded-md bg-[#111111] p-3 min-w-0">
                        <p className="text-[10px] uppercase tracking-wider text-[#999999] mb-1">MRP</p>
                        {isEditing ? <Input value={editMrp} onChange={(e) => setEditMrp(e.target.value)} type="number" min="0" step="0.01" className="h-9 bg-black border-[#2b2a27] text-white" placeholder="MRP" /> : <p className="text-sm font-semibold text-white">{product.mrp == null ? "—" : `₹${product.mrp.toLocaleString("en-IN")}`}</p>}
                      </div>
                      <div className="rounded-md bg-[#111111] p-3 min-w-0">
                        <p className="text-[10px] uppercase tracking-wider text-[#999999] mb-1">Selling price</p>
                        {isEditing ? <Input value={editPrice} onChange={(e) => setEditPrice(e.target.value)} type="number" min="0" step="0.01" className="h-9 bg-black border-[#2b2a27] text-white" placeholder="Price" /> : <p className="text-sm font-semibold text-white">{product.price == null ? "—" : `₹${product.price.toLocaleString("en-IN")}`}</p>}
                      </div>
                      <div className="rounded-md bg-[#111111] p-3 min-w-0">
                        <p className="text-[10px] uppercase tracking-wider text-[#999999] mb-1">Stock quantity</p>
                        {isEditing ? <Input value={editStock} onChange={(e) => setEditStock(e.target.value)} type="number" className="h-9 bg-black border-[#2b2a27] text-white" /> : <p className="text-sm font-semibold text-white">{product.stockQuantity ?? "—"}</p>}
                      </div>
                      <div className="rounded-md bg-[#111111] p-3 min-w-0">
                        <p className="text-[10px] uppercase tracking-wider text-[#999999] mb-1">Featured</p>
                        {isEditing ? <button type="button" onClick={() => setEditFeatured(!editFeatured)} className={cn("h-7 w-12 rounded-full relative", editFeatured ? "bg-[#c2202f]" : "bg-[#2b2a27")}><span className={cn("absolute top-0.5 h-6 w-6 rounded-full bg-white transition-transform", editFeatured ? "translate-x-[25px]" : "translate-x-0.5")} /></button> : <p className="text-sm font-semibold text-white">{product.featured ? "Yes" : "No"}</p>}
                      </div>
                    </div>
                    {isEditing && <div className="space-y-2"><label className="text-[10px] uppercase tracking-wider text-[#999999]">Image URL</label><Input value={editImage} onChange={(e) => setEditImage(e.target.value)} className="h-9 bg-[#111111] border-[#2b2a27] text-white" placeholder="Image URL" /></div>}
                    <div className="flex gap-2">
                      {isEditing ? <>
                        <Button onClick={() => saveEdit(product.id)} className="flex-1 h-10 bg-[#c2202f] text-white hover:bg-[#de3746]"><Save className="h-4 w-4 mr-2" />Save changes</Button>
                        <Button variant="outline" onClick={() => setEditingId(null)} className="h-10 border-[#2b2a27] text-white"><X className="h-4 w-4 mr-1" />Cancel</Button>
                      </> : <>
                        <Button onClick={() => startEditing(product)} className="flex-1 h-10 bg-[#c2202f]/10 text-[#c2202f] border border-[#c2202f]/30 hover:bg-[#c2202f]/20"><Pencil className="h-4 w-4 mr-2" />Edit product</Button>
                        <Button variant="outline" onClick={() => handleDeleteProduct(product.id)} className="h-10 border-[#2b2a27] text-[#c2202f] hover:bg-[#c2202f]/10"><Trash2 className="h-4 w-4" /></Button>
                      </>}
                    </div>
                  </div>
                  {/* Desktop table row */}
                  <div
                  className={cn(
                    "hidden md:grid md:grid-cols-[auto_minmax(140px,1fr)_90px_100px_75px_75px_85px_78px_78px_60px_72px_65px_64px] gap-2 px-3 py-3 border-t border-[#2b2a27] items-center transition-colors",
                    isEditing && "bg-[#c2202f]/[0.03]",
                  )}
                >
                  <div className="h-10 w-10 overflow-hidden bg-[#0a0a0a] flex-shrink-0">
                    {(isEditing ? editImage : product.imageUrl) ? (
                      <img
                        src={isEditing ? editImage : product.imageUrl ?? ""}
                        alt={product.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center">
                        <Package className="h-4 w-4 text-[#999999]/30" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    {isEditing ? (
                      <Input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="h-8 text-xs bg-[#111111] border-[#2b2a27] text-white w-full"
                        placeholder="Product name"
                      />
                    ) : (
                      <p className="text-sm font-medium text-white line-clamp-1">{product.name}</p>
                    )}
                    <p className="text-xs text-[#999999]/60">{product.brand}</p>
                  </div>

                  <span className="text-xs text-[#999999] hidden md:block">{product.category}</span>

                  <div className="hidden md:block">
                    {isEditing ? (
                      <Input
                        value={editImage}
                        onChange={(e) => setEditImage(e.target.value)}
                        className="h-8 text-xs bg-[#111111] border-[#2b2a27] text-white"
                        placeholder="Image URL"
                      />
                    ) : (
                      <span className="text-xs text-[#999999]/40 truncate block max-w-[120px]">
                        {product.imageUrl || "—"}
                      </span>
                    )}
                  </div>

                  <div className="text-sm text-white min-w-0">
                    {isEditing ? (
                      <Input
                        value={editWeight}
                        onChange={(e) => setEditWeight(e.target.value)}
                        className="h-8 text-xs bg-[#111111] border-[#2b2a27] text-white w-full"
                        placeholder="lbs"
                      />
                    ) : (
                      <span className="text-xs text-[#999999]">{product.weight ? `${product.weight} lbs` : "—"}</span>
                    )}
                  </div>
                  {/* Servings */}
<div className="text-sm text-white min-w-0">
  {isEditing ? (
    <Input
      value={editServings}
      onChange={(e) => setEditServings(e.target.value)}
      className="h-8 text-xs bg-[#111111] border-[#2b2a27] text-white w-full"
      placeholder="Servings"
    />
  ) : (
    <span className="text-xs text-[#999999]">
      {product.servings || "—"}
    </span>
  )}
</div>

{/* Expiry Date */}
<div className="text-sm text-white min-w-0">
  {isEditing ? (
    <Input
      type="date"
      value={editExpiryDate}
      onChange={(e) => setEditExpiryDate(e.target.value)}
      className="h-8 text-xs bg-[#111111] border-[#2b2a27] text-white w-full"
    />
  ) : (
    <span className="text-xs text-[#999999]">
      {product.expiryDate || "—"}
    </span>
  )}
</div>
                  <div className="text-right">
                    {isEditing ? (
                      <Input
                        value={editMrp}
                        onChange={(e) => setEditMrp(e.target.value)}
                        type="number"
                        min="0"
                        step="0.01"
                        className="h-8 text-xs bg-[#111111] border-[#2b2a27] text-white w-full text-right"
                        placeholder="MRP"
                      />
                    ) : (
                      <span className="text-xs text-[#999999]">
                        {product.mrp == null ? "—" : `₹${product.mrp.toLocaleString("en-IN")}`}
                      </span>
                    )}
                  </div>

                  <div className="text-right">
                    {isEditing ? (
                      <Input
                        value={editPrice}
                        onChange={(e) => setEditPrice(e.target.value)}
                        type="number"
                        min="0"
                        step="0.01"
                        className="h-8 text-xs bg-[#111111] border-[#2b2a27] text-white w-full text-right"
                        placeholder="Price"
                      />
                    ) : (
                      <span className="text-xs text-[#999999]">
                        {product.price == null ? "—" : `₹${product.price.toLocaleString("en-IN")}`}
                      </span>
                    )}
                  </div>

                  <div className="text-right">
                    {isEditing ? (
                      <Input
                        value={editStock}
                        onChange={(e) => setEditStock(e.target.value)}
                        type="number"
                        className="h-8 text-xs bg-[#111111] border-[#2b2a27] text-white w-full text-right"
                      />
                    ) : (
                      <span className="text-xs text-[#999999]">
                        {product.stockQuantity ?? "—"}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col items-center gap-1">
                    <span
                      title="Derived automatically from Stock Quantity"
                      className={cn(
                        "text-[10px] font-bold px-2 py-1 uppercase tracking-wider",
                        product.inStock
                          ? "bg-[#57a256]/10 text-[#57a256] border border-[#57a256]/20"
                          : "bg-[#c2202f]/10 text-[#c2202f] border border-[#c2202f]/20",
                      )}
                    >
                      {product.inStock ? "In Stock" : "Out of Stock"}
                    </span>
                  </div>

                  <div className="flex flex-col items-center gap-1">
                    {isEditing ? (
                      <button
                        onClick={() => setEditFeatured(!editFeatured)}
                        title="Toggle hot-selling / featured on home"
                        className={cn(
                          "h-7 w-12 transition-colors cursor-pointer relative rounded-full",
                          editFeatured ? "bg-[#c2202f]" : "bg-[#2b2a27]",
                        )}
                      >
                        <span
                          className={cn(
                            "absolute top-0.5 h-6 w-6 bg-white transition-transform rounded-full shadow",
                            editFeatured ? "translate-x-[25px]" : "translate-x-0.5",
                          )}
                        />
                      </button>
                    ) : product.featured ? (
                      <span className="text-[10px] font-bold px-2 py-1 uppercase tracking-wider bg-[#c2202f]/10 text-[#c2202f] border border-[#c2202f]/20">
                        Hot
                      </span>
                    ) : (
                      <span className="text-xs text-[#999999]/40">—</span>
                    )}
                  </div>

                  <div className="flex justify-center gap-1">
                    {isEditing ? (
                      <>
                        <button
                          onClick={() => saveEdit(product.id)}
                          className="h-7 w-7 bg-[#c2202f]/10 text-[#c2202f] flex items-center justify-center hover:bg-[#c2202f]/20 cursor-pointer transition-colors"
                        >
                          <Save className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="h-7 w-7 bg-[#111111] text-[#999999] flex items-center justify-center hover:bg-[#2b2a27] cursor-pointer transition-colors"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => startEditing(product)}
                          className="h-7 w-7 bg-[#111111] text-[#999999] flex items-center justify-center hover:bg-[#2b2a27] hover:text-white cursor-pointer transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteProduct(product.id)}
                          className="h-7 w-7 bg-[#111111] text-[#999999] flex items-center justify-center hover:bg-[#c2202f]/10 hover:text-[#c2202f] cursor-pointer transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                  </div>
                </>
              );
            })}
          </div>
        )}
      </div>
       )}
    </div>
  );
}