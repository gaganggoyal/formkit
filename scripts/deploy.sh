#!/bin/sh
# Copies the production build in dist/ to the server for photosizekb.com:
#   DEPLOY_HOST=user@photosizekb.com npm run deploy
# DEPLOY_PATH defaults to /var/www/photosizekb.com, the folder that the
# photosizekb-web container serves (deploy/docker-compose.yml).
set -eu
host="${DEPLOY_HOST:?Set DEPLOY_HOST to the SSH login for the server, such as deploy@photosizekb.com}"
path="${DEPLOY_PATH:-/var/www/photosizekb.com}"
if [ ! -f dist/index.html ]; then
  echo 'dist/ has no build. Run npm run build first.' >&2
  exit 1
fi
ssh "$host" "mkdir -p '$path/_astro'"
# Hashed build files are added first and kept, so pages and offline copies
# that are already open can still load the files they reference.
rsync -rlptz --chmod=u=rwX,go=rX dist/_astro/ "$host:$path/_astro/"
# Everything else is replaced at the end of the transfer, and files that are
# no longer in the build are removed.
rsync -rlptz --chmod=u=rwX,go=rX --delay-updates --delete-after \
  --exclude=/_astro/ dist/ "$host:$path/"
echo "Deployed to https://photosizekb.com from $host:$path"
