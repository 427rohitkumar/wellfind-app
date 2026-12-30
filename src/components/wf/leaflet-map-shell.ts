/**
 * Shared Leaflet WebView HTML boilerplate so map screens reuse one CDN version,
 * viewport setup, base CSS, and OpenStreetMap tile layer configuration.
 */
export const LEAFLET_HEAD_TAGS = `
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
`;

export const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

export function buildLeafletDocument(input: {
  css: string;
  bodyHtml?: string;
  scriptJs: string;
}): string {
  return `<!DOCTYPE html>
<html>
<head>
  ${LEAFLET_HEAD_TAGS}
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #F1F5F9; }
    ${input.css}
  </style>
</head>
<body>
  ${input.bodyHtml ?? '<div id="map"></div>'}
  <script>
    ${input.scriptJs}
  </script>
</body>
</html>`;
}
