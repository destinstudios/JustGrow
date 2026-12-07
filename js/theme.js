const root = document.documentElement;
const saved = localStorage.getItem("justgrow-theme");
root.dataset.theme = saved || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
document.querySelectorAll("[data-theme-toggle]").forEach(btn => btn.addEventListener("click", () => {
  const next = root.dataset.theme === "dark" ? "light" : "dark";
  root.dataset.theme = next;
  localStorage.setItem("justgrow-theme", next);
}));
document.querySelectorAll("[data-year]").forEach(el => el.textContent = new Date().getFullYear());
