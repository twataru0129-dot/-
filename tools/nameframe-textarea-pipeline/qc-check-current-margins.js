const sharp = require('sharp');
const path = require('path');
const FRAMES = [412,414,415,419,420,421,422,423,424,425];
async function main() {
  for (const num of FRAMES) {
    const p = path.join(__dirname, '..', '..', 'assets', 'nameframes', `name_frame_${num}.webp`);
    const { data, info } = await sharp(p).raw().ensureAlpha().toBuffer({ resolveWithObject: true });
    const { width, height, channels } = info;
    let minX=width,maxX=-1,minY=height,maxY=-1;
    for (let y=0;y<height;y++) for (let x=0;x<width;x++) {
      const a = data[(y*width+x)*channels+3];
      if (a>12) { if(x<minX)minX=x; if(x>maxX)maxX=x; if(y<minY)minY=y; if(y>maxY)maxY=y; }
    }
    const bboxW = maxX-minX+1, bboxH = maxY-minY+1;
    console.log(`No.${num}: canvas ${width}x${height}, content bbox ${bboxW}x${bboxH} (${(bboxW/width*100).toFixed(1)}% x ${(bboxH/height*100).toFixed(1)}%), left margin ${(minX/width*100).toFixed(2)}%, right margin ${((width-1-maxX)/width*100).toFixed(2)}%, top margin ${(minY/height*100).toFixed(2)}%, bottom margin ${((height-1-maxY)/height*100).toFixed(2)}%`);
  }
}
main().catch(e=>{console.error(e);process.exit(1);});
