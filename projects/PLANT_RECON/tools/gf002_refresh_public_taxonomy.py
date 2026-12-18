#!/usr/bin/env python3
"""Refresh public GBIF taxonomy evidence; no approvals, no images, no test records."""
import urllib.request,urllib.parse,urllib.error,json,hashlib,time,datetime,pathlib
NAMES="Abies balsamea|Acer negundo|Acer rubrum|Acer saccharum|Achillea millefolium|Ageratina altissima|Ailanthus altissima|Alliaria petiolata|Amanita muscaria|Amanita phalloides|Andropogon gerardi|Apioperdon pyriforme|Apiosporina morbosa|Aralia nudicaulis|Arisaema triphyllum|Artemisia vulgaris|Asclepias syriaca|Bazzania trilobata|Bouteloua curtipendula|Bromus inermis|Bromus tectorum|Callicladium imponens|Carnegiea gigantea|Cerioporus squamosus|Chamaenerion angustifolium|Chasmanthium latifolium|Cichorium intybus|Cirsium arvense|Cirsium vulgare|Conium maculatum|Conocephalum salebrosum|Dactylis glomerata|Dasyochloa pulchella|Daucus carota|Dibaeis baeomyces|Dryopteris intermedia|Equisetum arvense|Evernia prunastri|Fagus grandifolia|Ferocactus wislizeni|Ficaria verna|Flavoparmelia caperata|Fomitopsis betulina|Fomitopsis mounceae|Fouquieria splendens|Glechoma hederacea|Hylocomiadelphus triquetrus|Hylocomium splendens|Impatiens capensis|Juniperus communis|Juniperus virginiana|Kindbergia oregana|Laetiporus sulphureus|Larrea tridentata|Lobaria pulmonaria|Maianthemum canadense|Maianthemum racemosum|Marchantia polymorpha|Microstegium vimineum|Mitchella repens|Monotropa uniflora|Onoclea sensibilis|Osmunda spectabilis|Osmundastrum cinnamomeum|Parthenocissus quinquefolia|Phragmites australis|Phytolacca americana|Pinus strobus|Plantago lanceolata|Pleurozium schreberi|Podophyllum peltatum|Polystichum acrostichoides|Polystichum munitum|Polytrichum juniperinum|Populus tremuloides|Porella navicularis|Porpidia albocaerulescens|Prunella vulgaris|Pseudotsuga menziesii|Pteridium aquilinum|Ramalina menziesii|Rosa multiflora|Sanguinaria canadensis|Schizachyrium scoparium|Schizophyllum commune|Sorghastrum nutans|Sorghum halepense|Thuja occidentalis|Toxicodendron radicans|Trametes versicolor|Trifolium pratense|Trifolium repens|Tsuga canadensis|Umbilicaria mammulata|Verbascum thapsus|Yucca elata".split("|")
rows=[]
for name in NAMES:
    url="https://api.gbif.org/v1/species/match?"+urllib.parse.urlencode({"name":name,"rank":"SPECIES","strict":"true","verbose":"false"})
    row={"name":name,"url":url}
    try:
        with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"GenesisPlantReconTaxonomyAudit/1.0"}),timeout=12) as res:
            if urllib.parse.urlsplit(res.geturl()).hostname!="api.gbif.org":raise ValueError("redirect outside authority")
            raw=res.read(512001)
            if len(raw)>512000:raise ValueError("response too large")
        j=json.loads(raw)
        row.update({k:j.get(k) for k in ("canonicalName","scientificName","rank","status","matchType","confidence","usageKey","acceptedUsageKey","family","kingdom")})
        row["response_sha256"]=hashlib.sha256(raw).hexdigest()
        row["retrieved_at"]=datetime.datetime.now(datetime.timezone.utc).isoformat()
    except urllib.error.HTTPError as e:
        row["error"]=str(e)
        rows.append(row)
        if e.code==429:break
        continue
    except Exception as e:row["error"]=str(e)
    rows.append(row)
    time.sleep(.2)
pathlib.Path("taxonomy_refresh.json").write_text(json.dumps(rows,indent=2))
print("Records:",len(rows),"retrieved:",sum("response_sha256" in r for r in rows))
