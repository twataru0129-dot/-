#!/usr/bin/env bash
# アプリ用配布物(Capacitorのwebdir)を許可リスト方式で組み立てるスクリプト。
# .github/workflows/pages.yml の本番サイト組み立てロジックを踏襲する。
# THIRD_PARTY_LICENSES.mdは、著作権・素材ライセンス対策第4弾(PR #217)以降、
# Web版のGitHub Pages(.github/workflows/pages.yml)にも同梱されるように
# なったため、ここでも引き続き同梱する。
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WWW="$ROOT/app/www"
rm -rf "$WWW"
mkdir -p "$WWW"
cp "$ROOT/index.html" "$ROOT/manifest.json" "$WWW/"
cp "$ROOT/apple-touch-icon.png.PNG" "$WWW/" 2>/dev/null || true
cp "$ROOT/favicon.ico" "$WWW/" 2>/dev/null || true
cp -r "$ROOT/assets" "$WWW/"
cp -r "$ROOT/css" "$WWW/"
cp -r "$ROOT/js" "$WWW/"
# アプリ配布物にのみ追加: 第三者ライセンス・著作権表示の同梱(MITライセンス等の
# 「著作権表示をソフトウェアの全コピーに含める」要件を満たすため)
cp "$ROOT/THIRD_PARTY_LICENSES.md" "$WWW/"

# 課金対応 第2段階B: ネイティブ配布物(Capacitorのwww)にのみ、実行環境識別
# フラグ(window.__WFQ_APP_DISTRIBUTION__)を注入する。js/entitlement.jsの
# hasExplicitAppDistributionFlag()がこのフラグを読み取り、window.Capacitorの
# 状態によらず常にnative扱いとする(第2段階Aで用意済みのフック)。
# <head>直後(全ての<script src>読み込みより前)にインラインで挿入するため、
# 購入判定JS(js/entitlement.js)が実行される時点では既に確定している。
# コピー後のapp/www/index.htmlのみを書き換え、リポジトリ直下のindex.html
# (GitHub Pages配布のWeb版)には一切追加しない。
sed -i.bak '/<head>/a <script>window.__WFQ_APP_DISTRIBUTION__ = true;</script>' "$WWW/index.html"
rm -f "$WWW/index.html.bak"
echo "www assembled at $WWW"
