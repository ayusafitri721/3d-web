# NextGen 3D — Futuristic Landing

This repository contains a single-page landing prototype for the MRY CODE platform — les coding terjangkau dengan tema 3D "code-themed".

Tech stack (CDN):
- Three.js (WebGL) for 3D panels and mockups
- GSAP + ScrollTrigger for scroll-driven animations and interactivity

How to run locally:
1. From the project folder run a simple static server:

```powershell
python -m http.server 8080
# or: npx http-server -p 8080
```

2. Open `http://localhost:8080` in your browser.

Notes and next steps:
- The 3D elements use lightweight canvas textures to render code-like panels and a blinking cursor; you can replace these with GLTF models or richer shaders later.
- All libraries are loaded via CDN for quick prototyping. For production, integrate with a bundler and optimize assets.
- I can add a sample GLTF editor mockup, signup form, or integrate analytics if you want.
