import { defaults, type Effect, type Values } from "./def";
import { ascii } from "./ascii";
import { pixel } from "./pixel";
import { print } from "./print";
import { geometric } from "./geometric";
import { glass } from "./glass";
import { material } from "./material";
import { light } from "./light";
import { signal } from "./signal";
import { distort } from "./distort";
import { finish } from "./finish";
import { sources } from "./sources";
import { zeron } from "./zeron";
import { dotbloom } from "./dotbloom";
import helleboreUrl from "../assets/samples/hellebore.webp";
import cosmosUrl from "../assets/samples/cosmos.webp";
import pearlUrl from "../assets/samples/pearl.webp";
import waveUrl from "../assets/samples/wave.webp";
import earthUrl from "../assets/samples/earth.webp";
import goghUrl from "../assets/samples/gogh.webp";
import medusaUrl from "../assets/samples/medusa.webp";
import wandererUrl from "../assets/samples/wanderer.webp";
import pillarsUrl from "../assets/samples/pillars.webp";
import deepUrl from "../assets/samples/deep.webp";

export type Category =
  | "Text & Dots"
  | "Pixel"
  | "Dither"
  | "Print"
  | "Geometric"
  | "Glass"
  | "Material"
  | "Light"
  | "Signal"
  | "Distort"
  | "Finish"
  | "Sources";

export const CATEGORIES: Exclude<Category, "Sources">[] = [
  "Text & Dots",
  "Pixel",
  "Dither",
  "Print",
  "Geometric",
  "Glass",
  "Material",
  "Light",
  "Signal",
  "Distort",
  "Finish",
];

export type EffectMeta = {
  id: string;
  name: string;
  category: Category;
  tags: string[];
  desc: string;
  source?: boolean;
  handles?: boolean;
  suggested?: boolean;
};

export const effects: Record<string, Effect> = {
  ...ascii,
  ...pixel,
  ...print,
  ...geometric,
  ...glass,
  ...material,
  ...light,
  ...signal,
  ...distort,
  ...finish,
  ...sources,
  ...zeron,
  ...dotbloom,
};

const M = (
  id: string,
  name: string,
  category: Category,
  tags: string,
  desc: string,
  extra: Partial<Pick<EffectMeta, "source" | "handles" | "suggested">> = {},
): EffectMeta => ({
  id,
  name,
  category,
  tags: tags.split(",").map((s) => s.trim()).filter(Boolean),
  desc,
  ...extra,
});

export const META_LIST: EffectMeta[] = [
  // Text & Dots
  M("ascii", "Characters", "Text & Dots", "ascii,text,glyph,terminal,mono,type", "Maps tone and edges onto a character ramp.", { suggested: true }),
  M("z_ascii", "Glyph Tint", "Text & Dots", "ascii,zeron,wallpaper,bitmap,5x7,alternate,subtle", "Alternate 5x7 bitmap glyphs tinted in the image's own vivid colours over paper.", { suggested: true }),
  M("typeset", "Typeset", "Text & Dots", "ascii,text,words,message,typography", "Repeats your own words shaped by image tone."),
  M("rain", "Signal Rain", "Text & Dots", "ascii,matrix,animated,terminal,code", "Falling glyph columns that reveal the picture."),
  M("keycaps", "Keycaps", "Text & Dots", "ascii,keyboard,3d,grid,retro", "Turns every cell into a lit sculpted keycap."),
  M("shapes", "Dots & Shapes", "Text & Dots", "dots,cross,diamond,triangle,ring,star,mixed,halftone", "Circles, crosses, diamonds, rings, stars or mixed glyphs.", { suggested: true }),
  M("braille", "Braille", "Text & Dots", "ascii,dots,unicode,terminal,dither", "Crisp 2×4 Braille dot matrix with Bayer screening."),
  M("tracking", "Tracking", "Text & Dots", "hud,cv,markers,crosshair,data,overlay", "Finds bright spots or detail and marks them with links."),

  // Pixel
  M("pixel", "Pixel Art", "Pixel", "retro,8bit,quantize,game,sprite", "Low-res grid with optional colour quantization and outline.", { suggested: true }),
  M("mosaic", "Mosaic", "Pixel", "tiles,grout,grid,ceramic", "Rounded ceramic tiles with recessed grout."),
  M("lego", "Bricks", "Pixel", "lego,toy,studs,plastic,block", "Interlocking toy bricks with shaded studs.", { suggested: true }),
  M("voxel", "Voxel Cubes", "Pixel", "3d,cube,isometric,block", "Extruded 3D cubes lit by image brightness."),
  M("extrude", "Extrude", "Pixel", "3d,blocks,depth,relief", "Perspective column relief popping from the frame."),
  M("hexmosaic", "Hex Mosaic", "Pixel", "hexagon,honeycomb,tiles,grid", "Tight honeycomb mosaic cells."),
  M("led", "LED Matrix", "Pixel", "display,sign,rgb,dots,grid,screen", "Glowing sub-pixel LED signboard diodes."),
  M("stitch", "Cross Stitch", "Pixel", "embroidery,fabric,craft,thread,x", "Woven cross-stitch threadwork on linen."),
  M("beads", "Fuse Beads", "Pixel", "perler,craft,beads,dots,toy", "Hollow meltable bead pegboard."),
  M("lcd", "LCD Pixels", "Pixel", "screen,subpixel,rgb,retro,display", "Close-up RGB stripe LCD display texture."),
  M("quadtree", "Quadtree", "Pixel", "adaptive,blocks,detail,compression,mosaic", "Recursively splits busy areas into finer blocks."),
  M("halfblock", "Half Blocks", "Pixel", "unicode,ansi,terminal,block,retro", "Two vertical tones per cell like a classic terminal."),

  // Dither
  M("dither", "Dither", "Dither", "zeron,wallpaper,bayer,8x8,rgb,hue,subtle,background", "Gamut-safe 8x8 Bayer dither that preserves your photo's natural hues.", { suggested: true }),
  M("dotbloom", "Dot Bloom", "Dither", "bayer,4x4,1-bit,mono,dots,pixel,banner,minimal,flowers", "One colour of Bayer dots on an empty ground, with background noise cleaned away.", { suggested: true }),

  // Print
  M("halftone", "Halftone", "Print", "zeron,wallpaper,rounded,dots,ink,background,print", "Rounded-square halftone dots split cleanly between ink and paper.", { suggested: true }),
  M("cmyk", "CMYK Drops", "Print", "print,halftone,offset,ink,dots,color", "Separated cyan, magenta, yellow and black rosette screens."),
  M("riso", "Risograph", "Print", "print,grain,duotone,ink,misregister,zine", "Offset two- or three-ink risograph print with grain.", { suggested: true }),
  M("comic", "Comic", "Print", "ink,cel,poster,outline,pop", "Bold ink contours with flat stepped colour."),
  M("sketch", "Sketch", "Print", "pencil,drawing,charcoal,lines,edge", "Pencil-on-paper contour drawing."),
  M("crosshatch", "Crosshatch", "Print", "pen,ink,etching,drawing,lines", "Layered diagonal pen hatching by darkness."),
  M("engraving", "Engraving", "Print", "banknote,etching,lines,print,wave", "Curved banknote-style copperplate lines."),
  M("stipple", "Stipple", "Print", "dots,ink,point,grain,illustration", "Variable-density stippled ink illustration."),
  M("mezzotint", "Mezzotint", "Print", "grain,etching,print,dots,strokes,worms", "Rich velvety mezzotint grain etching."),
  M("pointillize", "Pointillize", "Print", "painting,dots,dab,impressionism", "Painterly colour dabs over warm canvas."),
  M("warhol", "Pop Panels", "Print", "pop art,grid,screenprint,poster,warhol", "Multi-panel high-contrast pop screenprint."),
  M("cyanotype", "Cyanotype", "Print", "blueprint,sunprint,blue,photo,paper", "Prussian blue sun-print with brushed edges."),
  M("blueprint", "Blueprint", "Print", "cad,technical,grid,engineering,lines", "White technical linework over drafting grid."),
  M("woodblock", "Woodblock", "Print", "ukiyo,print,carved,ink,grain", "Carved woodblock colour plates with key lines."),
  M("posterize", "Posterize", "Print", "flat,bands,steps,graphic,silkscreen", "Smooth stepped flat-tone colour bands."),
  M("crumple", "Crumpled Print", "Print", "paper,fold,crease,texture,wrinkle", "Folds and creases the image into handled paper."),
  M("photocopy", "Photocopy", "Print", "xerox,zine,toner,punk,high contrast", "Harsh toner contrast with drum streaks and dust."),

  // Geometric
  M("lines", "Lines", "Geometric", "stripes,wave,engraving,horizontal,diagonal", "Modulated parallel or wavy scan lines.", { suggested: true }),
  M("rings", "Rings & Spiral", "Geometric", "spiral,radial,concentric,rays,vinyl", "Concentric rings, spiral grooves or radial rays.", { handles: true }),
  M("ridges", "Ridges", "Geometric", "joy division,waveform,topo,lines,elevation", "Stacked elevation waveform lines over dark ground.", { suggested: true }),
  M("lowpoly", "Low Poly", "Geometric", "triangles,voronoi,mesh,facet,geometric", "Faceted triangular low-poly geometry."),
  M("droste", "Droste", "Geometric", "spiral,zoom,recursion,infinite,tunnel", "Recursive logarithmic zoom spiral.", { handles: true }),
  M("truchet", "Truchet", "Geometric", "tiles,arcs,maze,pattern,geometric", "Interlocking curved tile pattern weighted by tone."),
  M("flow", "Flow Field", "Geometric", "strokes,vector,stream,lines,wind", "Short strokes aligned to local image contours."),
  M("lattice", "Lattice", "Geometric", "diamond,grid,weave,cross,mesh", "Architectural criss-cross diagonal grid."),
  M("topo", "Contours", "Geometric", "topographic,map,lines,elevation,rings", "Topographic elevation contour bands."),
  M("schematic", "Schematic", "Geometric", "diagram,grid,boxes,technical,lines", "Structured drafting boxes and callout ticks."),
  M("neongrid", "Wire Grid", "Geometric", "retro,synth,grid,horizon,3d,mesh", "Luminous perspective wire grid driven by brightness."),

  // Glass
  M("glass", "Glass", "Glass", "frosted,fluted,reeded,hammered,diamond,hexagon,ripple,ice,chevron,bubbles,jello,lens", "14 architectural glass refraction patterns.", { suggested: true }),
  M("tinted", "Tinted Glass", "Glass", "color,refraction,pane,blur,frost", "Coloured translucent pane with frost and rim tint."),
  M("shatter", "Shatter", "Glass", "cracked,broken,voronoi,shards,glass", "Fractured glass shards with displaced reflections.", { handles: true }),
  M("stained", "Stained Glass", "Glass", "leaded,cathedral,voronoi,mosaic,color", "Leaded cathedral window cells with luminous tint."),
  M("vitrine", "Vitrine", "Glass", "bevel,frame,museum,display,glass", "Thick bevelled showcase glass frame."),
  M("orb", "Glass Orb", "Glass", "sphere,bubble,lens,crystal,refract", "Spherical refractive crystal lens with rim sheen.", { handles: true }),

  // Material
  M("oil", "Oil Paint", "Material", "kuwahara,brush,painting,impasto,art", "Directional painterly strokes preserving bold edges."),
  M("watercolor", "Watercolor", "Material", "wash,paper,pigment,bleed,painting", "Soft pigment washes with wet-edge pooling."),
  M("chrome", "Chrome", "Material", "liquid,metal,mercury,specular,reflective", "Liquid mercury chrome contours and specular sheen."),
  M("molten", "Molten", "Material", "lava,metal,relief,fluid,gloss", "Glossy heated surface relief."),
  M("thinfilm", "Thin Film", "Material", "iridescent,soap,rainbow,interference,oil slick", "Soap-bubble interference colour sheen."),
  M("marble", "Marble", "Material", "stone,vein,swirl,mineral,texture", "Domain-warped stone veining fused with tone."),
  M("crystallize", "Crystallize", "Material", "voronoi,facets,gem,mosaic,shards", "Hard polygonal mineral crystal cells."),
  M("emboss", "Emboss", "Material", "bas relief,stone,stamp,metal,normal", "Raised tactile relief lighting from luminance slope."),
  M("wavesurf", "Wave Surface", "Material", "fluid,metal,specular,ripple,chrome", "Lit undulating liquid surface."),
  M("knit", "Knit", "Material", "sweater,yarn,fabric,wool,textile", "Interlocking knitted yarn loops."),
  M("halftonemetal", "Brushed Metal", "Material", "aluminum,anisotropic,etch,sheen,steel", "Anisotropic metallic plate etching."),

  // Light
  M("gradientmap", "Gradient Map", "Light", "color,ramp,palette,grade,tint", "Remaps shadows to highlights across any palette."),
  M("duotone", "Duotone", "Light", "two tone,spotify,poster,grade,color", "Clean two-ink shadow and highlight wash."),
  M("solarize", "Solarize", "Light", "sabattier,darkroom,invert,metallic,photo", "Darkroom tone reversal above a turning point."),
  M("aberration", "Aberration", "Light", "chromatic,lens,fringe,rgb,spectral", "Continuous spectral radial lens dispersion.", { handles: true }),
  M("prism", "Prism", "Light", "rainbow,refract,facet,light,glass", "Directional triangular prism spectral split."),
  M("anaglyph", "Anaglyph 3D", "Light", "red cyan,stereo,3d,retro,offset", "Offset red/cyan stereoscopic channel split."),
  M("edgeglow", "Edge Glow", "Light", "outline,neon,sobel,trace,dark", "Traces sharp image contours with luminous ink."),
  M("kaleidoscope", "Kaleidoscope", "Light", "mirror,radial,mandala,symmetry,prism", "Multi-slice radial mirror symmetry.", { handles: true }),
  M("disco", "Disco", "Light", "mirror ball,glitter,sparkle,tiles,flare", "Faceted mirror tiles with drifting glint flares."),
  M("dreamdust", "Dream Dust", "Light", "sparkle,glint,soft,glow,star", "Soft dreamy haze with twinkling highlights."),
  M("lightwind", "Light Wind", "Light", "streak,motion,glow,horizontal,drift", "Directional bright light trails pulled from highlights."),
  M("warpbloom", "Warp Bloom", "Light", "zoom,glow,streak,radial,halo", "Zoom-streaked luminous highlight bloom.", { handles: true }),
  M("petrol", "Petrol Sheen", "Light", "oil,iridescent,rainbow,dark,metallic", "Oily dark iridescence across shadows and folds."),
  M("heattint", "Heat Tint", "Light", "temper,metal,steel,gradient,color", "Heat-blued steel tint mapped to brightness."),
  M("godrays", "Light Rays", "Light", "sun,volumetric,shafts,beam,radial", "Volumetric rays streaming from bright areas.", { handles: true }),
  M("lightleak", "Light Leak", "Light", "film,analog,warm,flare,vintage", "Organic edge-bleeding analog film light leaks."),
  M("foil", "Holo Foil", "Light", "holographic,card,rainbow,sticker,shine", "Prismatic holographic foil shimmer."),

  // Signal
  M("crt", "CRT Screen", "Signal", "phosphor,tv,retro,scanline,rgb,monitor", "Aperture grille phosphor dots, scanlines and bloom.", { suggested: true }),
  M("crtcurve", "CRT Curve", "Signal", "barrel,monitor,vignette,retro,tv", "Curved glass tube distortion with dark bezel."),
  M("scanlines", "Scanlines", "Signal", "zeron,wallpaper,soft,scanlines,background,bands", "Soft ink-split horizontal bands that keep midtones rich and luminous."),
  M("decode", "Decode Reveal", "Signal", "zeron,ascii,transition,glitch,reveal,squircle,5x7", "Superellipse glyph-decode dissolve with animated 5x7 bitmap scramble.", { handles: true }),
  M("scanimate", "Scanimate", "Signal", "analog,video,synth,wave,oscilloscope", "Analog video-synth horizontal wave displacement."),
  M("pixelsort", "Pixel Sort", "Signal", "glitch,streak,melt,data,art", "Sorts bright or dark pixel spans into liquid streaks.", { suggested: true }),
  M("glitch", "Glitch", "Signal", "corrupt,slice,rgb,block,error,digital", "Torn horizontal slices, channel shift and noise."),
  M("datamosh", "Datamosh", "Signal", "codec,block,macroblock,smear,glitch", "Simulated macroblock drag and compression smear."),
  M("lofi", "Lo-Fi", "Signal", "jpeg,compressed,retro,soft,warm", "Low-bitrate vintage digital texture and bleed."),
  M("rgbsplit", "RGB Split", "Signal", "chromatic,channel,offset,glitch,anaglyph", "Clean horizontal or angled R/G/B separation."),
  M("vhs", "VHS Tape", "Signal", "analog,tracking,retro,video,noise,tape", "Soft chroma bleed, tracking wobble and tape noise."),
  M("thermal", "Thermal", "Signal", "infrared,heat,camera,palette,vision", "Infrared thermal imaging false-colour ramp."),
  M("night", "Night Vision", "Signal", "green,grain,scope,tactical,vignette", "Phosphor night-scope grain and falloff."),
  M("beacon", "Beacon", "Signal", "radar,sweep,pulse,sonar,mono", "Sweeping radial radar ping across the frame.", { handles: true }),

  // Distort
  M("pinch", "Pinch / Bulge", "Distort", "warp,lens,fish eye,center", "Pulls or pushes pixels radially around a point.", { handles: true }),
  M("spherize", "Spherize", "Distort", "globe,lens,fisheye,round,warp", "Wraps the image over a spherical lens.", { handles: true }),
  M("twirl", "Twirl", "Distort", "swirl,vortex,spiral,warp", "Spins pixels smoothly into a vortex.", { handles: true }),
  M("zigzag", "ZigZag", "Distort", "ripple,wave,concentric,warp", "Concentric angular pond ripple warp.", { handles: true }),
  M("ripple", "Ripple", "Distort", "water,wave,sine,warp,distort", "Smooth travelling directional sine waves."),
  M("polar", "Polar", "Distort", "tiny planet,circle,coordinates,wrap", "Maps rectangular image to polar coordinates."),
  M("shear", "Shear", "Distort", "slant,wave,skew,warp", "Bends and slants rows along a curve."),
  M("smudge", "Smudge", "Distort", "stretch,melt,drip,vertical,slit", "Vertical or directional slit-scan smear."),
  M("slices", "Slices", "Distort", "strips,cut,offset,editorial,collage", "Alternating stepped photo strips."),
  M("liquify", "Liquify", "Distort", "fluid,melt,warp,noise,organic", "Organic domain-warped liquid flow."),
  M("mirror", "Mirror", "Distort", "symmetry,fold,flip,quad,reflect", "Horizontal, vertical or four-way mirror fold."),
  M("motionblur", "Motion Blur", "Distort", "streak,speed,direction,pan,blur", "Directional camera pan blur."),
  M("tiltshift", "Tilt-Shift", "Distort", "miniature,focus,dof,blur,lens", "Selective miniature focus band.", { handles: true }),
  M("blur", "Soft Blur", "Distort", "gaussian,bokeh,defocus,smooth", "Clean silky disk blur."),
  M("radialblur", "Radial Blur", "Distort", "zoom,spin,speed,focus,blur", "Zoom or rotational speed blur around a focal point.", { handles: true }),

  // Finish
  M("adjust", "Adjust", "Finish", "exposure,contrast,saturation,hue,temperature,shadows,highlights", "Core colour, tone and white-balance controls."),
  M("levels", "Levels", "Finish", "black,white,gamma,contrast,exposure", "Remap input and output tonal endpoints."),
  M("curves", "Curves", "Finish", "tone,rgb,color,contrast,spline", "Smooth monotone spline curves for RGB and channels."),
  M("overlay", "Colour Wash", "Finish", "gradient,tint,solid,fill,blend", "Solid, linear or radial colour wash overlay."),
  M("vignette", "Vignette", "Finish", "dark,edge,lens,frame,corners", "Soft rounded optical edge falloff.", { handles: true }),
  M("bloom", "Bloom", "Finish", "glow,halation,soft,light,film", "Multi-radius highlight halation and glow."),
  M("grain", "Film Grain", "Finish", "analog,noise,texture,35mm,mono", "Organic midtone-weighted film grain."),
  M("noise", "Digital Noise", "Finish", "static,pixel,snow,texture", "Crisp pixel-grid luminance or chroma noise."),
  M("sharpen", "Sharpen", "Finish", "clarity,detail,crisp,edge,unsharp", "Unsharp mask and local contrast clarity."),
  M("denoise", "Denoise", "Finish", "bilateral,smooth,clean,edge,soft", "Edge-preserving bilateral smoothing."),
  M("diffuse", "Diffuse", "Finish", "scatter,frost,sand,grain", "Stochastic micro-scatter softener."),
  M("threshold", "Threshold", "Finish", "black white,1bit,stamp,stencil,contrast", "Crisp two-tone graphic stencil."),
  M("fragment", "Fragment", "Finish", "ghost,echo,double exposure,offset", "Multi-copy radial echo exposure."),
  M("dust", "Dust & Scratches", "Finish", "film,vintage,analog,damage,hair", "Authentic archival film dust, hairs and scratches."),
  M("text", "Text Overlay", "Finish", "type,caption,poster,title,label", "Positioned typographic overlay with optional badge.", { handles: true }),
  M("frame", "Frame", "Finish", "border,polaroid,margin,mat,round", "Gallery mat, Polaroid margin or rounded cutout."),

  // Sources (procedural generators)
  M("mesh", "Mesh Gradient", "Sources", "shader,gradient,background,abstract,blend", "Organic multi-point interpolated colour field.", { source: true }),
  M("clouds", "Clouds", "Sources", "fbm,noise,marble,smoke,abstract", "Swirling domain-warped fBM cloud field.", { source: true }),
  M("sphere", "Planet Sphere", "Sources", "3d,globe,planet,orb,lit", "Lit 3D sphere with smooth, planet or ridged surface.", { source: true }),
  M("donut", "Raymarched 3D", "Sources", "3d,torus,donut,cube,knot,ascii", "Spinning raymarched donut, cube, knot or capsules.", { source: true }),
  M("blobs", "Metaballs", "Sources", "liquid,organic,lava,blobs,3d", "Merging glossy organic metaballs.", { source: true }),
  M("dunes", "Dunes", "Sources", "landscape,hills,sun,layers,horizon", "Layered procedural desert ridges with sun.", { source: true }),
  M("tunnel", "Tunnel", "Sources", "warp,infinite,rings,hex,perspective", "Infinite twisting geometric tunnel.", { source: true }),
  M("ripples", "Wave Interference", "Sources", "water,rings,physics,pattern,mono", "Multi-source circular wave interference.", { source: true }),
  M("cells", "Voronoi Cells", "Sources", "cellular,stained,veins,abstract", "Shaded, flat or veined cellular patterns.", { source: true }),
  M("gradient", "Gradient", "Sources", "linear,radial,conic,bars,ramp", "Clean linear, radial, conic or bar ramp.", { source: true }),
  M("quiet", "Quiet Glyphs", "Sources", "zeron,ascii,background,ambient,clearing,5x7", "Drifting 5x7 bitmap glyph field with an elliptical center clearing.", { source: true }),
  M("solid", "Solid Colour", "Sources", "flat,background,canvas,fill", "Single solid backdrop colour.", { source: true }),
];

export const META: Record<string, EffectMeta> = Object.fromEntries(META_LIST.map((m) => [m.id, m]));
export const IMAGE_EFFECTS = META_LIST.filter((m) => !m.source);
export const SOURCE_EFFECTS = META_LIST.filter((m) => m.source);

export type PresetLayer = { fx: string; opacity?: number; blend?: number; mask?: number; p?: Values };
export type Preset = {
  id: string;
  name: string;
  category: Category;
  tags: string[];
  layers: PresetLayer[];
  sourceFx?: { fx: string; p?: Values };
};

export const makeLayer = (fx: string, patch?: Partial<PresetLayer>): { fx: string; on: boolean; opacity: number; blend: number; mask: number; p: Values } => ({
  fx,
  on: true,
  opacity: patch?.opacity ?? 100,
  blend: patch?.blend ?? 0,
  mask: patch?.mask ?? 0,
  p: { ...defaults(effects[fx]!), ...(patch?.p ?? {}) },
});

export const PRESETS: Preset[] = [
  {
    id: "terminal-amber",
    name: "Amber Terminal",
    category: "Text & Dots",
    tags: ["ascii", "crt", "retro", "amber"],
    layers: [
      { fx: "ascii", p: { size: 12, ramp: 0, ink: 1, inkCol: "#ffb84d", bg: 0, bgCol: "#0c0804", con: 35, bri: 5 } },
      { fx: "bloom", opacity: 60, p: { amount: 70, from: 40, radius: 35, tint: "#ffd28a" } },
    ],
  },
  {
    id: "dense-ascii",
    name: "Archival ASCII",
    category: "Text & Dots",
    tags: ["ascii", "mono", "editorial", "dense"],
    layers: [
      { fx: "ascii", p: { size: 10, ramp: 2, ink: 1, inkCol: "#141418", bg: 0, bgCol: "#f2efe8", con: 30, edge: 25 } },
    ],
  },
  {
    id: "color-ascii",
    name: "Chroma ASCII",
    category: "Text & Dots",
    tags: ["ascii", "color", "glyph"],
    layers: [
      { fx: "ascii", p: { size: 11, ramp: 0, ink: 0, bg: 0, bgCol: "#08080a", con: 28, bri: 6 } },
    ],
  },
  {
    id: "zeron-glyph-tint",
    name: "Vivid Glyph Tint",
    category: "Text & Dots",
    tags: ["ascii", "zeron", "wallpaper", "5x7", "alternate"],
    layers: [
      { fx: "z_ascii", p: { unit: 1.5, thresh: 10, gamma: 0.8, mix_: 58, vivid: 58, lift: 24, ground: 30, light: false, paperCol: "#0b0a0e" } },
    ],
  },
  {
    id: "braille-print",
    name: "Braille Specimen",
    category: "Text & Dots",
    tags: ["braille", "dots", "mono", "minimal"],
    layers: [
      { fx: "braille", p: { size: 14, dot: 76, blank: false, ink: 1, inkCol: "#f0ede6", bg: 0, bgCol: "#0b0b0e", con: 40, bri: 5 } },
    ],
  },
  {
    id: "obsidian-dither",
    name: "Obsidian Dither",
    category: "Dither",
    tags: ["zeron", "dither", "bayer", "8x8", "subtle"],
    layers: [
      { fx: "dither", p: { unit: 2.5, contrast: 58, curve: 1.06, pull: 30, recede: 7, paperCol: "#0b0a0e" } },
    ],
  },
  {
    id: "crisp-dither",
    name: "Crisp Bayer 8x8",
    category: "Dither",
    tags: ["bayer", "dither", "high contrast", "retro"],
    layers: [
      { fx: "dither", p: { unit: 3.5, contrast: 88, curve: 1.12, pull: 25, recede: 4, paperCol: "#0b0a0e" } },
    ],
  },
  {
    id: "riso-dither",
    name: "Grain Dither",
    category: "Dither",
    tags: ["dither", "grain", "print"],
    layers: [
      { fx: "dither", p: { unit: 2.5, contrast: 65, curve: 1.04, pull: 35, recede: 8, paperCol: "#0b0a0e" } },
      { fx: "grain", opacity: 40, p: { amount: 24, size: 1.4 } },
    ],
  },
  {
    id: "swiss-halftone",
    name: "Paper Halftone",
    category: "Print",
    tags: ["halftone", "dots", "rounded", "zeron"],
    layers: [
      { fx: "halftone", p: { pitch: 7, floor_: 12, most: 62, push: 2.2, recede: 7, paperCol: "#0b0a0e" } },
    ],
  },
  {
    id: "cmyk-magazine",
    name: "Offset CMYK",
    category: "Print",
    tags: ["cmyk", "halftone", "print", "magazine"],
    layers: [
      { fx: "cmyk", p: { size: 11 } },
      { fx: "grain", opacity: 35, p: { amount: 20, size: 1.5 } },
    ],
  },
  {
    id: "fluted-studio",
    name: "Fluted Glass",
    category: "Glass",
    tags: ["glass", "fluted", "reeded", "editorial"],
    layers: [
      { fx: "glass", p: { kind: 1 } },
      { fx: "grain", opacity: 30, p: { amount: 18, size: 1.2 } },
    ],
  },
  {
    id: "ridge-wave",
    name: "Elevation Plot",
    category: "Geometric",
    tags: ["ridges", "lines", "minimal", "dark"],
    layers: [
      { fx: "ridges", p: { size: 12, height: 68, width: 1.6, rough: 18, tint: 1, line: "#f4f2ec", ground: "#0a0a0c" } },
    ],
  },
  {
    id: "pixel-pico",
    name: "Low-Res Sprite",
    category: "Pixel",
    tags: ["pixel", "retro", "8bit", "game"],
    layers: [
      { fx: "pixel", p: { size: 10, levels: 8, gap: 6 } },
    ],
  },
  {
    id: "lego-mosaic",
    name: "Brick Portrait",
    category: "Pixel",
    tags: ["lego", "bricks", "toy", "mosaic"],
    layers: [
      { fx: "lego", p: { size: 22 } },
    ],
  },
  {
    id: "crt-phosphor",
    name: "Broadcast CRT",
    category: "Signal",
    tags: ["crt", "retro", "tv", "scanline"],
    layers: [
      { fx: "crt", p: {} },
      { fx: "vignette", opacity: 65, p: { amount: 55, size: 48, soft: 65 } },
    ],
  },
  {
    id: "pixel-melt",
    name: "Sorted Drift",
    category: "Signal",
    tags: ["pixel sort", "glitch", "melt", "art"],
    layers: [
      { fx: "pixelsort", p: {} },
    ],
  },
  {
    id: "cyanotype-plate",
    name: "Sun Cyanotype",
    category: "Print",
    tags: ["cyanotype", "blue", "paper", "print"],
    layers: [
      { fx: "cyanotype", p: { con: 45, brush: 60, wash: 40 } },
    ],
  },
  {
    id: "thermal-vision",
    name: "Infrared Plate",
    category: "Signal",
    tags: ["thermal", "heat", "color", "camera"],
    layers: [
      { fx: "thermal", p: {} },
      { fx: "grain", opacity: 40, p: { amount: 24, size: 1.5 } },
    ],
  },
  {
    id: "chrome-relief",
    name: "Liquid Chrome",
    category: "Material",
    tags: ["chrome", "metal", "specular", "gloss"],
    layers: [
      { fx: "chrome", p: {} },
    ],
  },
  {
    id: "risograph-poster",
    name: "Zine Risograph",
    category: "Print",
    tags: ["riso", "print", "poster", "zine"],
    layers: [
      { fx: "riso", p: {} },
      { fx: "frame", p: { width: 42, col: "#f6f2e8" } },
    ],
  },
  {
    id: "donut-ascii",
    name: "Spinning Donut ASCII",
    category: "Sources",
    tags: ["donut", "3d", "ascii", "animated"],
    sourceFx: { fx: "donut", p: { kind: 0, motion: 50 } },
    layers: [
      { fx: "ascii", p: { size: 13, ramp: 1, ink: 1, inkCol: "#f2efe8", bg: 0, bgCol: "#09090b", con: 32, bri: 8 } },
    ],
  },
  {
    id: "mesh-dither",
    name: "Dithered Gradient",
    category: "Sources",
    tags: ["mesh", "gradient", "dither", "shader"],
    sourceFx: { fx: "mesh", p: { motion: 50 } },
    layers: [
      { fx: "dither", p: { unit: 2.5, contrast: 58, curve: 1.06, pull: 30, recede: 7, paperCol: "#0b0a0e" } },
      { fx: "grain", opacity: 30, p: { amount: 18, size: 1.5 } },
    ],
  },
  {
    id: "dunes-halftone",
    name: "Sun Dunes Print",
    category: "Sources",
    tags: ["dunes", "halftone", "poster", "shader"],
    sourceFx: { fx: "dunes", p: { motion: 40 } },
    layers: [
      { fx: "halftone", p: { pitch: 7, floor_: 12, most: 62, push: 2.2, recede: 7, paperCol: "#0b0a0e" } },
    ],
  },
  {
    id: "zeron-scanlines",
    name: "Ink Scanlines",
    category: "Signal",
    tags: ["zeron", "scanlines", "bands", "subtle"],
    layers: [
      { fx: "scanlines", p: { period: 4, band: 55, soft: 25, push: 2.2, recede: 7, paperCol: "#0b0a0e" } },
    ],
  },
  {
    id: "zeron-decode",
    name: "Superellipse Decode",
    category: "Signal",
    tags: ["zeron", "decode", "ascii", "reveal", "animated"],
    layers: [
      { fx: "decode", p: { progress: 62, band: 34, rag: 28, unit: 2.4, tint: "#ccc7ff", bgCol: "#09090b", motion: 50 } },
    ],
  },
];

export const SAMPLES = [
  { id: "hellebore", name: "Hellebore", src: helleboreUrl, credit: "Botanical study" },
  { id: "cosmos", name: "Twilight Cosmos", src: cosmosUrl, credit: "Meadow study" },
  { id: "pearl", name: "Girl with a Pearl Earring", src: pearlUrl, credit: "Vermeer, public domain" },
  { id: "wave", name: "The Great Wave", src: waveUrl, credit: "Hokusai, public domain" },
  { id: "earth", name: "Blue Marble", src: earthUrl, credit: "Apollo 17 / NASA" },
  { id: "gogh", name: "Self-Portrait", src: goghUrl, credit: "Van Gogh, public domain" },
  { id: "medusa", name: "Discomedusae", src: medusaUrl, credit: "Haeckel, public domain" },
  { id: "wanderer", name: "Wanderer above Fog", src: wandererUrl, credit: "Friedrich, public domain" },
  { id: "pillars", name: "Pillars of Creation", src: pillarsUrl, credit: "NASA / ESA" },
  { id: "deep", name: "Ultra Deep Field", src: deepUrl, credit: "NASA / ESA" },
];
