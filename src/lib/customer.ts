import { supabase } from "@/lib/supabase";
import type { CustomerDetails } from "@/components/CheckoutForm";

export type CustomerProfile = CustomerDetails & { id: string };

export async function getCustomerProfile(): Promise<CustomerProfile | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("customer_profiles").select("*").eq("id", user.id).maybeSingle();
  if (!data) return null;
  return { id: user.id, name: data.name ?? "", phone: data.phone ?? "", email: data.email ?? user.email ?? "", address1: data.address1 ?? "", address2: data.address2 ?? "", city: data.city ?? "", state: data.state ?? "", pincode: data.pincode ?? "" };
}

export async function saveCustomerProfile(details: CustomerDetails): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from("customer_profiles").upsert({ id: user.id, ...details, email: user.email ?? details.email, updated_at: new Date().toISOString() });
}
