"""Pack the verified builds without modifying either dist directory."""
from hashlib import sha256
from json import loads
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
report = loads((root / 'qa_report/release_checks.json').read_text())
out = root / 'build'
out.mkdir(exist_ok=True)
for name, directory in [('offline', 'dist'), ('crazygames', 'dist-crazygames')]:
    files = {str(p.relative_to(root / directory)): p.read_bytes()
             for p in (root / directory).rglob('*') if p.is_file()}
    assert {key: {'sha256': sha256(data).hexdigest(), 'bytes': len(data)}
            for key, data in files.items()} == report[name], 'Rerun browser checks on this build'
    archive = out / f'023-pixel-car-peel-{name}.zip'
    with ZipFile(archive, 'w', ZIP_DEFLATED) as z:
        for path in sorted(files):
            z.writestr(path, files[path])
    with ZipFile(archive) as z:
        assert z.testzip() is None
        assert {p: z.read(p) for p in z.namelist()} == files
    if name == 'offline':
        # A separate local preview can be opened via file://, where loading
        # sibling module scripts would be blocked by origin isolation.
        html = files['index.html'].decode()
        js, = [p for p in files if p.endswith('.js')]
        css, = [p for p in files if p.endswith('.css')]
        script = files[js].decode()
        assert '</script' not in script.lower()
        html = html.replace(f'<script type="module" crossorigin src="./{js}"></script>',
                            '<script type="module">'+script+'</script>')
        html = html.replace(f'<link rel="stylesheet" crossorigin href="./{css}">',
                            '<style>'+files[css].decode()+'</style>')
        assert './assets/' not in html and script in html
        html += '\n<!--\n' + files['font-licenses.txt'].decode() + '\n-->\n'
        (out / 'Pixel-Car-Peel.html').write_text(html)
