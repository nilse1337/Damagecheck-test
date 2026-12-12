/* Mob-Filer text reader: Tesseract (LSTM) in a background worker. Messages: {id, png:Uint8Array, psm, wl} -> {id, text, tsv} */
let api = null, M = null, ready = null;
function start(){
  if (ready) return ready;
  ready = (async () => {
    let simd = false;
    try { simd = WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11])); } catch(e){}
    const core = simd ? "tesseract-core-simd-lstm" : "tesseract-core-lstm";
    importScripts(core + ".js");
    M = await TesseractCore({locateFile: f => f.endsWith(".wasm") ? core + ".wasm" : f});
    // "mscw": Tesseract trained on MapleStory Classic World's tooltips and stat windows at every UI scale (≈1.5 MB);
    // the general English model is only the fallback
    // "?m=mscwp": the phone model, trained on phone photos of the stat window's value cells (falls back to mscw)
    const want = (/[?&]m=(\w+)/.exec(self.location.search) || [])[1];
    let lang = "mscw", r = null;
    if (want && want !== "mscw"){ try { r = await fetch(want + ".traineddata"); if (r.ok) lang = want; else r = null; } catch(e){ r = null; } }
    if (!r) for (const u of ["mscw.traineddata", "https://damagecheck.it/ocr/mscw.traineddata"]){ try { r = await fetch(u); if (r.ok) break; r = null; } catch(e){ r = null; } }
    if (!r){ lang = "eng"; try { r = await fetch("eng.traineddata"); if (!r.ok) r = null; } catch(e){} if (!r) r = await fetch("https://nilse1337.github.io/Mob-Filer/ocr/eng.traineddata"); }
    const buf = await r.arrayBuffer();
    M.FS.writeFile(lang + ".traineddata", new Uint8Array(buf));
    api = new M.TessBaseAPI();
    if (api.Init(null, lang) !== 0) throw new Error("init failed");
    api.SetVariable("user_defined_dpi", "300");
    return true;
  })();
  return ready;
}
onmessage = async e => {
  const d = e.data;
  try {
    await start();
    if (d.init){ postMessage({id:d.id, ok:true}); return; }
    api.SetPageSegMode(d.psm || 6);
    api.SetVariable("tessedit_char_whitelist", d.wl || "");
    M.FS.writeFile("/input", d.png);
    api.SetImageFile();
    const text = api.GetUTF8Text();
    const tsv = d.tsv ? api.GetTSVText(0) : "";
    api.Clear();
    postMessage({id:d.id, ok:true, text, tsv});
  } catch(err){ postMessage({id:d.id, ok:false, err:String(err && err.message || err)}); }
};
