# Checkout review

This portfolio follow-up starts from the Database Systems school project at `971118f`. The exact graded submission and contributor details remain unverified.

The first milestone is to tell shoppers what the database actually ordered. A partial order keeps unprocessed lines in the cart. Keep the order and cart links visible so shoppers can check both outcomes. If checkout places no lines, leave the shopper on checkout with a recovery message.

The summary comes first and the submission result sits in a second panel. On a phone the two panels stack in reading order. After submission, focus moves to the result. The primary button has visible focus and subtle press feedback that respects reduced motion.

Rejecting the whole cart would simplify confirmation but would remove the original partial-fulfilment option. This milestone keeps that behaviour and uses the database result to explain it.

## Reproduce locally

- Run `python -B scripts/verify_checkout.py` on Windows with PostgreSQL 18. Set `P04_PG_BIN` if the binaries are elsewhere. The harness loads the school schema and fictional carts into a temporary loopback database.
- Install the locked dependencies with `npm ci` and generate the Prisma client with `npx --no-install prisma generate`. Run `python -B scripts/verify_checkout.py --http` for the Express checkout routes.
- The mixed cart must place two lamps and retain two trays. Only one of two shoppers can receive the last vase. A repeated submission must deduct stock only once.
- Set `P04_PLAYWRIGHT` to an installed Playwright module and run `python -B scripts/verify_checkout.py --browser` to check the UI in Edge. Set `P04_CAPTURE_DIRECTORY` to save captures. Add `--original` to capture the preserved source in the portfolio workspace.

The locked Prisma CLI is 5.22.0 and the client is 5.15.0. Generation reports the version mismatch. The checkout checks passed with the locked versions.

The [original snapshot and its screenshots](../original/README.md) are available beside the app. The [current screenshots](evidence/checkout-summary-1440.png) and [scenario expectations](fixtures/checkout-baseline.sql) are under `docs/`.
