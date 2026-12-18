#!/bin/sh
# Baut den Windows-Starter (braucht zig ≥ 0.13, z. B. „pip install ziglang“ → python -m ziglang …)
set -e
cd "$(dirname "$0")"
ZIG="${ZIG:-zig}"
$ZIG build-exe launcher.c app.rc -target x86_64-windows-gnu -O ReleaseSmall -fstrip -lc --subsystem windows -lshell32 -ladvapi32 -luser32 -femit-bin="Steuererklärung Luxemburg 2025.exe"
rm -f "Steuererklärung Luxemburg 2025.exe.obj" "Steuererklärung Luxemburg 2025.pdb" *.res 2>/dev/null || true
ls -la "Steuererklärung Luxemburg 2025.exe"
