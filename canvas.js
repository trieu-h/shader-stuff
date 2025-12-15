const WIDTH = 400;
const HEIGHT = 400;

let canvas = document.getElementById("canvas");

if (!canvas) {
  throw Error("Canvas not found");
}

canvas.width = WIDTH;
canvas.height = HEIGHT;

let ctx = canvas.getContext("2d");
let imageData = ctx.getImageData(0, 0, WIDTH, HEIGHT);
let data = imageData.data;

const RED = { r: 255, g: 0, b: 0 };
const BLUE = { r: 0, g: 0, b: 255 };

const L = 20;
const S = 5;
const frequency = (2 * Math.PI) / L;

function pixelColor(x, elapsed) {
  let t = Math.sin((x + elapsed * S) * frequency);
  t = (t + 1) / 2; // Normalized since Math.sin returns a value in range [-1; 1]

  return {
    r: lerp(RED.r, BLUE.r, t),
    g: lerp(RED.g, BLUE.g, t),
    b: lerp(RED.b, BLUE.b, t),
  };
}

function lerp(a, b, t) {
  return (b - a) * t + a
}

let start;
function step(timestamp) {
  if (!start) {
    start = timestamp;
  }

  const elapsed = timestamp - start;
  drawOneFrame(elapsed);
  requestAnimationFrame(step);
}

requestAnimationFrame(step)

function drawOneFrame(elapsed) {
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      let i = (y * WIDTH + x) * 4 ;
      const col = pixelColor(x, elapsed);

      data[i] = col.r;
      data[i+1] = col.g;
      data[i+2] = col.b;
      data[i+3] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

drawOneFrame();

