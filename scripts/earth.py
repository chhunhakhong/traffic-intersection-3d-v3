"""Export georeferenced signal and pavement layers. Install pyproj for this export."""
import json
import math
from pathlib import Path
from xml.etree import ElementTree as xml
from zipfile import ZIP_DEFLATED, ZipFile

from pyproj import Transformer

convert = Transformer.from_crs('EPSG:32615', 'EPSG:4326', always_xy=True)
angle = math.radians(-2.9668)
c, s = math.cos(angle)*.3048, math.sin(angle)*.3048


def coord(x, y, height=0):
    lon, lat = convert.transform(250126.703 + c*x-s*y, 3323061.583 + s*x+c*y)
    assert -95.7 < lon < -95.4 and 29.9 < lat < 30.2
    return f'{lon:.9f},{lat:.9f},{height*.3048:.3f}'


def add(parent, tag, text=None):
    child = xml.SubElement(parent, tag)
    child.text = text
    return child


def marker(folder, name, style):
    item = add(folder, 'Placemark')
    add(item, 'name', name)
    add(item, 'styleUrl', '#'+style)
    return item


def shape(parent, kind, points):
    item = add(parent, kind)
    if kind != 'LinearRing':
        add(item, 'altitudeMode', 'relativeToGround')
    add(item, 'coordinates', ' '.join(coord(*p) for p in points))


root = xml.Element('kml', xmlns='http://www.opengis.net/kml/2.2')
doc = add(root, 'Document')
add(doc, 'name', 'SH 249 × Spring Cypress Rd')
add(doc, 'description', 'TxDOT CSJ 0720-03-153 · Illustrative plan locations. Toggle one condition at a time. Heights relative to terrain are approximate.')
for name, color in [('existing','ff7984ff'),('proposed','ffbdea2f'),('white','fff8fbff'),('contrast','ff191919')]:
    style = add(doc, 'Style')
    style.set('id',name)
    line = add(style,'LineStyle')
    add(line,'color',color)
    add(line,'width','4')
    fill = add(style,'PolyStyle')
    add(fill,'color',color)
    add(fill,'outline','0')
paint = json.loads(Path('data/paint.json').read_text())
for mode, poles in json.loads(Path('data/signals.json').read_text()).items():
    folder = add(doc, 'Folder')
    add(folder, 'name', mode.title())
    add(folder, 'visibility', '1' if mode=='proposed' else '0')
    for pole in poles:
        pos = pole['xy']
        mark = marker(folder, f"Pole {pole['id']} · sheet {pole['sheet']}",mode)
        geom = add(mark,'MultiGeometry')
        shape(geom, 'Point', [pos])
        shape(geom, 'LineString', [pos,pos+[30]])
        for i,end in enumerate(pole['arms']):
            shape(geom,'LineString',[pos+[19.5+i*.6],end+[20.5+i*.6]])
        for head in pole['heads']:
            x,y = head['xy']
            z = 15.8 if head['arm'] is None else 18.075
            a = math.radians(head['facing'])
            dx,dy = math.sin(a)*1.9,-math.cos(a)*1.9
            shape(geom,'LineString',[(x-dx,y-dy,z),(x+dx,y+dy,z)])
    for color in ['white','contrast']:
        features = [v for k,v in paint.items() if k.startswith(mode+'/') and v['color']==color]
        if not features:
            continue
        group = add(marker(folder,color.title()+' paint',color),'MultiGeometry')
        for feature in features:
            for rings in feature['polygonsFt']:
                poly = add(group,'Polygon')
                for i,ring in enumerate(rings):
                    boundary=add(poly,'innerBoundaryIs' if i else 'outerBoundaryIs')
                    signed=sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(ring,ring[1:]+ring[:1]))
                    if (signed<0)==(i==0):
                        ring=ring[::-1]
                    shape(boundary,'LinearRing',ring+[ring[0]])

target = Path('dist/SH249.kmz')
with ZipFile(target,'w',ZIP_DEFLATED) as archive:
    archive.writestr('doc.kml',xml.tostring(root,encoding='utf-8',xml_declaration=True))
with ZipFile(target) as archive:
    document = xml.fromstring(archive.read('doc.kml'))
    assert len(document.findall('.//{*}Point')) == 10
    assert len(document.findall('.//{*}Polygon')) == sum(len(v['polygonsFt']) for v in paint.values())
    print('KMZ contains both conditions and all pavement polygons')
