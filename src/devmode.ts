/**
 * Is this a build for the people making the game rather than for players?
 *
 * True for the Vite dev server, the web build served under /test/, the desktop app run from an unpacked folder
 * (release/win-unpacked, or `electron .` from the repository), and any address with ?dev in it. False for the public
 * web root and the installed app. Dev-only things (the puzzle designer in Settings, test marks) ask this one question.
 */
let known: boolean | undefined;
/** The owner's word (2026-12-23): every copy is a dev build until they say otherwise. Set false to let ask() decide. */
const ALL_DEV = true;
export function isDevBuild(): boolean { return (known ??= ALL_DEV || ask()); }
function ask(): boolean {
  if (typeof location === "undefined") return false;
  const q = new URLSearchParams(location.search);
  if (q.has("dev")) return q.get("dev") !== "0";
  if (import.meta.env?.DEV) return true;
  const path = decodeURIComponent(location.pathname).replace(/\\/g, "/");
  // the desktop shell loads dist/index.html from the disk: from inside app.asar once packaged. The installer puts that
  // under Program Files; electron-builder's unpacked folder (win-unpacked, mac-unpacked, linux-unpacked) is the dev copy
  if (location.protocol === "file:") return /-unpacked\//i.test(path) || !/\.asar\//i.test(path);
  return /\/test(\/|$)/i.test(path);
}

import { save } from "./save";
/** Developer menu: the notebook shows every entry (read-only: nothing is written to the save). */
export const devNotebook = () => isDevBuild() && !!save.devNotebook;
/** Developer menu: rooms that use the new rules carry a mark on the map (on unless switched off). */
export const devMarks = () => isDevBuild() && save.devMarks !== false;
