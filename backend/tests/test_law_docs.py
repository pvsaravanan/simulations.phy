"""Every law in the library has complete plain-language docs."""

import pytest

from physgate.law_docs import DOCS
from physgate.laws import LAWS, library_json


def test_docs_cover_exactly_the_library():
    assert set(DOCS) == set(LAWS)


@pytest.mark.parametrize("law_id", sorted(LAWS))
def test_doc_is_complete(law_id):
    doc = DOCS[law_id]
    assert len(doc["brief"]) > 30
    assert len(doc["explanation"]) >= 2
    assert set(doc["symbols"]) == set(LAWS[law_id].symbols), "every symbol needs a meaning"
    ex = doc["example"]
    assert ex["problem"] and ex["steps"] and ex["answer"]
    assert doc["pitfalls"]


def test_library_json_carries_docs_and_examples():
    rows = {r["id"]: r for r in library_json()}
    assert rows["proj.range_level"]["doc"]["brief"]
    assert any(e["id"] == "projectile-range" for e in rows["proj.range_level"]["examples"])
