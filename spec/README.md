# Production spec provenance

- Retrieved from <https://docs.vatly.com/openapi.yaml> on 2026-12-03.
- Byte-identical to `vatly/vatly-docs/public/openapi.yaml` at upstream commit
  [0fae581275c9ca08deec84c76600298e84292c88](https://github.com/vatly/vatly-docs/commit/0fae581275c9ca08deec84c76600298e84292c88)
  ("Refund lines: document originalOrderLineId, productType and productId").
- OpenAPI 3.1.0, API version 1.0. The upstream `x-generated-at` says 2026-05-28;
  it is not the retrieval date and is not treated as a freshness guarantee.
- SHA-256: `59394944e8d336614eb99d266a7a227c2c40693a773ba554cdcfb9aa9412161c`.

`openapi.yaml` here and at the repository root are verbatim copies. No contract
patches or version downgrades are applied. `pnpm gen` refreshes both and generates
types with optional server-defaulted fields left optional. `pnpm gen:check`
checks their consistency offline. Review upstream changes and update this
provenance record when refreshing the snapshot.

Contract checks cover all 50 REST operations and all 32 inbound delivery names.
They do not claim that authenticated live API behavior has been exercised.
