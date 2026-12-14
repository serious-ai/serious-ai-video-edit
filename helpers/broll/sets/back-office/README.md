# Back office at golden hour

Open [set.html](set.html) directly in a WebGL 2 browser. Keep this folder together. All geometry, lighting, shaders and dependencies are local. There is no install step for viewing or rendering. The scene uses floating-point color buffers and targets desktop Chrome with hardware acceleration.

Two billing stations share a navy wall in a 5 × 4.2 m office. The clock, phones, form grids, monitor layouts and file labels contain no letters, numbers, logos or patient information. The two venetian blinds face the low sun.

## Look around

Drag to turn. Scroll or use W/A/S/D to move and Q/E for height. Shift speeds up movement. Press 1 through 4 for the still presets, 0 for the start of the move, or Space to play or stop. Reload after resizing. For example, [shot 3 at 1280 × 720](set.html?w=1280&h=720&shot=3) opens the lower desk view.

## Render

Run these commands in this folder with the supplied helper, recent Node with global WebSocket, Chrome and ffmpeg.

```sh
RENDER="$HOME/Developer/serious-ai-video-edit/helpers/broll/render.js"
SCENES=stills.html node "$RENDER" 2560 1440 still 0,1,2,3 still
SCENES=set.html node "$RENDER" 1920 1080 30 move.mp4
```

The helper sends only a time to each page. **Use stills.html for the four angles.** It runs the same scripts and maps times 0–3 to shots 1–4. The outputs are still_0.jpg through still_3.jpg. Using set.html for both commands instead gives four frames from the continuous move. The movie is 150 frames over five seconds.

| Shot | Intended composition | Space for talent |
| --- | --- | --- |
| 1 | Across the pulled-back chair toward the near station | Left, against the blinds |
| 2 | From the window toward the second station and files | Right, toward the return wall |
| 3 | Low close view of the phone, mug and monitor | Left, beyond the desk |
| 4 | Seated view along both desks at 1.25 m | Left, over the clear floor and window |

These are framing targets. They still need visual checks with the composite.

## Inputs

- The page exposes `window.ready`, `window.DUR` and `await window.seek(seconds)`. The default move is clamped to 0–5 seconds. Camera bob and drifting dust are functions of time. A fixed `?shot=1` through `?shot=4` freezes the pose and dust. Width and height default to the viewport. There is no runtime path tracing, so `?spp=` has no effect.
- In camera.js, each row of `move` and `angles` holds time, eye XYZ, target XYZ, vertical field of view in degrees, focus distance in metres and blur scale. Y points up. The back wall is at Z = −2. The three move keys define a quadratic path. Lens exposure is in the lens uniforms. The entries of `shaftGain.value` control the beam and mote strength for the dolly, then stills 1–4. The two concentrations of dust in materials.js are sampled along the view ray and occluded by the same depth map as the direct sun.
- In room.js, `deskX` sets the desk centres. Look for `mug(d,.451` to move the orange ceramic accent. Its local coordinates are relative to the first desktop. The steel cabinets and painted wall use two navy tones. Surface types and base roughness are defined at the top of room.js.
- The normalized direction toward the sun is proportional to (−1, 0.395, 0.72), about 18° above the horizon. Change it in both camera.js and bake.cpp. Keep `solar` in bake.cpp and `sunshine` in materials.js matched. Rebuild the bake after geometry, material color or sun changes. Lens and camera edits need no bake.

## Lighting and rebuild

```sh
node bake.cjs 512
```

The rebuild needs Node and clang++ with C++17. The script uses the same vendored Three.js code as the page, compiles the CPU baker in a temporary directory and replaces light.js. The number sets the first pass's samples per vertex. Use 64 for a quicker draft.

The baker builds a triangle hierarchy and traces cosine-weighted diffuse paths. Three passes gather skylight, monitor emission and bounced solar light, reusing the previous pass at triangle hits. The 512 setting uses 512, 256 and 128 rays per vertex. It smooths nearby samples and stores square-root encoded RGB irradiance for 506,917 vertices per layout. The same light.js stores two independent bakes. Shot 4 uses the clear aisle layout with both chairs behind the camera and the low cabinet slid along the window wall. Shots 1–3 and the dolly use the original furniture positions. WebGL adds direct sunlight with a 4096² depth map, filtered shadows from the actual slats, procedural wear, approximate window reflections, contact shading, ray-marched haze and drifting dust. The final passes add bloom, depth-based focus blur, a filmic curve and grain.

## Sources and checks

The MIT-licensed Three.js 0.180.0 runtime is bundled in vendor/three.js. See [vendor/three.LICENSE](vendor/three.LICENSE). No external models, images, fonts or textures are included. The room layout and finishes were informed by photos from [Hillside Internal Medicine](https://www.myhimg.com/gallery.php), [Arrowhead Professional Center](https://cdn.commercialsearch.com/images/54831B5B-DFA3-45E1-AF62-FB4F9F7CAC43/Check_in_desk.jpg?width=550) and [Hollywood Internal Medicine](https://s3-media0.fl.yelpcdn.com/bphoto/ns4nOU3hePZrCubgXHsYVw/l.jpg).

Round 3 uses the same camera poses as round 2. It adds woven upholstery, compressed cushions and seams, filters the return wall paint at small sizes, and clears the left third of shot 4. Both 512-sample bakes together took 36.5 seconds. Offline checks covered shader compilation, layout switching, shadow and light data, and camera projection at 2560 and 640 pixels wide. Round 3 still needs a visual check in the renderer.
