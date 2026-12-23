// build step: minify the inline <style> and <script> blocks of the built page (same code, smaller download)
const fs = require("fs"), esbuild = require("/opt/npm-tools/node_modules/esbuild");
const f = process.argv[2]; let s = fs.readFileSync(f, "utf8"); const before = s.length;
if (f.endsWith(".js")) s = esbuild.transformSync(s, {loader: "js", minify: true, target: "es2020", legalComments: "none"}).code;   // scan.js
else s = s.replace(/<style>([\s\S]*?)<\/style>/g, (m, css) => "<style>" + esbuild.transformSync(css, {loader: "css", minify: true}).code.trim() + "</style>");
if (!f.endsWith(".js")) s = s.replace(/<script>([\s\S]*?)<\/script>/g, (m, js) => {
  const out = esbuild.transformSync(js, {loader: "js", minify: true, target: "es2020", legalComments: "none"}).code.trim();
  if (/<\/script/i.test(out)) throw new Error("</script inside minified script");
  return "<script>" + out + "</script>"; });
fs.writeFileSync(f, s); console.log("minified", before, "->", s.length);
