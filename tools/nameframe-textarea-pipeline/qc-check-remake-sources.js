const sharp = require('sharp');
const path = require('path');

const FRAMES = [419, 420, 421, 425];
const SRC_DIR = path.join(__dirname, '..', '..', '..', '..', '..', 'batch10-wt', '_incoming_batch10_remake');

async function main() {
  for (const num of FRAMES) {
    const p = path.join(__dirname, '..', '..', '_incoming_batch10_remake', `nameframe_${num}_transparent.png`);
    const { data, info } = await sharp(p).raw().ensureAlpha().toBuffer({ resolveWithObject: true });
    const { width, height, channels } = info;
    console.log(`\n=== No.${num} (${width}x${height}, ch=${channels}) ===`);
    console.log('aspect ratio:', (width/height).toFixed(4), 'vs 3.0000 target');

    // center pixel alpha
    const cx = Math.floor(width/2), cy = Math.floor(height/2);
    const cIdx = (cy*width+cx)*channels;
    console.log('center pixel alpha:', data[cIdx+3]);

    // corner pixels (outer background) alpha
    const corners = [[0,0],[width-1,0],[0,height-1],[width-1,height-1]];
    for (const [x,y] of corners) {
      const idx = (y*width+x)*channels;
      console.log(`corner (${x},${y}) alpha:`, data[idx+3]);
    }

    // scan for near-white low-alpha fringe pixels (alpha 1-40, RGB all > 200)
    let fringeCount = 0;
    let lowAlphaCount = 0;
    const fringeSamples = [];
    for (let i = 0; i < width*height; i++) {
      const o = i*channels;
      const a = data[o+3];
      if (a > 0 && a <= 40) {
        lowAlphaCount++;
        const r = data[o], g = data[o+1], b = data[o+2];
        if (r > 200 && g > 200 && b > 200) {
          fringeCount++;
          if (fringeSamples.length < 10) fringeSamples.push({x: i%width, y: Math.floor(i/width), r,g,b,a});
        }
      }
    }
    console.log('low-alpha (1-40) pixel count:', lowAlphaCount, '| near-white fringe among them:', fringeCount);
    if (fringeSamples.length) console.log('fringe samples:', JSON.stringify(fringeSamples));

    // isolated opaque pixel scan (opaque pixel with all 8 neighbors alpha<=12) -- stray fragments
    let isolatedCount = 0;
    const isolatedSamples = [];
    for (let y = 1; y < height-1; y++) {
      for (let x = 1; x < width-1; x++) {
        const idx = y*width+x;
        const a = data[idx*channels+3];
        if (a <= 12) continue;
        let allNeighborsLow = true;
        for (let dy=-1; dy<=1 && allNeighborsLow; dy++) {
          for (let dx=-1; dx<=1; dx++) {
            if (dx===0 && dy===0) continue;
            const nIdx = (y+dy)*width+(x+dx);
            if (data[nIdx*channels+3] > 12) { allNeighborsLow = false; break; }
          }
        }
        if (allNeighborsLow) {
          isolatedCount++;
          if (isolatedSamples.length < 10) isolatedSamples.push({x,y,a});
        }
      }
    }
    console.log('isolated opaque single pixels (stray fragments):', isolatedCount);
    if (isolatedSamples.length) console.log('samples:', JSON.stringify(isolatedSamples));

    // center-column clearance measurement (same convention as prior rounds)
    const alphaAt = (x,y) => data[(y*width+x)*channels+3];
    let topReach = 0; // lowest y (from top) where alpha>12, as %
    for (let y = 0; y < height; y++) {
      if (alphaAt(cx, y) > 12) topReach = y;
    }
    // we want: top-center decoration's lowest opaque pixel scanning from top half
    let topLowest = -1;
    for (let y = 0; y < Math.floor(height/2); y++) {
      if (alphaAt(cx,y) > 12) topLowest = y;
    }
    let bottomHighest = -1; // topmost (smallest y) opaque pixel of the bottom-center decoration
    for (let y = Math.floor(height/2); y < height; y++) {
      if (alphaAt(cx,y) > 12) { bottomHighest = y; break; }
    }
    const topPct = topLowest >= 0 ? (topLowest/height*100) : 0;
    const bottomPct = bottomHighest >= 0 ? (bottomHighest/height*100) : 100;
    console.log(`center column: top decoration lowest opaque px = ${topLowest} (${topPct.toFixed(1)}%), bottom decoration highest opaque px = ${bottomHighest} (${bottomPct.toFixed(1)}%), gap = ${(bottomPct-topPct).toFixed(1)}%`);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
