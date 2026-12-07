import { supabase } from "./supabase.js";
const nameEl = document.querySelector("#header-name");
const avatarEl = document.querySelector("#avatar-initial");
const logout = document.querySelector("#logout-button");

async function init() {
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !session) return location.replace("login.html");
  const { data: profile, error } = await supabase.from("profiles")
    .select("display_name, username, role").eq("id", session.user.id).single();
  if (error) {
    console.error(error);
    nameEl.textContent = session.user.email || "Member";
    return;
  }
  const name = profile.display_name || profile.username || "Member";
  nameEl.textContent = name;
  avatarEl.textContent = name.charAt(0).toUpperCase();
  if (profile.role === "admin") {
    const adminLink = document.createElement("a");
    adminLink.className = "side-link";
    adminLink.href = "admin/index.html";
    adminLink.innerHTML = "<span>⬡</span> Admin panel";
    document.querySelector(".sidebar .side-label").after(adminLink);
  }
}
logout?.addEventListener("click", async () => {
  await supabase.auth.signOut();
  location.replace("login.html");
});
init();
