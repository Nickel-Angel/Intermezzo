const fs = require("node:fs");
const path = require("node:path");
const { Resvg } = require("@resvg/resvg-js");

process.chdir(path.join(__dirname, ".."));
const svg = fs.readFileSync("public/favicon.svg", "utf8");

function png(width, height = width) {
  const source = svg.replace(
    "<svg ",
    `<svg width="${width}" height="${height}" `,
  );
  return new Resvg(source, { font: { loadSystemFonts: false } })
    .render()
    .asPng();
}

// Store one PNG per resolution in a Windows icon directory.
function ico(sizes) {
  const images = sizes.map((size) => png(size));
  const directory = Buffer.alloc(6 + 16 * sizes.length);
  directory.writeUInt16LE(1, 2);
  directory.writeUInt16LE(sizes.length, 4);
  let offset = directory.length;
  images.forEach((image, i) => {
    const entry = 6 + i * 16;
    // ICO represents 256 pixels as zero.
    directory[entry] = directory[entry + 1] = sizes[i] % 256;
    directory.writeUInt16LE(1, entry + 4);
    directory.writeUInt16LE(32, entry + 6);
    directory.writeUInt32LE(image.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);
    offset += image.length;
  });
  return Buffer.concat([directory, ...images]);
}

const small = [16, 20, 24, 32, 40, 48];
fs.writeFileSync("windows/ChessCoach/small.ico", ico(small));
fs.writeFileSync(
  "windows/ChessCoach/ChessCoach.ico",
  ico([...small, 64, 96, 128, 256]),
);

const tiles = {
  "LockScreenLogo.scale-200": [48],
  "SplashScreen.scale-200": [1240, 600],
  "Square150x150Logo.scale-200": [300],
  "Square44x44Logo.scale-200": [88],
  "Square44x44Logo.targetsize-24_altform-unplated": [24],
  StoreLogo: [50],
  "Wide310x150Logo.scale-200": [620, 300],
};
for (const [name, size] of Object.entries(tiles)) {
  fs.writeFileSync(
    `windows/ChessCoach.Package/Images/${name}.png`,
    png(...size),
  );
}

const catalog = "macos/ChessCoach-macOS/Assets.xcassets/AppIcon.appiconset";
const manifest = JSON.parse(
  fs.readFileSync(`${catalog}/Contents.json`, "utf8"),
);
for (const image of manifest.images) {
  const pixels = parseInt(image.size, 10) * parseInt(image.scale, 10);
  image.filename = `icon_${image.size}@${image.scale}.png`;
  fs.writeFileSync(`${catalog}/${image.filename}`, png(pixels));
}
fs.writeFileSync(
  `${catalog}/Contents.json`,
  JSON.stringify(manifest, null, 2) + "\n",
);

// Embed the header image so Metro and Vite can share it offline.
const uri = "data:image/png;base64," + png(144).toString("base64");
fs.writeFileSync("src/brand.json", JSON.stringify({ uri }) + "\n");
