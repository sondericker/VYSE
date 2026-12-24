// The back of VYSE's notebook: the scrapbook he kept of himself. Cuttings from the papers, plates out of his own
// book and others, a pressed flower, a pen sketch, and his remarks in the margins. The pictures are real ones of the
// period (docs/scrapbook-sources.md says whose each is); every claim in a cutting is a fact of his life.
import { audio } from "../audio/audio";
import { CJK, t, tk, upper, wide } from "../i18n";
import { FONT_DISPLAY, FONT_TEXT, rng } from "../render/theme";
import { C, ease, wrapLines } from "./common";
import imgVyse from "../images/scrapbook/vyse.jpg";
import imgMarks from "../images/scrapbook/marks.jpg";
import imgCartouche from "../images/scrapbook/cartouche.jpg";
import imgChamber from "../images/scrapbook/chamber.jpg";
import imgSarcophagus from "../images/scrapbook/sarcophagus.jpg";
import imgSphinx from "../images/scrapbook/sphinx.jpg";
import imgShip from "../images/scrapbook/ship.jpg";

const INK = "#33210d", inkA = (a: number) => `rgba(60,38,14,${a})`;
/** His pen: a browner, wetter ink than the printed cuttings. */
const PEN = "#3d2410";

/** The pictures, with their sizes, so the page can be laid out before they have loaded. */
const PICS = {
  vyse: { src: imgVyse, w: 206, h: 300 },
  marks: { src: imgMarks, w: 600, h: 195 },
  cartouche: { src: imgCartouche, w: 520, h: 229 },
  chamber: { src: imgChamber, w: 349, h: 480 },
  sarcophagus: { src: imgSarcophagus, w: 560, h: 370 },
  sphinx: { src: imgSphinx, w: 600, h: 379 },
  ship: { src: imgShip, w: 560, h: 345 },
};
type Pic = keyof typeof PICS;
const loaded = new Map<Pic, HTMLImageElement>();
function image(p: Pic): HTMLImageElement | null {
  let im = loaded.get(p);
  if (!im) { im = new Image(); im.src = PICS[p].src; loaded.set(p, im); }
  return im.complete && im.naturalWidth ? im : null;
}

// i18n-all: VYSE's scrapbook, pasted into the back of his notebook: a newspaper headline of 1812-1842, invented in period style but true. Shown in bold condensed capitals; keep it about as short as the English
const HEAD = {
  honiton: tk("Member for Honiton returned unopposed"),
  name: tk("A new name by royal sign-manual"),
  powder: tk("Col. VYSE opens the Great Pyramid with gunpowder"),
  four: tk("Four secret chambers: one named for the Duke"),
  red: tk("The name of Cheops found in red paint"),
  rods: tk("Boring rods broken in the Sphinx"),
  sarc: tk("A king's sarcophagus in the Third Pyramid"),
  lost: tk("The Pharaoh's coffin lost at sea"),
  book: tk("Operations carried on at the Pyramids of Gizeh in 1837"),
};
// i18n-all: VYSE's scrapbook: the dateline over a newspaper cutting: a place and a date, or the heading of the column it was cut from (Gizeh is the period English spelling of Giza); shown in small capitals
const DATE = {
  honiton: tk("Honiton, 1812"),
  name: tk("Sept. 1812"),
  powder: tk("Gizeh, Feb. 1837"),
  four: tk("Gizeh, 1837"),
  rods: tk("Gizeh, July 1837"),
  lost: tk("Shipping intelligence"),
  book: tk("Now complete, 1842"),
};
// i18n-all: VYSE's scrapbook: the few lines of a newspaper cutting under its headline, in the plain style of an 1830s newspaper
const BODY = {
  honiton: tk("Mr. Howard Vyse, lately member for Beverley, is returned for this borough without a contest."),
  name: tk("Mr. R. W. Vyse is to take the additional name of Howard."),
  powder: tk("On the night of the 12th a passage was blasted upward from Davison's Chamber, above the King's Chamber, and hidden chambers were found, one above another."),
  four: tk("They are named for the Duke of Wellington, Admiral Nelson, Lady Arbuthnot, and Col. Campbell, the British Consul-General in Egypt."),
  red: tk("On the walls of the new chambers are masons' marks in red paint, among them the cartouche of King Suphis."),
  rods: tk("The rods, driven twenty-seven feet into the back of the Sphinx, broke owing to the carelessness of the Arabs. On the 21st gunpowder was tried to get them out."),
  sarc: tk("In the burial chamber of the Third Pyramid lies a sarcophagus of basalt, some eight feet long, without an inscription."),
  lost: tk("The merchant ship Beatrice, out of Alexandria for Britain with the sarcophagus aboard, called at Malta and was last seen off Cartagena. She is given up for lost."),
  book: tk("By Colonel Howard Vyse. In three volumes, with plates from the drawings of Mr. J. S. Perring."),
};
// i18n-all: VYSE's scrapbook: his own handwritten remark beside a cutting or picture (a dry, wry Victorian gentleman, 1837-1842)
const NOTE = {
  portrait: tk("Myself, engraved for the book. A fair likeness, says the engraver, who was paid."),
  name: tk("One more name. A gentleman can never have too many."),
  lotus: tk("A lotus, from the Nile. It has kept better than I have."),
  caviglia: tk("Early in '37 I parted with Signor Caviglia. One excavator to a pyramid is ample."),
  powder: tk("Forty centuries it kept its secret. I gave it one evening, and a little powder."),
  wilkinson: tk("Mr. Wilkinson says they are there to take the weight off the King's Chamber. Thoughtful of somebody."),
  cartouche: tk("Suphis, that is Cheops, in the masons' own red paint. Some of it upside down: they did not expect visitors."),
  birch: tk("Mr. Birch of the British Museum is puzzled by some of them. So am I, and I found them."),
  sphinx: tk("He bore it with his usual expression."),
  south: tk("We tried the south face first, with powder, looking for a door. It wears the scar yet."),
  ship: tk("A ship of her sort. I have no picture of the Beatrice herself."),
  lid: tk("Eight feet of basalt at the bottom of the sea. The lid of his wooden coffin reached the Museum; it has his name on it, which is more than the sarcophagus had."),
  perring: tk("Buy two."),
};
// i18n-all: VYSE's scrapbook: the labels of his pen sketch of the Great Pyramid's chambers, one above another (each named after a person, as Vyse named them in 1837)
const SKETCH = {
  title: tk("The chambers, as I found them"),
  king: tk("King's Chamber"),
  davison: tk("Davison's"),
  wellington: tk("Wellington's"),
  nelson: tk("Nelson's"),
  arbuthnot: tk("Lady Arbuthnot's"),
  campbell: tk("Campbell's"),
  passage: tk("our passage"),
};

/** A shape drawn in the scrapbook, that a click can open large. */
interface Shown { pic: Pic; note?: string }

export class Scrapbook {
  private zoom: Shown | null = null;
  private zoomAt = 0;
  private hits: { x: number; y: number; w: number; h: number; f: () => void }[] = [];

  get zoomed() { return !!this.zoom; }
  unzoom() { if (this.zoom) { this.zoom = null; audio.sfx("back"); } }
  /** A click on a picture opens it large; any click on a picture open large puts it back. */
  click(x: number, y: number): boolean {
    if (this.zoom) { this.unzoom(); return true; }
    for (const h of this.hits) if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) { h.f(); return true; }
    return false;
  }

  /** One spread of the scrapbook (0 or 1) on the open book. */
  draw(c: C, u: number, x0: number, y0: number, W: number, H: number, now: number, spread: number) {
    this.hits = [];
    const X = (v: number) => x0 + v * u, Y = (v: number) => y0 + v * u;
    const P = (pic: Pic, x: number, y: number, w: number, rot: number, mount: Mount, note?: string) => {
      const box = photo(c, u, pic, X(x), Y(y), w * u, rot, mount);
      this.hits.push({ ...box, f: () => { this.zoom = { pic, note }; this.zoomAt = now; audio.sfx("page"); } });
    };
    const K = (x: number, top: number, w: number, maxH: number, rot: number, seed: number, head: string, date: string, body: string, kind: "news" | "advert" = "news") =>
      clipping(c, u, X(x), Y(top), w * u, maxH * u, rot, seed, t(head), date ? t(date) : "", t(body), kind);
    const N = (x: number, y: number, w: number, maxH: number, rot: number, s: string, size = 16) => { if (s) note(c, u, t(s), X(x), Y(y), w * u, maxH * u, rot, size); };
    // clippings and remarks are placed by their top edge and given a greatest height: a longer language sets them smaller
    if (spread === 0) {
      // the left page: himself, his name in the papers, and his book
      P("vyse", 112, 196, 138, -0.04, "corners", NOTE.portrait);
      N(34, 330, 172, 66, -0.02, NOTE.portrait);
      K(332, 78, 206, 120, -0.02, 12, HEAD.name, DATE.name, BODY.name);
      N(246, 212, 205, 18, 0.015, NOTE.name);
      K(330, 252, 218, 150, 0.025, 11, HEAD.honiton, DATE.honiton, BODY.honiton);
      lotus(c, u, X(100), Y(432));
      N(30, 552, 190, 46, -0.01, NOTE.lotus, 14.5);
      K(336, 420, 196, 150, -0.025, 25, HEAD.book, DATE.book, BODY.book, "advert");
      N(388, 576, 150, 0, -0.12, NOTE.perring, 17);
      // the right page: the night of the gunpowder
      N(500, 76, 300, 36, -0.01, NOTE.caviglia);
      K(600, 104, 236, 196, -0.02, 13, HEAD.powder, DATE.powder, BODY.powder);
      sketch(c, u, X(870), Y(112));
      K(612, 330, 236, 170, 0.02, 14, HEAD.four, DATE.four, BODY.four);
      N(502, 528, 230, 50, -0.015, NOTE.powder);
      N(752, 440, 168, 98, 0.02, NOTE.wilkinson, 15);
    } else {
      // the left page: the marks in red paint, and the Sphinx
      P("marks", 238, 132, 380, 0.012, "tape");
      P("cartouche", 112, 262, 160, -0.05, "corners", NOTE.cartouche);
      N(28, 322, 186, 44, -0.015, NOTE.cartouche, 15);
      K(338, 220, 214, 148, 0.03, 21, HEAD.red, DATE.four, BODY.red);
      N(238, 386, 212, 32, 0.01, NOTE.birch, 15);
      P("sphinx", 126, 440, 186, -0.035, "corners", NOTE.sphinx);
      N(30, 526, 200, 32, -0.01, NOTE.sphinx, 15);
      K(350, 420, 200, 172, 0.02, 22, HEAD.rods, DATE.rods, BODY.rods);
      // the right page: the Third Pyramid, and what became of its king
      K(600, 64, 216, 122, -0.02, 23, HEAD.sarc, DATE.four, BODY.sarc);  // below the section headings, not over them
      P("chamber", 806, 128, 106, 0.045, "corners");
      P("sarcophagus", 596, 262, 170, 0.03, "tape");
      N(706, 240, 206, 50, 0.01, NOTE.south, 15);
      P("ship", 590, 404, 170, -0.03, "corners", NOTE.ship);
      N(500, 486, 176, 34, -0.02, NOTE.ship, 14);
      K(810, 312, 206, 172, 0.025, 24, HEAD.lost, DATE.lost, BODY.lost);
      N(690, 516, 232, 76, -0.01, NOTE.lid, 15);
    }
  }

  /** A picture opened large over the book, with his remark under it. */
  overlay(c: C, w: number, h: number, now: number) {
    const z = this.zoom;
    if (!z) return;
    const k = ease((now - this.zoomAt) / 0.25), im = image(z.pic), d = PICS[z.pic];
    c.save();
    c.fillStyle = `rgba(5,5,10,${0.8 * k})`; c.fillRect(0, 0, w, h); c.globalAlpha = k;
    // no larger than half as big again as the print itself, past which it only goes soft
    const s = Math.min((w * 0.8) / d.w, (h * 0.7) / d.h, 1.6), pw = d.w * s, ph = d.h * s, x = w / 2 - pw / 2, y = h / 2 - ph / 2 - h * 0.04;
    const m = Math.max(8, pw * 0.03);
    c.shadowColor = "rgba(0,0,0,0.6)"; c.shadowBlur = m * 2; c.fillStyle = "#efe4c8"; c.fillRect(x - m, y - m, pw + m * 2, ph + m * 2); c.shadowBlur = 0;
    if (im) c.drawImage(im, x, y, pw, ph);
    if (z.note) {
      const size = Math.max(16, Math.min(w, h) * 0.03);
      c.font = `italic 500 ${size}px ${FONT_TEXT}`; c.fillStyle = "#f0e3c2"; c.textAlign = "center"; c.textBaseline = "top";
      let ly = y + ph + m * 2 + size * 0.4;
      for (const line of wrapLines(c, t(z.note), Math.min(w * 0.8, size * 36))) { c.fillText(line, w / 2, ly); ly += size * 1.15; }
    }
    c.restore();
  }
}

type Mount = "corners" | "tape";

/** A picture pasted in: a paper margin, the print, and photo corners or strips of yellowed tape. Returns its bounds. */
function photo(c: C, u: number, pic: Pic, x: number, y: number, w: number, rot: number, mount: Mount) {
  const d = PICS[pic], h = (w * d.h) / d.w, m = u * 5, im = image(pic);
  c.save(); c.translate(x, y); c.rotate(rot);
  c.save(); c.shadowColor = "rgba(50,30,10,0.35)"; c.shadowBlur = u * 6; c.shadowOffsetX = u * 1.5; c.shadowOffsetY = u * 2.5;
  c.fillStyle = "#eee2c4"; c.fillRect(-w / 2 - m, -h / 2 - m, w + m * 2, h + m * 2); c.restore();
  if (im) c.drawImage(im, -w / 2, -h / 2, w, h); else { c.fillStyle = "#d8c7a0"; c.fillRect(-w / 2, -h / 2, w, h); }
  c.strokeStyle = "rgba(80,55,25,0.25)"; c.lineWidth = Math.max(1, u * 0.6); c.strokeRect(-w / 2, -h / 2, w, h);
  if (mount === "corners") {
    // black paper photo corners, a little proud of the print
    const s = Math.min(u * 22, Math.min(w, h) * 0.28), ox = w / 2 + m * 0.9, oy = h / 2 + m * 0.9;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      c.beginPath(); c.moveTo(sx * ox, sy * oy); c.lineTo(sx * (ox - s), sy * oy); c.lineTo(sx * ox, sy * (oy - s)); c.closePath();
      c.fillStyle = "#2a1c12"; c.fill(); c.strokeStyle = "rgba(255,240,210,0.18)"; c.lineWidth = u * 0.6; c.stroke();
    }
  } else {
    // two strips of tape gone the colour of weak tea
    for (const sx of [-1, 1]) tape(c, u, sx * (w / 2 - u * 6), -h / 2 - u * 2, sx * 0.7);
  }
  c.restore();
  // the bounds, upright, for a click
  const cs = Math.abs(Math.cos(rot)), sn = Math.abs(Math.sin(rot)), a = w / 2 + m, b = h / 2 + m;
  const hw = a * cs + b * sn, hh = a * sn + b * cs;
  return { x: x - hw, y: y - hh, w: hw * 2, h: hh * 2 };
}

function tape(c: C, u: number, x: number, y: number, rot: number) {
  c.save(); c.translate(x, y); c.rotate(rot);
  const tw = u * 42, th = u * 13;
  c.fillStyle = "rgba(226,200,128,0.62)";
  c.beginPath(); c.moveTo(-tw / 2, -th / 2);
  // torn ends
  for (let i = 0; i <= 4; i++) c.lineTo(-tw / 2 + (i % 2 ? u * 1.5 : 0), -th / 2 + (th * i) / 4);
  c.lineTo(tw / 2, th / 2);
  for (let i = 4; i >= 0; i--) c.lineTo(tw / 2 - (i % 2 ? u * 1.5 : 0), -th / 2 + (th * i) / 4);
  c.closePath(); c.fill();
  c.strokeStyle = "rgba(150,115,50,0.25)"; c.lineWidth = u * 0.5; c.stroke();
  c.restore();
}

/** A cutting from a newspaper: dateline, headline in bold condensed capitals, and a few lines of column. */
function clipping(c: C, u: number, x: number, y0: number, w: number, maxH: number, rot: number, seed: number, head: string, date: string, body: string, kind: "news" | "advert") {
  const cjk = wide() || CJK.test(head), pad = u * 10, iw = w - pad * 2;
  const squash = cjk ? 1 : 0.8;
  const H = upper(head);
  // the headline as large as will go in three lines at most, and the column as large as will go in the height allowed
  let k = 1, lines: string[] = [], body2: string[] = [], hs = 0, hl = 0, bs = 0, bl = 0, total = 0;
  const dh = date ? u * 16 : 0;
  for (; k > 0.6; k -= 0.04) {
    for (hs = (kind === "advert" ? 14 : 18.5) * k; hs > 9; hs -= 0.5) {
      c.font = `700 ${u * hs}px ${FONT_DISPLAY}`;
      lines = wrapLines(c, H, iw / squash);
      if (lines.length <= 3 && lines.every((l) => c.measureText(l).width <= iw / squash)) break;
    }
    hl = u * hs * 1.08; bs = u * 13.5 * Math.max(0.85, k); bl = bs * 1.08;
    c.font = `500 ${bs}px ${FONT_TEXT}`;
    body2 = wrapLines(c, body, iw);
    total = pad * 0.8 + dh + lines.length * hl + u * 9 + body2.length * bl + pad * 0.7;
    if (total <= maxH) break;
  }
  const y = y0 + total / 2;
  c.save(); c.translate(x, y); c.rotate(rot);
  const top = -total / 2, R = rng(seed);
  // the paper, cut with scissors at the sides and torn along the top and bottom
  c.beginPath(); c.moveTo(-w / 2, top);
  for (let i = 1; i <= 14; i++) c.lineTo(-w / 2 + (w * i) / 14, top + (R() - 0.5) * u * 2.4);
  c.lineTo(w / 2, -top);
  for (let i = 13; i >= 0; i--) c.lineTo(-w / 2 + (w * i) / 14, -top + (R() - 0.5) * u * 2.4);
  c.closePath();
  c.save(); c.shadowColor = "rgba(50,30,10,0.3)"; c.shadowBlur = u * 5; c.shadowOffsetX = u * 1.2; c.shadowOffsetY = u * 2;
  const g = c.createLinearGradient(-w / 2, top, w / 2, -top);
  g.addColorStop(0, kind === "advert" ? "#ece2c9" : "#f1e9d4"); g.addColorStop(1, kind === "advert" ? "#dccba3" : "#e2d5b5");
  c.fillStyle = g; c.fill(); c.restore();
  c.strokeStyle = "rgba(110,80,40,0.18)"; c.lineWidth = u * 0.6; c.stroke();
  c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#211509";
  let ty = top + pad * 0.8;
  if (date) {
    c.font = `600 ${u * 9.5}px ${FONT_DISPLAY}`;
    const ds = upper(date);
    // spaced out, unless that will not go in the column; then closer, then smaller
    let sp = cjk ? 0 : u * 1.6;
    const plain = c.measureText(ds).width, n = Math.max(1, [...ds].length - 1);
    if (plain + sp * n > iw) sp = Math.max(0, (iw - plain) / n);
    if (plain > iw) c.font = `600 ${(u * 9.5 * iw) / plain}px ${FONT_DISPLAY}`;
    spacedCentre(c, ds, 0, ty + u * 5, sp);
    ty += dh;
    // the double rule of a newspaper column
    c.strokeStyle = "rgba(33,21,9,0.7)"; c.lineWidth = u * 0.7;
    for (const dy of [-u * 4.5, -u * 2.5]) { c.beginPath(); c.moveTo(-iw / 2, ty + dy); c.lineTo(iw / 2, ty + dy); c.stroke(); }
  }
  c.font = `700 ${u * hs}px ${FONT_DISPLAY}`;
  for (const l of lines) { c.save(); c.scale(squash, 1); c.fillText(l, 0, ty + hl / 2); c.restore(); ty += hl; }
  c.strokeStyle = "rgba(33,21,9,0.55)"; c.lineWidth = u * 0.6;
  c.beginPath(); c.moveTo(-u * 18, ty + u * 4); c.lineTo(u * 18, ty + u * 4); c.stroke();
  ty += u * 9;
  c.font = `500 ${bs}px ${FONT_TEXT}`; c.fillStyle = "#2b1c0e"; c.textAlign = "left";
  const space = c.measureText(" ").width;
  body2.forEach((l, i) => {
    // set justified, as a column is, all but the last line, unless that would open the line up into rivers
    const words = l.split(" "), last = i === body2.length - 1;
    const ww = words.map((s) => c.measureText(s).width), gap = (iw - ww.reduce((a, b) => a + b, 0)) / Math.max(1, words.length - 1);
    if (last || words.length < 2 || cjk || gap > space * 2.4) { c.fillText(l, -iw / 2, ty + bl / 2); }
    else {
      let wx = -iw / 2; words.forEach((s, j) => { c.fillText(s, wx, ty + bl / 2); wx += ww[j] + gap; });
    }
    ty += bl;
  });
  c.restore();
}

function spacedCentre(c: C, s: string, x: number, y: number, sp: number) {
  const chars = [...s], ws = chars.map((ch) => c.measureText(ch).width), tw = ws.reduce((a, b) => a + b, 0) + sp * (chars.length - 1);
  const al = c.textAlign; c.textAlign = "left";
  let cx = x - tw / 2; chars.forEach((ch, i) => { c.fillText(ch, cx, y); cx += ws[i] + sp; });
  c.textAlign = al;
}

/** His remark in the margin, in pen. */
function note(c: C, u: number, s: string, x: number, y: number, w: number, maxH: number, rot: number, size: number) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.fillStyle = PEN; c.textAlign = "left"; c.textBaseline = "alphabetic";
  // y is the first line's foot; the last line's foot stays within maxH below it, the hand growing smaller if it must
  let lines: string[] = [], px = u * size;
  for (let k = 1; k > 0.7; k -= 0.04) {
    px = u * size * k; c.font = `italic 500 ${px}px ${FONT_TEXT}`;
    lines = wrapLines(c, s, w);
    if ((lines.length - 1) * px * 1.02 <= maxH) break;
  }
  let ly = 0;
  for (const line of lines) { c.fillText(line, 0, ly); ly += px * 1.02; }
  c.restore();
}

/** His pen sketch of the chambers over the King's Chamber, with the way the powder made up the side. (x, y) is the
 *  middle of the stack at the foot of the title. */
function sketch(c: C, u: number, x: number, y: number) {
  const R = rng(5), wob = () => (R() - 0.5) * u * 1.6;
  const line = (ax: number, ay: number, bx: number, by: number) => {
    c.beginPath(); c.moveTo(ax + wob(), ay + wob());
    const mx = (ax + bx) / 2 + wob(), my = (ay + by) / 2 + wob();
    c.quadraticCurveTo(mx, my, bx + wob(), by + wob()); c.stroke();
  };
  const box = (l: number, t2: number, r: number, b: number) => { line(l, t2, r, t2); line(l, b, r, b); line(l, t2, l, b); line(r, t2, r, b); };
  c.save();
  c.strokeStyle = PEN; c.lineWidth = u * 1.1; c.lineCap = "round"; c.fillStyle = PEN;
  // the title, underlined, centred over the whole drawing
  c.font = `italic 500 ${u * 15.5}px ${FONT_TEXT}`; c.textAlign = "center"; c.textBaseline = "alphabetic";
  const tl = wrapLines(c, t(SKETCH.title), u * 200), tx = x - u * 50;
  tl.forEach((l, i) => c.fillText(l, tx, y - u * 8 - (tl.length - 1 - i) * u * 16));
  c.save(); c.lineWidth = u * 0.7; line(tx - u * 90, y - u * 2, tx + u * 90, y - u * 2); c.restore();
  // from the top down: Campbell's with its gabled roof, then the three flat-roofed, then Davison's, then the King's
  const bw = u * 56, rows = [SKETCH.campbell, SKETCH.arbuthnot, SKETCH.nelson, SKETCH.wellington, SKETCH.davison];
  const top = y + u * 34, step = u * 24, h = u * 15, L = x - bw / 2, Rr = x + bw / 2;
  line(L - u * 4, top, x, top - u * 20); line(x, top - u * 20, Rr + u * 4, top);
  c.font = `italic 500 ${u * 14}px ${FONT_TEXT}`; c.textAlign = "right";
  rows.forEach((name, i) => {
    const by = top + i * step;
    box(L, by, Rr, by + h);
    // the granite beams between, hatched
    c.save(); c.lineWidth = u * 0.6; c.globalAlpha *= 0.6;
    for (let k = 0; k < 6; k++) line(L + k * u * 10, by + h + u * 2, L + k * u * 10 + u * 6, by + h + u * 8);
    c.restore();
    const label = t(name), lw = c.measureText(label).width, max = u * 118;
    c.save(); if (lw > max) c.font = `italic 500 ${(u * 14 * max) / lw}px ${FONT_TEXT}`;
    c.fillText(label, L - u * 9, by + h * 0.78); c.restore();
  });
  // the King's Chamber, larger, at the foot
  const ky = top + rows.length * step + u * 2, kh = u * 32, kl = L - u * 8, kr = Rr + u * 8;
  box(kl, ky, kr, ky + kh);
  c.textAlign = "right";
  const king = t(SKETCH.king), kw = c.measureText(king).width;
  c.save(); if (kw > u * 118) c.font = `italic 500 ${(u * 14 * 118 * u) / kw}px ${FONT_TEXT}`;
  c.fillText(king, kl - u * 6, ky + kh * 0.62); c.restore();
  // the passage blasted upward from Davison's: a ragged dotted line in red ink up the east side
  c.save(); c.strokeStyle = "rgba(150,40,20,0.85)"; c.setLineDash([u * 2.5, u * 3]); c.lineWidth = u * 1.3;
  const px = Rr + u * 13, from = top + (rows.length - 1) * step + h * 0.5;
  c.beginPath(); c.moveTo(Rr, from); c.lineTo(px, from);
  for (let yy = from; yy > top - u * 8; yy -= u * 8) c.lineTo(px + (R() - 0.5) * u * 4, yy);
  c.stroke(); c.restore();
  c.save(); c.fillStyle = "rgba(150,40,20,0.9)"; c.font = `italic 500 ${u * 13}px ${FONT_TEXT}`; c.textAlign = "center";
  c.translate(px + u * 11, (from + top) / 2); c.rotate(Math.PI / 2); c.fillText(t(SKETCH.passage), 0, 0); c.restore();
  c.restore();
}

/** A pressed lotus, flat and faded from blue to a dusty violet, held by a strip of tape over its stalk. */
function lotus(c: C, u: number, x: number, y: number) {
  c.save(); c.translate(x, y); c.rotate(-0.3); c.scale(1.08, 1.08);
  c.save(); c.shadowColor = "rgba(50,30,10,0.25)"; c.shadowBlur = u * 3; c.shadowOffsetY = u * 1;
  // the stalk, pressed flat and gone brown-green
  c.strokeStyle = "#6c6338"; c.lineWidth = u * 2.2; c.lineCap = "round";
  c.beginPath(); c.moveTo(0, u * 4); c.bezierCurveTo(u * 3, u * 30, -u * 4, u * 55, u * 2, u * 92); c.stroke();
  // the sepals, green-brown, under the petals
  for (const a of [-0.75, 0.75]) {
    c.save(); c.rotate(a); c.fillStyle = "rgba(104,98,58,0.9)";
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(u * 6, -u * 16, 0, -u * 30); c.quadraticCurveTo(-u * 6, -u * 16, 0, 0); c.fill(); c.restore();
  }
  // the petals, fanned out flat
  const petals = 11;
  for (let i = 0; i < petals; i++) {
    const m = i - (petals - 1) / 2, a = m * 0.17, len = u * (38 - Math.abs(m) * 2.4);
    c.save(); c.rotate(a);
    const g = c.createLinearGradient(0, 0, 0, -len);
    g.addColorStop(0, "rgba(196,180,150,0.95)"); g.addColorStop(0.45, "rgba(150,140,170,0.92)"); g.addColorStop(1, "rgba(104,98,150,0.95)");
    c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(u * 6.5, -len * 0.55, 0, -len); c.quadraticCurveTo(-u * 6.5, -len * 0.55, 0, 0); c.fill();
    c.strokeStyle = "rgba(60,48,70,0.35)"; c.lineWidth = u * 0.5; c.stroke();
    c.restore();
  }
  c.restore();
  // the golden heart, crushed
  c.fillStyle = "rgba(196,150,62,0.9)"; c.beginPath(); c.ellipse(0, -u * 3, u * 5, u * 3.5, 0, 0, 6.283); c.fill();
  tape(c, u, u * 1, u * 52, 0.25);
  c.restore();
}
