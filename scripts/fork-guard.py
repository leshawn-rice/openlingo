#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Leshawn Rice and the OpenLingo contributors
# SPDX-License-Identifier: MIT
"""Check that the fork's invariants survive changes, especially upstream merges.

Fails (exit 1) when:
- billing/paywall code or configuration reappears;
- the FreeLingo name appears outside upstream attribution;
- Alembic migrations no longer form a single linear head.

Run from the repository root: python3 scripts/fork-guard.py
"""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# Billing must not come back in code, configuration, dependencies, or tests.
BILLING_PATTERN = (
    r"\bimport stripe\b|^stripe==|STRIPE_[A-Z_]+|REVENUECAT|revenuecat|FREEMIUM_[A-Z_]+|freemium"
    r"|subscription_status|require_subscription|PaywallBanner|PremiumResultOffer|PricingSection"
    r"|SubscriptionPlanButtons|/api/billing|assessment_voice_trial"
)
BILLING_PATHS = [
    "backend/app",
    "backend/tests",
    "backend/requirements.txt",
    "backend/constraints.txt",
    "frontend/src",
    "frontend/tests",
    "docker-compose.yml",
    "docker-compose.dev.yml",
    ".env.example",
    ".env.dev",
]

# The upstream name may only appear where it attributes the upstream project.
BRAND_ALLOWED_FILES = {"CHANGELOG.md", "REUSE.toml", "UPSTREAM_SYNC.md", "scripts/fork-guard.py"}
BRAND_ALLOWED_LINE = re.compile(
    r"artcc/freelingo|[Uu]pstream FreeLingo|fork of \[?FreeLingo|Original FreeLingo|forked from FreeLingo"
)


def git_grep(pattern: str, paths: list[str], *, ignore_case: bool = False) -> list[str]:
    args = ["git", "grep", "-nIE"] + (["-i"] if ignore_case else []) + [pattern, "--", *paths]
    result = subprocess.run(args, cwd=ROOT, capture_output=True, text=True, check=False)
    if result.returncode not in (0, 1):
        sys.exit(f"git grep failed: {result.stderr.strip()}")
    return [line for line in result.stdout.splitlines() if line]


def check_billing() -> list[str]:
    paths = [p for p in BILLING_PATHS if (ROOT / p).exists()]
    return [f"billing: {hit}" for hit in git_grep(BILLING_PATTERN, paths)]


def check_brand() -> list[str]:
    problems = []
    for hit in git_grep("freelingo", ["."], ignore_case=True):
        path, _, text = hit.split(":", 2)
        if path in BRAND_ALLOWED_FILES or path.startswith("LICENSES/"):
            continue
        if BRAND_ALLOWED_LINE.search(text):
            continue
        problems.append(f"brand: {hit}")
    return problems


def check_migrations() -> list[str]:
    revisions: dict[str, list[str]] = {}
    pattern_rev = re.compile(r'^revision\s*(?::[^=]*)?=\s*["\']([^"\']+)["\']', re.M)
    pattern_down = re.compile(r"^down_revision\s*(?::[^=]*)?=\s*(.+)$", re.M)
    for file in sorted((ROOT / "backend/alembic/versions").glob("*.py")):
        source = file.read_text(encoding="utf-8")
        rev = pattern_rev.search(source)
        down = pattern_down.search(source)
        if not rev or not down:
            return [f"migrations: cannot parse {file.relative_to(ROOT)}"]
        revisions[rev.group(1)] = re.findall(r'["\']([^"\']+)["\']', down.group(1))
    parents = {parent for downs in revisions.values() for parent in downs}
    heads = sorted(set(revisions) - parents)
    if len(heads) != 1:
        return [
            f"migrations: expected one Alembic head, found {len(heads)}: {', '.join(heads)}. "
            "Re-chain the newer revision's down_revision onto the other head (see UPSTREAM_SYNC.md)."
        ]
    return []


def main() -> int:
    problems = check_billing() + check_brand() + check_migrations()
    for problem in problems:
        print(problem)
    if problems:
        print(f"\nfork-guard: {len(problems)} problem(s). See UPSTREAM_SYNC.md.")
        return 1
    print("fork-guard: OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())
