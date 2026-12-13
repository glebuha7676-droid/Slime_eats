(() => {
  'use strict';

  // Blend the end into the start once, in premultiplied alpha, so upright cave
  // ledges can repeat without turning formations upside down or doubling alpha.
  const loopTextures = new WeakMap();
  const solidEdgeTextures = new WeakMap();
  let solidEdgeFilter;
  function solidEdges(image) {
    if (solidEdgeTextures.has(image)) return solidEdgeTextures.get(image);
    if (!solidEdgeFilter) {
      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
      svg.setAttribute('aria-hidden', 'true');
      svg.style.position = 'absolute';
      const filter = document.createElementNS(ns, 'filter');
      filter.id = 'cave-solid-alpha-v15';
      filter.setAttribute('color-interpolation-filters', 'sRGB');
      const transfer = document.createElementNS(ns, 'feComponentTransfer');
      const alpha = document.createElementNS(ns, 'feFuncA');
      alpha.setAttribute('type', 'linear');
      alpha.setAttribute('slope', '64'); alpha.setAttribute('intercept', '-62');
      transfer.append(alpha); filter.append(transfer); svg.append(filter);
      document.body.append(svg);
      solidEdgeFilter = `url(#${filter.id})`;
    }
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const c = canvas.getContext('2d');
    c.filter = solidEdgeFilter;
    c.drawImage(image, 0, 0);
    c.filter = 'none';
    Object.assign(canvas, { complete: true, naturalWidth: canvas.width, naturalHeight: canvas.height });
    solidEdgeTextures.set(image, canvas);
    return canvas;
  }
  function uprightLoop(image, fraction, opaque = false) {
    let cached = loopTextures.get(image);
    if (!cached) { cached = new Map(); loopTextures.set(image, cached); }
    const key = `${fraction}:${opaque}`;
    if (cached.has(key)) return cached.get(key);
    const width = image.naturalWidth, height = image.naturalHeight;
    const overlap = Math.max(1, Math.min(Math.floor(height / 3), Math.round(height * fraction)));
    const period = height - overlap;
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = period;
    const c = canvas.getContext('2d');
    c.drawImage(image, 0, 0, width, period, 0, 0, width, period);
    const startMask = c.createLinearGradient(0, 0, 0, overlap);
    startMask.addColorStop(0, 'rgba(255,255,255,0)');
    startMask.addColorStop(1, 'rgba(255,255,255,1)');
    c.globalCompositeOperation = 'destination-in';
    c.fillStyle = startMask;
    c.fillRect(0, 0, width, period);

    // Canvas compositing works for file:// images too. Pixel readback would
    // throw SecurityError and stop the whole game frame for local files.
    const endBand = document.createElement('canvas');
    endBand.width = width; endBand.height = overlap;
    const endContext = endBand.getContext('2d');
    endContext.drawImage(image, 0, period, width, overlap, 0, 0, width, overlap);
    const endMask = endContext.createLinearGradient(0, 0, 0, overlap);
    endMask.addColorStop(0, 'rgba(255,255,255,1)');
    endMask.addColorStop(1, 'rgba(255,255,255,0)');
    endContext.globalCompositeOperation = 'destination-in';
    endContext.fillStyle = endMask;
    endContext.fillRect(0, 0, width, overlap);
    c.globalCompositeOperation = 'lighter';
    c.drawImage(endBand, 0, 0);
    if (opaque) {
      c.globalCompositeOperation = 'destination-over';
      c.fillStyle = '#000';
      c.fillRect(0, 0, width, period);
    }
    c.globalCompositeOperation = 'source-over';
    Object.assign(canvas, { complete: true, naturalWidth: width, naturalHeight: period });
    cached.set(key, canvas);
    return canvas;
  }

  function prewarm(layers) {
    for (const layer of layers) {
      const image = layer.image;
      if (!image?.complete || !image.naturalWidth) continue;
      const source = layer.solidEdges ? solidEdges(image) : image;
      if (layer.loopBlend) uprightLoop(source, layer.loopBlend, layer.opaque);
    }
  }

  // Shared device-pixel-aligned edges avoid gaps between consecutive tiles.
  function draw(ctx, { layers, width, height, cameraY = 0, padding = 0 }) {
    const transform = ctx.getTransform();
    const scaleY = Math.abs(transform.d) || 1;
    const snap = y => (Math.round(y * scaleY + transform.f) - transform.f) / scaleY;
    // Keep authored coverage during cinematics. In the normal axis-aligned
    // scene, don't submit texture pixels outside the raster. Two raster pixels
    // of guard preserve bilinear samples even under a fractional camera shake.
    const crop = !padding && transform.a > 0 && transform.d > 0 && !transform.b && !transform.c && ctx.canvas?.width;
    const clipLeft = crop ? (-transform.e - 2) / transform.a : -Infinity;
    const clipRight = crop ? (ctx.canvas.width - transform.e + 2) / transform.a : Infinity;
    const clipTop = crop ? (-transform.f - 2) / transform.d : -Infinity;
    const clipBottom = crop ? (ctx.canvas.height - transform.f + 2) / transform.d : Infinity;
    const alpha = ctx.globalAlpha;
    let count = 0;
    for (const layer of layers) {
      const sourceImage = layer.image;
      if (!sourceImage?.complete || !sourceImage.naturalWidth || !sourceImage.naturalHeight) continue;
      const edgedImage = layer.solidEdges ? solidEdges(sourceImage) : sourceImage;
      const image = layer.loopBlend ? uprightLoop(edgedImage, layer.loopBlend, layer.opaque) : edgedImage;
      const imageWidth = width * (layer.scale || 1);
      const imageX = (width - imageWidth) / 2;
      const tileHeight = image.naturalHeight * imageWidth / image.naturalWidth;
      const scroll = cameraY * layer.speed;
      const first = Math.floor(scroll / tileHeight);
      const offset = first * tileHeight - scroll;
      const left = Math.max(imageX, clipLeft);
      const right = Math.min(imageX + imageWidth, clipRight);
      if (right <= left) continue;
      const sourceX=(left-imageX)*image.naturalWidth/imageWidth;
      const sourceW=Math.min(image.naturalWidth-sourceX,(right-left)*image.naturalWidth/imageWidth);
      ctx.globalAlpha = alpha * (layer.opacity ?? 1);
      const paintTile=(y,h,mirror=false)=>{
        const top=mirror?y:Math.max(y,clipTop),bottom=mirror?y+h:Math.min(y+h,clipBottom);
        if(bottom<=top)return;
        if(left===imageX&&right===imageX+imageWidth&&top===y&&bottom===y+h)ctx.drawImage(image,imageX,y,imageWidth,h);
        else {
          const sourceY=(top-y)*image.naturalHeight/h;
          const sourceH=Math.min(image.naturalHeight-sourceY,(bottom-top)*image.naturalHeight/h);
          ctx.drawImage(image,sourceX,sourceY,sourceW,sourceH,left,top,right-left,bottom-top);
        }
        if(!padding || imageX <= -padding)return;
        const source=Math.min(image.naturalWidth,image.naturalWidth*padding/width);
        ctx.save();ctx.scale(-1,1);ctx.drawImage(image,0,0,source,image.naturalHeight,0,y,padding,h);ctx.restore();
        ctx.save();ctx.translate(width*2,0);ctx.scale(-1,1);ctx.drawImage(image,image.naturalWidth-source,0,source,image.naturalHeight,width-padding,y,padding,h);ctx.restore();
      };
      for (let index = padding && offset > -padding ? -1 : 0; offset + index * tileHeight < height+padding; index += 1) {
        const top = snap(offset + index * tileHeight);
        const bottom = snap(offset + (index + 1) * tileHeight);
        if (!layer.directRepeat && !layer.loopBlend && Math.abs((first + index) % 2) === 1) {
          ctx.save();
          ctx.translate(0, bottom);
          ctx.scale(1, -1);
          paintTile(0,bottom-top,true);
          ctx.restore();
        } else paintTile(top,bottom-top);
        count += 1;
      }
    }
    ctx.globalAlpha = alpha;
    return count;
  }

  // The badge scrolls with the original camera, but its label only needs
  // new pixels when the whole metre changes. Rasterize at the backing size.
  const badges=new WeakMap();
  function drawDepth(ctx, metres, scale) {
    const w=72,h=25,x=10,y=10;
    const ratio=Number.isFinite(scale)&&scale>0?scale:1;
    let badge=badges.get(ctx);
    if(!badge||badge.ratio!==ratio){
      const canvas=document.createElement('canvas');
      canvas.width=Math.ceil(w*ratio);canvas.height=Math.ceil(h*ratio);
      badge={canvas,ink:canvas.getContext('2d'),ratio,metres:null};
      badges.set(ctx,badge);
    }
    if(badge.metres!==metres){
      const {canvas,ink}=badge;
      ink.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
      ink.clearRect(0,0,w,h);
      ink.fillStyle='rgba(11,10,18,.42)';
      ink.beginPath();ink.moveTo(12,0);
      ink.arcTo(w,0,w,h,12);ink.arcTo(w,h,0,h,12);
      ink.arcTo(0,h,0,0,12);ink.arcTo(0,0,w,0,12);
      ink.closePath();ink.fill();
      ink.fillStyle='#fff';ink.font='900 11px system-ui';ink.textAlign='center';
      ink.fillText(`${metres} м`,36,17);
      badge.metres=metres;
    }
    ctx.drawImage(badge.canvas,x,y,w,h);
  }

  window.SlimeWorldBackground = Object.freeze({ draw, drawDepth, prewarm });
})();
