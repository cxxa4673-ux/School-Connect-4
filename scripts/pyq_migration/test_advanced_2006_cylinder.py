import copy
import unittest

from repair_advanced_2006_cylinder import EXPLANATION, ID, NEW_OPTIONS, OLD_OPTIONS, repair


def fixture():
    return {'questions': [{
        'id': ID,
        'testId': 'jee-adv-iit-jee-2006',
        'questionType': 'single_correct',
        'correctOptionIndex': 1,
        'options': copy.copy(OLD_OPTIONS),
        'questionText': '![fig](/question-assets/jee-advanced-pyq/img_0674761dc230b54b837003bf.png)',
        'explanation': 'Resistance of $1^{old explanation}',
    }]}


class CylinderRepairTest(unittest.TestCase):
    def test_repair_and_idempotence(self):
        data = fixture()
        self.assertTrue(repair(data))
        q = data['questions'][0]
        self.assertEqual(q['options'], NEW_OPTIONS)
        self.assertEqual(q['correctOptionIndex'], 0)
        self.assertEqual(q['explanation'], EXPLANATION)
        self.assertFalse(repair(data))

    def test_refuses_changed_key_or_figure(self):
        for field, value in [('correctOptionIndex', 0), ('questionText', 'different figure')]:
            data = fixture()
            data['questions'][0][field] = value
            with self.assertRaises(ValueError):
                repair(data)

    def test_refuses_missing_or_duplicate_id(self):
        data = fixture()
        data['questions'].append(copy.deepcopy(data['questions'][0]))
        with self.assertRaises(ValueError):
            repair(data)
        with self.assertRaises(ValueError):
            repair({'questions': []})


if __name__ == '__main__':
    unittest.main()
