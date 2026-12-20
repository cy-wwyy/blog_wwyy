# Footprint globe assets

- `earth.jpg` — stylized equirectangular base texture (dark land/sea context only).
- `map-data.json` — static boundary polylines and labels used by the ECharts GL globe:
  - `chinaBorder` and `provinces`: official China national boundary, special boundary lines and provincial boundaries, sourced from Tianditu (国家地理信息公共服务平台) administrative division data (last updated 2026-10; map review number shown by Tianditu: GS(2024)0650号). Processed offline with topology stitching, simplification, rounding and spherical densification; used for map visualization only.
  - `provinceLabels` / `cities`: official provincial centers plus a curated major-city label list.
  - `countries`: world country outlines from Natural Earth (public domain), used as subtle background context outside China.

No API key is used at runtime. The static file is generated offline; any future regeneration requires the Tianditu server key via environment variable `TIANDITU_SERVER_KEY` (never commit keys).
