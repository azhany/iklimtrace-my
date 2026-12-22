#!/usr/bin/env python3
"""Stable stdin adapter to the reusable reference validator."""
import json
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from reference.climate import validate_inventory

if __name__ == '__main__':
    print(json.dumps(validate_inventory(sys.stdin.buffer.read(10 * 1024 * 1024 + 1), sys.argv[1])))
