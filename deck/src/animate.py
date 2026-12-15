"""Add fade transitions + click-by-click fade-in builds (shapes named a<N>_...)."""
import re, sys
from pptx import Presentation
from lxml import etree

NS = "http://schemas.openxmlformats.org/presentationml/2006/main"
src, dst = sys.argv[1], sys.argv[2]
prs = Presentation(src)

def timing_xml(groups):
    nid = [2]
    def n():
        nid[0] += 1
        return nid[0]
    clicks = []
    for g in groups:
        effs = []
        for k, spid in enumerate(g):
            a, b, c = n(), n(), n()
            node = "clickEffect" if k == 0 else "withEffect"
            effs.append(f'''<p:par><p:cTn id="{a}" presetID="10" presetClass="entr" presetSubtype="0" fill="hold" grpId="0" nodeType="{node}"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>
<p:set><p:cBhvr><p:cTn id="{b}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn><p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>
<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="{c}" dur="400"/><p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl></p:cBhvr></p:animEffect>
</p:childTnLst></p:cTn></p:par>''')
        o, i_ = n(), n()
        clicks.append(f'<p:par><p:cTn id="{o}" fill="hold"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst><p:childTnLst><p:par><p:cTn id="{i_}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>{"".join(effs)}</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>')
    return f'''<p:timing xmlns:p="{NS}"><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>
<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>{"".join(clicks)}</p:childTnLst></p:cTn>
<p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>
<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>
</p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>'''

total = 0
for slide in prs.slides:
    sld = slide._element
    groups = {}
    for shp in slide.shapes:
        m = re.match(r"a(\d+)_", shp.name)
        if m:
            groups.setdefault(int(m.group(1)), []).append(shp.shape_id)
    for tag in ("transition", "timing"):
        for el in sld.findall(f"{{{NS}}}{tag}"):
            sld.remove(el)
    trans = etree.fromstring(f'<p:transition xmlns:p="{NS}" spd="med"><p:fade/></p:transition>')
    clr = sld.find(f"{{{NS}}}clrMapOvr")
    (clr if clr is not None else sld.find(f"{{{NS}}}cSld")).addnext(trans)
    if groups:
        tm = etree.fromstring(timing_xml([groups[k] for k in sorted(groups)]))
        trans.addnext(tm)
        total += len(groups)
prs.save(dst)
print("click builds:", total)
