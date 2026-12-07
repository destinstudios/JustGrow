import { supabase } from "./supabase.js";
const loginForm = document.querySelector("#login-form");
const signupForm = document.querySelector("#signup-form");
const message = document.querySelector("#form-message");

function showMessage(text, type = "") {
  if (!message) return;
  message.textContent = text;
  message.className = `form-message ${type}`;
}
async function redirectIfSignedIn() {
  const { data: { session } } = await supabase.auth.getSession();
  if (session) location.replace("dashboard.html");
}
redirectIfSignedIn();

loginForm?.addEventListener("submit", async event => {
  event.preventDefault();
  const button = loginForm.querySelector("button[type=submit]");
  button.disabled = true; showMessage("Signing you in…");
  const form = new FormData(loginForm);
  const { error } = await supabase.auth.signInWithPassword({
    email: String(form.get("email")).trim(),
    password: String(form.get("password"))
  });
  button.disabled = false;
  if (error) return showMessage(error.message, "error");
  location.replace("dashboard.html");
});

signupForm?.addEventListener("submit", async event => {
  event.preventDefault();
  const button = signupForm.querySelector("button[type=submit]");
  button.disabled = true; showMessage("Creating your account…");
  const form = new FormData(signupForm);
  const username = String(form.get("username")).trim().toLowerCase();
  const displayName = String(form.get("displayName")).trim();
  const { data, error } = await supabase.auth.signUp({
    email: String(form.get("email")).trim(),
    password: String(form.get("password")),
    options: { data: { username, display_name: displayName } }
  });
  button.disabled = false;
  if (error) return showMessage(error.message, "error");
  if (data.session) {
    location.replace("dashboard.html");
  } else {
    showMessage("Account created. Check your email to confirm your address, then log in.", "success");
    signupForm.reset();
  }
});
