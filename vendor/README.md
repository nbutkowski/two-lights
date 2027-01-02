# Vendored libraries

The game downloads nothing at run time, so what it needs from others is kept here, unchanged. `npm run lint` checks each file against `SHA256SUMS`.

| File | Package | Version | File in the package | Licence |
|---|---|---|---|---|
| `peerjs.min.js` | [peerjs](https://www.npmjs.com/package/peerjs) | 1.5.4 | `dist/peerjs.min.js` | MIT |
| `qrcode.js` | [qrcode-generator](https://www.npmjs.com/package/qrcode-generator) | 1.4.4 | `qrcode.js` | MIT |

To update one: `npm pack <package>@<version>` in an empty folder, unpack it, copy the file here, put its `shasum -a 256` in `SHA256SUMS` and its version above, then run the acceptance tests.
