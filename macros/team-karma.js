/**
 * SR2E — Team Karma Pool (GM Macro)
 *
 * Lets the GM deposit (or withdraw, or set) an arbitrary amount of Karma in the
 * shared Team Karma Pool (SR2E p.246). Players contribute/draw from their own
 * Karma Pool via the buttons on their character sheet's Bio tab; this macro is
 * the GM's direct lever on the pool. Changes re-render open character sheets so
 * everyone sees the new total live.
 *
 * p.191: the pool "refreshes every scene or encounter, in the same way as a personal
 * Karma Pool" — Refresh frees the points drawn this encounter (characters' unused
 * drawn points lapse). Every change goes through the system's one Karma writer,
 * the active GM's Karma queue; this macro never writes the setting itself.
 *
 * Only GMs can run this macro.
 */

if (!game.user.isGM) {
  return ui.notifications.warn("Only the GM can adjust the Team Karma Pool.");
}

const pool = CONFIG.SR2E.teamPool();

const result = await foundry.applications.api.DialogV2.wait({
  window: { title: "Team Karma Pool — SR2E" },
  rejectClose: false,
  content: `
    <form>
      <p style="margin:0 0 8px;">Team Karma Pool: <strong style="color:#d29922;">${pool.full}</strong>
        (${pool.available} available; ${pool.used} drawn this encounter)</p>
      <div class="form-group" style="align-items:center;gap:10px;">
        <label style="white-space:nowrap;">Amount:</label>
        <input type="number" name="amt" value="1" step="1" autofocus
               style="width:90px;text-align:center;font-size:14px;font-weight:bold;">
      </div>
      <p style="font-size:11px;color:#888;margin:8px 0 0;">
        <strong>Deposit</strong> adds to the pool (use a negative amount to withdraw);
        <strong>Set To</strong> replaces the total. The pool never drops below 0.
        <strong>Refresh</strong> starts a new encounter: drawn points return to the pool (p.191).
      </p>
    </form>`,
  buttons: [
    { action: "deposit", label: "Deposit", default: true,
      callback: (event, button) => ({ mode: "deposit", amt: Math.floor(Number(button.form.elements.amt.value) || 0) }) },
    { action: "set", label: "Set To",
      callback: (event, button) => ({ mode: "set", amt: Math.floor(Number(button.form.elements.amt.value) || 0) }) },
    { action: "refresh", label: "Refresh", callback: () => ({ mode: "refresh", amt: 0 }) },
    { action: "cancel", label: "Cancel", callback: () => null }
  ],
  close: () => null
});

if (!result) return;

if (result.mode === "set") await CONFIG.SR2E.setTeamKarma(result.amt);
else if (result.mode === "refresh") await CONFIG.SR2E.refreshTeamKarma();
else if (result.amt) { CONFIG.SR2E.changeTeamKarma(result.amt); await CONFIG.SR2E._teamKarmaSettled(); }
const next = CONFIG.SR2E.teamPool().full;

await ChatMessage.create({
  speaker: { alias: "Gamemaster" },
  content: `
    <div style="border-left:3px solid #d29922;padding-left:8px;margin:4px 0;">
      <h3 style="margin:0 0 4px;color:#d29922;">Team Karma Pool</h3>
      <p style="margin:0;">
        ${result.mode === "set" ? "Set to" : result.mode === "refresh" ? "Refreshed:" : "Now"}
        <strong style="color:#d29922;">${next}</strong>
        ${result.mode === "deposit" ? `(${result.amt >= 0 ? "+" : ""}${result.amt})` : ""}.
      </p>
    </div>`
});

ui.notifications.info(`Team Karma Pool: ${next}`);
