// The sizes of a hanging ornament (src/components/holiday/pieces.tsx), to draw and to place it.
export type OrnamentKind = "ball" | "tree";
export function ornamentGeometry(len: number, r: number, kind: OrnamentKind) {
  const tree = kind === "tree", b = r * 1.08, th = r * 2.45;
  const loopY = len + 3, L = len + 3;
  const capTop = len + 4.6, capH = Math.max(4.2, r * 0.36), cy = capTop + capH + r - 1.2;
  const rs = r * 0.36, sy = loopY + 1.6 + rs * 0.8, ty = sy + rs * 0.5;
  const W = Math.ceil((tree ? b : r) * 2 + 14), H = Math.ceil(tree ? ty + th + r * 0.3 + 12 : cy + r + 12);
  return { tree, b, th, loopY, L, capTop, capH, cy, rs, sy, ty, W, H, cx: W / 2 };
}
/** How wide and tall an ornament is (its shadow included), to place it. */
export function ornamentBox(len: number, r: number, kind: OrnamentKind) {
  const g = ornamentGeometry(len, r, kind);
  return { w: g.W, h: g.H, body: g.H - len - 12 };
}

