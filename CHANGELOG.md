# Changelog

## 1.0.2

The last release. `glob` in the test tools is now 14.0.6. `dist/` now comes with the license texts of its libraries in `THIRD_PARTY_NOTICES`. No library in `dist/` changed: the open reports for `@actions/glob` and its `minimatch` have no version that works with `@actions/glob`.

## 1.0.1

Security updates in the bundled libraries: `undici` 6.29.2 and `semver` 7.8.6.

## 1.0.0

Fork of actions/cache v6.1.0 for VMArea runners. `@actions/cache` updated to 6.3.0. When `VMAREA_CACHE_URL` is set the step points the toolkit at it; elsewhere it behaves as `actions/cache`. `dist/` is rebuilt from source and checked in CI. When the cache server gives no answer within a few seconds, the step warns and the job continues without a cache.
