#!/usr/bin/env bash
# アプリ用配布物(Capacitorのwebdir)を許可リスト方式で組み立てるスクリプト。
# .github/workflows/pages.yml の本番サイト組み立てロジックを踏襲し、
# アプリ配布に必要な第三者ライセンス表記(THIRD_PARTY_LICENSES.md)のみを
# 追加で同梱する(Web版のGitHub Pagesには含めない方針は変更しない)。
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WWW="$ROOT/app/www"
rm -rf "$WWW"
mkdir -p "$WWW"
cp "$ROOT/index.html" "$ROOT/manifest.json" "$WWW/"
cp "$ROOT/apple-touch-icon.png.PNG" "$WWW/" 2>/dev/null || true
cp -r "$ROOT/assets" "$WWW/"
cp -r "$ROOT/css" "$WWW/"
cp -r "$ROOT/js" "$WWW/"
# アプリ配布物にのみ追加: 第三者ライセンス・著作権表示の同梱(MITライセンス等の
# 「著作権表示をソフトウェアの全コピーに含める」要件を満たすため)
cp "$ROOT/THIRD_PARTY_LICENSES.md" "$WWW/"
echo "www assembled at $WWW"
