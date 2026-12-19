# dotmatrix-mobius

A Canvas animation of a Möbius strip rendered as a grayscale grid of square dots. A diagonal highlight sweeps from the lower left to the upper right, occasional letters appear within the grid, and faint points fade in and out near the outline.

## Run locally

```sh
npm ci
npm run dev
```

Run `npm run typecheck` to check the TypeScript and `npm run build` to produce the static site in `dist/`.

## Tune the animation

Edit the constants at the top of [src/mobius.ts](src/mobius.ts).

- `DOT_SIZE` controls the square size. The point centers and spacing stay fixed.
- `SWEEP_SECONDS` controls how long the diagonal sweep takes.
- `EDGE_SPARKS` controls the number of fading points around the outline.
- `EDGE_PEAK_OPACITY` controls how visible those points can get.
- `EDGE_REACH` controls how far those points can appear from the outline, in grid steps.
- `EDGE_MIN_Y` and `EDGE_MAX_Y` set the vertical bounds of the edge points in the 1024-unit reference coordinate system.

## License

MIT. Originally based on [ascii-sharks](https://github.com/stackedlol/ascii-sharks). The original copyright notice is in [LICENSE](LICENSE).
