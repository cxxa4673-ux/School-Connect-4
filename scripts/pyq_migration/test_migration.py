import json
import tempfile
import unittest
import zipfile
from pathlib import Path
from migrate_lib import magic, migrate
from verify_exam import run

PNG = b'\x89PNG\r\n\x1a\n' + b'fixture'

class MigrationTests(unittest.TestCase):
    def test_magic_rejects_html(self):
        with self.assertRaises(ValueError): magic(b'<html>not an image</html>')
    def test_migration_keeps_question_and_detects_missing_drive_evidence(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)/'in'; root.mkdir(); (root/'Images/2025').mkdir(parents=True)
            old='old_Q001_Option1_Img1__old.png'
            with zipfile.ZipFile(root/'Images/2025/paper.zip','w') as z: z.writestr(old,PNG)
            q={'id':'id-1','year':2025,'subject':'Physics','shiftOrSet':'Paper 1','questionText':'q', 'options':['a','b'], 'correctOptionIndex':0,'imageArchive':'Images/2025/paper.zip','driveImages':{'option_1':[old]}}
            src=root/'bank.json'; src.write_text(json.dumps({'questions':[q]}))
            out=Path(d)/'out'; migrate(root,src,out,'KCET')
            bank=json.loads((out/'Questions/bank.json').read_text()); image=bank['questions'][0]['driveImages']['options']['A'][0]
            self.assertIn('_Option-A_Img1__id-1.png',image)
            report=run(src,out,None)
            self.assertTrue(report['checks']['zero_question_loss']['passed'])
            self.assertTrue(report['checks']['bijection']['passed'])
            self.assertFalse(report['checks']['drive_upload_verified']['passed'])
            self.assertFalse(report['passed'])
    def test_refuses_unknown_legacy_mapping(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d); source=root/'in.json'; source.write_text(json.dumps({'questions':[{'id':'a','driveImages':['ambiguous']}]}))
            with self.assertRaises(ValueError): migrate(root,source,root/'out','KCET')

if __name__=='__main__': unittest.main()
