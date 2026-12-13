const sharp = require('sharp');
const path = require('path');
const FRAMES = [419,420,421,425];
async function main() {
  for (const num of FRAMES) {
    const p = path.join(__dirname, '..', '..', '_incoming_batch10_remake', `nameframe_${num}_transparent.png`);
    const { data, info } = await sharp(p).raw().ensureAlpha().toBuffer({ resolveWithObject: true });
    const { width, height, channels } = info;
    let minX=width,maxX=-1,minY=height,maxY=-1;
    for (let y=0;y<height;y++) for (let x=0;x<width;x++) {
      const a = data[(y*width+x)*channels+3];
      if (a>12) { if(x<minX)minX=x; if(x>maxX)maxX=x; if(y<minY)minY=y; if(y>maxY)maxY=y; }
    }
    const bboxW = maxX-minX+1, bboxH = maxY-minY+1;
    console.log(`No.${num}: source ${width}x${height}, content bbox [${minX},${minY}]-[${maxX},${maxY}] = ${bboxW}x${bboxH} (${(bboxW/width*100).toFixed(2)}% x ${(bboxH/height*100).toFixed(2)}%), bbox aspect=${(bboxW/bboxH).toFixed(4)}`);
  }
}
main().catch(e=>{console.error(e);process.exit(1);});
