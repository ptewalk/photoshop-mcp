use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
pub struct OperationSpec {
    pub operation: &'static str,
    pub category: &'static str,
    pub summary: &'static str,
    pub args: &'static str,
}

const OPERATIONS: &[OperationSpec] = &[
    OperationSpec { operation: "doc.new", category: "doc", summary: "Create new RGB, CMYK, Grayscale, or Lab Photoshop document", args: "{ width?, height?, resolution?, name?, mode?: rgb|cmyk|grayscale|lab, fill?: transparent|white|background, bitsPerChannel?: 8|16|32 }" },
    OperationSpec { operation: "doc.open", category: "doc", summary: "Open existing PSD, PSB, PNG, JPEG, TIFF, WebP, or PDF file", args: "{ path: string }" },
    OperationSpec { operation: "doc.save", category: "doc", summary: "Save active document in place or Save As PSD", args: "{ doc?, path?, layers?: bool, embedColorProfile?: bool, asCopy?: bool }" },
    OperationSpec { operation: "doc.save_as_psd", category: "doc", summary: "Save document explicitly as layered Photoshop PSD", args: "{ doc?, path: string, layers?: bool, alphaChannels?: bool, asCopy?: bool }" },
    OperationSpec { operation: "doc.close", category: "doc", summary: "Close active or named document", args: "{ doc?, save?: bool }" },
    OperationSpec { operation: "doc.activate", category: "doc", summary: "Switch active open document", args: "{ doc: string|number }" },
    OperationSpec { operation: "doc.list", category: "doc", summary: "List all open Photoshop documents", args: "{}" },
    OperationSpec { operation: "doc.info", category: "doc", summary: "Return document dimensions, DPI, mode, bit depth, profile, and top layers", args: "{ doc? }" },
    OperationSpec { operation: "doc.resize_image", category: "doc", summary: "Resample image dimensions and/or DPI resolution", args: "{ doc?, width?, height?, resolution?, resample?: bicubic_automatic|bicubic_sharper|bicubic_smoother|preserve_details|nearest|bilinear }" },
    OperationSpec { operation: "doc.resize_canvas", category: "doc", summary: "Expand or crop canvas around anchor without scaling pixels", args: "{ doc?, width?, height?, anchor? }" },
    OperationSpec { operation: "doc.crop", category: "doc", summary: "Crop document to pixel bounding box with optional angle", args: "{ doc?, x, y, width, height, angle? }" },
    OperationSpec { operation: "doc.trim", category: "doc", summary: "Trim transparent or uniform border pixels", args: "{ doc?, basedOn?: transparent|top_left|bottom_right, top?, left?, bottom?, right? }" },
    OperationSpec { operation: "doc.rotate_canvas", category: "doc", summary: "Rotate entire canvas by degrees", args: "{ doc?, angle: number }" },
    OperationSpec { operation: "doc.flip_canvas", category: "doc", summary: "Flip entire canvas horizontally or vertically", args: "{ doc?, direction?: horizontal|vertical }" },
    OperationSpec { operation: "doc.flatten", category: "doc", summary: "Flatten all layers onto Background", args: "{ doc? }" },
    OperationSpec { operation: "doc.merge_visible", category: "doc", summary: "Merge all visible layers into one layer", args: "{ doc? }" },
    OperationSpec { operation: "doc.convert_mode", category: "doc", summary: "Convert color mode (RGB, CMYK, Grayscale, Lab) and bit depth", args: "{ doc?, mode: rgb|cmyk|grayscale|lab, bitsPerChannel?: 8|16|32 }" },
    OperationSpec { operation: "doc.duplicate", category: "doc", summary: "Duplicate open document", args: "{ doc?, name?, mergeLayersOnly?: bool }" },

    OperationSpec { operation: "layer.list", category: "layer", summary: "List all flattened layers and groups with bounds and IDs", args: "{ doc? }" },
    OperationSpec { operation: "layer.tree", category: "layer", summary: "Return full recursive LayerSet and ArtLayer hierarchy", args: "{ doc? }" },
    OperationSpec { operation: "layer.info", category: "layer", summary: "Inspect detailed properties, bounds, and typography of one layer", args: "{ doc?, layer? }" },
    OperationSpec { operation: "layer.create", category: "layer", summary: "Create new raster ArtLayer with optional solid fill", args: "{ doc?, group?, name?, opacity?, fillOpacity?, blendMode?, visible?, fillColor? }" },
    OperationSpec { operation: "layer.create_solid_color", category: "layer", summary: "Create non-destructive Solid Color Fill layer", args: "{ doc?, color, name?, opacity?, blendMode? }" },
    OperationSpec { operation: "layer.create_gradient_fill", category: "layer", summary: "Create non-destructive multi-stop Gradient Fill layer", args: "{ doc?, type?: linear|radial|angle|reflected|diamond, angle?, scale?, reverse?, stops: { color, position, opacity?, midPoint? }[], name?, opacity?, blendMode? }" },
    OperationSpec { operation: "layer.create_group", category: "layer", summary: "Create LayerSet group and optionally move layers inside", args: "{ doc?, parent?, name?, layers?, opacity?, blendMode? }" },
    OperationSpec { operation: "layer.ungroup", category: "layer", summary: "Move group children out and delete group", args: "{ doc?, layer }" },
    OperationSpec { operation: "layer.delete", category: "layer", summary: "Delete layer or group", args: "{ doc?, layer }" },
    OperationSpec { operation: "layer.duplicate", category: "layer", summary: "Duplicate layer with optional rename and pixel offset", args: "{ doc?, layer, newName?, dx?, dy? }" },
    OperationSpec { operation: "layer.rename", category: "layer", summary: "Rename layer or group", args: "{ doc?, layer, name: string }" },
    OperationSpec { operation: "layer.select", category: "layer", summary: "Select one or multiple layers", args: "{ doc?, layer?, layers? }" },
    OperationSpec { operation: "layer.set_props", category: "layer", summary: "Set visibility, opacity, fillOpacity, blendMode, lock, or clipping", args: "{ doc?, layer?, name?, visible?, opacity?, fillOpacity?, blendMode?, locked?, grouped? }" },
    OperationSpec { operation: "layer.move_order", category: "layer", summary: "Reorder layer in stack (front, back, forward, backward, before, after, into_group)", args: "{ doc?, layer, position: front|back|forward|backward|before|after|into_group, target? }" },
    OperationSpec { operation: "layer.move_by", category: "layer", summary: "Translate layer by pixel delta (dx, dy)", args: "{ doc?, layer?, dx, dy }" },
    OperationSpec { operation: "layer.set_bounds", category: "layer", summary: "Position and resize layer to exact pixel coordinates", args: "{ doc?, layer?, x?, y?, width?, height? }" },
    OperationSpec { operation: "layer.resize", category: "layer", summary: "Scale layer by percentage around anchor", args: "{ doc?, layer?, scale?, scaleX?, scaleY?, anchor? }" },
    OperationSpec { operation: "layer.rotate", category: "layer", summary: "Rotate layer by degrees around anchor", args: "{ doc?, layer?, angle: number, anchor? }" },
    OperationSpec { operation: "layer.flip", category: "layer", summary: "Flip layer horizontally or vertically", args: "{ doc?, layer?, axis?: horizontal|vertical }" },
    OperationSpec { operation: "layer.rasterize", category: "layer", summary: "Rasterize vector, text, or Smart Object layer", args: "{ doc?, layer? }" },
    OperationSpec { operation: "layer.merge_down", category: "layer", summary: "Merge layer down into the layer immediately below", args: "{ doc?, layer? }" },
    OperationSpec { operation: "layer.set_clipping_mask", category: "layer", summary: "Enable or release clipping mask to underlying layer", args: "{ doc?, layer?, enabled?: bool }" },

    OperationSpec { operation: "smart_object.convert", category: "smart_object", summary: "Convert active or named layer into a Smart Object", args: "{ doc?, layer? }" },
    OperationSpec { operation: "smart_object.place_embedded", category: "smart_object", summary: "Place image/PSD/AI/SVG file as embedded Smart Object", args: "{ doc?, path: string, name?, x?, y?, width?, height? }" },
    OperationSpec { operation: "smart_object.place_linked", category: "smart_object", summary: "Place external file as linked Smart Object", args: "{ doc?, path: string, name?, x?, y?, width?, height? }" },
    OperationSpec { operation: "smart_object.replace_contents", category: "smart_object", summary: "Swap Smart Object contents with new file while keeping transforms/effects", args: "{ doc?, layer?, path: string }" },
    OperationSpec { operation: "smart_object.edit_contents", category: "smart_object", summary: "Open Smart Object nested document for editing", args: "{ doc?, layer? }" },
    OperationSpec { operation: "smart_object.update_modified", category: "smart_object", summary: "Refresh all modified linked Smart Objects", args: "{ doc? }" },
    OperationSpec { operation: "smart_object.rasterize", category: "smart_object", summary: "Rasterize Smart Object to pixel layer", args: "{ doc?, layer? }" },

    OperationSpec { operation: "text.create_point", category: "text", summary: "Create styled point text layer with auto font resolution", args: "{ doc?, text: string, x?, y?, font?, fontSize?, color?, tracking?, leading?, fauxBold?, fauxItalic?, allCaps?, justification?, antiAlias?, name?, opacity? }" },
    OperationSpec { operation: "text.create_paragraph", category: "text", summary: "Create wrapping paragraph box text layer", args: "{ doc?, text: string, x?, y?, width?, height?, font?, fontSize?, color?, leading?, justification?, name?, opacity? }" },
    OperationSpec { operation: "text.set_content", category: "text", summary: "Update text layer string content", args: "{ doc?, layer?, text: string }" },
    OperationSpec { operation: "text.set_style", category: "text", summary: "Modify font, size, color, tracking, leading, caps, and alignment", args: "{ doc?, layer?, text?, font?, fontSize?, color?, tracking?, leading?, fauxBold?, fauxItalic?, allCaps?, justification?, antiAlias? }" },
    OperationSpec { operation: "text.set_warp", category: "text", summary: "Apply Photoshop text warp (arc, arch, bulge, flag, wave, rise, fisheye, twist)", args: "{ doc?, layer?, style: string, bend?, horizontalDistortion?, verticalDistortion? }" },
    OperationSpec { operation: "text.convert_to_shape", category: "text", summary: "Convert live text layer into editable vector shape layer", args: "{ doc?, layer? }" },
    OperationSpec { operation: "text.rasterize", category: "text", summary: "Rasterize text contents to pixels", args: "{ doc?, layer? }" },
    OperationSpec { operation: "text.list_fonts", category: "text", summary: "Search installed Photoshop PostScript fonts", args: "{ query?: string, limit?: number }" },
    OperationSpec { operation: "text.replace_font", category: "text", summary: "Replace PostScript font across all text layers in document", args: "{ doc?, fromFont: string, toFont: string }" },
    OperationSpec { operation: "text.info", category: "text", summary: "Read typography metadata and pixel bounds of a text layer", args: "{ doc?, layer? }" },

    OperationSpec { operation: "shape.rect", category: "shape", summary: "Create scalable vector Rectangle shape layer", args: "{ doc?, x, y, width, height, fill?, stroke?, strokeWidth?, opacity?, blendMode?, name? }" },
    OperationSpec { operation: "shape.rounded_rect", category: "shape", summary: "Create scalable Rounded Rectangle shape layer with per-corner radius", args: "{ doc?, x, y, width, height, radius?, topLeft?, topRight?, bottomLeft?, bottomRight?, fill?, stroke?, strokeWidth?, opacity?, blendMode?, name? }" },
    OperationSpec { operation: "shape.ellipse", category: "shape", summary: "Create scalable vector Ellipse or Circle shape layer", args: "{ doc?, cx?, cy?, radius?, rx?, ry?, x?, y?, width?, height?, fill?, stroke?, strokeWidth?, opacity?, name? }" },
    OperationSpec { operation: "shape.polygon", category: "shape", summary: "Create regular N-sided vector polygon shape layer", args: "{ doc?, cx, cy, radius, sides?, fill?, stroke?, strokeWidth?, opacity?, name? }" },
    OperationSpec { operation: "shape.line", category: "shape", summary: "Create vector line shape layer between two points", args: "{ doc?, x1, y1, x2, y2, weight?, color?, opacity?, name? }" },
    OperationSpec { operation: "shape.custom_path", category: "shape", summary: "Create custom Bezier Vector Shape layer or Work Path from points", args: "{ doc?, points: ([x,y]|{anchor,left?,right?,smooth?})[], closed?: bool, fill?, stroke?, strokeWidth?, asWorkPathOnly?: bool, name? }" },
    OperationSpec { operation: "shape.from_svg_d", category: "shape", summary: "Parse SVG path d string (M/L/H/V/C/S/Q/T/Z) into native Photoshop Vector Shape layer", args: "{ doc?, d: string, offsetX?, offsetY?, scale?, fill?, stroke?, strokeWidth?, opacity?, asWorkPathOnly?: bool, name? }" },
    OperationSpec { operation: "shape.set_style", category: "shape", summary: "Update fill and stroke of an existing Vector Shape layer", args: "{ doc?, layer?, fill?, stroke?, strokeWidth? }" },

    OperationSpec { operation: "mask.add_reveal_all", category: "mask", summary: "Add white Reveal All layer mask", args: "{ doc?, layer? }" },
    OperationSpec { operation: "mask.add_hide_all", category: "mask", summary: "Add black Hide All layer mask", args: "{ doc?, layer? }" },
    OperationSpec { operation: "mask.add_from_selection", category: "mask", summary: "Create layer mask revealing or hiding current selection", args: "{ doc?, layer?, hide?: bool }" },
    OperationSpec { operation: "mask.delete", category: "mask", summary: "Remove layer mask without applying", args: "{ doc?, layer? }" },
    OperationSpec { operation: "mask.apply", category: "mask", summary: "Bake and apply layer mask permanently to layer pixels", args: "{ doc?, layer? }" },
    OperationSpec { operation: "mask.invert", category: "mask", summary: "Invert active layer mask channel", args: "{ doc?, layer? }" },
    OperationSpec { operation: "mask.set_enabled", category: "mask", summary: "Enable or temporarily disable layer mask", args: "{ doc?, layer?, enabled?: bool }" },
    OperationSpec { operation: "mask.set_feather_density", category: "mask", summary: "Adjust non-destructive mask feather (px) and density (%)", args: "{ doc?, layer?, feather?, density? }" },

    OperationSpec { operation: "selection.rect", category: "selection", summary: "Create rectangular marquee selection", args: "{ doc?, x, y, width, height, mode?: replace|add|subtract|intersect, feather?, antiAlias? }" },
    OperationSpec { operation: "selection.ellipse", category: "selection", summary: "Create elliptical marquee selection", args: "{ doc?, x, y, width, height, feather?, antiAlias? }" },
    OperationSpec { operation: "selection.polygon", category: "selection", summary: "Create polygonal lasso selection from [x,y] points", args: "{ doc?, points: [number,number][], feather?, antiAlias? }" },
    OperationSpec { operation: "selection.all", category: "selection", summary: "Select entire canvas", args: "{ doc? }" },
    OperationSpec { operation: "selection.deselect", category: "selection", summary: "Clear active selection", args: "{ doc? }" },
    OperationSpec { operation: "selection.invert", category: "selection", summary: "Invert active selection", args: "{ doc? }" },
    OperationSpec { operation: "selection.feather", category: "selection", summary: "Feather selection edges by radius in px", args: "{ doc?, radius: number }" },
    OperationSpec { operation: "selection.expand", category: "selection", summary: "Expand active selection outward by pixels", args: "{ doc?, pixels: number }" },
    OperationSpec { operation: "selection.contract", category: "selection", summary: "Contract active selection inward by pixels", args: "{ doc?, pixels: number }" },
    OperationSpec { operation: "selection.select_subject", category: "selection", summary: "Run Photoshop AI Select Subject auto-cutout", args: "{ doc?, sampleAllLayers?: bool }" },
    OperationSpec { operation: "selection.bounds", category: "selection", summary: "Read current selection pixel bounding box", args: "{ doc? }" },
    OperationSpec { operation: "selection.fill", category: "selection", summary: "Fill active selection with color and blend mode", args: "{ doc?, layer?, color, opacity?, blendMode?, preserveTransparency? }" },
    OperationSpec { operation: "selection.stroke", category: "selection", summary: "Stroke active selection outline", args: "{ doc?, layer?, color, width?, location?: inside|center|outside, opacity? }" },

    OperationSpec { operation: "adjustment.levels", category: "adjustment", summary: "Create non-destructive Levels adjustment layer", args: "{ doc?, inputBlack?, inputWhite?, gamma?, outputBlack?, outputWhite?, name?, opacity?, clipToBelow? }" },
    OperationSpec { operation: "adjustment.curves", category: "adjustment", summary: "Create non-destructive Curves adjustment layer with control points", args: "{ doc?, channel?: composite|red|green|blue, points: [in,out][], name?, opacity?, clipToBelow? }" },
    OperationSpec { operation: "adjustment.hue_saturation", category: "adjustment", summary: "Create non-destructive Hue/Saturation adjustment layer", args: "{ doc?, hue?, saturation?, lightness?, colorize?: bool, name?, opacity?, clipToBelow? }" },
    OperationSpec { operation: "adjustment.brightness_contrast", category: "adjustment", summary: "Create non-destructive Brightness/Contrast adjustment layer", args: "{ doc?, brightness?, contrast?, legacy?: bool, name?, opacity?, clipToBelow? }" },
    OperationSpec { operation: "adjustment.color_balance", category: "adjustment", summary: "Create non-destructive Color Balance adjustment layer", args: "{ doc?, shadows?: [c_r,m_g,y_b], midtones?: [c_r,m_g,y_b], highlights?: [c_r,m_g,y_b], preserveLuminosity?, name?, opacity?, clipToBelow? }" },
    OperationSpec { operation: "adjustment.vibrance", category: "adjustment", summary: "Create non-destructive Vibrance & Saturation adjustment layer", args: "{ doc?, vibrance?, saturation?, name?, opacity?, clipToBelow? }" },
    OperationSpec { operation: "adjustment.black_and_white", category: "adjustment", summary: "Create non-destructive Black & White channel-mixer adjustment layer", args: "{ doc?, reds?, yellows?, greens?, cyans?, blues?, magentas?, tint?, name?, opacity?, clipToBelow? }" },
    OperationSpec { operation: "adjustment.photo_filter", category: "adjustment", summary: "Create non-destructive Photo Filter color warming/cooling layer", args: "{ doc?, color?, density?, preserveLuminosity?, name?, opacity?, clipToBelow? }" },
    OperationSpec { operation: "adjustment.gradient_map", category: "adjustment", summary: "Create non-destructive Gradient Map tone-mapping layer", args: "{ doc?, stops: { color, position }[], reverse?: bool, name?, opacity?, blendMode?, clipToBelow? }" },
    OperationSpec { operation: "adjustment.exposure", category: "adjustment", summary: "Create non-destructive Exposure, Offset & Gamma adjustment layer", args: "{ doc?, exposure?, offset?, gamma?, name?, opacity?, clipToBelow? }" },

    OperationSpec { operation: "style.drop_shadow", category: "style", summary: "Add or update Drop Shadow layer effect (preserves existing effects)", args: "{ doc?, layer?, color?, opacity?, angle?, distance?, spread?, size?, noise?, blendMode? }" },
    OperationSpec { operation: "style.outer_glow", category: "style", summary: "Add or update Outer Glow layer effect (preserves existing effects)", args: "{ doc?, layer?, color?, opacity?, size?, spread?, range?, noise?, blendMode? }" },
    OperationSpec { operation: "style.inner_glow", category: "style", summary: "Add or update Inner Glow layer effect", args: "{ doc?, layer?, color?, opacity?, size?, choke?, source?: edge|center, blendMode? }" },
    OperationSpec { operation: "style.stroke", category: "style", summary: "Add or update Stroke layer effect (outside, inside, center)", args: "{ doc?, layer?, color?, size?, position?: outside|inside|center, opacity?, blendMode? }" },
    OperationSpec { operation: "style.color_overlay", category: "style", summary: "Add or update Color Overlay layer effect", args: "{ doc?, layer?, color?, opacity?, blendMode? }" },
    OperationSpec { operation: "style.gradient_overlay", category: "style", summary: "Add or update multi-stop Gradient Overlay layer effect", args: "{ doc?, layer?, type?: linear|radial, angle?, scale?, reverse?, stops: { color, position }[], opacity?, blendMode? }" },
    OperationSpec { operation: "style.bevel_emboss", category: "style", summary: "Add or update Bevel & Emboss 3D lighting effect", args: "{ doc?, layer?, depth?, size?, soften?, angle?, altitude?, highlightColor?, highlightOpacity?, shadowColor?, shadowOpacity? }" },
    OperationSpec { operation: "style.satin", category: "style", summary: "Add or update Satin interior shading effect", args: "{ doc?, layer?, color?, opacity?, angle?, distance?, size?, invert?, blendMode? }" },
    OperationSpec { operation: "style.clear_effects", category: "style", summary: "Disable/clear layer effects on target layer", args: "{ doc?, layer? }" },
    OperationSpec { operation: "style.copy_effects", category: "style", summary: "Copy complete Layer Style stack from one layer to another", args: "{ doc?, fromLayer, toLayer }" },

    OperationSpec { operation: "filter.gaussian_blur", category: "filter", summary: "Apply Gaussian Blur filter (radius px)", args: "{ doc?, layer?, radius: number }" },
    OperationSpec { operation: "filter.motion_blur", category: "filter", summary: "Apply directional Motion Blur filter", args: "{ doc?, layer?, angle?, distance? }" },
    OperationSpec { operation: "filter.radial_blur", category: "filter", summary: "Apply Radial Blur (spin or zoom)", args: "{ doc?, layer?, amount?, method?: spin|zoom, quality?: good|best }" },
    OperationSpec { operation: "filter.surface_blur", category: "filter", summary: "Apply edge-preserving Surface Blur", args: "{ doc?, layer?, radius?, threshold? }" },
    OperationSpec { operation: "filter.unsharp_mask", category: "filter", summary: "Apply Unsharp Mask sharpening", args: "{ doc?, layer?, amount?, radius?, threshold? }" },
    OperationSpec { operation: "filter.smart_sharpen", category: "filter", summary: "Apply Smart Sharpen with noise reduction", args: "{ doc?, layer?, amount?, radius?, reduceNoise? }" },
    OperationSpec { operation: "filter.high_pass", category: "filter", summary: "Apply High Pass detail extraction filter", args: "{ doc?, layer?, radius? }" },
    OperationSpec { operation: "filter.add_noise", category: "filter", summary: "Apply Gaussian or Uniform grain noise", args: "{ doc?, layer?, amount?, distribution?: gaussian|uniform, monochromatic?: bool }" },
    OperationSpec { operation: "filter.median", category: "filter", summary: "Apply Median noise reduction filter", args: "{ doc?, layer?, radius? }" },
    OperationSpec { operation: "filter.dust_scratches", category: "filter", summary: "Apply Dust & Scratches cleanup filter", args: "{ doc?, layer?, radius?, threshold? }" },
    OperationSpec { operation: "filter.twirl", category: "filter", summary: "Apply Twirl distortion filter", args: "{ doc?, layer?, angle? }" },
    OperationSpec { operation: "filter.mosaic", category: "filter", summary: "Apply pixelate Mosaic block filter", args: "{ doc?, layer?, cellSize? }" },
    OperationSpec { operation: "filter.emboss", category: "filter", summary: "Apply Emboss relief filter", args: "{ doc?, layer?, angle?, height?, amount? }" },

    OperationSpec { operation: "color.set_foreground", category: "color", summary: "Set Photoshop foreground color", args: "{ color }" },
    OperationSpec { operation: "color.set_background", category: "color", summary: "Set Photoshop background color", args: "{ color }" },
    OperationSpec { operation: "color.swap", category: "color", summary: "Swap foreground and background colors", args: "{}" },
    OperationSpec { operation: "color.reset_default", category: "color", summary: "Reset foreground/background to black and white", args: "{}" },
    OperationSpec { operation: "color.sample_point", category: "color", summary: "Sample composite RGB/hex color at exact pixel coordinate", args: "{ doc?, x: number, y: number }" },
    OperationSpec { operation: "color.fill_layer", category: "color", summary: "Fill entire pixel layer with solid color", args: "{ doc?, layer?, color, opacity?, preserveTransparency? }" },

    OperationSpec { operation: "align.to_canvas", category: "align", summary: "Align layer relative to canvas edges or center", args: "{ doc?, layer?, horizontal?: left|center|right|none, vertical?: top|center|bottom|none, margin? }" },
    OperationSpec { operation: "align.layers", category: "align", summary: "Align multiple layers to shared edge or axis", args: "{ doc?, layers, mode: left|right|center_x|top|bottom|center_y }" },
    OperationSpec { operation: "align.distribute", category: "align", summary: "Distribute multiple layers evenly or with fixed pixel gap", args: "{ doc?, layers, axis?: horizontal|vertical, gap? }" },
    OperationSpec { operation: "align.fit_to_canvas", category: "align", summary: "Scale and center layer to contain, cover, or stretch inside canvas", args: "{ doc?, layer?, mode?: contain|cover|stretch, margin? }" },

    OperationSpec { operation: "guide.add", category: "guide", summary: "Add vertical or horizontal canvas guide", args: "{ doc?, orientation?: vertical|horizontal, position: number }" },
    OperationSpec { operation: "guide.add_grid", category: "guide", summary: "Generate Swiss column/row guide grid with margins and gutters", args: "{ doc?, cols?, rows?, margin?, gutter? }" },
    OperationSpec { operation: "guide.clear", category: "guide", summary: "Clear all document guides", args: "{ doc? }" },
    OperationSpec { operation: "guide.list", category: "guide", summary: "List all guides and coordinates", args: "{ doc? }" },
    OperationSpec { operation: "guide.remove", category: "guide", summary: "Delete guide by 0-based index", args: "{ doc?, index: number }" },

    OperationSpec { operation: "channel.list", category: "channel", summary: "List color and alpha channels", args: "{ doc? }" },
    OperationSpec { operation: "channel.create_alpha", category: "channel", summary: "Create new alpha channel", args: "{ doc?, name? }" },
    OperationSpec { operation: "channel.delete", category: "channel", summary: "Delete named channel", args: "{ doc?, name: string }" },
    OperationSpec { operation: "channel.save_selection", category: "channel", summary: "Store active selection into a named alpha channel", args: "{ doc?, name? }" },

    OperationSpec { operation: "history.undo", category: "history", summary: "Step backward N states in History panel", args: "{ doc?, steps? }" },
    OperationSpec { operation: "history.redo", category: "history", summary: "Step forward N states in History panel", args: "{ doc?, steps? }" },
    OperationSpec { operation: "history.snapshot", category: "history", summary: "Capture named History snapshot", args: "{ doc?, name? }" },
    OperationSpec { operation: "history.list", category: "history", summary: "List all History states and snapshots", args: "{ doc? }" },
    OperationSpec { operation: "history.revert", category: "history", summary: "Revert document to initial History state", args: "{ doc? }" },

    OperationSpec { operation: "action.play", category: "action", summary: "Play a saved Photoshop Action from an Action Set", args: "{ action: string, set: string }" },
    OperationSpec { operation: "action.list_sets", category: "action", summary: "List all installed Action Sets and actions", args: "{}" },
    OperationSpec { operation: "action.menu_command", category: "action", summary: "Execute Photoshop menu command by stringID or numeric ID", args: "{ command: string|number }" },

    OperationSpec { operation: "export.png", category: "export", summary: "Export composite document to PNG-24", args: "{ doc?, outPath: string, transparency?: bool }" },
    OperationSpec { operation: "export.jpg", category: "export", summary: "Export optimized JPEG", args: "{ doc?, outPath: string, quality?: number }" },
    OperationSpec { operation: "export.webp", category: "export", summary: "Export WebP image via native Photoshop WebP format", args: "{ doc?, outPath: string, quality?: number, lossless?: bool }" },
    OperationSpec { operation: "export.psd", category: "export", summary: "Export layered PSD copy", args: "{ doc?, outPath: string, layers?: bool }" },
    OperationSpec { operation: "export.pdf", category: "export", summary: "Export Photoshop PDF copy", args: "{ doc?, outPath: string, preserveEditing?: bool, preset? }" },
    OperationSpec { operation: "export.tiff", category: "export", summary: "Export LZW-compressed TIFF copy", args: "{ doc?, outPath: string, layers?: bool }" },
    OperationSpec { operation: "export.layer_png", category: "export", summary: "Isolate, trim, and export a single layer as transparent PNG", args: "{ doc?, layer, outPath: string, trim?: bool }" },

    OperationSpec { operation: "audit.document", category: "audit", summary: "Audit document for empty layers, hidden layers, smart objects, fonts, and color profile", args: "{ doc? }" },
    OperationSpec { operation: "audit.palette", category: "audit", summary: "Sample composite color grid across open document", args: "{ doc?, grid? }" },

    OperationSpec { operation: "design.create_thumbnail_template", category: "design", summary: "Create YouTube, Shorts/Reels, Square, or 1080p canvas with radial backdrop and safe guides", args: "{ preset?: youtube|shorts|reels|square|1080p, width?, height?, name?, stops? }" },
    OperationSpec { operation: "design.create_vignette", category: "design", summary: "Add non-destructive feathered radial multiply vignette layer", args: "{ doc?, inset?, feather?, color?, opacity?, name? }" },
    OperationSpec { operation: "design.create_cinematic_grade", category: "design", summary: "Build grouped non-destructive Curves + Color Balance + Vibrance color grade (teal_orange, cyberpunk, noir)", args: "{ doc?, look?: teal_orange|cyberpunk|noir, opacity?, name? }" },
    OperationSpec { operation: "design.create_neon_glow_text", category: "design", summary: "Create bold display headline with layered Outer Glow, Drop Shadow, and optional Stroke", args: "{ doc?, text, x?, y?, font?, fontSize?, color?, glowColor?, glowSize?, glowOpacity?, strokeColor?, strokeSize?, tracking?, allCaps?, name? }" },
    OperationSpec { operation: "design.create_glass_card", category: "design", summary: "Create grouped rounded translucent UI card with border stroke, drop shadow, title, and subtitle", args: "{ doc?, x?, y?, width?, height?, radius?, fill?, opacity?, borderColor?, borderWidth?, title?, subtitle?, name? }" },
    OperationSpec { operation: "design.create_gradient_backdrop", category: "design", summary: "Create bottom-stacked multi-stop gradient backdrop layer", args: "{ doc?, type?: linear|radial, angle?, scale?, stops?, name? }" },
    OperationSpec { operation: "design.create_film_grain", category: "design", summary: "Create non-destructive 50% gray Overlay monochromatic film grain layer", args: "{ doc?, amount?, opacity?, blendMode?, name? }" },
    OperationSpec { operation: "design.create_contact_border", category: "design", summary: "Expand canvas with crisp gallery matte frame behind artwork", args: "{ doc?, border?, color?, name? }" },
];

pub fn query_catalog(query: Option<&str>, category: Option<&str>) -> Vec<OperationSpec> {
    let q = query.map(|s| s.to_ascii_lowercase());
    let cat = category.map(|s| s.to_ascii_lowercase());
    OPERATIONS
        .iter()
        .filter(|op| {
            let cat_ok = cat
                .as_deref()
                .is_none_or(|c| op.category.eq_ignore_ascii_case(c));
            let q_ok = q.as_deref().is_none_or(|needle| {
                op.operation.to_ascii_lowercase().contains(needle)
                    || op.summary.to_ascii_lowercase().contains(needle)
                    || op.category.to_ascii_lowercase().contains(needle)
            });
            cat_ok && q_ok
        })
        .cloned()
        .collect()
}

pub const fn operation_count() -> usize {
    OPERATIONS.len()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn catalog_contains_over_160_operations() {
        assert!(operation_count() >= 160);
        assert!(!query_catalog(Some("from_svg_d"), None).is_empty());
        assert!(!query_catalog(None, Some("adjustment")).is_empty());
        assert!(!query_catalog(None, Some("style")).is_empty());
        assert!(!query_catalog(None, Some("design")).is_empty());
    }
}
