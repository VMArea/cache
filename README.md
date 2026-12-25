# VMArea Cache

Drop-in replacement for `actions/cache`. On VMArea runners it uses the VMArea cache for your organisation, which sits next to the runner. On any other runner it behaves exactly like `actions/cache`, so the same workflow keeps working on GitHub-hosted runners.

This is a fork of [actions/cache](https://github.com/actions/cache) v6.1.0 (MIT, see `LICENSE` and `NOTICE`), with the cache toolkit (`@actions/cache`) updated to 6.3.0. The only code change is `src/vmarea.ts`: when `VMAREA_CACHE_URL` is set (VMArea sets it on its runners), the step points the cache toolkit at that URL for its own process. If the server does not answer within a few seconds, the step warns and the job continues without a cache. Nothing else changes.

## Usage

Replace `actions/cache@v6`, `v5` or `v4` with `VMArea/cache@v1`. Inputs and outputs are the same: `path`, `key`, `restore-keys`, `upload-chunk-size`, `enableCrossOsArchive`, `fail-on-cache-miss`, `lookup-only`, and the `cache-hit` output.

```yaml
- uses: VMArea/cache@v1
  with:
    path: ~/.npm
    key: npm-${{ runner.os }}-${{ hashFiles('**/package-lock.json') }}
    restore-keys: |
      npm-${{ runner.os }}-
```

Separate steps, as in `actions/cache`:

```yaml
- uses: VMArea/cache/restore@v1
  with: { path: dist, key: build-${{ github.sha }} }
- uses: VMArea/cache/save@v1
  with: { path: dist, key: build-${{ github.sha }} }
```

If the cache cannot be reached, the step logs a warning and carries on as a cache miss. It does not fail the job, unless you set `fail-on-cache-miss: true`. For reproducible builds, pin the action by commit SHA.

## Docker layer cache

On VMArea runners BuildKit's `type=gha` backend can use the same cache. Use one `scope` per image. BuildKit needs the job token in its environment (exposed by `crazy-max/ghaction-github-runtime`) and the cache URL, which a step copies from the runner environment.

```yaml
- uses: crazy-max/ghaction-github-runtime@v4
- run: echo "CACHE_URL=$VMAREA_CACHE_URL" >> "$GITHUB_ENV"
- uses: docker/setup-buildx-action@v4
- uses: docker/build-push-action@v7
  with:
    context: .
    cache-from: type=gha,url_v2=${{ env.CACHE_URL }},scope=myimage
    cache-to: type=gha,url_v2=${{ env.CACHE_URL }},scope=myimage,mode=max
```

On other runners the `CACHE_URL` step leaves it empty, so drop `url_v2` there to use GitHub's cache. Docker layers count against the same quota as other cache entries. Not yet verified against a real BuildKit run.

## Where data goes

Entries are stored in the VMArea cache for your organisation, in the runner's region. The job's runtime token is sent to the VMArea cache service for authentication, as `actions/cache` sends it to GitHub. It is verified, never stored and never logged. Each repository sees only its own entries, and pull requests from forks cannot write to the default branch's cache.

## Limits

- 25 GiB per organisation during the beta. When full, the least recently used entries are removed first. Entries not used for 7 days are removed.
- Built-in caching in `setup-node`, `setup-python` and similar actions still uses GitHub's cache.

## Development

```sh
npm ci
npm test                                       # type check and 80 unit tests
npm run lint && npm run format-check
npm run build                                  # writes dist/, which must be committed; CI fails if it differs from the source
scripts/roundtrip.sh http://127.0.0.1:3000     # save and restore against a local cache server
scripts/semantics.sh http://127.0.0.1:3000     # key, restore-keys, scope, read-only and never-fail behaviour against a local cache server
```

The two scripts need a running VMArea cache server; they are not part of CI.

## Licence

MIT. Copyright (c) 2018 GitHub, Inc. and contributors; VMArea changes under the same licence.
