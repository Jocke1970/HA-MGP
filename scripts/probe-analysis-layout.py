#!/usr/bin/env python3
"""Read-only, bounded text shape probe of one official Valencia Sprint Analysis PDF.
Never persist source data or upload any document artifact.
"""
from io import BytesIO
from pypdf import PdfReader
import urllib.request
URL = "https://resources.motogp.com/files/results/2026/VAL/MotoGP/SPR/Analysis.pdf"
request=urllib.request.Request(URL,headers={"Accept":"application/pdf","User-Agent":"HA-MGP-API-Diagnostics/1.0"})
with urllib.request.urlopen(request,timeout=18) as response:
    body=response.read(1500001)
if not body.startswith(b"%PDF") or len(body)>1500000:
    raise SystemExit("PDF unavailable/oversized")
pdf=PdfReader(BytesIO(body))
print("ANALYSIS pages",len(pdf.pages),"bytes",len(body),flush=True)
for pi,page in enumerate(pdf.pages[:2]):
    lines=(page.extract_text(extraction_mode="layout") or "").splitlines()
    print("ANALYSIS PAGE",pi+1,"lines",len(lines),flush=True)
    for i,line in enumerate(lines[:85]):
        if line.strip():
            print(f"P{pi+1} {i:03d}: {line[:230]}",flush=True)

print("=== RAW POSITIONAL FRAGMENTS SAMPLE PAGE 1 ===",flush=True)
items=[]
def visitor(text,cm,tm,font,font_size):
    value=text.strip()
    if value:
        items.append((round(tm[5],1),round(tm[4],1),value[:80]))
pdf.pages[0].extract_text(visitor_text=visitor)
for index,entry in enumerate(items):
    if any(key in entry[2] for key in ("1'28.888","20.883","22.975","328.9","Marco BEZZECCHI","1'29.319","332.1","23.233")):
        print("PDF FRAG",index,"near",items[max(0,index-2):index+5],flush=True)

import importlib.util
from pathlib import Path
src=Path(__file__).resolve().parents[1]/"custom_components/motogp_sensor"
spec=importlib.util.spec_from_file_location("analysis_sector_pdf_probe",src/"analysis_sector_pdf.py")
mod=importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
laps=mod.parse_analysis_pdf(body,session_id="verified-valencia-sprint",category="MotoGP")
print("ANALYSIS PARSER: valid_complete_laps",len(laps),
      "rider_count",len(set(r["rider"] for r in laps)),flush=True)
ths=importlib.util.spec_from_file_location("theoretical_lap_probe",src/"theoretical_lap.py")
th=importlib.util.module_from_spec(ths)
ths.loader.exec_module(th)
result=th.theoretical_session_lap(laps,session_id="verified-valencia-sprint",category="MotoGP")
print("ANALYSIS THEORETICAL:",{
  "available":result.get("available"),"valid_laps":result.get("valid_laps"),
  "ideal":result.get("theoretical_time"),
  "actual":result.get("fastest_actual_time"),
  "best_sectors":len(result.get("sectors",[]))
},flush=True)
