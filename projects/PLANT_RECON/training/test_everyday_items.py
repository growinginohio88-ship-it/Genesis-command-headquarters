#!/usr/bin/env python3
"""Check everyday intake source/license and split rules before embedding."""
from collect_everyday_items import license_for, split_for_author, CATEGORIES
def meta(short,url):
    return {"LicenseShortName":{"value":short},"LicenseUrl":{"value":url}}
def main():
    assert license_for(meta("CC BY 4.0","https://creativecommons.org/licenses/by/4.0/"))[0]=="CC-BY-4.0"
    assert license_for(meta("CC BY 2.0","https://creativecommons.org/licenses/by/2.0/"))[0]=="CC-BY-2.0"
    assert license_for(meta("CC0","https://creativecommons.org/publicdomain/zero/1.0/"))[0]=="CC0-1.0"
    assert license_for(meta("CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0/")) is None
    assert license_for(meta("CC BY 4.0","https://example.com/licenses/by/4.0/")) is None
    assert license_for(meta("All rights reserved","")) is None
    values=[split_for_author("author"+str(i)) for i in range(200)]
    assert set(values)=={"train","val","test"}
    assert split_for_author("same photographer")==split_for_author("same photographer")
    assert "Mobile phones" in CATEGORIES and "Chairs" in CATEGORIES and "Hammers" in CATEGORIES
    print("everyday-item license and split checks passed")
if __name__=="__main__":main()
