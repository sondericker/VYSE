// The overworld: a cross-section of the pyramid. Every tier is a floor, every chamber a doorway.
import { app } from "../app";
import { audio } from "../audio/audio";
import { Ent } from "../core/sim";
import { P } from "../core/words";
import { TIERS, tierOpen } from "../levels";
import { drawEnt } from "../render/sprites";
import { FONT_DISPLAY, GOLD, TEAL, palette, rgba } from "../render/theme";
import { save, storeSave } from "../save";
import { C, Scene, body, drawSky, spaced, vignette } from "./common";
import { PlayScene } from "./play";
import { TitleScene } from "./title";

const BH = 150, CAP = 190, SLOPE = 1.05;

export class MapScene implements Scene {
  private t = 0;
  private r = 0;
  private camY = 0;
  private seekX = 0;
  private seekDir: 0 | 2 = 0;
  private doors: { t: number; r: number; x: number; y: number; w: number; h: number }[] = [];
  private banner = "";
  private bannerAt = -1;
  private first = true;

  constructor(focus: string | null = null, private justSolved = false) {
    const id = focus ?? save.last;
    for (const tier of TIERS) {
      const i = tier.rooms.findIndex((q) => q.id === id);
      if (i >= 0) { this.t = tier.n; this.r = i; }
    }
    if (justSolved) {
      // step to the next unlit chamber on this floor
      const rooms = TIERS[this.t].rooms;
      for (let k = 1; k <= rooms.length; k++) {
        const j = (this.r + k) % rooms.length;
        if (!(rooms[j].id in save.solved)) { this.r = j; break; }
      }
    }
  }

  enter() {
    // a stair that has just opened
    for (const tier of TIERS) {
      if (tier.n > 0 && tierOpen(tier.n, save.solved) && !save.stairs.includes(tier.n)) {
        save.stairs.push(tier.n); storeSave();
        this.banner = `The stair to ${tier.name} is open`;
        this.bannerAt = app.now + 0.5;
        audio.sfx("stair");
      }
    }
    if (TIERS.every((t) => !t.rooms.length || t.rooms.every((q) => q.id in save.solved)) && this.justSolved && !this.banner) {
      this.banner = "Every chamber dug out so far is lit. The climb continues soon.";
      this.bannerAt = app.now + 0.5;
    }
  }

  private open(n: number) { return tierOpen(n, save.solved); }

  key(code: string) {
    const rooms = TIERS[this.t].rooms;
    if (code === "ArrowLeft" || code === "KeyA") { if (this.r > 0) { this.r--; audio.sfx("move"); this.seekDir = 2; } }
    else if (code === "ArrowRight" || code === "KeyD") { if (this.r < rooms.length - 1) { this.r++; audio.sfx("move"); this.seekDir = 0; } }
    else if (code === "ArrowUp" || code === "KeyW") {
      if (this.t < TIERS.length - 1 && this.open(this.t + 1)) { this.t++; this.r = Math.min(this.r, TIERS[this.t].rooms.length - 1); audio.sfx("select"); }
      else audio.sfx("locked");
    } else if (code === "ArrowDown" || code === "KeyS") {
      if (this.t > 0) { this.t--; this.r = Math.min(this.r, TIERS[this.t].rooms.length - 1); audio.sfx("select"); }
    } else if (code === "Enter" || code === "Space") this.play();
    else if (code === "Escape") { audio.sfx("back"); app.go(new TitleScene()); }
  }

  private play() {
    const def = TIERS[this.t].rooms[this.r];
    if (def) app.go(new PlayScene(def));
  }

  click(x: number, y: number) {
    for (const d of this.doors) {
      if (x >= d.x - d.w && x <= d.x + d.w && y >= d.y - d.h * 1.3 && y <= d.y + d.h * 0.3) {
        if (d.t === this.t && d.r === this.r) this.play();
        else { this.seekDir = d.r < this.r ? 2 : 0; this.t = d.t; this.r = d.r; audio.sfx("move"); }
        return;
      }
    }
  }

  draw(c: C, w: number, h: number, now: number, dt: number) {
    const u = app.u;
    drawSky(c, w, h, now);
    const bandTop = (n: number) => CAP + (TIERS.length - 1 - n) * BH;
    const total = CAP + TIERS.length * BH;
    const target = bandTop(this.t) + BH / 2;
    if (this.first) { this.camY = target; }
    this.camY += (target - this.camY) * Math.min(1, dt * 5);
    const cx = w / 2;
    const Y = (wy: number) => h * 0.5 + (wy - this.camY) * u;

    // ---- the mass of the pyramid
    const g = c.createLinearGradient(0, Y(0), 0, Y(total));
    g.addColorStop(0, "#4a3a25"); g.addColorStop(1, "#2a1f12");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(cx, Y(0)); c.lineTo(cx + total * SLOPE * u, Y(total)); c.lineTo(cx - total * SLOPE * u, Y(total)); c.closePath();
    c.fill();
    c.save(); c.clip();
    // courses of stone
    c.strokeStyle = "rgba(0,0,0,0.22)"; c.lineWidth = Math.max(1, u);
    for (let wy = 0; wy < total; wy += BH / 4) { c.beginPath(); c.moveTo(0, Y(wy)); c.lineTo(w, Y(wy)); c.stroke(); }
    // the right face in shade
    c.fillStyle = "rgba(0,0,0,0.22)";
    c.beginPath(); c.moveTo(cx, Y(0)); c.lineTo(cx + total * SLOPE * u, Y(total)); c.lineTo(cx, Y(total)); c.closePath(); c.fill();
    c.restore();
    // ground
    c.fillStyle = "#1c150c"; c.fillRect(0, Y(total), w, h);

    // ---- the capstone
    const capY = Y(CAP * 0.72);
    const halo = c.createRadialGradient(cx, Y(CAP * 0.4), 0, cx, Y(CAP * 0.4), u * 190);
    halo.addColorStop(0, rgba(TEAL, 0.32 + 0.06 * Math.sin(now * 1.3))); halo.addColorStop(1, rgba(TEAL, 0));
    c.fillStyle = halo; c.fillRect(cx - u * 200, Y(CAP * 0.4) - u * 200, u * 400, u * 400);
    const cg = c.createLinearGradient(cx - u * 80, 0, cx + u * 80, 0);
    cg.addColorStop(0, "#f3d58c"); cg.addColorStop(0.5, "#e5bd63"); cg.addColorStop(1, "#b98a3a");
    c.fillStyle = cg;
    c.beginPath(); c.moveTo(cx, Y(0)); c.lineTo(cx + CAP * 0.72 * SLOPE * u, capY); c.lineTo(cx - CAP * 0.72 * SLOPE * u, capY); c.closePath(); c.fill();
    c.strokeStyle = rgba(TEAL, 0.9); c.lineWidth = Math.max(1, u * 1.6);
    c.beginPath(); c.moveTo(cx, Y(CAP * 0.25)); c.lineTo(cx, Y(CAP * 0.62)); c.moveTo(cx - u * 38, Y(CAP * 0.62)); c.lineTo(cx + u * 38, Y(CAP * 0.62)); c.stroke();
    c.beginPath();
    for (let i = 0; i <= 12; i++) {
      const xx = cx + (i / 12 - 0.5) * 2 * CAP * 0.74 * SLOPE * u;
      const yy = capY + u * 6 + (i % 2 ? -u * 3 : u * 3);
      i ? c.lineTo(xx, yy) : c.moveTo(xx, yy);
    }
    c.stroke();

    // ---- the floors
    this.doors = [];
    const sel = { x: 0, y: 0 };
    for (const tier of TIERS) {
      const top = bandTop(tier.n);
      const y0 = Y(top + BH * 0.2), yFloor = Y(top + BH * 0.86);
      if (yFloor < -u * 60 || y0 > h + u * 60) continue;
      const half = Math.min(u * 590, (top + BH * 0.2) * SLOPE * u - u * 46);
      const open = this.open(tier.n);
      const pal = palette(tier.alien);
      // the hall
      const hg = c.createLinearGradient(0, y0, 0, yFloor);
      if (open) { hg.addColorStop(0, rgba(pal.wall, 0.95)); hg.addColorStop(1, rgba(pal.wallLight, 0.95)); }
      else { hg.addColorStop(0, "#15100a"); hg.addColorStop(1, "#1b150d"); }
      c.fillStyle = hg;
      c.beginPath(); c.roundRect(cx - half, y0, half * 2, yFloor - y0 + u * 9, u * 5); c.fill();
      c.strokeStyle = open ? rgba(GOLD, tier.n === this.t ? 0.55 : 0.22) : "rgba(255,255,255,0.05)";
      c.lineWidth = Math.max(1, u * 1.2); c.stroke();
      c.fillStyle = open ? pal.floorB : "#221a10";
      c.fillRect(cx - half + u * 2, yFloor, half * 2 - u * 4, u * 7);
      // its name
      c.textBaseline = "middle"; c.textAlign = "left";
      c.font = `600 ${u * 11}px ${FONT_DISPLAY}`;
      c.fillStyle = open ? rgba(GOLD, tier.n === this.t ? 0.95 : 0.5) : "rgba(200,190,170,0.22)";
      const label = open ? `TIER ${tier.n}  ·  ${tier.name.toUpperCase()}` : `TIER ${tier.n}  ·  SEALED`;
      c.fillText(label.split("").join("\u200a"), cx - half + u * 14, y0 + u * 15);
      if (!tier.rooms.length) {
        c.textAlign = "center"; body(c, u, 17, true);
        c.fillStyle = "rgba(200,190,170,0.28)";
        c.fillText("still buried", cx, (y0 + yFloor) / 2 + u * 8);
        continue;
      }
      if (!open) {
        c.textAlign = "center"; body(c, u, 17, true);
        c.fillStyle = "rgba(200,190,170,0.35)";
        const below = TIERS[tier.n - 1];
        c.fillText(`light ${Math.min(below.need, below.rooms.length)} chambers of ${below.name} to open the stair`, cx, (y0 + yFloor) / 2 + u * 8);
        continue;
      }
      const n = tier.rooms.length;
      const dx = Math.min(u * 74, (half * 2 - u * 110) / n);
      tier.rooms.forEach((def, j) => {
        const x = cx + (j - (n - 1) / 2) * dx;
        const big = def.exam ? 1.22 : 1;
        const dw = u * 15 * big, dh = u * 48 * big;
        const solved = def.id in save.solved;
        const on = tier.n === this.t && j === this.r;
        this.doors.push({ t: tier.n, r: j, x, y: yFloor, w: dw, h: dh });
        if (on) { sel.x = x; sel.y = yFloor; }
        // the doorway
        c.beginPath();
        c.moveTo(x - dw, yFloor); c.lineTo(x - dw, yFloor - dh + dw);
        c.arc(x, yFloor - dh + dw, dw, Math.PI, 0); c.lineTo(x + dw, yFloor); c.closePath();
        if (solved) {
          const lg = c.createLinearGradient(0, yFloor - dh, 0, yFloor);
          lg.addColorStop(0, "#fff3c9"); lg.addColorStop(1, "#e0a843");
          c.fillStyle = lg; c.shadowColor = "#ffd27a"; c.shadowBlur = u * (14 + 4 * Math.sin(now * 2 + j));
        } else c.fillStyle = "#0c0a10";
        c.fill(); c.shadowBlur = 0;
        c.strokeStyle = on ? "#fff1c4" : rgba(GOLD, solved ? 0.9 : 0.4);
        c.lineWidth = Math.max(1, u * (on ? 2.4 : 1.3)); c.stroke();
        if (solved) {
          // a small ankh in the lit doorway
          c.strokeStyle = "rgba(120,70,10,0.8)"; c.lineWidth = Math.max(1, u * 2); c.lineCap = "round";
          const ay = yFloor - dh * 0.5;
          c.beginPath(); c.ellipse(x, ay - u * 6, u * 3.2, u * 4.5, 0, 0, 6.283);
          c.moveTo(x, ay - u * 1.5); c.lineTo(x, ay + u * 10); c.moveTo(x - u * 5, ay + u * 1.5); c.lineTo(x + u * 5, ay + u * 1.5); c.stroke();
          c.lineCap = "butt";
        }
        if (def.exam) {
          c.fillStyle = rgba(GOLD, solved ? 1 : 0.55);
          c.beginPath();
          for (let i = 0; i < 8; i++) { const rr = u * (i % 2 ? 2.2 : 5.5); const a = (i / 8) * 6.283 - 1.571; c.lineTo(x + Math.cos(a) * rr, yFloor - dh - u * 10 + Math.sin(a) * rr); }
          c.closePath(); c.fill();
        }
      });
      // the stair up
      if (tier.n < TIERS.length - 1) {
        const up = this.open(tier.n + 1);
        const sx = cx + half - u * 40;
        c.strokeStyle = up ? rgba(GOLD, 0.9) : "rgba(255,255,255,0.12)"; c.lineWidth = Math.max(1, u * 2);
        if (up) { c.shadowColor = GOLD; c.shadowBlur = u * 8; }
        c.beginPath(); c.moveTo(sx - u * 24, yFloor);
        for (let i = 0; i < 5; i++) { c.lineTo(sx - u * 24 + i * u * 8, yFloor - (i + 1) * u * 8); c.lineTo(sx - u * 16 + i * u * 8, yFloor - (i + 1) * u * 8); }
        c.stroke(); c.shadowBlur = 0;
      }
    }

    // ---- the Seeker stands at the chosen door
    if (this.first) this.seekX = sel.x;
    this.seekX += (sel.x - this.seekX) * Math.min(1, dt * 10);
    const moving = Math.abs(sel.x - this.seekX) > u * 2;
    const me = { id: 1, kind: "seeker", x: 0, y: 0, dir: this.seekDir, props: P.YOU, lit: 0, neg: 0 } as Ent;
    const T = u * 54;
    const lg = c.createRadialGradient(this.seekX, sel.y - T * 0.5, 0, this.seekX, sel.y - T * 0.5, T * 1.6);
    lg.addColorStop(0, "rgba(255,200,120,0.22)"); lg.addColorStop(1, "rgba(255,200,120,0)");
    c.fillStyle = lg; c.fillRect(this.seekX - T * 2, sel.y - T * 2.5, T * 4, T * 4);
    drawEnt(c, me, this.seekX, sel.y - T * 0.38, T, { t: now, alpha: 1, moving: moving ? (now * 4) % 1 : 0 });
    this.first = false;

    vignette(c, w, h, 0.5);

    // ---- what is chosen
    const tier = TIERS[this.t];
    const def = tier.rooms[this.r];
    const lit = tier.rooms.filter((q) => q.id in save.solved).length;
    const px = u * 44, py = h - u * 128;
    c.fillStyle = "rgba(8,9,16,0.72)";
    c.beginPath(); c.roundRect(px - u * 20, py - u * 30, u * 520, u * 136, u * 8); c.fill();
    c.strokeStyle = rgba(GOLD, 0.3); c.lineWidth = Math.max(1, u); c.stroke();
    c.textAlign = "left"; c.textBaseline = "middle";
    c.font = `600 ${u * 11}px ${FONT_DISPLAY}`; c.fillStyle = rgba("#7fd9cc", 0.9);
    c.fillText(`TIER ${tier.n}  ·  ${tier.name.toUpperCase()}`.split("").join("\u200a"), px, py - u * 8);
    c.font = `600 ${u * 28}px ${FONT_DISPLAY}`; c.fillStyle = GOLD;
    c.fillText(def.name.toUpperCase().split("").join("\u200a"), px, py + u * 24);
    body(c, u, 18, true); c.fillStyle = "rgba(226,212,184,0.8)";
    const best = save.solved[def.id];
    c.fillText(best !== undefined ? `Lit in ${best} moves` : def.exam ? "The trial of this floor. Unlit." : "Unlit", px, py + u * 56);
    c.font = `500 ${u * 11}px ${FONT_DISPLAY}`; c.fillStyle = "rgba(200,188,160,0.6)";
    c.fillText(`${lit} OF ${tier.rooms.length} CHAMBERS LIT   ·   ${Math.min(tier.need, tier.rooms.length)} OPEN THE STAIR`, px, py + u * 84);

    c.textAlign = "right";
    c.fillText("ARROWS  CHOOSE     ENTER  GO IN     ESC  TITLE", w - u * 28, h - u * 24);
    c.textAlign = "left"; c.font = `600 ${u * 16}px ${FONT_DISPLAY}`; c.fillStyle = rgba(GOLD, 0.7);
    c.fillText("P E N U M R A", u * 28, u * 34);

    if (this.banner && now > this.bannerAt) {
      const t = now - this.bannerAt;
      const a = Math.min(1, t / 0.5) * Math.max(0, Math.min(1, (6 - t) / 1));
      if (a > 0) {
        c.globalAlpha = a; c.textAlign = "center";
        c.fillStyle = "rgba(6,6,12,0.7)"; c.fillRect(0, u * 86, w, u * 64);
        c.font = `600 ${u * 22}px ${FONT_DISPLAY}`; c.fillStyle = "#fff1c4"; c.shadowColor = GOLD; c.shadowBlur = u * 20;
        spaced(c, this.banner.toUpperCase(), w / 2, u * 118, u * 4);
        c.shadowBlur = 0; c.globalAlpha = 1;
      }
    }
  }
}
