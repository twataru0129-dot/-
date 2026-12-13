const sharp = require('sharp');
const path = require('path');

async function main() {
  const p = path.join(__dirname, '..', '..', '_incoming_batch10_remake', 'nameframe_421_transparent.png');
  const { data, info } = await sharp(p).raw().ensureAlpha().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const isLow = new Uint8Array(width*height);
  for (let i = 0; i < width*height; i++) {
    const a = data[i*channels+3];
    if (a > 0 && a <= 40) isLow[i] = 1;
  }
  // connected components (8-connectivity)
  const visited = new Uint8Array(width*height);
  const clusters = [];
  for (let start = 0; start < width*height; start++) {
    if (!isLow[start] || visited[start]) continue;
    const stack = [start];
    visited[start] = 1;
    let minX=width, maxX=0, minY=height, maxY=0, count=0;
    let sumR=0,sumG=0,sumB=0,sumA=0;
    while (stack.length) {
      const idx = stack.pop();
      const x = idx % width, y = Math.floor(idx/width);
      count++;
      minX=Math.min(minX,x); maxX=Math.max(maxX,x);
      minY=Math.min(minY,y); maxY=Math.max(maxY,y);
      sumR+=data[idx*channels]; sumG+=data[idx*channels+1]; sumB+=data[idx*channels+2]; sumA+=data[idx*channels+3];
      for (let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) {
        if (dx===0&&dy===0) continue;
        const nx=x+dx, ny=y+dy;
        if (nx<0||nx>=width||ny<0||ny>=height) continue;
        const nIdx = ny*width+nx;
        if (isLow[nIdx] && !visited[nIdx]) { visited[nIdx]=1; stack.push(nIdx); }
      }
    }
    clusters.push({count, minX,maxX,minY,maxY, avgR:(sumR/count).toFixed(0), avgG:(sumG/count).toFixed(0), avgB:(sumB/count).toFixed(0), avgA:(sumA/count).toFixed(1)});
  }
  clusters.sort((a,b)=>b.count-a.count);
  console.log('total clusters:', clusters.length);
  console.log('top 20 by size:');
  for (const c of clusters.slice(0,20)) {
    console.log(JSON.stringify(c));
  }
  console.log('clusters with count <= 5 (candidate stray fragments):', clusters.filter(c=>c.count<=5).length);
  for (const c of clusters.filter(c=>c.count<=5)) console.log('SMALL:', JSON.stringify(c));
}
main().catch(e=>{console.error(e);process.exit(1);});
