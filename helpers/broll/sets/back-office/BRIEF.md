# Build brief: photoreal 3D set "back office at golden hour"

Persistent mode. You are building a photoreal 3D set that runs in the browser, the same way Afterlight was built (Three.js on WebGL 2, GLSL shaders, lighting path-traced and baked ahead of time, geometry in code, textures generated, wear added by shader). Study real photos of small medical practice billing offices for scale, materials and light before modeling. Start with one room and give me a local link as soon as I can look around, then keep improving from screenshots.

## The set
A medical practice billing office after hours, late afternoon. It must read as a real photograph, not a render.
- Low sun through window blinds: light shafts with floating dust, warm light against cool shadow.
- Desks with monitors softly glowing (no readable screens), keyboards, a desk phone, mugs, stacks of paper claim forms and manila folders, banker's boxes, a filing cabinet, a corkboard, cables, an office chair pushed back. Clutter and wear (scuffs, uneven paper stacks, dust) make it real.
- Palette worked in as objects, never as flat graphics: walls or cabinets in navy #0D1C37 or its family, one or two orange #FF5A1F accents (a binder, a chair, a mug).
- No readable text, logos or patient information anywhere.
- A slightly wide lens, a little handheld bob when the camera moves, depth of field.

## Render contract (so our renderer can drive it)
`set.html`, self-contained with vendored dependencies (no CDN at render time). It exposes:
- `window.ready`: a promise that resolves when assets and baked lighting are loaded.
- `window.DUR`: seconds of the camera move.
- `window.seek(t)`: returns a promise that resolves once frame t is fully rendered (camera from keyframes at t, deterministic, a pure function of t).
- URL params: `?w=&h=` for size, `?shot=1..4` to jump to a still angle, `?spp=` for path-trace samples if you trace at render time.
Renderer: `SCENES=set.html node ~/Developer/serious-ai-video-edit/helpers/broll/render.js 2560 1440 still 0,1,2,3 still` and `... 1920 1080 30 move.mp4`. Read that render.js before starting. Headless Chrome on this Mac gets hardware WebGL2 through ANGLE Metal.

## Deliverables in this folder
1. Four stills at 2560x1440 from different angles, each leaving a clear, slightly out-of-focus third on the left or right where a person will be composited in for a YouTube thumbnail.
2. A 5 second slow dolly with slight handheld bob at 1920x1080 30 fps (move.mp4).
3. README.md: what the set is, its inputs (camera keyframes, sun angle, accent placement), how to render, licenses of anything vendored.
Look at every render yourself and critique it like a cinematographer against a real photo (scale, roughness, light falloff, noise, CG tells). At least three rounds. Stop when it reads as a photograph at a glance, and say plainly what still gives it away.
