import unittest
import build_na_encyclopedia as b
class T(unittest.TestCase):
    def test_categories_from_kew_words_only(self):
        self.assertEqual(b.categories("shrub or tree","Rosaceae"),["shrub","tree"])
        self.assertEqual(b.categories("subshrub","Rosaceae"),[])
        self.assertEqual(b.categories("climbing shrub","Fabaceae"),["shrub","vine"])
        self.assertEqual(b.categories("hydroperennial","Poaceae"),["aquatic","grass"])
        self.assertEqual(b.categories("","Asteraceae"),[])
    def test_binomial(self):
        self.assertEqual(b.binomial("Abutilon abutiloides (Jacq.) Garcke"),"abutilon abutiloides")
        self.assertIsNone(b.binomial("Rosaceae"))
    def test_summary_uses_only_given_facts(self):
        s=b.summary("Quercus alba","Fagaceae","tree",[("75","NWY"),("72","ONT")],"native")
        self.assertEqual(s,"Quercus alba is a tree in the Fagaceae family. It grows wild in eastern Canada and the northeastern US. It is native there.")
        s=b.summary("X y","Apiaceae","",[("63","HAW")],"introduced")
        self.assertIn("a plant in the Apiaceae family. It grows wild in Hawaii. It is not native",s)
        self.assertIn("an epiphyte" if False else "a plant that grows on other plants",b.summary("A b","Orchidaceae","epiphyte",[("80","CPI")],"native"))
class Forms(unittest.TestCase):
    def test_alternatives_kept(self):
        self.assertEqual(b.form_phrase("annual or biennial"),"plant that lives for one or two years")
        self.assertEqual(b.form_phrase("shrub or tree"),"plant that can grow as a shrub or a tree")
        self.assertEqual(b.form_phrase("tree"),"tree")
        self.assertEqual(b.form_phrase("perennial or weird"),"plant")
if __name__=="__main__": unittest.main()