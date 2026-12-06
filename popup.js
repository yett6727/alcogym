const api = typeof browser !== "undefined" ? browser : chrome;

const toggle = document.getElementById("enabled");
const cringe = document.getElementById("cringe");
const cat = document.getElementById("cat");
const status = document.getElementById("status");

api.storage.local
  .get({ enabled: true, cringe: false, cat: true })
  .then(({ enabled, cringe: cringeEnabled, cat: catEnabled }) => {
    toggle.checked = enabled !== false;
    cringe.checked = cringeEnabled === true;
    cat.checked = catEnabled !== false;
    updateStatus();
  })
  .catch(() => {
    toggle.checked = true;
    cringe.checked = false;
    cat.checked = true;
    updateStatus();
  });

toggle.addEventListener("change", () => {
  api.storage.local.set({ enabled: toggle.checked }).then(updateStatus);
});

cringe.addEventListener("change", () => {
  api.storage.local.set({ cringe: cringe.checked }).then(updateStatus);
});

cat.addEventListener("change", () => {
  api.storage.local.set({ cat: cat.checked }).then(updateStatus);
});

function updateStatus() {
  if (cringe.checked) {
    status.textContent =
      "Cringe mode on. Type in the training editor for blips, booms, XP and fireworks.";
    return;
  }
  const statusBits = [];
  statusBits.push(
    toggle.checked
      ? "On. Open algogym.ru tabs update automatically."
      : "Off. AlgoGym stays AlgoGym."
  );
  statusBits.push(cat.checked ? "Cat patrol on." : "Cat patrol off.");
  status.textContent = statusBits.join(" ");
}
