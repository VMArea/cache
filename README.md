<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-dark.png">
  <img src=".github/assets/banner-light.png" alt="VMArea Cache, archived: standard cache steps now work on VMArea runners" width="100%">
</picture>

# VMArea Cache

[![Latest tag](https://img.shields.io/github/v/tag/VMArea/cache?label=version&style=flat-square&labelColor=0B0C0E&color=C6F432)](https://github.com/VMArea/cache/tags)
[![License: MIT](https://img.shields.io/github/license/VMArea/cache?style=flat-square&labelColor=0B0C0E&color=C6F432)](LICENSE)

> [!IMPORTANT]
> This action is archived and gets no more updates. You do not need it: on VMArea runners, `actions/cache` and the caching in `setup-node`, `setup-python` and similar actions already use the VMArea cache.

<p>
  <a href="https://docs.vmarea.com/en/ci-runners/cache/"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/docs-dark.svg"><img src=".github/assets/docs-light.svg" alt="" width="16" height="16" align="absmiddle"></picture>&nbsp;Cache docs</a>&nbsp;&nbsp;
  <a href="https://vmarea.com/en/contact/"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/support-dark.svg"><img src=".github/assets/support-light.svg" alt="" width="16" height="16" align="absmiddle"></picture>&nbsp;Support</a>
</p>

## What to change

Use the original action. The inputs and outputs are the same.

```diff
- - uses: VMArea/cache@v1
+ - uses: actions/cache@v6
    with:
      path: ~/.npm
      key: npm-${{ hashFiles('package-lock.json') }}
```

`VMArea/cache/restore@v1` becomes `actions/cache/restore@v6`, and `VMArea/cache/save@v1` becomes `actions/cache/save@v6`.

Workflows that use `VMArea/cache@v1` keep working, so there is no hurry.

## Origin

This is a fork of [actions/cache](https://github.com/actions/cache) 6.1.0. It is not affiliated with GitHub.

## License

[MIT](LICENSE). Copyright 2018 GitHub, Inc. and contributors. See [NOTICE](NOTICE).
