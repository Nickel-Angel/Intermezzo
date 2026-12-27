// UI artwork in a 24-unit grid. Rasterize locally at 4x for desktop scaling.
const { Resvg } = require("@resvg/resvg-js");
const { writeFileSync } = require("node:fs");
const path = (d, width = 2) => `<path d="${d}" stroke-width="${width}"/>`;
const solid = (d) => `<path d="${d}" fill="currentColor" stroke="none"/>`;
const first = path("M5 4.7V19.3M18.4 5.2 11.4 12l7 6.8", 2.65);
const back = path("M15.2 5.1 8.2 12l7 6.9", 2.85);
const mirror = (shape) =>
  `<g transform="translate(24 0) scale(-1 1)">${shape}</g>`;
const play = solid(
  "M4.6 4.8Q4.6 2.8 6.45 3.85L18.4 11Q20.05 12 18.4 13L6.45 20.15Q4.6 21.2 4.6 19.2Z",
);
const star = solid(
  "M18.7 1.3Q19.4 5.05 23.1 5.65Q19.4 6.3 18.7 10Q18.1 6.3 14.4 5.65Q18.1 5.05 18.7 1.3Z",
);
const icons = {
  first,
  back,
  next: mirror(back),
  last: mirror(first),
  best: play + star,
  play,
  flip:
    path(
      "M3 9a9.5 9.5 0 0 1 16.7-3.1M20 2.5V7h-4.5M21 15a9.5 9.5 0 0 1-16.7 3.1M4 21.5V17h4.5",
      1.85,
    ) +
    solid("M8 8h4v4H8zm4 4h4v4h-4z") +
    path("M8 8h8v8H8z", 1),
  settings:
    path(
      "M9.6 2.3h4.8l.6 2.6 1.9 1.1 2.55-.8 2.3 4-1.95 1.87v1.86l1.95 1.87-2.3 4-2.55-.8-1.9 1.1-.6 2.6H9.6L9 19.1 7.1 18l-2.55.8-2.3-4 1.95-1.87v-1.86L2.25 9.2l2.3-4 2.55.8L9 4.9Z",
      1.85,
    ) + '<circle cx="12" cy="12" r="3.55"/>',
  up: path("M12 20V4m-7 7 7-7 7 7", 2.2),
  refresh: path("M20 9a8.3 8.3 0 1 0 .1 5.4M20 3.8V9h-5.2"),
  close: path("M5.5 5.5 18.5 18.5m0-13-13 13", 2.2),
  expand: path("M5 9l7 7 7-7", 2.4),
  check: path("M4 12.4 9.3 18 20 6.6", 2.4),
  folder: path(
    "M2 6q0-2 2-2h5l2.5 3H20q2 0 2 2v9q0 2-2 2H4q-2 0-2-2ZM9 13.5h6m-3-3v6",
    1.85,
  ),
  open: path(
    "M3 18V6q0-2 2-2h4l2 3h7q2 0 2 2M3 19l3-8h16l-3 8q-.3 1-2 1H5q-2 0-2-1Z",
    1.85,
  ),
  review:
    path("M4 16v-4m5 4V7m5.3 8v-4m4.5 7.4L22 22", 2.15) +
    '<circle cx="14.3" cy="13" r="6.6" stroke-width="1.8"/>',
  save: path(
    "M4 3h12l5 5v12q0 1-1 1H4q-1 0-1-1V4q0-1 1-1ZM8 3v6h7V3M7 21v-8h10v8",
    1.85,
  ),
  download: path("M12 3v12m-5-5 5 5 5-5M3 15.5V19q0 2 2 2h14q2 0 2-2v-3.5"),
  trash: path(
    "M3 6h18M9 6V3h6v3M5.5 6l.9 13q.1 2 2.1 2h7q2 0 2.1-2l.9-13M10 10v7m4-7v7",
    1.9,
  ),
  library: path("M3 4h4v16H3zm5 0h4v16H8zm6 1 3.7-1 3.7 14.8-3.8 1Z", 1.75),
};
const output = {};
for (const [name, shape] of Object.entries(icons)) {
  const color = ["best", "play", "review", "check"].includes(name)
    ? "#a7e1ad"
    : name === "trash"
      ? "#ffa691"
      : "#f3f5ef";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 24 24" stroke="${color}" fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${shape.replaceAll("currentColor", color)}</svg>`;
  output[name] =
    "data:image/png;base64," +
    new Resvg(svg, { font: { loadSystemFonts: false } })
      .render()
      .asPng()
      .toString("base64");
}
writeFileSync("src/icons.json", JSON.stringify(output, null, 2) + "\n");
