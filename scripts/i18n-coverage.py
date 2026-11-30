#!/usr/bin/env python3
"""Order 016-C: every static t("…")/tr("…") key used in src must exist in the pt and es dictionaries; placeholders must match."""
import re,glob,sys,json
keys=set()
for f in glob.glob("src/**/*.ts*",recursive=True):
    if "/i18n/" in f: continue
    s=open(f).read()
    for m in re.finditer(r'\b(?:t|tr)\(\s*("(?:[^"\\]|\\.)*"|`[^`$]*`)',s):
        try: keys.add(json.loads(m.group(1)) if m.group(1)[0]=='"' else m.group(1)[1:-1])
        except Exception: pass
d={"pt":{}, "es":{}}
for f in glob.glob("src/i18n/dict/*.ts"):
    if f.endswith("index.ts"): continue
    s=open(f).read()
    for lang in ("pt","es"):
        m=re.search(r'\b'+lang+r'\s*:\s*\{(.*?)\n?\}\s*(?:,\s*(?:pt|es)\s*:|\s*\}\s*;)',s,re.S)
    # simple robust parse: use node
import subprocess
out=subprocess.run(["node","-e","""
const fs=require('fs');const ts=require('typescript');
const dir='src/i18n/dict/';const r={pt:{},es:{}};
for(const f of fs.readdirSync(dir)){if(f==='index.ts')continue;
 const js=ts.transpileModule(fs.readFileSync(dir+f,'utf8'),{compilerOptions:{module:1}}).outputText;
 const m={exports:{}};new Function('module','exports',js)(m,m.exports);const d=m.exports.default;
 Object.assign(r.pt,d.pt);Object.assign(r.es,d.es);}
console.log(JSON.stringify(r));"""],capture_output=True,text=True)
d=json.loads(out.stdout)
miss={l:[k for k in sorted(keys) if k not in d[l]] for l in ("pt","es")}
ph=lambda s:sorted(re.findall(r"\{\w+\}",s))
bad=[(l,k) for l in d for k,v in d[l].items() if ph(k)!=ph(v)]
print(f"keys used: {len(keys)} | pt dict: {len(d['pt'])} | es dict: {len(d['es'])}")
print("missing pt:",len(miss['pt']),"missing es:",len(miss['es']),"placeholder mismatches:",len(bad))
for l in miss:
    for k in miss[l][:25]: print(" MISSING",l,"|",k[:90])
for l,k in bad[:15]: print(" PLACEHOLDER",l,"|",k[:90])
sys.exit(1 if any(miss.values()) or bad else 0)
