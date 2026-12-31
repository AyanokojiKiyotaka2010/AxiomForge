# Graph performance

2026-12-31T02:09:48.655Z, median of 3. Times in ms, heap in MB (measured / budget).
CPU: 13th Gen Intel(R) Core(TM) i3-1305U. RAM: 8 GB. GPU: ANGLE (Intel, Intel(R) UHD Graphics (0x0000A7A9) Direct3D11 vs_5_0 ps_5_0, D3D11). Browser: 159.0.4402.78.

| Measure | 500 nodes | 2000 nodes | 5000 nodes |
|---|---|---|---|
| render | 153 / 1000 PASS | 503 / 2000 PASS | 940 / 5000 PASS |
| settled | 1253 / 2000 PASS | 3433 / 5000 PASS | 8352 / 15000 PASS |
| frame | 17 / 20 PASS | 18 / 33 PASS | 25 / 50 PASS |
| select | 29 / 50 PASS | 57 / 100 PASS | 105 / 200 PASS |
| minimap | 16 / 50 PASS | 12 / 100 PASS | 27 / 200 PASS |
| block | 0 / 100 PASS | 110 / 100 FAIL | 145 / 200 PASS |
| heap | 11 / 150 PASS | 31 / 300 PASS | 27 / 600 PASS |
