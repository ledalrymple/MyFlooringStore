# Sites Folder Structure

Each hostname gets its own folder under:

- sites/<hostname>/public

Shared assets (images, css, etc.) go here:

- sites/_shared/assets

Note: This checkpoint does NOT enable hostname-based routing yet. Production
continues to serve the existing SPA from rontend/dist.

A future checkpoint will wire hostname-based routing in the backend so that
requests are routed to sites/<hostname>/public based on the Host header.
