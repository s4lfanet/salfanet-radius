#!/bin/sh
# Checks a release build of salfanet-api and writes its checksum file.
#
#   verify-release-binary.sh <binary> <git sha> [<output dir>]
#
# Fails (non-zero) unless the binary is a statically linked x86-64 Linux executable of a sane size that
# answers `--version` with the commit it was built from. Writes <name>.sha256 next to the copy it makes in the
# output dir, in the format `sha256sum -c` reads. Used by the release workflow, and by hand on the dev VM.
set -eu

bin=${1:?binary}
sha=${2:?git sha}
out=${3:-.}
name=salfanet-api-x86_64-linux-musl

[ -f "$bin" ] || { echo "no such file: $bin" >&2; exit 1; }

kind=$(file -b "$bin")
echo "file:    $kind"
case "$kind" in
  *"ELF 64-bit"*"x86-64"*) ;;
  *) echo "not an x86-64 ELF executable" >&2; exit 1 ;;
esac
case "$kind" in
  *"statically linked"*|*"static-pie linked"*) ;;
  *) echo "not statically linked" >&2; exit 1 ;;
esac

# `ldd` on a static executable prints "not a dynamic executable" (and exits non-zero); anything else means a library.
linked=$(ldd "$bin" 2>&1 || true)
echo "ldd:     $linked"
case "$linked" in
  *"not a dynamic executable"*|*"statically linked"*) ;;
  *) echo "the binary depends on shared libraries" >&2; exit 1 ;;
esac

size=$(wc -c < "$bin" | tr -d ' ')
echo "size:    $size bytes"
[ "$size" -gt 1000000 ] && [ "$size" -lt 100000000 ] || { echo "size outside 1 MB .. 100 MB" >&2; exit 1; }

version=$("$bin" --version)
echo "version: $version"
short=$(printf %s "$sha" | cut -c1-7)
case "$version" in
  "salfanet-api "*"($sha)"|"salfanet-api "*"($short)") ;;
  *) echo "--version does not name commit $short" >&2; exit 1 ;;
esac

mkdir -p "$out"
cp "$bin" "$out/$name"
chmod 755 "$out/$name"
( cd "$out" && sha256sum "$name" > "$name.sha256" )
echo "sha256:  $(cut -d' ' -f1 "$out/$name.sha256")"
