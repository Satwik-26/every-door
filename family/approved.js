// The desks ticked on the consent card, handed once from the card to the send action.
let ids = [];
export const approved = { set(v) { ids = [...v]; }, take() { const v = ids; ids = []; return v; } };
