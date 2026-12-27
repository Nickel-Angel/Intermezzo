const fs = require("node:fs");
const { Resvg } = require("@resvg/resvg-js");
const source = fs.readFileSync("assets/pieces.js", "utf8");
const images = {};
for (const [, key, svg] of source.matchAll(
  /(\w+):\s*`(<svg[\s\S]*?<\/svg>)`/g,
)) {
  const rendered = new Resvg(svg, {
    fitTo: { mode: "width", value: key.length === 1 ? 240 : 80 },
  }).render();
  images[key] = "data:image/png;base64," + rendered.asPng().toString("base64");
}
if (Object.keys(images).length !== 24) throw Error("Incomplete assets");
fs.writeFileSync("src/images.json", JSON.stringify(images, null, 2));

// Pre-render relative vectors to avoid platform-specific rotation origins.
const arrows = {};
const palette = {
  B: "#368ff7",
  R: "#f25043",
  Y: "#ffc432",
  G: "#39b96a",
  E: "#e69b23",
};
for (let dx = -7; dx <= 7; dx++)
  for (let dy = -7; dy <= 7; dy++) {
    if (!dx && !dy) continue;
    const unit = 56;
    const w = (Math.abs(dx) + 1) * unit,
      h = (Math.abs(dy) + 1) * unit;
    const x = (Math.max(0, -dx) + 0.5) * unit,
      y = (Math.max(0, -dy) + 0.5) * unit;
    const length = Math.hypot(dx, dy) * unit,
      angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    for (const [code, color] of Object.entries(palette)) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
      <g transform="translate(${x} ${y}) rotate(${angle})" fill="${color}">
        <path d="M0 -3.5 H${length - 15} V-11 L${length} 0 L${length - 15} 11 V3.5 H0 Z"/>
        <circle r="3.5"/>
      </g></svg>`;
      arrows[[code, dx, dy].join(",")] =
        "data:image/png;base64," +
        new Resvg(svg,{font:{loadSystemFonts:false}}).render().asPng().toString("base64");
    }
  }
fs.writeFileSync("src/arrows.json", JSON.stringify(arrows, null, 1));
