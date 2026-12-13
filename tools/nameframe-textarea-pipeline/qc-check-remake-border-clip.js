const sharp = require('sharp');
const path = require('path');
const FRAMES = [419,420,421,425];
async function main() {
  for (const num of FRAMES) {
    const p = path.join(__dirname, '..', '..', '_incoming_batch10_remake', `nameframe_${num}_transparent.png`);
    const { data, info } = await sharp(p).raw().ensureAlpha().toBuffer({ resolveWithObject: true });
    const { width, height, channels } = info;
    let topEdge=0, bottomEdge=0, leftEdge=0, rightEdge=0;
    for (let x=0;x<width;x++) { if (data[(0*width+x)*channels+3]>12) topEdge++; if (data[((height-1)*width+x)*channels+3]>12) bottomEdge++; }
    for (let y=0;y<height;y++) { if (data[(y*width+0)*channels+3]>12) leftEdge++; if (data[(y*width+(width-1))*channels+3]>12) rightEdge++; }
    console.log(`No.${num}: opaque px on top row=${topEdge}, bottom row=${bottomEdge}, left col=${leftEdge}, right col=${rightEdge} (clip if >0)`);
  }
}
main().catch(e=>{console.error(e);process.exit(1);});
