// Helpers of the end to end tests of the 3D map: what a screenshot of the map
// shows, the mouse over a node, a drag

// The pixels of a screenshot of the map of a color, decoded in the page: the
// nodes of a state (busy: orange, alive: green, suspected: red) or the lines
// of the links (violet). Their positions, the center and the width of their
// bounding box; null when there is none. The texts and selectors laid over the
// map are hidden: the color scale of the links is violet too
export async function mapPixels (page, canvas, color) {
  const png = await canvas.screenshot({style: '#nodeInfo, #linksInfo, #cameraInfo, #linksBar { visibility: hidden; }'})
  return page.evaluate(async ({url, color}) => {
    const colors = {
      busy: (r, g, b) => r > 180 && g > 70 && g < 170 && b < 90,
      alive: (r, g, b) => r < 80 && g > 170 && b > 30 && b < 110,
      suspected: (r, g, b) => r > 200 && g > 20 && g < 80 && b > 20 && b < 80,
      violet: (r, g, b) => r > 90 && r > g && b > r + 20 && b > g + 20,
    }
    const test = colors[color]
    const image = new Image()
    image.src = url
    await image.decode()
    const context = Object.assign(document.createElement('canvas'), {width: image.width, height: image.height}).getContext('2d')
    context.drawImage(image, 0, 0)
    const {data, width, height} = context.getImageData(0, 0, image.width, image.height)
    const points = []
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = 4 * (y * width + x)
        if (test(data[i], data[i + 1], data[i + 2])) points.push([x, y])
      }
    }
    if (points.length === 0) return null
    const xs = points.map(point => point[0])
    const ys = points.map(point => point[1])
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    return {points, x: (left + right) / 2, y: (top + bottom) / 2, width: right - left}
  }, {url: 'data:image/png;base64,' + png.toString('base64'), color})
}

// The Busy nodes (orange) of a screenshot of the map
export function busyNodes (page, canvas) {
  return mapPixels(page, canvas, 'busy')
}

// puts the mouse over the node of a pixel: the nodes are about 2 pixels wide,
// a few positions around it are tried. Returns the position over the node
export async function hoverNode (page, box, [x, y]) {
  for (const dy of [0.5, 0, 1, -0.5]) {
    for (const dx of [0.5, 0, 1, -0.5]) {
      await page.mouse.move(box.x + x + dx, box.y + y + dy)
      if (await page.locator('#nodeInfo').innerText()) {
        return [x + dx, y + dy]
      }
    }
  }
  return null
}

export async function drag (page, box, from, to, button) {
  await page.mouse.move(box.x + from[0], box.y + from[1])
  await page.mouse.down({button})
  await page.mouse.move(box.x + to[0], box.y + to[1], {steps: 5})
  await page.mouse.up({button})
}
