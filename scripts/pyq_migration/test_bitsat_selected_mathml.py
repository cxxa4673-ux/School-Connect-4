import copy
import json
import unittest
from repair_bitsat_selected_mathml import BANK, CASES, apply


class SelectedMathmlRepairs(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.questions = {q['id']: q for q in json.loads(BANK.read_text())['questions']}

    def test_selected_records_and_keys_are_idempotent(self):
        for qid, case in CASES.items():
            q = copy.deepcopy(self.questions[qid])
            self.assertEqual(q['correctOptionIndex'], case['key'])
            self.assertEqual(q['options'], case['options'])
            self.assertEqual(q['explanation'], case['explanation'])
            self.assertFalse(apply(q, case))

    def test_key_or_stem_changes_are_rejected(self):
        for qid, case in CASES.items():
            with self.subTest(qid=qid):
                q = copy.deepcopy(self.questions[qid])
                q['questionText'] += ' changed'
                with self.assertRaises(ValueError):
                    apply(q, case)
                q = copy.deepcopy(self.questions[qid])
                q['correctOptionIndex'] = (case['key'] + 1) % 4
                with self.assertRaises(ValueError):
                    apply(q, case)

    def test_unresolved_distractors_and_assumption_are_explicit(self):
        self.assertEqual(self.questions['bitsat-2018-082']['options'][0], '43π\u00a0cm\u00a0sec-1')
        self.assertEqual(self.questions['bitsat-2019-014']['options'][1:], ['pa', '22pa', '2pa'])
        self.assertIn('nonzero initial speed', self.questions['bitsat-2019-040']['explanation'])

if __name__ == '__main__':
    unittest.main()
