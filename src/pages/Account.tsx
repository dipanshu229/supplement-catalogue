import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { getCustomerProfile, saveCustomerProfile } from "@/lib/customer";
import type { CustomerDetails } from "@/components/CheckoutForm";

const EMPTY: CustomerDetails = { name: "", phone: "", email: "", address1: "", address2: "", city: "", state: "Haryana", pincode: "" };
const input = "w-full border border-neutral-300 px-3 py-3 text-sm outline-none focus:border-[#c2202f]";

export default function Account() {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [profile, setProfile] = useState<CustomerDetails>(EMPTY);
  const [orders, setOrders] = useState<any[]>([]);
  const [msg, setMsg] = useState("");

  const load = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    setUserEmail(user?.email ?? null);
    if (user) {
      const p = await getCustomerProfile();
      if (p) setProfile(p); else setProfile({ ...EMPTY, email: user.email ?? "" });
      const { data } = await supabase.from("orders").select("id,product_name,quantity,amount_paise,status,delivery_status,courier_name,tracking_id,created_at").order("created_at", { ascending: false }).limit(50);
      setOrders(data ?? []);
    }
  };
  useEffect(() => { load(); }, []);

  const sendCode = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg("");
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
    if (error) setMsg(error.message); else { setSent(true); setMsg("Login code sent to your email."); }
  };
  const verify = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg("");
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    if (error) setMsg(error.message); else load();
  };

  if (!userEmail) return (
    <main className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-2xl font-black uppercase">My Account</h1>
      <p className="mt-2 text-sm text-neutral-600">Login once — your address and order history stay saved. No password needed, we email you a code.</p>
      {!sent ? (
        <form onSubmit={sendCode} className="mt-6 space-y-3">
          <input className={input} type="email" required placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="w-full bg-[#c2202f] py-3 font-bold uppercase text-white">Send Login Code</button>
        </form>
      ) : (
        <form onSubmit={verify} className="mt-6 space-y-3">
          <input className={input} inputMode="numeric" required placeholder="6-digit code from email" value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="w-full bg-[#c2202f] py-3 font-bold uppercase text-white">Verify & Login</button>
        </form>
      )}
      {msg && <p className="mt-3 text-sm">{msg}</p>}
    </main>
  );

  const field = (label: string, key: keyof CustomerDetails) => (
    <label className="block text-xs font-bold uppercase">{label}
      <input className={input + " mt-1"} value={profile[key]} onChange={(e) => setProfile({ ...profile, [key]: e.target.value })} />
    </label>
  );

  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black uppercase">My Account</h1>
        <button className="text-sm font-bold text-[#c2202f]" onClick={async () => { await supabase.auth.signOut(); setUserEmail(null); }}>Logout</button>
      </div>
      <p className="mt-1 text-sm text-neutral-600">{userEmail}</p>
      <h2 className="mt-8 font-black uppercase">Saved Address</h2>
      <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); await saveCustomerProfile(profile); setMsg("Address saved. Checkout will fill it automatically."); }}>
        {field("Full name", "name")}{field("Mobile number", "phone")}
        {field("Address line 1", "address1")}{field("Address line 2", "address2")}
        {field("City", "city")}{field("State", "state")}{field("Pincode", "pincode")}
        <button className="bg-black py-3 font-bold uppercase text-white sm:col-span-2">Save Address</button>
      </form>
      {msg && <p className="mt-3 text-sm">{msg}</p>}
      <h2 className="mt-10 font-black uppercase">My Orders</h2>
      {orders.length === 0 ? <p className="mt-3 text-sm text-neutral-600">No orders yet.</p> : orders.map((o) => (
        <div key={o.id} className="mt-3 border border-neutral-200 p-4 text-sm">
          <div className="flex justify-between font-bold"><span>{o.product_name ?? "Order"}</span><span>₹{((o.amount_paise ?? 0) / 100).toLocaleString("en-IN")}</span></div>
          <p className="mt-1 text-neutral-600">{new Date(o.created_at).toLocaleDateString("en-IN")} · {o.status} · {o.delivery_status ?? "Packed"}{o.tracking_id ? ` · ${o.courier_name ?? ""} ${o.tracking_id}` : ""}</p>
        </div>
      ))}
    </main>
  );
}
