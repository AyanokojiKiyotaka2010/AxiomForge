# Graph performance

2026-12-30T18:41:56.510Z, median of 3. Times in ms, heap in MB (measured / budget).
CPU: 13th Gen Intel(R) Core(TM) i3-1305U. RAM: 8 GB. GPU: ANGLE (Intel, Intel(R) UHD Graphics (0x0000A7A9) Direct3D11 vs_5_0 ps_5_0, D3D11). Browser: 159.0.4402.78.

| Measure | 500 nodes | 2000 nodes | 5000 nodes |
|---|---|---|---|
| render | 162 / 1000 PASS | 375 / 2000 PASS | 1122 / 5000 PASS |
| settled | 1367 / 2000 PASS | 3832 / 5000 PASS | 9606 / 15000 PASS |
| frame | 17 / 20 PASS | 17 / 33 PASS | 25 / 50 PASS |
| select | 30 / 50 PASS | 44 / 100 PASS | 108 / 200 PASS |
| minimap | 16 / 50 PASS | 13 / 100 PASS | 29 / 200 PASS |
| block | 0 / 100 PASS | 76 / 100 PASS | 193 / 200 PASS |
| heap | 11 / 150 PASS | 37 / 300 PASS | 26 / 600 PASS |
