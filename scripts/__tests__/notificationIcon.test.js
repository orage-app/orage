const path = require('node:path');
const sharp = require('sharp');

// Android draws the notification icon as a 24dp shape with 2dp of padding: at 96px, an 80px logo
// with 8px around it. A too-wide margin for the bold outline once shrank it to 76px.
async function logoBox(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data[(y * info.width + x) * 4 + 3] > 128) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
    }
  }
  return { size: info.width, x0, y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

describe('notification icon', () => {
  it('fills its 80px content area inside the 8px padding', async () => {
    const box = await logoBox(path.join(__dirname, '../../assets/notification-icon.png'));
    expect(box.size).toBe(96);
    expect(Math.max(box.width, box.height)).toBeGreaterThanOrEqual(79);
    expect(Math.min(box.x0, box.y0)).toBeGreaterThanOrEqual(8);
    expect(box.x0 + box.width).toBeLessThanOrEqual(88);
    expect(box.y0 + box.height).toBeLessThanOrEqual(88);
  });
});
