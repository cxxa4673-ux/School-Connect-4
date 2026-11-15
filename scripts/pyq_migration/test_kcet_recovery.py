import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location('recover', Path(__file__).with_name('restore_kcet_source.py'))
recovery = importlib.util.module_from_spec(spec)
spec.loader.exec_module(recovery)

class RecoveryTests(unittest.TestCase):
    def test_unkeyed_and_multi_answers_are_retained_without_guessing(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory); source=root/'source'; folder=source/'chemistry'/'chapter'; folder.mkdir(parents=True)
            options=[{'identifier':x,'content':x} for x in 'ABCD']
            rows=[{'year':2025,'yearKey':'kcet-2025','content':'<p>Single</p>','options':options,'correct_options':['A']},
                  {'year':2025,'yearKey':'kcet-2025','content':'<p>Missing <img src="https://example.org/a.png"></p>','options':options,'correct_options':[]},
                  {'year':2025,'yearKey':'kcet-2025','content':'<svg><text>kept raw</text></svg>','options':options,'correct_options':['B','D']}]
            (folder/'topic.json').write_text(json.dumps(rows))
            qid=recovery.source_id('Chemistry',rows[0])
            bank={'questions':[{'id':qid,'year':2025}],'tests':[{'id':'kcet-2025-chemistry','questionIds':[qid],'totalMarks':1}]}
            bankfile=root/'bank.json';bankfile.write_text(json.dumps(bank));out=root/'out.json'
            counts=recovery.recover(source,bankfile,out,'abc')
            self.assertEqual(counts,{'matched':1,'recovered':2,'total':3})
            data=json.loads(out.read_text()); questions=data['questions']
            self.assertEqual([q['upstreamSource']['row'] for q in questions],rows)
            self.assertIsNone(questions[1]['correctOptionIndex'])
            self.assertEqual(questions[1]['correctOptionIndices'],[])
            self.assertEqual(questions[1]['externalImages']['question'],['https://example.org/a.png'])
            self.assertEqual(questions[2]['correctOptionIndices'],[1,3])
            self.assertIsNone(questions[2]['correctOptionIndex'])
            self.assertIn('<svg>',questions[2]['upstreamSource']['row']['content'])
            self.assertEqual(len(data['tests'][0]['questionIds']),3)
            with self.assertRaises(ValueError): recovery.recover(source,bankfile,out,'abc')

    def test_rejects_duplicate_upstream_rows(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory); folder=root/'source'/'physics'/'chapter';folder.mkdir(parents=True)
            row={'year':2025,'yearKey':'kcet-2025','content':'same','options':[],'correct_options':[]}
            (folder/'topic.json').write_text(json.dumps([row,row]))
            bank=root/'bank.json';bank.write_text(json.dumps({'questions':[],'tests':[]}))
            with self.assertRaisesRegex(ValueError,'Duplicate upstream'):
                recovery.recover(root/'source',bank,root/'out.json','abc')

if __name__ == '__main__': unittest.main()
