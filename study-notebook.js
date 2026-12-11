(() => {
  "use strict";
  const key = "hanReview.theme.v1";
  const root = document.documentElement;
  let saved;
  try { saved = localStorage.getItem(key); } catch { /* Private browsing may disable storage. */ }
  if (saved === "notebook") root.dataset.studyTheme = saved;

  document.addEventListener("DOMContentLoaded", () => {
    const picker = document.querySelector("#studyThemePicker");
    const select = document.querySelector("#studyTheme");
    select.value = root.dataset.studyTheme === "notebook" ? "notebook" : "classic";
    select.addEventListener("change", () => {
      if (select.value === "notebook") root.dataset.studyTheme = "notebook";
      else delete root.dataset.studyTheme;
      try { localStorage.setItem(key, select.value); } catch { /* Applies for this visit. */ }
    });
    picker.hidden = false;
  });
})();
