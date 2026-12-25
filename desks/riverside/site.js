const status = document.querySelector("#assistant-status");
try {
  const base = new URL("./", import.meta.url).href;
  const { boot } = await import("./runtime/index.js");
  await boot("#agent-app", { originUrl: base, sandboxWorkerUrl: `${base}runtime/sandbox-worker.js` });
} catch (error) { status.textContent = "The assistant couldn't load. Please call the desk."; console.error(error); }
