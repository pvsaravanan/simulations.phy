"""Plug-ins must not import the law library (G2 must be independent of the chosen laws)."""
import ast
from pathlib import Path

PLUGIN_DIR = Path(__file__).resolve().parent.parent / "physgate" / "plugins"


def test_plugins_do_not_import_laws():
    for f in PLUGIN_DIR.glob("*.py"):
        tree = ast.parse(f.read_text())
        for node in ast.walk(tree):
            names = []
            if isinstance(node, ast.Import):
                names = [a.name for a in node.names]
            elif isinstance(node, ast.ImportFrom):
                names = [node.module or ""] + [f"{node.module}.{a.name}" for a in node.names]
            for n in names:
                assert "laws" not in n.split("."), f"{f.name} imports {n}"
                assert "gates" not in n.split("."), f"{f.name} imports {n}"


def test_plugins_receive_scene_without_laws():
    from physgate.examples import EXAMPLES
    s = EXAMPLES[0].scene_model().without_laws()
    assert not hasattr(s, "laws")
