# Fuzzing Hydro with Bombadil

[Bombadil](https://github.com/antithesishq/bombadil) clicks and types at random
while checking the properties in the `*.spec.ts` files here.

```bash
bun run verify:bombadil                                  # every campaign, 5 minutes each
bun run verify:bombadil bombadil/public.spec.ts --size phone --path /demo --time 1m
bun run verify:bombadil my.spec.ts --path /dashboard --signed-in
```

It needs rootless Podman and Chrome or Chromium. It builds the real app and runs
it on free ports with a new PostgreSQL container, then removes both. Stripe,
Google, analytics and web fonts are stubbed. It never touches the live site.

- `--size phone|desktop`: one size only (390x844 or 1280x800).
- `--path`, `--signed-in`: where to start, and whether to sign up a new account first.
- `--traces DIR`: where traces go. The default is `~/.cache/bombadil/hydro.sh/`.
  Runs without violations leave none. Delete the others when you are done.
- `--serve`, `--web-port`, `--api-port`: only start the local copy.

A new spec starts with `export * from "./shared.ts"` and gets a row in the
`campaigns` list in `scripts/bombadil.ts`.

## After a violation

Start the copy with `--serve`, then replay the trace against it:

```bash
bunx bombadil trace TRACE.bin --screenshots DIR
bunx bombadil browser test --headless --width 390 --height 844 --reproduce TRACE.bin http://localhost:PORT/demo bombadil/public.spec.ts
```

React error #418 (`noUncaughtExceptions`) right after a Reload and a quick Back or
Forward is known: the router then hydrates one address with the HTML of another.
`noHttpErrorCodes` is expected when starting at a page that does not exist.

`bunx bombadil skill show investigating-failures` has the rest.
