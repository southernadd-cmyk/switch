#!/usr/bin/env bash
set -euo pipefail
# Only Ubuntu packages are needed; unrelated third-party runner feeds can fail.
sudo apt-get -o Dir::Etc::sourcelist=/etc/apt/sources.list.d/ubuntu.sources -o Dir::Etc::sourceparts=- update
sudo apt-get -o Dir::Etc::sourcelist=/etc/apt/sources.list.d/ubuntu.sources -o Dir::Etc::sourceparts=- install -y imagemagick fonts-dejavu-core
