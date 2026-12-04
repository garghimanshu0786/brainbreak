#!/bin/sh
# Stamps version.json (open tabs reload when it changes) and builds a zip for static hosts that take uploads.
set -e
cd "$(dirname "$0")/.."
printf '{"v":"%s"}\n' "$(date -u +%Y%m%d%H%M%S)" > version.json
rm -f brainbreak-site.zip
zip -qr brainbreak-site.zip index.html version.json share.png css js fonts
echo "Built $(pwd)/brainbreak-site.zip ($(cat version.json))"
