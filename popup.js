const api = typeof browser !== "undefined" ? browser : chrome;

const toggle = document.getElementById("enabled");
const cringe = document.getElementById("cringe");
const status = document.getElementById("status");

api.storage.local
  .get({ enabled: true, cringe: false })
  .then(({ enabled, cringe: cringeEnabled }) => {
    toggle.checked = enabled !== false;
    cringe.checked = cringeEnabled === true;
    updateStatus();
  })
  .catch(() => {
    toggle.checked = true;
    cringe.checked = false;
    updateStatus();
  });

toggle.addEventListener("change", () => {
  api.storage.local.set({ enabled: toggle.checked }).then(updateStatus);
});

cringe.addEventListener("change", () => {
  api.storage.local.set({ cringe: cringe.checked }).then(updateStatus);
});

function updateStatus() {
  if (cringe.checked) {
    status.textContent =
      "Cringe mode on. Type in the training editor for blips, booms, XP and fireworks.";
    return;
  }
  status.textContent = toggle.checked
    ? "On. Open algogym.ru tabs update automatically."
    : "Off. AlgoGym stays AlgoGym.";
}
