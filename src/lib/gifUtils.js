import { GIFEncoder, quantize, applyPalette } from 'gifenc';

export async function createGif(framesImageData, speed) {
  // Initialize the encoder
  const encoder = new GIFEncoder();

  for (let i = 0; i < framesImageData.length; i++) {
    const imgData = framesImageData[i];
    const { data, width, height } = imgData;

    // Quantize standard RGBA to maximum 256 colors
    // rgb444 format balances speed and quality
    const palette = quantize(data, 256, { format: 'rgb444' });
    const index = applyPalette(data, palette);

    // Write frame
    encoder.writeFrame(index, width, height, {
      palette,
      delay: speed,
    });
  }

  // Finish encoding
  encoder.finish();

  // Get the byte array representing the final GIF
  const buffer = encoder.bytes();
  return new Blob([buffer], { type: 'image/gif' });
}
