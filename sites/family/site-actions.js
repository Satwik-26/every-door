import { App } from "./page.js";
import { DESKS } from "./desks.js";
import { approved } from "./approved.js";

const none = { type: "object", properties: {}, additionalProperties: false };
export function registerActions(actions) {
  actions.register({ name: "get_search", effect: "read", inputSchema: none, execute: () => App.page.getState(),
    description: "Read the card as it is now, its version, the desks that can be asked and any answers so far. Call it before asking desks, since the visitor can edit the card too." });
  actions.register({ name: "fill_card", effect: "write", execute: (args) => App.page.fillCard(args),
    description: "Fill in the card about the missing person from what the visitor said. Pass only what they told you. Changes only the fields you pass. The visitor can edit it. Sends nothing.",
    inputSchema: { type: "object", additionalProperties: false, properties: {
      name: { type: "string", maxLength: 80, description: "Their name in English letters." },
      spellings: { type: "array", maxItems: 8, items: { type: "string", maxLength: 80 }, description: "The name in Devanagari, plus other likely ways clerks would write it in English letters." },
      age: { type: "integer", minimum: 1, maximum: 119 }, sex: { type: "string", enum: ["male", "female"] },
      marks: { type: "string", maxLength: 300, description: "Clothes, scars, tattoos, things carried. Write only English, short phrases with commas between. Translate every word, so \"laal shirt\" becomes \"red shirt\"." },
      lastSeen: { type: "string", maxLength: 200, description: "Where they were last. Translate it into short English, such as \"bus near Sona bridge\"." } } } });
  actions.register({ name: "ask_desks", effect: "irreversible",
    description: "Send the card to the desks. The browser first shows the visitor every desk and every detail, and they choose. Call website_get_search in the same turn first for the version. A reply of waiting does NOT mean there is no match.",
    inputSchema: { type: "object", additionalProperties: false, required: ["desks", "expectedVersion"], properties: {
      desks: { type: "array", minItems: 1, items: { type: "string", enum: DESKS.map((d) => d.id) }, description: "Desk ids. Use all of them unless the visitor said otherwise." },
      expectedVersion: { type: "integer", minimum: 1, description: "The version from website_get_search." } } },
    execute: async ({ expectedVersion }) => {
      const check = App.page.checkAsk(expectedVersion); if (!check.ok) return check;
      const ids = approved.take(); // only what the visitor ticked, whatever the model asked for
      return ids.length ? App.page.send(ids) : { ok: false, reason: "The visitor hasn't approved any desk." };
    } });
  actions.register({ name: "check_answers", effect: "read", inputSchema: none, execute: () => App.page.checkAnswers(),
    description: "Look for new answers from the desks that were asked." });
}
