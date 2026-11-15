#!/usr/bin/env python3
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
import zipfile

spec = importlib.util.spec_from_file_location('export_drive_pyq', Path(__file__).with_name('export-drive-pyq.py'))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

class ExportTest(unittest.TestCase):
    def test_mapping_and_missing(self):
        with tempfile.TemporaryDirectory() as t:
            root = Path(t)
            archives = root / 'archives'; archives.mkdir()
            with zipfile.ZipFile(archives / 'test-github-snapshot.zip', 'w') as z:
                z.writestr('nested/figure.png', b'image bytes')
            q = {'id': 'q-1', 'year': 2020, 'shiftOrSet': 'Shift 1', 'subject': 'Physics',
                 'questionText': '![a](/question-assets/test/nested/figure.png)',
                 'options': ['![b](/question-assets/test/missing.png)', 'ok'],
                 'explanation': '![c](https://cdn.example/image.png)'}
            source = root / 'bank.json'; source.write_text(json.dumps({'exam':'Demo', 'questions':[q]}))
            out = root / 'out'; report = module.export(source, archives, out)
            result = json.loads((out / 'Questions/bank.json').read_text())['questions'][0]
            self.assertEqual(result['questionText'], q['questionText'])
            self.assertEqual(len(report['missingLocalReferences']), 1)
            self.assertEqual(report['externalUrlsInQuestionFields'], 1)
            with zipfile.ZipFile(out / result['imageArchive']) as z:
                self.assertEqual(z.read(result['driveImages']['question'][0]), b'image bytes')
            self.assertNotIn('option_1', result['driveImages'])
            with self.assertRaises(ValueError): module.export(source, archives, out)

    def test_local_assets_and_missing(self):
        with tempfile.TemporaryDirectory() as t:
            root = Path(t)
            assets = root / 'assets'; (assets / 'test').mkdir(parents=True)
            (assets / 'test' / 'a.png').write_bytes(b'local')
            bank = {'exam': 'Demo', 'questions': [{'id':'x', 'questionText':'![x](/question-assets/test/a.png)', 'options':[], 'explanation':''}]}
            source = root / 'bank.json'; source.write_text(json.dumps(bank))
            out = root / 'out'
            report = module.export(source, assets, out, assets=True)
            self.assertEqual(report['missingLocalReferences'], [])
            question = json.loads((out / 'Questions/bank.json').read_text())['questions'][0]
            with zipfile.ZipFile(out / question['imageArchive']) as z:
                self.assertEqual(z.read(question['driveImages']['question'][0]), b'local')

if __name__ == '__main__': unittest.main()
