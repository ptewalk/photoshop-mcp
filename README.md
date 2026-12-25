# photoshop-mcp

[![CI](https://github.com/ptewalk/photoshop-mcp/actions/workflows/ci.yml/badge.svg?branch=main&event=push)](https://github.com/ptewalk/photoshop-mcp/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/ptewalk/photoshop-mcp?label=release&display_name=tag&color=22c55e&v=0.1.0)](https://github.com/ptewalk/photoshop-mcp/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

An open-source, single-binary **Rust** Model Context Protocol (MCP) server, pure-Rust image exposure/histogram & palette analyzer, and live hybrid bridge for **Adobe Photoshop** (2024–2027+, Windows & macOS).

Built so anyone with Adobe Photoshop and an AI assistant (Claude, Codex, Cursor, Windsurf, Antigravity) can design thumbnails, posters, social media creatives, photo composites, UI mockups, and non-destructive color grades directly from prompts — with zero cloud lock-in, zero runtime dependencies, and full MIT openness.

## Highlights

- **Single Native Rust Binary (~3 MB):** Zero Node.js or Python runtime dependencies. Both the CEP Live Panel and the full dual-module ES3 + ActionManager engine are embedded directly inside the binary.
- **17 MCP Tools & 163 Structured Operations across 19 Categories:** Full coverage of documents, layers, fill/gradient layers, Smart Objects, typography, vector shape layers, SVG path imports, layer masks, selections (including AI Select Subject), 10 non-destructive Adjustment Layers, 10 Layer Style effects (`Lefx` with automatic effect-stack preservation), 13 filters, color sampling, alignment/distribution, guides, alpha channels, History states, Actions, multi-format exports (`PNG`, `JPEG`, `WebP`, `PSD`, `PDF`, `TIFF`, isolated `layer_png`), document auditing, and pro design macros.
- **Non-Destructive ActionManager Engine:** Uses Adobe Photoshop ActionManager (`ActionDescriptor` / `executeAction`) under the hood to build real Adjustment Layers, Smart Objects, Vector Shape Layers, and Layer Styles — reading existing `Lefx` descriptors before writing so chaining `style.drop_shadow` + `style.outer_glow` + `style.stroke` preserves every effect cleanly.
- **Native SVG `<path d="...">` → Photoshop Vector Shape Layer (`shape.from_svg_d`):** Parses `M/m`, `L/l`, `H/h`, `V/v`, `C/c`, `S/s`, `Q/q`, `T/t`, and `Z/z` commands into scalable, resolution-independent Photoshop Vector Shape layers or Work Paths.
- **Pure-Rust Image Analyzer (`ps_analyze_image` / `photoshop-mcp analyze`):** Computes pixel dimensions, aspect ratio, mean luminance, contrast standard deviation, clipped shadow & highlight percentages, average saturation, 16-bin luminance histogram, and dominant hex palette directly in Rust.
- **Hybrid 2-Tier Adobe Photoshop Bridge:**
  1. **Live CEP Panel (`127.0.0.1:48741`)** — Sub-15 ms execution inside Adobe Photoshop with one-time per-session engine bootstrap, zero focus stealing, and automatic multi-version routing. Runs on port `48741` so it coexists alongside [`ae-mcp`](https://github.com/ptewalk/ae-mcp) (`48721`) and [`illustrator-mcp`](https://github.com/ptewalk/illustrator-mcp) (`48731`).
  2. **Zero-Setup Native Host Fallback (Windows COM `Photoshop.Application.<com_ver>.DoJavaScriptFile` / macOS `osascript`)** — Works immediately out of the box even before opening the CEP panel, targeting the exact Photoshop release year (e.g. Photoshop 2027 → `Photoshop.Application.210`).
- **8 Built-in Design Pro Macros (`design.*`):** YouTube/Shorts/Square thumbnail templates with safe guides (`create_thumbnail_template`), feathered radial vignettes (`create_vignette`), grouped non-destructive cinema color grades (`create_cinematic_grade`), neon glow display typography (`create_neon_glow_text`), translucent glassmorphism cards (`create_glass_card`), gradient backdrops (`create_gradient_backdrop`), 50% gray Overlay film grain (`create_film_grain`), and gallery contact frames (`create_contact_border`).
- **Dialog-Free Guardrails:** Automatically enforces `DialogModes.NO`, pixel ruler/type units (restored cleanly after every call), fuzzy PostScript font resolution, and keeps raw `ps_eval_script` disabled by default.

## Quick Start

### 1. Download Binary or Build from Source

Download a prebuilt Windows (`x86_64`) archive from [GitHub Releases](https://github.com/ptewalk/photoshop-mcp/releases), or build from source on Windows/macOS (Rust 1.80+):

```bash
git clone https://github.com/ptewalk/photoshop-mcp.git
cd photoshop-mcp
cargo build --release
```

Compiled binary paths:
- Windows: `target/release/photoshop-mcp.exe`
- macOS: `target/release/photoshop-mcp`

### 2. Install the Embedded Photoshop Bridge

```bash
photoshop-mcp install
```

This single command:
- Extracts the embedded CEP Live Panel (`com.photoshopmcp.bridge`) into Adobe's per-user CEP extensions directory (no administrator privileges required).
- Enables `PlayerDebugMode=1` for `CSXS.9`–`CSXS.15` (Windows Registry / macOS `defaults`).

Restart Adobe Photoshop and open **Window → Extensions → Photoshop MCP Bridge** for sub-15 ms live execution (or use immediately via automatic Windows COM / macOS `osascript` fallback).

### 3. Configure Your AI Client

Generate or write the configuration automatically for Codex, Claude Desktop, Cursor, or Antigravity:

```bash
photoshop-mcp configure --client codex --photoshop-version 2027 --write
photoshop-mcp configure --client claude --photoshop-version 2027 --write
photoshop-mcp configure --client cursor --photoshop-version 2027 --write
photoshop-mcp configure --client antigravity --photoshop-version 2027 --write
```

Manual JSON configuration (Claude Desktop / Cursor / Antigravity):

```json
{
  "mcpServers": {
    "photoshop-mcp": {
      "command": "C:/path/to/photoshop-mcp.exe",
      "args": ["serve", "--photoshop-version", "2027", "--port", "48741"]
    }
  }
}
```

Manual TOML configuration (Codex `~/.codex/config.toml`):

```toml
[mcp_servers.photoshop_mcp]
command = "C:\\path\\to\\photoshop-mcp.exe"
args = ["serve", "--port", "48741", "--photoshop-version", "2027"]
```

### 4. Verify Installation & Analyze an Image

```bash
photoshop-mcp versions
photoshop-mcp doctor --photoshop-version 2027 --ping
photoshop-mcp analyze ./photo.jpg
photoshop-mcp palette ./reference.png --max-colors 6
```

## Example: Thumbnail & Composite Workflow

1. Call `ps_analyze_image` on a source photo → inspects exposure, clipped shadows/highlights, contrast, and dominant colors in pure Rust.
2. Call `ps_batch` to spin up a 1280×720 thumbnail canvas (`design.create_thumbnail_template`), place the photo as a Smart Object (`smart_object.place_embedded`), auto-cut out the subject (`selection.select_subject` + `mask.add_from_selection`), drop in a glassmorphism callout card (`design.create_glass_card`), neon headline (`design.create_neon_glow_text`), vector SVG icon (`shape.from_svg_d`), radial vignette (`design.create_vignette`), and non-destructive teal/orange cinema grade (`design.create_cinematic_grade`).
3. Call `ps_audit_document` to verify zero empty layers and confirm fonts and color profile.
4. Call `ps_render_preview` (`returnImage: true`) to visually inspect the composite.
5. Call `ps_save_document` (`.psd`) and `ps_export` (`jpg`, `png`, `webp`) to deliver editable and final assets.

## MCP Tools (17)

| Tool | Description |
| :--- | :--- |
| `ps_status` | Live bridge status, connected CEP sessions, installed/running Photoshop versions, and optional live ping |
| `ps_set_target` | Switch target Photoshop version year (e.g. `2026`, `2027`), executable path, or transport (`auto`, `cep`, `cli`) |
| `ps_catalog` | Search all 163 structured operations and parameter schemas by keyword or category |
| `ps_document_info` | Active or named document dimensions, DPI, color mode, bit depth, profile, and top layers |
| `ps_open_document` | Validate and open a PSD, PSB, PNG, JPEG, WebP, TIFF, or PDF file in Adobe Photoshop |
| `ps_save_document` | Save active `.psd` in place or Save As (creates parent directories automatically) |
| `ps_export` | Export composite document or isolated layer to `png`, `jpg`, `webp`, `psd`, `pdf`, `tiff`, or `layer_png` |
| `ps_layer_tree` | Inspect full recursive `LayerSet` and `ArtLayer` hierarchy with bounds, blend modes, opacity, and text |
| `ps_layer_info` | Inspect detailed properties, kind, bounds, and typography of one layer |
| `ps_do` | Execute a single structured Photoshop operation (ActionManager + DOM) |
| `ps_batch` | Execute up to hundreds of Photoshop operations in one round-trip with `DialogModes.NO` |
| `ps_render_preview` | Export composite preview to PNG, JPEG, or WebP with optional inline MCP `image` output |
| `ps_render_layers_sheet` | Isolate and export multiple layers and stitch a contact-sheet grid natively in Rust |
| `ps_audit_document` | Audit document for empty layers, hidden layers, Smart Objects, font usage, and color profile |
| `ps_extract_palette` | Extract dominant colors from a reference PNG/JPEG/WebP in pure Rust, or sample the active canvas |
| `ps_analyze_image` | Pure-Rust exposure, contrast, 16-bin luminance histogram, clipping %, saturation, and palette analyzer |
| `ps_eval_script` | Optional raw ExtendScript escape hatch (disabled unless started with `--allow-eval`) |

## Operation Categories (163 Operations across 19 Categories)

| Category | Count | Highlights |
| :--- | :---: | :--- |
| `layer` | 22 | `list`, `tree`, `info`, `create`, `create_solid_color`, `create_gradient_fill`, `create_group`, `ungroup`, `delete`, `duplicate`, `rename`, `select`, `set_props`, `move_order`, `move_by`, `set_bounds`, `resize`, `rotate`, `flip`, `rasterize`, `merge_down`, `set_clipping_mask` |
| `doc` | 18 | `new`, `open`, `save`, `save_as_psd`, `close`, `activate`, `list`, `info`, `resize_image`, `resize_canvas`, `crop`, `trim`, `rotate_canvas`, `flip_canvas`, `flatten`, `merge_visible`, `convert_mode`, `duplicate` |
| `selection` | 13 | `rect`, `ellipse`, `polygon`, `all`, `deselect`, `invert`, `feather`, `expand`, `contract`, `select_subject`, `bounds`, `fill`, `stroke` |
| `filter` | 13 | `gaussian_blur`, `motion_blur`, `radial_blur`, `surface_blur`, `unsharp_mask`, `smart_sharpen`, `high_pass`, `add_noise`, `median`, `dust_scratches`, `twirl`, `mosaic`, `emboss` |
| `text` | 10 | `create_point`, `create_paragraph`, `set_content`, `set_style`, `set_warp`, `convert_to_shape`, `rasterize`, `list_fonts`, `replace_font`, `info` |
| `adjustment` | 10 | `levels`, `curves`, `hue_saturation`, `brightness_contrast`, `color_balance`, `vibrance`, `black_and_white`, `photo_filter`, `gradient_map`, `exposure` |
| `style` | 10 | `drop_shadow`, `outer_glow`, `inner_glow`, `stroke`, `color_overlay`, `gradient_overlay`, `bevel_emboss`, `satin`, `clear_effects`, `copy_effects` |
| `shape` | 8 | `rect`, `rounded_rect`, `ellipse`, `polygon`, `line`, `custom_path`, `from_svg_d`, `set_style` |
| `mask` | 8 | `add_reveal_all`, `add_hide_all`, `add_from_selection`, `delete`, `apply`, `invert`, `set_enabled`, `set_feather_density` |
| `design` | 8 | `create_thumbnail_template`, `create_vignette`, `create_cinematic_grade`, `create_neon_glow_text`, `create_glass_card`, `create_gradient_backdrop`, `create_film_grain`, `create_contact_border` |
| `smart_object` | 7 | `convert`, `place_embedded`, `place_linked`, `replace_contents`, `edit_contents`, `update_modified`, `rasterize` |
| `export` | 7 | `png`, `jpg`, `webp`, `psd`, `pdf`, `tiff`, `layer_png` |
| `color` | 6 | `set_foreground`, `set_background`, `swap`, `reset_default`, `sample_point`, `fill_layer` |
| `guide` | 5 | `add`, `add_grid`, `clear`, `list`, `remove` |
| `history` | 5 | `undo`, `redo`, `snapshot`, `list`, `revert` |
| `align` | 4 | `to_canvas`, `layers`, `distribute`, `fit_to_canvas` |
| `channel` | 4 | `list`, `create_alpha`, `delete`, `save_selection` |
| `action` | 3 | `play`, `list_sets`, `menu_command` |
| `audit` | 2 | `document`, `palette` |

## Architecture

```text
AI Client (Codex / Claude / Cursor / Antigravity)
        │  MCP JSON-RPC 2.0 (stdio)
        ▼
┌──────────────────────────────────────────────────────────┐
│                 photoshop-mcp (Rust)                     │
│  ┌────────────┐  ┌──────────────────┐  ┌──────────────┐  │
│  │ MCP Server │  │ Contact Sheet QA │  │ Image / Hist │  │
│  └─────┬──────┘  └──────────────────┘  └──────────────┘  │
│        ▼                                                 │
│  ┌────────────────────────────────────────────────────┐  │
│  │                Hybrid Bridge Router                │  │
│  └───────────┬────────────────────────────┬───────────┘  │
└──────────────┼────────────────────────────┼──────────────┘
               │ HTTP 127.0.0.1:48741       │ COM DoJavaScriptFile / osascript
               ▼                            ▼
        CEP Live Panel              Zero-Setup Host Fallback
        (Sub-15 ms, cached)         (Targets exact Photoshop year)
               │                            │
               └─────────────┬──────────────┘
                             ▼
     Adobe Photoshop (Dual ES3 + ActionManager Engine)
```

## CLI Reference

| Command | Description |
| :--- | :--- |
| `photoshop-mcp serve` | Start MCP stdio server and loopback CEP bridge |
| `photoshop-mcp install` | Install embedded CEP panel and enable CSXS debug mode |
| `photoshop-mcp uninstall` | Remove installed CEP bridge extension |
| `photoshop-mcp configure --client <name> [--write]` | Print or write client config (`codex`, `claude`, `cursor`, `antigravity`) |
| `photoshop-mcp versions` | List installed Adobe Photoshop versions and running state |
| `photoshop-mcp analyze <image_path>` | Run pure-Rust exposure, histogram, contrast, and palette analysis |
| `photoshop-mcp palette <image_path>` | Extract dominant hex color palette from a PNG/JPEG/WebP in pure Rust |
| `photoshop-mcp doctor [--ping]` | Verify installations, CEP panel, registry/defaults, and live Photoshop ping |

### `serve` Flags & Environment Variables

| Flag | Env Var | Default | Description |
| :--- | :--- | :--- | :--- |
| `--photoshop-version` | `PHOTOSHOP_MCP_VERSION` | auto | Target Photoshop release year (e.g. `2027`) |
| `--photoshop-exe` | `PHOTOSHOP_MCP_EXE` | auto | Explicit path to `Photoshop.exe` or macOS binary |
| `--port` | `PHOTOSHOP_MCP_PORT` | `48741` | Loopback port for the CEP live bridge |
| `--transport` | `PHOTOSHOP_MCP_TRANSPORT` | `auto` | Bridge transport (`auto`, `cep`, `cli`) |
| `--allow-eval` | `PHOTOSHOP_MCP_ALLOW_EVAL` | `false` | Enable raw `ps_eval_script` tool |
| `--timeout-ms` | — | `60000` | Default operation timeout in milliseconds |

## Security

- The local CEP bridge binds strictly to `127.0.0.1` (loopback only).
- Raw `ps_eval_script` execution is disabled by default and requires explicit `--allow-eval` opt-in.
- All document opens and exports validate input paths and create missing output directories safely.

## License

MIT License — see [LICENSE](LICENSE).
