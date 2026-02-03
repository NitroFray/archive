import * as esbuild from "esbuild";
import path from "node:path";

async function copyFile(source: string, destination: string) {
  await Deno.copyFile(source, destination);
}

async function copyDir(source: string, destination: string) {
  const files = Deno.readDir(source);
  for await (const file of files) {
    await copyFile(
      path.join(source, file.name),
      path.join(destination, file.name),
    );
  }
}

const OUTDIR = "dist";

await Deno.remove(OUTDIR, { recursive: true }).catch(() => {});
await Deno.mkdir(OUTDIR, { recursive: true });

await copyFile("src/manifest.json", `${OUTDIR}/manifest.json`);
await Deno.mkdir(`${OUTDIR}/icons`, { recursive: true });
await copyDir("src/icons", `${OUTDIR}/icons`);

const optionsResult = await esbuild.build({
  entryPoints: ["src/options/main.tsx"],
  bundle: true,
  outdir: OUTDIR,
  metafile: true,
  entryNames: "[name]",
  assetNames: "[name]",
  sourcemap: true,
  jsx: "automatic",
  loader: {
    ".woff": "file",
    ".woff2": "file",
    ".ttf": "file",
    ".eot": "file",
  },
});

// Generate HTML with bundled assets
const outputs = Object.keys(optionsResult.metafile!.outputs);
const jsFile = outputs.find((f) => f.endsWith(".js"))?.replace(
  `${OUTDIR}/`,
  "",
);
const cssFile = outputs.find((f) => f.endsWith(".css"))?.replace(
  `${OUTDIR}/`,
  "",
);

const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Archive</title>
    ${cssFile ? `<link rel="stylesheet" href="./${cssFile}">` : ""}
  </head>
  <body>
    <div id="app"></div>
    <script src="./${jsFile}"></script>
  </body>
</html>`;
await Deno.writeTextFile(`${OUTDIR}/index.html`, html);
await esbuild.build({
  entryPoints: ["src/background/background.ts"],
  bundle: true,
  sourcemap: true,
  outdir: OUTDIR,
});

await esbuild.build({
  entryPoints: ["src/content/content.ts"],
  bundle: true,
  sourcemap: true,
  outdir: OUTDIR,
});

console.log("Build successful");
