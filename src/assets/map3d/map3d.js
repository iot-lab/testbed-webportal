import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

var renderer, scene, camera, controls, raycaster, pointer, nodeTexture

// view of a site without a view in SiteCameras: from the south, 50 degrees
// above the horizon, 100 units away from the center of the nodes
const DEFAULT_CAMERA = new THREE.Vector3(0, -76.6, 64.3)

// a click selects the node under the mouse, a drag moves the view: between
// the press and the release of a click, the mouse moves less than this, in
// pixels
const CLICK_MAX_MOVE = 4

// position of the press of the left button, until its release
var pressed

// center of the nodes, in the coordinates of the scene
var nodesCenter = new THREE.Vector3()

// diameter of the nodes, in the unit of their coordinates
const NODE_SIZE = 2

var nodeInfo, container

var selectedCallback

// called with the node under the mouse when it changes, null when the mouse
// leaves the nodes
var hoverCallback

// node under the mouse, null when none
var hoveredNode = null

var objects

// the nodes of the map by network address
var objectsByName = new Map()

// the lines of the links drawn, and the nodes kept bright while the others are
// dimmed: null when none is dimmed
var linesObject
var brightNodes = null

const NODE_OPACITY = 0.9
const DIMMED_OPACITY = 0.25

var window3DWidth, window3DHeight

// list of selected nodes
var selectedNodes = []
// node list used in 3D vue
var mapNodes

// var logInfo

/*
 * Fonction qui récupère la liste de tous les noeuds de la vue
 *
 */
function loadNodes (liste) {
  mapNodes = liste
}

/*
 * Fonction d'initialisation de la scene 3D
 *
 */

function init () {
  container = document.getElementById('map3d')
  nodeInfo = document.getElementById('nodeInfo')
  container.innerHTML = ''
  nodeInfo.innerHTML = ''

  objects = []
  objectsByName = new Map()
  linesObject = undefined
  brightNodes = null
  hoveredNode = null

  // the map of another site replaces this one: free its WebGL context, the
  // browser keeps a few of them only
  if (controls) controls.dispose()
  if (renderer) {
    renderer.dispose()
    renderer.forceContextLoss()
  }
  renderer = new THREE.WebGLRenderer({antialias: true})
  renderer.setClearColor(0x343a40, 1)
  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(75, 1, 1, 10000)
  // the height of the nodes is z
  camera.up.set(0, 0, 1)
  // to find the node under the mouse
  raycaster = new THREE.Raycaster()
  pointer = new THREE.Vector2()

  container.appendChild(renderer.domElement)

  // the usual mouse of the 3D views: the left button rotates, the wheel
  // zooms, the middle and right buttons move the view
  controls = new OrbitControls(camera, renderer.domElement)
  controls.mouseButtons = {LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN}
  controls.addEventListener('change', render)
  camera.position.copy(DEFAULT_CAMERA)
  controls.target.set(0, 0, 0)

  window.addEventListener('resize', set3dsize, false)

  createParticles(mapNodes)

  // the axes, to find one's way
  debugAxis(40)

  // a click on a node selects it, the details of the node under the mouse
  renderer.domElement.addEventListener('pointerdown', onPointerDown)
  renderer.domElement.addEventListener('pointerup', onPointerUp)
  renderer.domElement.addEventListener('pointermove', onPointerMove)
  renderer.domElement.addEventListener('pointerleave', onPointerLeave)

  set3dsize()
  controls.update()
  render()
}

function set3dsize () {
  window3DWidth = container.offsetWidth
  window3DHeight = container.offsetHeight
  renderer.setSize(window3DWidth, window3DHeight)

  camera.aspect = window3DWidth / window3DHeight
  camera.updateProjectionMatrix()

  render()
}

/*
 * Fonction permettant de paser la liste de noeuds reçue et de créer des particules
 * et de les ajouter à la scene.
 *
 */
function createParticles (nodes) {
  // let's find the center of the nodes
  var xmin, xmax, ymin, ymax, zmin, zmax
  xmin = ymin = zmin = 0
  xmax = ymax = zmax = 0

  for (var i = 0; i < nodes.length; i++) {
    if (parseFloat(nodes[i].x) > xmax) xmax = parseFloat(nodes[i].x)
    if (parseFloat(nodes[i].x) < xmin) xmin = parseFloat(nodes[i].x)
    if (parseFloat(nodes[i].y) > ymax) ymax = parseFloat(nodes[i].y)
    if (parseFloat(nodes[i].y) < ymin) ymin = parseFloat(nodes[i].y)
    if (parseFloat(nodes[i].z) > zmax) zmax = parseFloat(nodes[i].z)
    if (parseFloat(nodes[i].z) < zmin) zmin = parseFloat(nodes[i].z)
  }

  var xcenter = (xmax + xmin) / 2
  var ycenter = (ymax + ymin) / 2
  var zcenter = (zmax + zmin) / 2

  nodeTexture = nodeTexture || discTexture()
  for (i = 0; i < nodes.length; i++) {
    // a disc facing the camera, colored by the state of the node
    var particle = new THREE.Sprite(new THREE.SpriteMaterial({
      map: nodeTexture,
      color: 0xffffff,
      transparent: true,
      opacity: NODE_OPACITY,
    }))
    particle.node = nodes[i]
    particle.name = nodes[i].network_address
    particle.position.x = (parseFloat(nodes[i].x) - xcenter)
    particle.position.y = (parseFloat(nodes[i].y) - ycenter)
    particle.position.z = (parseFloat(nodes[i].z) - zcenter)
    particle.position.multiplyScalar(10)
    particle.state = nodes[i].state
    // particle.archi = nodes[i].archi.split(':')[0]
    // particle.mobile = nodes[i].mobile
    particle.scale.set(NODE_SIZE, NODE_SIZE, 1)
    objects.push(particle)
    objectsByName.set(particle.name, particle)
    scene.add(particle)
  }
  nodesCenter.set(0, 0, 0)
  objects.forEach(obj => nodesCenter.add(obj.position))
  if (objects.length) nodesCenter.divideScalar(objects.length)
  initColors()
}

// a white disc on a transparent canvas, the texture of the nodes
function discTexture () {
  var canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  var context = canvas.getContext('2d')
  context.fillStyle = '#ffffff'
  context.beginPath()
  context.arc(32, 32, 31, 0, Math.PI * 2)
  context.fill()
  return new THREE.CanvasTexture(canvas)
}

function initColors () {
  for (var i = 0; i < objects.length; i++) {
    objects[i].scale.x = objects[i].scale.y = NODE_SIZE
    if (selectedNodes.findIndex(obj => obj.network_address === objects[i].name) !== -1) {
      // bleu clair
      objects[i].material.color.setHex(0x05a8fd)
      objects[i].scale.x = objects[i].scale.y = 1.4 * NODE_SIZE
    } else if (objects[i].state === 'Dead') {
      // gris
      objects[i].material.color.setHex(0x868e96)
    } else if (objects[i].state === 'Busy') {
      // orange
      objects[i].material.color.setHex(0xfd7e14)
    } else if (objects[i].state === 'Alive') {
      // vert
      objects[i].material.color.setHex(0x0ce43d)
    } else {
      // rouge
      objects[i].material.color.setHex(0xFF3030)
    }
    objects[i].material.opacity = brightNodes && !brightNodes.has(objects[i].name) ? DIMMED_OPACITY : NODE_OPACITY
  }
}

// draws the scene, at each change of the view or of the nodes
function render () {
  initColors()
  renderer.render(scene, camera)
}

/*
 * Fonction permettant de trouver le noeud situé en dessous de la souris
 *
 */

function findNodeUnderMouse (event) {
  var target = event.target
  var posX = event.clientX
  var posY = event.clientY
  var rect = target.getBoundingClientRect()
  var left = posX - rect.left - target.clientLeft + target.scrollLeft
  var top = posY - rect.top - target.clientTop + target.scrollTop
  var deviceX = left / target.clientWidth * 2 - 1
  var deviceY = -top / target.clientHeight * 2 + 1
  pointer.set(deviceX, deviceY)
  raycaster.setFromCamera(pointer, camera)
  var intersects = raycaster.intersectObjects(objects)
  // filter out wrong results
  intersects = intersects.filter(obj => !isNaN(obj.distance))
  // console.log(intersects)
  if (intersects.length > 0) {
    // if a retirer pour un simple test
    // if (isNaN(intersects[0].object.position.x)) {
    //   return null
    // } else {
    //   return intersects[0]
    // }
    return intersects[0]
  } else return null
}

/*
 * Fonction permettant de selectionner un noeud
 *
 */
function toggleNode (obj) {
  var node = obj.object.node
  var i = selectedNodes.findIndex(n => n.network_address === node.network_address)
  if (i === -1) {
    selectedNodes.push(node)
  } else {
    selectedNodes.splice(i, 1)
  }
  initColors()
  // selectedInfo.innerHTML = selectedNodes.length > 0 ? 'Selected nodes' : ''
  // for (let node of selectedNodes) {
  // selectedInfo.innerHTML += ` <span class="badge text-bg-primary">${node}</span>`
  // }
  if (selectedCallback) selectedCallback(selectedNodes)
}

/*
 * Fonction permettant de créer un vecteur
 *
 */
function v (x, y, z) {
  return new THREE.Vector3(x, y, z)
}

/*
 * Fonction qui crée des axes et les ajoute à la scène
 *
 */
function createAxis (p1, p2, color) {
  var lineGeometry = new THREE.BufferGeometry().setFromPoints([p1, p2])
  scene.add(new THREE.Line(lineGeometry, new THREE.LineBasicMaterial({color: color})))
}

/*
 * Fonction permettant de créer le repère de la figure 3D
 * (en créant 3 axes)
 *
 */
function debugAxis (axisLength) {
  createAxis(v(0, 0, 0), v(axisLength, 0, 0), 0xFF0000)
  createAxis(v(0, 0, 0), v(0, axisLength, 0), 0x00FF00)
  createAxis(v(0, 0, 0), v(0, 0, axisLength), 0x0000FF)
}

function onPointerDown (event) {
  pressed = event.button === 0 ? {x: event.clientX, y: event.clientY} : undefined
}

// a release of the left button close to its press is a click: it selects or
// unselects the node under the mouse, a drag rotated the view
function onPointerUp (event) {
  if (pressed && event.button === 0 &&
      Math.abs(event.clientX - pressed.x) + Math.abs(event.clientY - pressed.y) < CLICK_MAX_MOVE) {
    var obj = findNodeUnderMouse(event)
    if (obj !== null) {
      toggleNode(obj)
      render()
    }
  }
  pressed = undefined
}

// the details of the node under the mouse, not while the view moves
function onPointerMove (event) {
  if (event.buttons === 0) {
    var obj = findNodeUnderMouse(event)
    displayNodeInfo(obj)
    setHoveredNode(obj ? obj.object.node : null)
  }
}

function onPointerLeave () {
  displayNodeInfo(null)
  setHoveredNode(null)
}

function setHoveredNode (node) {
  if (node !== hoveredNode) {
    hoveredNode = node
    if (hoverCallback) hoverCallback(node)
  }
}

function badgeClass (value) {
  if (value) {
    switch (value) {
      case 'Alive':
      case 'Running':
        return 'text-bg-success'
      case 'Error':
      case 'toError':
      case 'Absent':
        return 'text-bg-danger'
      case 'Waiting':
      case 'Hold':
      case 'Finishing':
      case 'Busy':
        return 'text-bg-warning'
      case 'Resuming':
      case 'Launching':
      case 'toLaunch':
      case 'toAckReservation':
        return 'text-bg-info'
      case 'Suspected':
      case 'Suspended':
      case 'Stopped':
        return 'text-bg-dark'
      case 'Terminated':
      default:
        return 'text-bg-secondary'
    }
  }
}

/*
 * Display some info of the node under the mouse
 *
 */
function displayNodeInfo (obj) {
  // display some info of the node under the mouse
  if (obj) {
    var node = obj.object.node
    nodeInfo.innerHTML = `
      <b>${node.network_address}</b>
      <span class="badge text-bg-primary">${node.shortArchi || node.archi}</span>
      <span class="badge ${badgeClass(node.state)}">${node.state}</span>
    `
    if (node.mobile) {
      nodeInfo.innerHTML += '<span class="badge text-bg-info">mobile</span>'
    }
  } else {
    nodeInfo.innerHTML = ''
  }
  // else nodeInfo.innerHTML ='Node info 2: '+ e.clientX + "," + e.clientY + " - " + offX + "," + offY
}

/*
 * Set callback when node selection changes
 *
 */
function setSelectedCallback (func) {
  selectedCallback = func
}

function setHoverCallback (func) {
  hoverCallback = func
}

/*
 * Lines between the nodes of the map, [{from, to, color}] with the network
 * addresses of their ends and a CSS color, in place of the lines drawn before.
 * With the network address of the node under the mouse, the nodes that are
 * neither this one nor an end of a line are dimmed
 */
function setLines (lines, hovered = null) {
  // no scene before the first init(): the page draws its lines after it
  if (!scene) return
  if (linesObject) {
    scene.remove(linesObject)
    linesObject.geometry.dispose()
    linesObject.material.dispose()
    linesObject = undefined
  }
  var positions = []
  var colors = []
  var color = new THREE.Color()
  for (var line of lines) {
    var from = objectsByName.get(line.from)
    var to = objectsByName.get(line.to)
    // a node of the measure that the map doesn't show (filters of the page)
    if (!from || !to) continue
    positions.push(from.position.x, from.position.y, from.position.z, to.position.x, to.position.y, to.position.z)
    color.set(line.color)
    colors.push(color.r, color.g, color.b, color.r, color.g, color.b)
  }
  if (positions.length) {
    // all the lines in one object: one draw call
    var geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    linesObject = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({vertexColors: true}))
    scene.add(linesObject)
  }
  brightNodes = hovered ? new Set([hovered, ...lines.map(line => line.from), ...lines.map(line => line.to)]) : null
  render()
}

/*
 * Set selected nodes
 *
 */
function setSelectedNodes (nodes) {
  selectedNodes = nodes
  // nothing to draw before the first init()
  if (renderer) render()
}

/*
 * The views of SiteCameras: setScenePosition(origin) then
 * setCameraRect(camera). They were tuned with three.js r68, where the camera
 * was a child of the scene and its lookAt() ignored the parent: it was at
 * scene position + camera position and looked along the direction from the
 * camera position to the scene position. The same view here, rotating around
 * the point of that line at the depth of the nodes, the closest to their
 * center: the middle of the screen, in the site.
 */
function setCameraRect (x, y, z) {
  var position = new THREE.Vector3(x, y, z)
  var direction = scene.position.clone().sub(position).normalize()
  camera.position.copy(position).add(scene.position)
  var center = nodesCenter.clone().add(scene.position)
  var depth = center.sub(camera.position).dot(direction)
  controls.target.copy(camera.position).addScaledVector(direction, depth > 0 ? depth : 1)
  controls.update()
  render()
}

// moves the scene, the view of the nodes stays the same
function setScenePosition (x, y, z) {
  var shift = new THREE.Vector3(x, y, z).sub(scene.position)
  scene.position.add(shift)
  camera.position.add(shift)
  controls.target.add(shift)
  controls.update()
  render()
}

export const map3d = {
  loadNodes,
  init,
  setSelectedCallback,
  setHoverCallback,
  setLines,
  setSelectedNodes,
  setCameraRect,
  setScenePosition,
}
