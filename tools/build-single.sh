#!/bin/sh
# Packs the whole game into one HTML file that opens with a double click.
# Usage: tools/build-single.sh [output.html]   (needs Node; downloads esbuild through npx)
set -e
cd "$(dirname "$0")/.."
OUT="${1:-gm_construct.html}"
TMP="$(mktemp -d)"
npx --yes esbuild@0.25.0 src/main.js --bundle --minify --format=iife --alias:three=./vendor/three.module.js --alias:rapier=./vendor/rapier.mjs --define:import.meta.url='"file:///"' --log-level=error --outfile="$TMP/game.js"
node -e '
const fs=require("fs"),[,js,out]=process.argv;let h=fs.readFileSync("index.html","utf8");const a={};
const T={jpg:"image/jpeg",png:"image/png",webp:"image/webp",json:"application/json",glb:"model/gltf-binary",bin:"application/octet-stream",mp3:"audio/mpeg"};
for(const d of ["tex","people","models","sfx"])for(const f of fs.readdirSync("assets/"+d))if(T[f.split(".").pop()])a["assets/"+d+"/"+f]="data:"+(T[f.split(".").pop()])+";base64,"+fs.readFileSync("assets/"+d+"/"+f).toString("base64");
const code=fs.readFileSync(js,"utf8").replace(/<\/script/g,"<\\/script");
h=h.replace(/<link rel="stylesheet"[^>]*>/,()=>"<style>"+fs.readFileSync("css/style.css","utf8")+"</style>").replace(/<script type="importmap">.*?<\/script>\n/s,"").replace(/<script type="module"[^>]*><\/script>/,()=>"<script>window.__ASSETS="+JSON.stringify(a)+"</script>\n<script>"+code+"</script>");
fs.writeFileSync(out,h);console.log(out,(h.length/1e6).toFixed(1)+" MB");' "$TMP/game.js" "$OUT"
rm -r "$TMP"
