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

print("=== VALENCIA ALL-SESSION SECTOR ANALYSIS ===",flush=True)
import json
import urllib.parse
import re
from urllib.parse import urlsplit
ROOT="https://api.motogp.pulselive.com/motogp/v1"
def get_json(path,params=None):
    url=ROOT+path+("?"+urllib.parse.urlencode(params) if params else "")
    with urllib.request.urlopen(urllib.request.Request(url,headers={"Accept":"application/json"}),timeout=15) as response:
        return json.load(response)
season=next(x for x in get_json("/results/seasons") if str(x.get("year"))=="2026")
categories=get_json("/results/categories",{"seasonUuid":season["id"]})
events=get_json("/results/events",{"seasonUuid":season["id"]})
event=next(x for x in events if "VALENCIA" in str(x.get("name","")).upper() and not x.get("test"))
success=[]
for category_name in ("MotoGP","Moto2","Moto3"):
    category=next(x for x in categories if category_name.lower() in str(x["name"]).lower())
    sessions=get_json("/results/sessions",{"eventUuid":event["id"],"categoryUuid":category["id"]})
    for kind in ("q2","sprint","race"):
        matches=[row for row in sessions if row.get("status","").upper() in
                 ("OFFICIAL","FINISHED","FINAL","COMPLETED") and
                 ((kind=="q2" and (row.get("type")=="Q" and str(row.get("number"))=="2" or row.get("type")=="Q2"))
                 or (kind=="sprint" and row.get("type")=="SPR")
                 or (kind=="race" and row.get("type")=="RAC"))]
        if not matches:
            print("ALL-SESSION",category_name,kind,"no official session",flush=True)
            continue
        row=matches[0]
        link=((row.get("session_files") or {}).get("analysis") or {}).get("url")
        if not isinstance(link,str) or urlsplit(link).hostname!="resources.motogp.com" or not link.endswith("/Analysis.pdf"):
            print("ALL-SESSION",category_name,kind,"no verified analysis link",flush=True)
            continue
        with urllib.request.urlopen(urllib.request.Request(link,headers={"Accept":"application/pdf"}),timeout=20) as response:
            pdf_data=response.read(1500001)
        if category_name=="Moto3" and kind=="race":
            sample_reader=PdfReader(BytesIO(pdf_data))
            print("MOTO3 RACE pages",len(sample_reader.pages),flush=True)
            for page_i,pg in enumerate(sample_reader.pages[:1]):
                print("MOTO3 RACE page sample",page_i,flush=True)
                lines=(pg.extract_text(extraction_mode="layout") or "").splitlines()
                for ix,line in enumerate(lines[:55]):
                    if line.strip():
                        print("MOTO3 RACE LINE",ix,repr(line[:205]),flush=True)
                frags=mod._read_fragments(pg)
                all_page_rows=[r for p in sample_reader.pages for r in mod._parse_page(p,row["id"],category["id"])]
                duplicates={}
                for item in all_page_rows:
                    k=(item["rider_id"],item["lap"])
                    duplicates.setdefault(k,[]).append(item["lap_time"])
                conflicted=[(k,v) for k,v in duplicates.items()
                            if len(v)>1 and len(set(v))>1]
                print("MOTO3 DUPES",len(all_page_rows),len(conflicted),conflicted[:12],flush=True)
                for page_ix,pg in enumerate(sample_reader.pages):
                    frag=mod._read_fragments(pg)
                    for q,part in enumerate(frag):
                        if "Runs=" in part[2]:
                            preceding=[(x[2], bool(mod._NAME.fullmatch(" ".join(x[2].split())))) for x in frag[max(0,q-5):q]]
                            print("MOTO3 RIDER HEADER",page_ix+1,preceding,flush=True)

                print("MOTO3 RACE FRAG COUNT",len(frags),flush=True)
                print("MOTO3 RULES",
                    "name", bool(mod._NAME.fullmatch("David ALMANSA")),
                    "lap", bool(mod._LAP_TIME.fullmatch("1'43.053")),
                    "ms", mod._milliseconds("1'43.053"),
                    "pageparsed",len(mod._parse_page(pg,row["id"],category["id"])),
                    flush=True)
                probe_page=frags
                for pos in (39,45,46,47,48,49,50,51,52,53):
                    fx,fy,ft=probe_page[pos]
                    print("MOTO3 CHECK",pos,
                        "name",bool(mod._NAME.fullmatch(" ".join(ft.split()))),
                        "clock",bool(mod._LAP_TIME.fullmatch(ft)),
                        "number",ft.isdigit(),
                        "numeric",mod._NUM.fullmatch(ft) is not None,flush=True)
                for ix,(fx,fy,ft) in enumerate(frags[45:105],45):
                    print("MOTO3 RACE RAW",ix,fx,fy,repr(ft[:110]),flush=True)
                for ix,(fx,fy,ft) in enumerate(frags[:110]):
                    if ("Runs=" in ft or
                        re.search(r"^\\d{1,2}[':]\\d{2}\\.\\d{3}",ft) or
                        (" " in ft and ft[0].isupper() and len(ft)<45)):
                        print("MOTO3 RACE FRAG",ix,fx,fy,repr(ft[:110]),flush=True)
        parsed=mod.parse_analysis_pdf(pdf_data,session_id=row["id"],category=category["id"])
        computed=th.theoretical_session_lap(parsed,session_id=row["id"],category=category["id"])
        print("ALL-SESSION",category_name,kind,
              "valid",len(parsed),"riders",len(set(x["rider"] for x in parsed)),
              "actual",computed.get("fastest_actual_time"),
              "ideal",computed.get("theoretical_time"),
              "delta_ms",computed.get("gap_to_actual_ms"),
              "max_speeds",len(computed.get("top_speed_by_rider",{})),flush=True)
        if computed.get("available") and computed.get("valid_laps",0)>=5:
            success.append((category_name,kind))
print("ALL-SESSION PASS",success,flush=True)
