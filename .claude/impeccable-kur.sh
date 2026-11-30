#!/bin/sh
# Impeccable tasarım motoru (https://github.com/pbakaus/impeccable): oturum başında motor ikilisini hazırlar.
# Motor ~/.impeccable/bin/impeccable'a konur; skill'in başlatıcısı (.claude/skills/impeccable/scripts/impeccable) onu bulur.
# impeccable.style bu ortamdan erişilemediği için ikili npm'deki @impeccable/cli-linux-x64 paketinden alınır.
V=$(cat "$(dirname "$0")/skills/impeccable/scripts/VERSION" 2>/dev/null || echo 0.1.32)
H="$HOME/.impeccable/bin"
[ -x "$H/impeccable" ] && "$H/impeccable" engine-probe 2>/dev/null | grep -q "$V" && exit 0
case "$(uname -s)-$(uname -m)" in Linux-x86_64) P=linux-x64 ;; Linux-aarch64) P=linux-arm64 ;; Darwin-arm64) P=darwin-arm64 ;; Darwin-x86_64) P=darwin-x64 ;; *) exit 0 ;; esac
T=$(mktemp -d) || exit 0
( cd "$T" && npm pack "@impeccable/cli-$P@$V" --silent >/dev/null 2>&1 && tar -xzf ./*.tgz ) || { rm -rf "$T"; exit 0; }
mkdir -p "$H" && cp "$T/package/bin/impeccable" "$H/impeccable" && chmod +x "$H/impeccable"
rm -rf "$T"; exit 0
