import unittest
from pathlib import Path
from reference.climate import calculate, validate_inventory, VERSION

FIXTURE = Path(__file__).resolve().parents[1] / "fixtures/inventory_synthetic.csv"
RAW = FIXTURE.read_bytes()

class InventoryTests(unittest.TestCase):
    def validate(self, data=RAW, mode="synthetic"):
        return validate_inventory(data, mode)

    def test_valid_sample(self):
        r = self.validate()
        self.assertEqual((r["state"],r["valid_rows"],r["errors"]),("READY_FOR_REVIEW",17,0))
        self.assertEqual({v["status"] for v in r["observations"]},{"synthetic"})
        self.assertTrue(all(v["source"] not in {"net","lulucf"} for v in r["observations"] if v["date"][:4] in {"2022","2023"}))
        self.assertEqual(sum(x["rule_id"]=="MISSING_EXPECTED" for x in r["findings"]),4)

    def test_reproducible_hash(self):
        self.assertEqual(self.validate(),self.validate())
        self.assertNotEqual(self.validate()["sha256"],self.validate(RAW+b"\n")["sha256"])

    def test_published_mode_rejects_partial_synthetic(self):
        self.assertEqual(self.validate(mode="published")["state"],"BLOCKED")

    def test_total_mismatch(self):
        r=self.validate(RAW.replace(b"total,150",b"total,151"))
        self.assertIn("TOTAL_RECONCILE",{x["rule_id"] for x in r["findings"]})
        self.assertEqual(r["state"],"BLOCKED")

    def test_net_mismatch(self):
        r=self.validate(RAW.replace(b"net,110",b"net,111"))
        self.assertIn("NET_RECONCILE",{x["rule_id"] for x in r["findings"]})

    def test_duplicates(self):
        r=self.validate(RAW+b"2021-01-01,energy,100\n")
        self.assertIn("DUPLICATE",{x["rule_id"] for x in r["findings"]})
        self.assertEqual(r["state"],"BLOCKED")

    def test_invalid_value(self):
        for invalid in [b"NaN",b"Infinity",b"-100",b"",b"1e6"]:
            with self.subTest(invalid=invalid):
                r=self.validate(RAW.replace(b"energy,100",b"energy,"+invalid))
                self.assertEqual(r["state"],"BLOCKED")

    def test_schema_date_source(self):
        for invalid in [RAW.replace(b"emissions",b"value",1),RAW.replace(b"2021-01-01",b"2021-02-01",1),RAW.replace(b"energy,100",b"unknown,100"),RAW+b"2023-01-01,net,\nmore,columns,here,extra\n"]:
            self.assertEqual(self.validate(invalid)["state"],"BLOCKED")

    def test_unexpected_lulucf(self):
        self.assertEqual(self.validate(RAW+b"2022-01-01,lulucf,-5\n")["state"],"BLOCKED")

    def test_signed_net(self):
        r=self.validate(RAW.replace(b"lulucf,-40",b"lulucf,-160").replace(b"net,110",b"net,-10"))
        self.assertEqual(r["state"],"READY_FOR_REVIEW")

class CalculatorTests(unittest.TestCase):
    def test_peninsular(self):
        r=calculate(2024,"peninsular","1000",VERSION)
        self.assertEqual((r["kg_co2e"],r["t_co2e"]),("740.000","0.740"))
        self.assertTrue(r["provisional"])

    def test_other_grids(self):
        self.assertEqual(calculate(2024,"sabah","1000")["kg_co2e"],"539.000")
        self.assertEqual(calculate(2024,"sarawak","1000")["kg_co2e"],"199.000")

    def test_year_version_no_fallback(self):
        for args in [(2025,"peninsular","1000",VERSION),(2024,"unknown","1000",VERSION),(2024,"peninsular","1000","other")]:
            with self.assertRaises(ValueError): calculate(*args)

    def test_invalid_kwh(self):
        for kwh in ["-1","NaN","Infinity","","1000000001","1e2"]:
            with self.subTest(kwh=kwh), self.assertRaises(ValueError):
                calculate(2024,"peninsular",kwh)

    def test_decimal_no_float(self):
        r=calculate(2024,"peninsular","0.1")
        self.assertEqual(r["kg_co2e_exact"],"0.0740")
        self.assertEqual(r["kg_co2e"],"0.074")

if __name__ == "__main__":
    unittest.main()
