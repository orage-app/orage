// Where a CSS `linear-gradient(<angle>deg, …)` starts and ends in a box, in the box's own points
// (for an SVG gradient in userSpaceOnUse units). As in CSS: 0deg points up, angles turn clockwise,
// and the line runs through the centre, just long enough for the far corners to sit on 0% and 100%.
export function cssGradientLine(angle: number, width: number, height: number) {
  const radians = (angle * Math.PI) / 180;
  const dx = Math.sin(radians);
  const dy = -Math.cos(radians);
  const half = (Math.abs(width * dx) + Math.abs(height * dy)) / 2;
  return {
    x1: width / 2 - dx * half,
    y1: height / 2 - dy * half,
    x2: width / 2 + dx * half,
    y2: height / 2 + dy * half,
  };
}
