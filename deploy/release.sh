#!/usr/bin/env bash
# Point the manifests at the images of a commit, the current one by default.
set -euo pipefail
cd "$(dirname "$0")/.."
commit=$(git rev-parse "${1:-HEAD}")
sed -i "s/newTag: .*/newTag: $commit/" deploy/k8s/base/kustomization.yaml
echo "deploy/k8s/base now runs $commit"
