# BriefReady homepage and editor

## Design credit and changes

Upright adapted the supplied [Orbit Cards Hero by floo.design](https://www.21st.sh/@floodesign/components/orbit-cards-hero) for the request, review and preview workflow. The reference provided the portrait link, card art, avatar photos, typography, curved panels and motion design. The images are illustrative. They do not represent customer testimonials or the development team. Include this template and the role of OpenAI Codex in UI adaptation, testing and documentation in the submission disclosure.

The portrait from the reference is bundled as `src/ui/orbit/portrait.webp`. The rest of the images and the Inter and Newsreader subsets came from the supplied component. Their font licence is in `src/ui/orbit/orbit-LICENSE.txt`. Check reuse rights for the template and photos before publishing. The app loads assets from its own origin. No remote image service, external font request or extra AI call is needed.

## Development

Run `npm ci` once on Node 22 or later. Run `npm run dev` to build and serve. The existing esbuild pipeline compiles TSX and combines the component stylesheet with the editor styles. The new files are in `src/components/ui` so reusable display components stay separate from the request and privacy state in `src/ui/app.jsx`. Only callbacks connect the scene to the editor. Client text is never passed into the artwork. The existing TypeScript checks cover the core model, and the browser suite covers the rendered component.

BriefReady uses local CSS and React. This hero needs no Tailwind utilities, shadcn components or additional providers. For a separate project using the template's optional shadcn setup, start in an empty directory and run `npx shadcn@latest init -t vite`. Choose React with TypeScript. Follow the [Vite setup](https://ui.shadcn.com/docs/installation/vite) for Tailwind and the `@` alias pointing to `src`. Put reusable UI in `src/components/ui` so imports like `@/components/ui/orbit-cards-hero` resolve. No scaffolding step is required here.

## Checks

- Run `npm run check` with the backend test dependencies installed. Run `npm run test:browser` and open the diagnostic link it prints. These tests cover the local artwork, reduced motion or pause, both start buttons, the help and privacy dialogs, sample loading, unsaved text protection and the original review and copy workflow.
- The local pass reported 250 application checks, 24 backend tests, 8 browser checks and 145 editor checks. The browser checks also passed with reduced motion. The five fictional Phase 10.7 workflows completed through all four copy actions at widths from 320 to 1280 pixels.
- The FastAPI test fixture exercised consent, masking and recovery from simulated quota failure. This design pass did not contact a live Gemini model or deploy a public site.
