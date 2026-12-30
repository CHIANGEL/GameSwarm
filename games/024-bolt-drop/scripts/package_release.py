"""Verify archived beta evidence and package the two verified Vite outputs."""
from hashlib import sha256
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent.parent
QA = ROOT / 'qa_report'


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def verify():
    audit = json.loads((QA / 'open_beta_audit.json').read_text())
    for mode in ('desktop', 'mobile'):
        sample = audit[mode]
        photo = QA / sample['sheet']['file']
        assert photo.stat().st_size <= 400000 and digest(photo) == sample['sheet']['sha256']
        assert 0 <= sample['timeToInteractiveMs'] <= sample['timeToFirstInputMs']
        assert sample['timeToFirstInputMs'] <= sample['timeToFirstDopamineHitMs'] <= 10000
        assert len(sample['audioPeakPerSecond']) == len(sample['eventsPerSecond']) == 16
        assert not sample['pageErrors']
    assert not audit['climax']['pageErrors']
    assert audit['climax']['lastLevel'] == audit['climax']['round']['firstLevel'] + 1
    assert not audit['wave']['pageErrors'] and audit['wave']['lastLevel']==6
    assert [r['status'] for r in audit['wave']['rounds']]==['won','full','won','won','won']
    for mode in ('desktop', 'mobile', 'climax', 'wave'):
        sample = audit[mode]
        video = Path(audit['videoDirectory']) / sample['file']
        if video.exists():
            assert digest(video) == sample['sha256']
    solver = json.loads((QA / 'solver_report.json').read_text())
    assert solver['solved'] == 30 and solver['weakRuns'] == solver['smartRuns'] == 15000
    assert solver['waveReversals'] >= 8 and solver['lv2_10_weak_avg'] <= 0.48
    assert all(level['smartWinRate'] >= (0.85 if level['waveTier']=='peaked' else 0.95) for level in solver['levels'])
    assert solver['deadlocks'] == solver['crashes'] == 0
    assert all(level['frameRatesIdentical'] for level in solver['levels'])
    for directory in ('dist', 'dist-crazygames'):
        assert digest(ROOT / directory / audit['build']) == audit['sha256']
    return audit['sha256']


def bundle(directory, platform):
    out = ROOT / 'test-results' / f'024-bolt-drop-{platform}.zip'
    out.parent.mkdir(exist_ok=True)
    base = ROOT / directory
    files = sorted(path for path in base.rglob('*') if path.is_file())
    assert not any(path.name == 'cover.jpg' or path.suffix in ('.mp4', '.webm') for path in files)
    with ZipFile(out, 'w', compression=ZIP_DEFLATED) as archive:
        for path in files:
            info = ZipInfo(path.relative_to(base).as_posix())
            info.compress_type = ZIP_DEFLATED
            info.external_attr = 0o100644 << 16
            archive.writestr(info, path.read_bytes())
    with ZipFile(out) as archive:
        assert 'index.html' in archive.namelist() and archive.testzip() is None
        for path in files:
            assert archive.read(path.relative_to(base).as_posix()) == path.read_bytes()
    print(directory, 'bytes', sum(p.stat().st_size for p in files), out.name, digest(out))


if __name__ == '__main__':
    print('Build JS', verify())
    bundle('dist', 'offline')
    bundle('dist-crazygames', 'crazygames')
