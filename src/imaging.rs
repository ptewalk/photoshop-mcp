use crate::error::{PhotoshopMcpError, Result};
use image::codecs::jpeg::JpegEncoder;
use image::imageops::{self, FilterType};
use image::{Rgb, RgbImage};
use serde::Serialize;
use std::collections::HashMap;
use std::fs::File;
use std::io::BufWriter;
use std::path::Path;

type ColorBucketKey = (u8, u8, u8);
type ColorBucketAcc = (u64, u64, u64, u64);

#[derive(Debug, Clone, Serialize)]
pub struct DominantColor {
    pub hex: String,
    pub r: u8,
    pub g: u8,
    pub b: u8,
    pub ratio: f64,
}

#[derive(Debug, Clone, Serialize)]
pub struct ImageAnalysisReport {
    pub width: u32,
    pub height: u32,
    pub aspect_ratio: f64,
    pub mean_luma: f64,
    pub contrast_std_dev: f64,
    pub clipped_shadows_pct: f64,
    pub clipped_highlights_pct: f64,
    pub avg_saturation: f64,
    pub luma_histogram_16: Vec<f64>,
    pub dominant_colors: Vec<DominantColor>,
}

pub fn convert_png_to_jpeg(png_path: &Path, jpg_path: &Path, quality: u8) -> Result<()> {
    let img = image::open(png_path)
        .map_err(|e| PhotoshopMcpError::Image(format!("Failed to read PNG: {e}")))?
        .to_rgb8();
    if let Some(parent) = jpg_path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    let file = File::create(jpg_path)?;
    let writer = BufWriter::new(file);
    let mut enc = JpegEncoder::new_with_quality(writer, quality);
    enc.encode_image(&img)
        .map_err(|e| PhotoshopMcpError::Image(format!("Failed to encode JPEG: {e}")))?;
    Ok(())
}

pub fn convert_png_to_webp(png_path: &Path, webp_path: &Path) -> Result<()> {
    let img = image::open(png_path)
        .map_err(|e| PhotoshopMcpError::Image(format!("Failed to read PNG: {e}")))?;
    if let Some(parent) = webp_path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    img.save(webp_path)
        .map_err(|e| PhotoshopMcpError::Image(format!("Failed to encode WebP: {e}")))?;
    Ok(())
}

pub fn stitch_contact_sheet(
    frame_paths: &[impl AsRef<Path>],
    out_path: &Path,
    cols: u32,
    tile_width: u32,
    quality: u8,
) -> Result<(u32, u32)> {
    if frame_paths.is_empty() {
        return Err(PhotoshopMcpError::InvalidParams(
            "At least one image is required".to_string(),
        ));
    }
    let cols = cols.max(1).min(frame_paths.len() as u32);
    let rows = (frame_paths.len() as u32).div_ceil(cols);
    let first = image::open(frame_paths[0].as_ref())
        .map_err(|e| PhotoshopMcpError::Image(format!("Failed to open image 0: {e}")))?;
    let aspect = first.height() as f64 / first.width().max(1) as f64;
    let tile_w = tile_width.max(64);
    let tile_h = ((tile_w as f64) * aspect).round().max(64.0) as u32;
    let pad = 8u32;

    let total_w = cols * tile_w + (cols + 1) * pad;
    let total_h = rows * tile_h + (rows + 1) * pad;
    let mut canvas = RgbImage::from_pixel(total_w, total_h, Rgb([18, 21, 28]));

    for (idx, path) in frame_paths.iter().enumerate() {
        let img = image::open(path.as_ref())
            .map_err(|e| PhotoshopMcpError::Image(format!("Failed to open image {idx}: {e}")))?
            .to_rgb8();
        let resized = imageops::resize(&img, tile_w, tile_h, FilterType::Triangle);
        let col = (idx as u32) % cols;
        let row = (idx as u32) / cols;
        let x = pad + col * (tile_w + pad);
        let y = pad + row * (tile_h + pad);
        imageops::overlay(&mut canvas, &resized, x as i64, y as i64);
    }

    if let Some(parent) = out_path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    let ext = out_path
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("jpg")
        .to_ascii_lowercase();
    if ext == "png" {
        canvas
            .save(out_path)
            .map_err(|e| PhotoshopMcpError::Image(format!("Failed to save PNG sheet: {e}")))?;
    } else {
        let file = File::create(out_path)?;
        let writer = BufWriter::new(file);
        let mut enc = JpegEncoder::new_with_quality(writer, quality);
        enc.encode_image(&canvas)
            .map_err(|e| PhotoshopMcpError::Image(format!("Failed to save JPEG sheet: {e}")))?;
    }
    Ok((total_w, total_h))
}

pub fn extract_image_palette(path: &Path, max_colors: usize) -> Result<Vec<DominantColor>> {
    let img = image::open(path)
        .map_err(|e| PhotoshopMcpError::Image(format!("Failed to read image: {e}")))?
        .to_rgb8();
    Ok(extract_palette_from_rgb(&img, max_colors))
}

fn extract_palette_from_rgb(img: &RgbImage, max_colors: usize) -> Vec<DominantColor> {
    let small = imageops::resize(img, 128, 128, FilterType::Triangle);
    let mut buckets: HashMap<ColorBucketKey, ColorBucketAcc> = HashMap::new();
    let total = (small.width() as u64) * (small.height() as u64);

    for px in small.pixels() {
        let key = (px[0] >> 4, px[1] >> 4, px[2] >> 4);
        let entry = buckets.entry(key).or_insert((0, 0, 0, 0));
        entry.0 += px[0] as u64;
        entry.1 += px[1] as u64;
        entry.2 += px[2] as u64;
        entry.3 += 1;
    }

    let mut ranked: Vec<(u64, u8, u8, u8)> = buckets
        .into_values()
        .map(|(sr, sg, sb, c)| (c, (sr / c) as u8, (sg / c) as u8, (sb / c) as u8))
        .collect();
    ranked.sort_by_key(|a| std::cmp::Reverse(a.0));

    let mut chosen: Vec<DominantColor> = Vec::new();
    for (count, r, g, b) in ranked {
        let too_close = chosen.iter().any(|c| {
            let dr = (c.r as i32 - r as i32).abs();
            let dg = (c.g as i32 - g as i32).abs();
            let db = (c.b as i32 - b as i32).abs();
            dr + dg + db < 42
        });
        if too_close {
            continue;
        }
        let ratio = ((count as f64 / total.max(1) as f64) * 1000.0).round() / 1000.0;
        chosen.push(DominantColor {
            hex: format!("#{r:02X}{g:02X}{b:02X}"),
            r,
            g,
            b,
            ratio,
        });
        if chosen.len() >= max_colors.max(1) {
            break;
        }
    }
    chosen
}

pub fn analyze_image_file(path: &Path, max_colors: usize) -> Result<ImageAnalysisReport> {
    let raw = image::open(path)
        .map_err(|e| PhotoshopMcpError::Image(format!("Failed to read image: {e}")))?;
    let width = raw.width();
    let height = raw.height();
    let rgb = raw.to_rgb8();
    let small = imageops::resize(&rgb, 256, 256, FilterType::Triangle);
    let total = (small.width() as f64) * (small.height() as f64);

    let mut sum_luma = 0.0f64;
    let mut sum_luma_sq = 0.0f64;
    let mut sum_sat = 0.0f64;
    let mut shadow_clip = 0u64;
    let mut high_clip = 0u64;
    let mut bins = [0u64; 16];

    for px in small.pixels() {
        let r = px[0] as f64;
        let g = px[1] as f64;
        let b = px[2] as f64;
        let luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        sum_luma += luma;
        sum_luma_sq += luma * luma;
        if luma <= 5.0 {
            shadow_clip += 1;
        }
        if luma >= 250.0 {
            high_clip += 1;
        }
        let bin = ((luma / 16.0).floor() as usize).min(15);
        bins[bin] += 1;

        let max_c = r.max(g).max(b);
        let min_c = r.min(g).min(b);
        let sat = if max_c > 0.0 {
            (max_c - min_c) / max_c
        } else {
            0.0
        };
        sum_sat += sat;
    }

    let mean = sum_luma / total.max(1.0);
    let variance = (sum_luma_sq / total.max(1.0) - mean * mean).max(0.0);
    let std_dev = variance.sqrt();
    let hist: Vec<f64> = bins
        .iter()
        .map(|&c| ((c as f64 / total.max(1.0)) * 1000.0).round() / 1000.0)
        .collect();
    let dominant_colors = extract_palette_from_rgb(&rgb, max_colors);

    Ok(ImageAnalysisReport {
        width,
        height,
        aspect_ratio: ((width as f64 / height.max(1) as f64) * 1000.0).round() / 1000.0,
        mean_luma: (mean * 100.0).round() / 100.0,
        contrast_std_dev: (std_dev * 100.0).round() / 100.0,
        clipped_shadows_pct: (((shadow_clip as f64 / total.max(1.0)) * 10000.0).round()) / 100.0,
        clipped_highlights_pct: (((high_clip as f64 / total.max(1.0)) * 10000.0).round()) / 100.0,
        avg_saturation: ((sum_sat / total.max(1.0)) * 1000.0).round() / 1000.0,
        luma_histogram_16: hist,
        dominant_colors,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn analyzes_image_and_stitches_sheet() {
        let dir = std::env::temp_dir().join("photoshop-mcp-img-test");
        let _ = std::fs::create_dir_all(&dir);
        let f1 = dir.join("l1.png");
        let f2 = dir.join("l2.png");
        let out = dir.join("sheet.jpg");
        RgbImage::from_pixel(320, 180, Rgb([49, 168, 255]))
            .save(&f1)
            .unwrap();
        RgbImage::from_pixel(320, 180, Rgb([14, 18, 28]))
            .save(&f2)
            .unwrap();
        let (w, h) = stitch_contact_sheet(&[&f1, &f2], &out, 2, 160, 90).unwrap();
        assert!(out.is_file());
        assert_eq!(w, 2 * 160 + 3 * 8);
        assert_eq!(h, 90 + 2 * 8);
        let report = analyze_image_file(&out, 4).unwrap();
        assert_eq!(report.width, w);
        assert_eq!(report.luma_histogram_16.len(), 16);
        assert!(report.dominant_colors.len() >= 2);
        let _ = std::fs::remove_dir_all(&dir);
    }
}
