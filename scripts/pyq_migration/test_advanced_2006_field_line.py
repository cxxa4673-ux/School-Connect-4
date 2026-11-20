import copy
import unittest
from restore_advanced_2006_field_line import ID, OLD_TEXT, NEW_TEXT, OLD_EXPLANATION, NEW_EXPLANATION, OPTIONS, repair


def fixture():
    return {'questions': [{'id': ID, 'testId': 'jee-adv-iit-jee-2006', 'questionType': 'multi_correct',
        'options': OPTIONS.copy(), 'correctOptionIndex': 0, 'correctOptionIndices': [0, 2],
        'questionText': OLD_TEXT, 'explanation': OLD_EXPLANATION}]}


class FieldLineRepairTest(unittest.TestCase):
    def test_repair_and_idempotence(self):
        data = fixture()
        self.assertTrue(repair(data))
        self.assertEqual(data['questions'][0]['questionText'], NEW_TEXT)
        self.assertEqual(data['questions'][0]['explanation'], NEW_EXPLANATION)
        self.assertFalse(repair(data))

    def test_changed_source_fails_closed(self):
        for field, value in [('correctOptionIndices', [0]), ('questionText', 'different question'), ('options', ['other']), ('explanation', 'edited')]:
            data = fixture()
            data['questions'][0][field] = value
            with self.assertRaises(ValueError):
                repair(data)

    def test_duplicate_id_fails_closed(self):
        data = fixture()
        data['questions'].append(copy.deepcopy(data['questions'][0]))
        with self.assertRaises(ValueError):
            repair(data)


if __name__ == '__main__':
    unittest.main()
