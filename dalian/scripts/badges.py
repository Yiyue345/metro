"""Keep only local geometry and reviewed fills, preserving the source transforms."""
import json
from pathlib import Path
from xml.etree import ElementTree as ET

here = Path(__file__).parent
ET.register_namespace('', 'http://www.w3.org/2000/svg')
for line, record in json.loads((here/'line-sign-research.json').read_text(encoding='utf8'))['lines'].items():
    source = ET.parse(here/'signs'/(line+'.svg')).getroot()
    svg = ET.Element('svg', xmlns='http://www.w3.org/2000/svg', viewBox=record['viewBox'])
    def copy_paths(source, parent):
        for child in source:
            tag = child.tag.split('}')[-1]
            if tag not in ('path','g'):
                continue
            node = ET.SubElement(parent, tag)
            if child.get('transform'):
                node.set('transform',child.get('transform'))
            if tag=='path':
                node.set('d',child.attrib['d'])
                node.set('fill',record['color'] if len(svg.findall('.//path'))==1 else '#fff')
            else:
                copy_paths(child,node)
    copy_paths(source,svg)
    ET.indent(svg)
    (here/'../public/lines'/(line+'.svg')).write_text(ET.tostring(svg,encoding='unicode')+'\n',encoding='utf8',newline='\n')
