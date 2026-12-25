import { deskInfo } from "./desk-info.js";
export const definition = { name: "get_desk_info", effect: "read", inputSchema: { type: "object", properties: {}, additionalProperties: false }, execute: () => deskInfo,
  description: "Read who this desk helps, where it is, its phone, its hours and which languages its list is written in. Never includes anyone on the list." };
export const registerActions = (actions) => actions.register(definition);
