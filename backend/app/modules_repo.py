"""Module catalog and knowledge-graph loader backed by shared frontend/public/modules."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from .models import ModuleEntry


class ModuleNotFoundError(KeyError):
    """Raised when a requested module ID does not exist in the catalog."""


class ModulesRepository:
    def __init__(self, modules_dir: Path):
        self.modules_dir = Path(modules_dir).resolve()

    def list_modules(self) -> list[ModuleEntry]:
        catalog_path = self.modules_dir / "catalog.json"
        if not catalog_path.is_file():
            raise FileNotFoundError(f"Module catalog not found: {catalog_path}")
        raw = json.loads(catalog_path.read_text(encoding="utf-8"))
        items = raw.get("modules", raw) if isinstance(raw, dict) else raw
        return [ModuleEntry.model_validate(item) for item in items]

    def get_module(self, module_id: str) -> ModuleEntry:
        normalized = module_id.strip()
        for entry in self.list_modules():
            if entry.id == normalized:
                return entry
        raise ModuleNotFoundError(f"Unknown module id: {module_id}")

    def resolve_asset_path(self, asset_url_path: str) -> Path:
        """Safely map '/modules/<id>/file' to a local file inside modules_dir."""
        prefix = "/modules/"
        rel = asset_url_path[len(prefix):] if asset_url_path.startswith(prefix) else asset_url_path.lstrip("/")
        resolved = (self.modules_dir / rel).resolve()
        if not resolved.is_relative_to(self.modules_dir):
            raise ValueError(f"Asset path escapes modules directory: {asset_url_path}")
        return resolved

    def load_graph(self, module_id: str) -> dict[str, Any]:
        entry = self.get_module(module_id)
        graph_path = self.resolve_asset_path(entry.graph)
        if not graph_path.is_file():
            raise FileNotFoundError(f"Knowledge graph not found for '{module_id}': {graph_path}")
        return json.loads(graph_path.read_text(encoding="utf-8"))
