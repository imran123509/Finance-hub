#!/usr/bin/env python3
"""Verification script for backtesting engine build."""

import sys
import os
from pathlib import Path


def check_structure():
    """Verify the directory structure."""
    print("Checking directory structure...")

    required_dirs = [
        "src",
        "src/config",
        "src/engine",
        "src/data",
        "src/metrics",
        "src/utils",
        "tests",
    ]

    required_files = {
        "requirements.txt": "Dependencies",
        "README.md": "Documentation",
        "ARCHITECTURE.md": "Architecture docs",
        "QUICKSTART.md": "Quick start guide",
        "Dockerfile": "Docker configuration",
        "pytest.ini": "pytest configuration",
        "pyproject.toml": "Project metadata",
        ".env": "Environment variables",
        ".env.example": "Environment template",
        ".gitignore": "Git ignore rules",
        "start.sh": "Startup script",
        "src/__init__.py": "Source module init",
        "src/main.py": "FastAPI app",
        "src/config/__init__.py": "Config module init",
        "src/config/settings.py": "Pydantic settings",
        "src/engine/__init__.py": "Engine module init",
        "src/engine/backtest_engine.py": "Core backtest engine",
        "src/engine/simulator.py": "Market simulator",
        "src/data/__init__.py": "Data module init",
        "src/data/data_provider.py": "Data provider",
        "src/data/models.py": "Pydantic models",
        "src/metrics/__init__.py": "Metrics module init",
        "src/metrics/performance.py": "Performance metrics",
        "src/metrics/risk_metrics.py": "Risk metrics",
        "src/utils/__init__.py": "Utils module init",
        "src/utils/logger.py": "Logger utility",
        "tests/__init__.py": "Tests module init",
        "tests/test_data_provider.py": "Data provider tests",
        "tests/test_market_simulator.py": "Simulator tests",
        "tests/test_performance_metrics.py": "Performance tests",
        "tests/test_risk_metrics.py": "Risk metrics tests",
        "tests/test_backtest_engine.py": "Engine tests",
        "tests/test_integration.py": "Integration tests",
    }

    print("\nDirectory structure:")
    for dir_path in required_dirs:
        if os.path.isdir(dir_path):
            print(f"  ✓ {dir_path}/")
        else:
            print(f"  ✗ {dir_path}/ (MISSING)")
            return False

    print("\nRequired files:")
    all_present = True
    for file_path, description in required_files.items():
        if os.path.isfile(file_path):
            size = os.path.getsize(file_path)
            print(f"  ✓ {file_path} ({size:,} bytes) - {description}")
        else:
            print(f"  ✗ {file_path} (MISSING) - {description}")
            all_present = False

    return all_present


def check_imports():
    """Verify all imports work."""
    print("\n\nChecking imports...")

    modules_to_test = [
        "src.config.settings",
        "src.data.models",
        "src.data.data_provider",
        "src.engine.simulator",
        "src.engine.backtest_engine",
        "src.metrics.performance",
        "src.metrics.risk_metrics",
        "src.utils.logger",
    ]

    all_ok = True
    for module in modules_to_test:
        try:
            __import__(module)
            print(f"  ✓ {module}")
        except Exception as e:
            print(f"  ✗ {module}: {e}")
            all_ok = False

    return all_ok


def check_sizes():
    """Check file sizes."""
    print("\n\nFile size summary:")

    python_files = []
    for root, dirs, files in os.walk("src"):
        for file in files:
            if file.endswith(".py"):
                path = os.path.join(root, file)
                size = os.path.getsize(path)
                python_files.append((path, size))

    python_files.sort(key=lambda x: x[1], reverse=True)

    total_size = 0
    for path, size in python_files:
        total_size += size
        print(f"  {path}: {size:,} bytes")

    print(f"\nTotal Python code: {total_size:,} bytes ({total_size/1024:.1f} KB)")

    # Check requirements.txt
    with open("requirements.txt") as f:
        packages = [line.strip() for line in f if line.strip() and not line.startswith("#")]
    print(f"\nRequired packages: {len(packages)}")
    for pkg in packages:
        print(f"  - {pkg}")

    return True


def check_documentation():
    """Verify documentation quality."""
    print("\n\nDocumentation check:")

    docs = {
        "README.md": 500,
        "ARCHITECTURE.md": 500,
        "QUICKSTART.md": 300,
    }

    all_ok = True
    for doc, min_words in docs.items():
        if os.path.isfile(doc):
            with open(doc) as f:
                content = f.read()
                words = len(content.split())
                if words >= min_words:
                    print(f"  ✓ {doc} ({words} words)")
                else:
                    print(f"  ⚠ {doc} ({words} words, expected >{min_words})")
        else:
            print(f"  ✗ {doc} (MISSING)")
            all_ok = False

    return all_ok


def main():
    """Run all verifications."""
    print("=" * 60)
    print("BACKTESTING ENGINE - BUILD VERIFICATION")
    print("=" * 60)

    checks = [
        ("Directory Structure", check_structure),
        ("Imports", check_imports),
        ("File Sizes", check_sizes),
        ("Documentation", check_documentation),
    ]

    results = []
    for name, check_func in checks:
        try:
            result = check_func()
            results.append((name, result))
        except Exception as e:
            print(f"\n✗ {name} check failed: {e}")
            results.append((name, False))

    print("\n" + "=" * 60)
    print("VERIFICATION SUMMARY")
    print("=" * 60)

    all_passed = True
    for name, result in results:
        status = "✓ PASS" if result else "✗ FAIL"
        print(f"{status:10} {name}")
        if not result:
            all_passed = False

    print("=" * 60)

    if all_passed:
        print("\n✓ All checks passed! Backtesting engine is ready.")
        print("\nNext steps:")
        print("  1. Install dependencies: pip install -r requirements.txt")
        print("  2. Run tests: pytest tests/")
        print("  3. Start service: python -m uvicorn src.main:app --reload")
        print("  4. Visit: http://localhost:8003/docs")
        return 0
    else:
        print("\n✗ Some checks failed. Please review above.")
        return 1


if __name__ == "__main__":
    sys.exit(main())
