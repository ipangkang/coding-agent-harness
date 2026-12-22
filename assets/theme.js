(function () {
  const btn = document.getElementById("themeToggle");
  const root = document.documentElement;
  if (!btn) return;
  const saved = localStorage.getItem("theme");
  if (saved === "dark") {
    root.setAttribute("data-theme", "dark");
    btn.textContent = "Light mode";
  }
  btn.addEventListener("click", function () {
    const isDark = root.getAttribute("data-theme") === "dark";
    if (isDark) {
      root.removeAttribute("data-theme");
      localStorage.setItem("theme", "light");
      btn.textContent = "Dark mode";
    } else {
      root.setAttribute("data-theme", "dark");
      localStorage.setItem("theme", "dark");
      btn.textContent = "Light mode";
    }
  });
})();
