if ("serviceWorker" in navigator && window.isSecureContext) {
  navigator.serviceWorker
    .register("/sw.js", { scope: "/", updateViaCache: "none" })
    .catch(() => console.warn("Modo de ligação indisponível."));
}
const button = document.querySelector("#install");
if (button) {
  const statusText = document.querySelector("#state");
  const instructions = document.querySelector("#instructions");
  const apple =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const platform = apple
    ? "ios"
    : /Android/i.test(navigator.userAgent)
      ? "android"
      : "pc";
  for (const detail of instructions.querySelectorAll("details"))
    detail.open = detail.id === platform;
  let pending;
  function done() {
    pending = null;
    button.hidden = true;
    instructions.hidden = true;
    statusText.textContent =
      "Aplicação instalada. Abre o site ou usa o ícone Telmo RX.";
  }
  if (matchMedia("(display-mode: standalone)").matches || navigator.standalone)
    done();
  window.addEventListener("beforeinstallprompt", (event) => {
    if (instructions.hidden) return;
    event.preventDefault();
    pending = event;
    button.hidden = false;
  });
  window.addEventListener("appinstalled", done);
  button.addEventListener("click", async () => {
    const event = pending;
    if (!event) return;
    pending = null;
    button.hidden = true;
    try {
      await event.prompt();
      const choice = await event.userChoice;
      if (!instructions.hidden)
        statusText.textContent =
          choice.outcome === "accepted"
            ? "Pedido de instalação aceite."
            : "Instalação cancelada. Podes usar o menu do navegador.";
    } catch {
      statusText.textContent = "Usa o menu do navegador para instalar.";
    }
  });
}
