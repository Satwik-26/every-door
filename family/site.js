import { App } from "./page.js";
import { approved } from "./approved.js";

const status = document.querySelector("#assistant-status");
const GREETING = "Who are you looking for? Tell me their name, their age, and anything that would help someone recognise them.";
try {
  const base = new URL("./", import.meta.url).href;
  const { boot } = await import("./runtime/index.js");
  const { engine } = await boot("#agent-app", { originUrl: base, sandboxWorkerUrl: `${base}runtime/sandbox-worker.js` });
  const runtimeReview = engine.onActionConfirm;
  engine.onActionConfirm = async (items) => {
    const ours = items.filter((i) => i.origin === location.origin && i.action === "ask_desks");
    if (!ours.length) return runtimeReview(items);
    if (items.length > 1) throw new Error("Nothing ran. Asking the desks needs its own card.");
    const check = App.page.checkAsk(items[0].arguments.expectedVersion);
    if (!check.ok) throw new Error(check.reason);
    const ids = await App.page.consent(items[0].arguments.desks);
    approved.set(ids);
    return ids.length > 0;
  };
  const needsKey = !engine.mockLLM && !engine.publisherFundedLLM && (!engine.byokKey || engine.byokKey === "demo");
  status.textContent = needsKey ? "The assistant needs your AI key. Add it in AI model settings below, or fill in the card yourself." : "";
  const first = document.querySelector("#ns-msgs .ns-msg.bot");
  if (!needsKey && first) first.textContent = GREETING;
} catch (error) {
  status.textContent = "The assistant couldn't load. You can still fill in the card yourself.";
  console.error(error);
}
