import { supabase } from "./supabase.js";
const logout = document.querySelector("#logout-button");
async function init() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return location.replace("../login.html");
  const { data, error } = await supabase.from("profiles").select("role").eq("id", session.user.id).single();
  if (error || data?.role !== "admin") {
    alert("This area is for administrators only.");
    return location.replace("../dashboard.html");
  }
}
logout?.addEventListener("click", async () => { await supabase.auth.signOut(); location.replace("../login.html"); });
init();
