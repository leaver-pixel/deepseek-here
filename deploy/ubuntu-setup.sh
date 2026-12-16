#!/usr/bin/env bash
# One-time setup for a fresh Ubuntu VM (tested on Ubuntu 24.04).
# Usage: bash deploy/ubuntu-setup.sh
set -euo pipefail

sudo apt-get update
sudo apt-get install -y ca-certificates curl
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER" || true
fi

echo
echo "Docker installed. Log out and back in (so docker group applies), then run:"
echo "  cd $(pwd)"
echo "  docker compose up -d --build"
echo
echo "Check logs with: docker compose logs -f"
