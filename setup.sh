#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
export LC_ALL=C
[[ "$(uname -sm)" == "Darwin arm64" ]] || { echo 'Requires Apple Silicon macOS'; exit 1; }
python="${PYTHON:-/usr/bin/python3}"
"$python" -c 'import sys,platform; assert sys.version_info[:2]==(3,9) and platform.machine()=="arm64", "Use native CPython 3.9"'
command -v zstd >/dev/null || { echo "Install zstd (brew install zstd)"; exit 1; }
[[ -x py/bin/python ]] || "$python" -m venv py
py/bin/python -c 'import sys; assert sys.version_info[:2]==(3,9)'
py/bin/python -m pip install --disable-pip-version-check -r requirements.txt
pkg=habitat-sim-0.3.3-py3.9_macos_acbe6f4922e68145e401e55c30f9dfea460a3f24.conda
if [[ ! -f "$pkg" ]]; then
  curl -fSL --retry 3 "https://conda.anaconda.org/aihabitat/osx-arm64/$pkg" -o "$pkg.part"
  mv "$pkg.part" "$pkg"
fi
echo "81c462e7808e13cd52f86d4bf8889039742d665bb3b4e74f99105d10e1220305  $pkg" | shasum -a 256 -c -
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
unzip -p "$pkg" 'pkg-*.tar.zst' | zstd -dc | tar xf - -C "$tmp"
site=lib/python3.9/site-packages
cp -R "$tmp/$site/"{habitat_sim*,magnum,corrade,_magnum*.so,_corrade*.so} "py/$site/"
clang -dynamiclib -framework OpenGL -Wno-deprecated-declarations offline.c -o offline.dylib
py/bin/python studio.py
py/bin/python fetch_scene.py
./run-native -c 'import habitat_sim, quaternion; print("Habitat Sketch ready")'
