import { definition } from "../site-actions.js";
// Any site may read this: it holds only what the public page shows.
export const registerActions = (actions) => actions.register({ ...definition, availability: "bridge", callerOrigins: ["*"] });
