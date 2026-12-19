import unittest
from unittest import mock
import pr_na02_refresh_noninat as m

class FacetPartitionTest(unittest.TestCase):
    def fake(self, tree):
        """tree: {(field, frozenset(scope)): (total, [(key, n)])}"""
        def page(scope, dataset, field):
            return tree[(field, frozenset(scope))]
        return page

    def test_split_when_page_full_and_no_repeats(self):
        full = [(str(i), 1) for i in range(m.PAGE)]
        tree = {
            ("speciesKey", frozenset()): (2500, full),
            ("orderKey", frozenset()): (2500, [("1", 1500), ("2", 1000)]),
            ("speciesKey", frozenset([("orderKey", "1")])): (1500, [("10", 900), ("11", 600)]),
            ("speciesKey", frozenset([("orderKey", "2")])): (1000, [("20", 1000)]),
        }
        with mock.patch.object(m, "_facet_page", self.fake(tree)), mock.patch.object(m.time, "sleep"):
            counts, total = m.facet([])
        self.assertEqual(counts, {"10": 900, "11": 600, "20": 1000})
        self.assertEqual(total, 2500)

    def test_species_in_two_partitions_is_rejected(self):
        full = [(str(i), 1) for i in range(m.PAGE)]
        tree = {
            ("speciesKey", frozenset()): (10, full),
            ("orderKey", frozenset()): (10, [("1", 5), ("2", 5)]),
            ("speciesKey", frozenset([("orderKey", "1")])): (5, [("10", 5)]),
            ("speciesKey", frozenset([("orderKey", "2")])): (5, [("10", 5)]),
        }
        with mock.patch.object(m, "_facet_page", self.fake(tree)), mock.patch.object(m.time, "sleep"):
            with self.assertRaises(ValueError):
                m.facet([])

if __name__ == "__main__":
    unittest.main()