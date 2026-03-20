"""
Code Runner — Safe sandboxed execution for Python, JavaScript, C++.
"""
from __future__ import annotations
import subprocess
import sys
import tempfile
import os
import logging

logger = logging.getLogger(__name__)

BLOCKED_PATTERNS_PY = [
    "import os", "import sys", "import subprocess", "import shutil",
    "import socket", "__import__", "open(", "eval(", "exec(", "compile(",
    "os.system", "os.popen", "os.remove", "os.unlink", "os.rmdir",
    "__builtins__", "getattr(", "globals(", "locals()",
    "import signal", "import ctypes", "import importlib",
    "import pathlib", "import io", "import tempfile",
    "import webbrowser", "import http", "import urllib",
    "breakpoint(", "input(",
]

BLOCKED_PATTERNS_JS = [
    "require('child_process')", "require('fs')", "require('net')",
    "process.exit", "process.env",
]


def run_code(code: str, language: str = "python", stdin: str = "", timeout: int = 10) -> dict:
    """
    Execute code safely. Returns {"stdout": ..., "stderr": ..., "exit_code": ...}.
    """
    language = language.lower().strip()
    runners = {
        "python": _run_python,
        "javascript": _run_javascript,
        "js": _run_javascript,
        "cpp": _run_cpp,
        "c++": _run_cpp,
    }
    runner = runners.get(language)
    if not runner:
        return {"stdout": "", "stderr": f"Unsupported language: {language}. Supported: python, javascript, c++", "exit_code": 1}

    try:
        return runner(code, stdin, timeout)
    except Exception as e:
        return {"stdout": "", "stderr": str(e), "exit_code": 1}


def _run_python(code: str, stdin: str, timeout: int) -> dict:
    for blocked in BLOCKED_PATTERNS_PY:
        if blocked in code:
            return {"stdout": "", "stderr": f"⛔ Blocked: '{blocked}' is not allowed.", "exit_code": 1}

    # Also block `from X import` for dangerous modules
    import re as _re
    dangerous_modules = ["os", "sys", "subprocess", "shutil", "socket", "signal",
                         "ctypes", "importlib", "pathlib", "io", "tempfile",
                         "webbrowser", "http", "urllib"]
    for mod in dangerous_modules:
        if _re.search(rf'\bfrom\s+{mod}\b', code):
            return {"stdout": "", "stderr": f"⛔ Blocked: importing from '{mod}' is not allowed.", "exit_code": 1}

    return _exec_file(code, ".py", [sys.executable], stdin, timeout)


def _run_javascript(code: str, stdin: str, timeout: int) -> dict:
    for blocked in BLOCKED_PATTERNS_JS:
        if blocked in code:
            return {"stdout": "", "stderr": f"⛔ Blocked: '{blocked}' is not allowed.", "exit_code": 1}

    return _exec_file(code, ".js", ["node"], stdin, timeout)


def _run_cpp(code: str, stdin: str, timeout: int) -> dict:
    if "system(" in code or "#include <cstdlib>" in code:
        return {"stdout": "", "stderr": "⛔ system() calls are blocked.", "exit_code": 1}

    tmp_path = ""
    out_path = ""
    try:
        with tempfile.NamedTemporaryFile(mode="w", suffix=".cpp", delete=False, dir="/tmp") as f:
            f.write(code)
            tmp_path = f.name
        out_path = tmp_path.replace(".cpp", ".out")

        # Compile
        comp = subprocess.run(
            ["g++", "-o", out_path, tmp_path, "-std=c++17"],
            capture_output=True, text=True, timeout=15,
        )
        if comp.returncode != 0:
            return {"stdout": "", "stderr": comp.stderr[:2000], "exit_code": comp.returncode}

        # Run
        result = subprocess.run(
            [out_path],
            capture_output=True, text=True, timeout=timeout,
            input=stdin if stdin else None,
        )
        return {
            "stdout": result.stdout[:4000],
            "stderr": result.stderr[:2000],
            "exit_code": result.returncode,
        }
    except subprocess.TimeoutExpired:
        return {"stdout": "", "stderr": f"⏱️ Timed out after {timeout}s", "exit_code": 1}
    finally:
        for p in [tmp_path, out_path]:
            if p and os.path.exists(p):
                os.unlink(p)


def _exec_file(code: str, suffix: str, cmd_prefix: list[str], stdin: str, timeout: int) -> dict:
    tmp_path = ""
    try:
        with tempfile.NamedTemporaryFile(mode="w", suffix=suffix, delete=False, dir="/tmp") as f:
            f.write(code)
            tmp_path = f.name

        result = subprocess.run(
            cmd_prefix + [tmp_path],
            capture_output=True, text=True, timeout=timeout,
            input=stdin if stdin else None,
        )
        return {
            "stdout": result.stdout[:4000],
            "stderr": result.stderr[:2000],
            "exit_code": result.returncode,
        }
    except subprocess.TimeoutExpired:
        return {"stdout": "", "stderr": f"⏱️ Timed out after {timeout}s", "exit_code": 1}
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.unlink(tmp_path)
