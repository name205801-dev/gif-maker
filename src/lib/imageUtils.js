export function loadImage(fileOrUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    if (fileOrUrl instanceof File || fileOrUrl instanceof Blob) {
      img.src = URL.createObjectURL(fileOrUrl);
    } else {
      img.src = fileOrUrl;
    }
  });
}

function wrapText(ctx, text, maxWidth) {
  const paragraphs = text.split('\n');
  const lines = [];

  paragraphs.forEach(paragraph => {
    // If it's just an empty line from \n\n, preserve it
    if (paragraph.trim() === '') {
      lines.push('');
      return;
    }
    
    // Split by space for normal word wrap
    const words = paragraph.split(' ');
    if (words.length === 0) return;

    let currentLine = words[0];
    for (let i = 1; i < words.length; i++) {
        const word = words[i];
        const width = ctx.measureText(currentLine + " " + word).width;
        if (width < maxWidth) {
            currentLine += " " + word;
        } else {
            lines.push(currentLine);
            currentLine = word;
        }
    }
    lines.push(currentLine);
  });
  
  return lines;
}

export function processImage(img, options) {
  const { 
    targetSize, 
    lines, 
    fontFamily, 
    fontSizeScale, 
    bgColor, 
    watermarkImg, 
    watermarkText,
    wmFontFamily,
    wmFontSizeScale,
    wmFontColor
  } = options;
  const [tWidth, tHeight] = targetSize;

  const canvas = document.createElement('canvas');
  canvas.width = tWidth;
  canvas.height = tHeight;
  const ctx = canvas.getContext('2d');

  // ImageOps.fit logic (center crop)
  const imgRatio = img.width / img.height;
  const targetRatio = tWidth / tHeight;

  let drawWidth = tWidth;
  let drawHeight = tHeight;
  let offsetX = 0;
  let offsetY = 0;

  if (imgRatio > targetRatio) {
    drawWidth = tHeight * imgRatio;
    offsetX = (tWidth - drawWidth) / 2;
  } else {
    drawHeight = tWidth / imgRatio;
    offsetY = (tHeight - drawHeight) / 2;
  }

  // Draw base image
  ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);

  // Helper for Hex to RGBA
  function hexToRgba(hex, alpha) {
    let r = 0, g = 0, b = 0;
    if (hex && hex.startsWith('#')) {
        if (hex.length === 4) {
            r = "0x" + hex[1] + hex[1];
            g = "0x" + hex[2] + hex[2];
            b = "0x" + hex[3] + hex[3];
        } else if (hex.length === 7) {
            r = "0x" + hex[1] + hex[2];
            g = "0x" + hex[3] + hex[4];
            b = "0x" + hex[5] + hex[6];
        }
    }
    return `rgba(${+r}, ${+g}, ${+b}, ${alpha})`;
  }

  // Identify valid lines before rendering
  const validLines = lines ? lines.filter(l => l.text.trim() !== '') : [];
  const hasSubtitle = validLines.length > 0;

  if (hasSubtitle) {
    // Layout variables
    const paddingX = Math.floor(tWidth * 0.05); // Left margin (5% of width)
    const maxWidth = tWidth - (paddingX * 2);
    
    // Base font size is 7.5% of width, scaled by user preference
    const baseFontSize = Math.floor(tWidth * 0.075); 
    const fontSize = Math.floor(baseFontSize * (fontSizeScale / 100));
    const lineHeight = fontSize * 1.3;
    
    // Font setup
    const safeFontFamily = fontFamily || 'Pretendard';
    ctx.font = `900 ${fontSize}px "${safeFontFamily}", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif`;
    
    // Process wrapping for each logical line provided by the user while preserving associated colors
    let wrappedLines = [];
    validLines.forEach(lineObj => {
       const wLines = wrapText(ctx, lineObj.text.trimEnd(), maxWidth);
       wLines.forEach(wl => {
           if(wl.trim() !== '') {
               wrappedLines.push({ text: wl, color: lineObj.color });
           }
       });
    });

    // Calculate background height dynamically based strictly on wrapped lines
    const totalTextHeight = wrappedLines.length * lineHeight;
    // Exactly fits text height plus bottom margin and some top padding (reduced by half a character)
    const bottomMargin = Math.floor(tHeight * 0.05);
    const gradHeight = totalTextHeight + bottomMargin + (fontSize * 0.5); 
    const gradY = tHeight - gradHeight;
    
    // --- 1. Background Fill ---
    // Dark linear gradient (bottom base) - Smoothed out with extra stops to prevent banding
    const baseGrad = ctx.createLinearGradient(0, gradY, 0, tHeight);
    baseGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    baseGrad.addColorStop(0.2, 'rgba(5, 5, 8, 0.2)');
    baseGrad.addColorStop(0.4, 'rgba(8, 8, 12, 0.45)');
    baseGrad.addColorStop(0.6, 'rgba(10, 10, 15, 0.7)');
    baseGrad.addColorStop(0.8, 'rgba(15, 15, 20, 0.9)');
    baseGrad.addColorStop(1, 'rgba(15, 15, 25, 1)');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, gradY, tWidth, gradHeight);

    // Radial corner accent driven by user bgColor - Spooothed stops to prevent "tree rings"
    const radialGrad = ctx.createRadialGradient(0, tHeight, 0, 0, tHeight, tWidth * 0.7);
    const accentColorValue = bgColor || '#173185';
    radialGrad.addColorStop(0, hexToRgba(accentColorValue, 0.95));
    radialGrad.addColorStop(0.2, hexToRgba(accentColorValue, 0.7));
    radialGrad.addColorStop(0.5, hexToRgba(accentColorValue, 0.3));
    radialGrad.addColorStop(0.8, hexToRgba(accentColorValue, 0.05));
    radialGrad.addColorStop(1, hexToRgba(accentColorValue, 0));
    ctx.fillStyle = radialGrad;
    ctx.fillRect(0, gradY, tWidth, gradHeight);

    // --- 2. Draw Text ---
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    
    // Position text aligned to the left padding, sticking slightly above the bottom boundary
    const startY = tHeight - bottomMargin - ((wrappedLines.length - 1) * lineHeight);
    
    // Strong stroke/shadow for maximum readability against background noise
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    // Outer black stroke
    ctx.lineWidth = Math.max(6, fontSize * 0.15); 
    ctx.strokeStyle = 'rgba(0,0,0,1)';
    // Drop shadow
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = Math.floor(fontSize * 0.2);
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 3;

    wrappedLines.forEach((lineObj, index) => {
      const textY = startY + (index * lineHeight);
      
      // Use explicit per-line color from user
      ctx.fillStyle = lineObj.color || 'white';

      ctx.strokeText(lineObj.text, paddingX, textY);
      // Remove shadow for the text fill to keep it perfectly crisp
      ctx.shadowColor = 'transparent';
      ctx.fillText(lineObj.text, paddingX, textY);
      // Restore shadow for next line's stroke
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
    });

    // Reset shadow globally
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
  }

  // --- 3. Watermark ---
  if (watermarkImg) {
    const wmTargetW = tWidth * 0.15;
    const wmTargetH = watermarkImg.height * (wmTargetW / watermarkImg.width);
    // Draw with slight padding if it's a custom image
    ctx.drawImage(watermarkImg, tWidth - wmTargetW - 15, 15, wmTargetW, wmTargetH);
  } else if (watermarkText && watermarkText.trim() !== '') {
    // Mock MBC top-right blue box watermark
    const baseWmFontSize = Math.max(16, Math.floor(tWidth * 0.04));
    const wmFontSize = Math.floor(baseWmFontSize * ((wmFontSizeScale || 100) / 100));
    const safeWmFontFamily = wmFontFamily || 'Pretendard';
    
    ctx.font = `800 ${wmFontSize}px "${safeWmFontFamily}", "Malgun Gothic", sans-serif`;
    
    const textWidth = ctx.measureText(watermarkText).width;
    const paddingX = Math.floor(tWidth * 0.025);
    const paddingY = Math.floor(tWidth * 0.015);
    
    const boxWidth = textWidth + (paddingX * 2);
    const boxHeight = wmFontSize + (paddingY * 2);
    const boxX = tWidth - boxWidth;
    const boxY = 0; // Stick to top-right corner exactly
    
    // Draw blue rectangle background
    ctx.fillStyle = bgColor || '#173185'; // User's selected accent color
    ctx.fillRect(boxX, boxY, boxWidth, boxHeight);
    
    // Draw text
    ctx.fillStyle = wmFontColor || 'white';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    // Optical vertical centering adjustment depending on browser font-metrics
    const textOpticalY = boxY + (boxHeight / 2) + (wmFontSize * 0.05); 
    
    ctx.fillText(watermarkText, boxX + (boxWidth / 2), textOpticalY);
  }

  return ctx.getImageData(0, 0, tWidth, tHeight);
}
