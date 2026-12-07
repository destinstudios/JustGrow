import { supabase } from "./supabase.js";
const form = document.querySelector("#profile-form");
const message = document.querySelector("#profile-message");
const logout = document.querySelector("#logout-button");
let userId = null;

function show(text, type = "") { message.textContent = text; message.className = `form-message ${type}`; }
async function init() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return location.replace("login.html");
  userId = session.user.id;
  document.querySelector("#profile-email").textContent = session.user.email || "";
  const { data, error } = await supabase.from("profiles")
    .select("display_name, username, bio, avatar_url, role").eq("id", userId).single();
  if (error) return show("Could not load profile: " + error.message, "error");
  for (const key of ["display_name", "username", "bio", "avatar_url"]) {
    form.elements[key].value = data[key] || "";
  }
  document.querySelector("#profile-title").textContent = data.display_name || "Your profile";
  document.querySelector("#role-pill").textContent = data.role === "admin" ? "Admin" : "Member";
  updateAvatar(data.display_name, data.avatar_url);
}
function updateAvatar(name, url) {
  const el = document.querySelector("#profile-avatar");
  if (url) {
    const img = document.createElement("img");
    img.src = url; img.alt = "Profile avatar";
    img.onerror = () => { el.textContent = (name || "J").charAt(0).toUpperCase(); };
    el.replaceChildren(img);
  } else el.textContent = (name || "J").charAt(0).toUpperCase();
}
form.addEventListener("submit", async event => {
  event.preventDefault();
  const button = form.querySelector("button[type=submit]");
  button.disabled = true; show("Saving…");
  const payload = Object.fromEntries(new FormData(form));
  payload.username = payload.username.trim().toLowerCase();
  const { error } = await supabase.from("profiles").update(payload).eq("id", userId);
  button.disabled = false;
  if (error) return show(error.message, "error");
  document.querySelector("#profile-title").textContent = payload.display_name;
  updateAvatar(payload.display_name, payload.avatar_url);
  show("Profile saved successfully.", "success");
});
logout?.addEventListener("click", async () => { await supabase.auth.signOut(); location.replace("login.html"); });
init();
