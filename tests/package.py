"""Pack release downloads and verify each archive by reading its CRCs."""
from pathlib import Path
import zipfile

root = Path('.')
sources = [*root.glob('*.md'), *root.glob('*.json'), root/'vite.config.ts',
           root/'index.html', root/'.gitignore', root/'gis/build.py',
           root/'gis/requirements.txt', root/'gis/N05E119.hgt.gz']
for folder in ['public', 'src', 'qa', 'tests']:
    sources.extend(p for p in Path(folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts)
targets = [('Source',sources,root),('Pages',list(Path('dist').rglob('*')),Path('dist'))]
for label,items,base in targets:
    path = Path(f'Taray-Taray-Bomba-{label}.zip')
    with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as archive:
        for p in sorted(items):
            if p.is_file():
                archive.write(p,p.relative_to(base))
    with zipfile.ZipFile(path) as archive:
        assert 'index.html' in archive.namelist() and archive.testzip() is None
        if label=='Pages':
            for name in ['map.json','land.bin','town.osm.gz','cover.png','MAP_SOURCES.md','NOTICES.txt']:
                assert archive.read(name)==Path('public',name).read_bytes()
        print(path,len(archive.namelist()),'files verified',path.stat().st_size,'bytes')
