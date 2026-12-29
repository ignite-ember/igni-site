#!/usr/bin/env bash
# Upload a built dist/ to the site's Cloud Storage bucket and invalidate
# the CDN for the given hosts. Used by .github/workflows/deploy-site.yml;
# can be run by hand with gcloud signed in.
#
#   scripts/deploy-site.sh <bucket> <url-map> <host>[,<host>…]
#   DRY_RUN=1 scripts/deploy-site.sh …     # print the commands only
#
# Order matters, so no browser ever gets an index.html pointing at files
# that are not there yet:
#   1. dist/assets/* (hashed names): public, max-age=31536000, immutable.
#      Never deleted: a page cached before this release still finds its
#      files. Old hashes can be pruned later, by hand.
#   2. Other top-level files (favicon, og-image, robots, sitemap):
#      public, max-age=300.
#   2c. The explainer and developer films (dist/videos/*.mp4), when the
#      build has them: public, max-age=86400. Never deleted. A build
#      without them (CI's: they are not in git) uploads none and checks
#      the bucket already holds every film the page plays.
#   3. A copy of index.html at every route (scripts/site-routes.mjs), as
#      object `fleet`, `compare/agentcore`, `docs/<slug>`…, text/html,
#      no-cache: the bucket has no object at those paths otherwise, and a
#      deep link or reload would be a 404.
#   4. index.html itself, no-cache.
#   5. CDN invalidation of /* for each host (async).
set -euo pipefail

BUCKET=${1:?bucket}
URL_MAP=${2:?url map}
HOSTS=${3:?host[,host…]}
DIST=${DIST:-dist}
HERE=$(cd "$(dirname "$0")" && pwd)

run() {
  if [ -n "${DRY_RUN:-}" ]; then printf '+ %s\n' "$*"; else "$@"; fi
}

[ -f "$DIST/index.html" ] || { echo "no $DIST/index.html: build first" >&2; exit 1; }
[ -d "$DIST/assets" ] || { echo "no $DIST/assets" >&2; exit 1; }

echo "== 1. hashed assets → gs://$BUCKET/assets (immutable, nothing deleted)"
run gcloud storage rsync "$DIST/assets" "gs://$BUCKET/assets" --recursive \
  --cache-control='public, max-age=31536000, immutable'

echo "== 2. other static files (short cache)"
for f in "$DIST"/*; do
  [ -f "$f" ] || continue
  [ "$(basename "$f")" = index.html ] && continue
  run gcloud storage cp "$f" "gs://$BUCKET/$(basename "$f")" --cache-control='public, max-age=300'
done

echo "== 2b. published JSON Schemas → gs://$BUCKET/schema (short cache)"
# igni's extension manifests name https://ignite-ember.sh/schema/… in
# "$schema"; step 2 uploads only the top level of dist/.
for f in "$DIST"/schema/*.json; do
  [ -f "$f" ] || continue
  run gcloud storage cp "$f" "gs://$BUCKET/schema/$(basename "$f")" \
    --content-type='application/schema+json' --cache-control='public, max-age=300'
done

echo "== 2c. films → gs://$BUCKET/videos (a day's cache, nothing deleted)"
# The four films (src/pages/site/videoData.ts) are ~9 MB each and not in
# git: scripts/encode-videos.sh makes them into public/videos, and the build
# copies that to dist/videos. A deploy from a machine that has them uploads
# them, skipping any already in the bucket unchanged; their names carry no
# hash, so the cache is a day, and step 5 clears the CDN's copy. CI's
# checkout has none, so there this checks the bucket holds every film the
# page plays and warns of any it lacks; a missing one is a broken player,
# not a broken site, so the deploy goes on.
films=$(grep -o "slug: '[a-z0-9-]*'" "$HERE/../src/pages/site/videoData.ts" | sed "s/slug: '\(.*\)'/\1/")
[ -n "$films" ] || { echo "src/pages/site/videoData.ts lists no films" >&2; exit 1; }
missing=""
if ls "$DIST"/videos/*.mp4 >/dev/null 2>&1; then
  run gcloud storage rsync "$DIST/videos" "gs://$BUCKET/videos" \
    --content-type='video/mp4' --cache-control='public, max-age=86400'
  for f in $films; do
    [ -f "$DIST/videos/$f.mp4" ] || missing="$missing $f"
  done
  where="$DIST/videos"
else
  echo "no films in $DIST/videos: checking the bucket has them"
  for f in $films; do
    if [ -n "${DRY_RUN:-}" ]; then
      printf '+ %s\n' "gcloud storage objects describe gs://$BUCKET/videos/$f.mp4"
    elif ! gcloud storage objects describe "gs://$BUCKET/videos/$f.mp4" --format='value(name)' >/dev/null 2>&1; then
      missing="$missing $f"
    fi
  done
  where="gs://$BUCKET/videos"
fi
if [ -n "$missing" ]; then
  # A GitHub Actions annotation in CI; a plain line anywhere else.
  echo "::warning title=Films missing::$where lacks:$missing. Run scripts/encode-videos.sh, build, and run this script from a machine that has the films."
fi

echo "== 3. index.html at every route"
routes=$(node "$HERE/site-routes.mjs")
[ -n "$routes" ] || { echo "site-routes.mjs listed nothing" >&2; exit 1; }
# Eight at a time: every pinned docs version (each SDK release alone is
# ~120 pages) is a route, and one copy after another took minutes. A failed
# copy fails the deploy (xargs exits non-zero).
echo "$(printf '%s\n' $routes | wc -l | tr -d ' ') routes"
if [ -n "${DRY_RUN:-}" ]; then
  for r in $routes; do
    printf '+ %s\n' "gcloud storage cp $DIST/index.html gs://$BUCKET/$r --content-type='text/html; charset=utf-8' --cache-control='no-cache'"
  done
else
  printf '%s\n' $routes | xargs -P 8 -I{} gcloud storage cp "$DIST/index.html" "gs://$BUCKET/{}" \
    --content-type='text/html; charset=utf-8' --cache-control='no-cache'
fi

echo "== 4. index.html"
run gcloud storage cp "$DIST/index.html" "gs://$BUCKET/index.html" \
  --content-type='text/html; charset=utf-8' --cache-control='no-cache'

echo "== 5. CDN invalidation"
IFS=, read -r -a hosts <<< "$HOSTS"
for h in "${hosts[@]}"; do
  run gcloud compute url-maps invalidate-cdn-cache "$URL_MAP" --global \
    --host="$h" --path='/*' --async
done
echo "done"
