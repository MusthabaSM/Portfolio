'use client'

// Extracted and adapted from the user-supplied shadcn-studio-hero-section-44.
// The supplied source credits React Bits' Lanyard example for the physics.
// Verify upstream license and attribution before publishing.
import { Component, Suspense, memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactNode, RefObject } from 'react'
import { createPortal } from 'react-dom'
import Image from 'next/image'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { BallCollider, CuboidCollider, Physics, RigidBody, useRapier, useRopeJoint, useSphericalJoint } from '@react-three/rapier'
import type { RapierRigidBody, RigidBodyProps } from '@react-three/rapier'
import { recordDiagEvent, useIrisDiagnostics } from '@/lib/perf-diagnostics'

// Physics-driven hanging badge: a card clipped to a cord that swings under gravity and can be dragged.
// Adapted from React Bits' "Lanyard" example. Every RigidBody uses `colliders: false` so Rapier's
// auto-collider doesn't fight the manual ones, and angular velocity is counter-rotated instead of
// locking rotations.

const RIBBON_WIDTH = 0.34
const RIBBON_TIP_WIDTH = 0.23
const RIBBON_THICKNESS = 0.022
const RIBBON_SEGMENTS = 48
const RIBBON_TAPER_END = 0.04
const RIBBON_REPEAT_ARC_UNITS = 2.95
const ANCHOR_GROUP_Y = 12
const ROPE_SEGMENT_COUNT = 4
const ROPE_SEGMENT_LENGTH = 2.6375
const MAX_ROPE_LENGTH = ROPE_SEGMENT_COUNT * ROPE_SEGMENT_LENGTH
const CARD_REST_LOCAL_Y = -11.65
const CARD_ROPE_ANCHOR_Y = 1.1
const CARD_LANYARD_ATTACH_Y = 1.28
const CARD_Z = -0.08
const RIBBON_CURVE_APPROX_LEN = ANCHOR_GROUP_Y - (ANCHOR_GROUP_Y + CARD_REST_LOCAL_Y + CARD_LANYARD_ATTACH_Y)
const UPPER_EXTENSION_Y = 8.0
const CURVE_POINT_COUNT = 5
const IDENTITY_QUAT = new THREE.Quaternion()
const CANVAS_STYLE = { touchAction: 'pan-y' } as const
const CANVAS_RESIZE = { scroll: false, offsetSize: true } as const
const CANVAS_DPR: [number, number] = [1.5, 2]
const REFERENCE_CARD_HEIGHT_PX = 520
const VIEWPORT_CAMERA_Z = 22.4
const VIEWPORT_CAMERA_FOV = 20
const VIEWPORT_CAMERA = { position: [0, 0, VIEWPORT_CAMERA_Z] as [number, number, number], fov: VIEWPORT_CAMERA_FOV }
const CANVAS_GL = { alpha: true, antialias: true, powerPreference: 'default' as const }
const emptySubscribe = () => () => {}
const PHYSICS_GRAVITY: [number, number, number] = [0, -40, 0]
const SEGMENT_PROPS: RigidBodyProps = {
  type: 'dynamic',
  canSleep: true,
  colliders: false,
  angularDamping: 1.5,
  linearDamping: 1.5,
}

// Card face in the group's local space (the group is scaled x4 below).
const CARD_WIDTH = 0.716
const CARD_HEIGHT = 1
const CARD_BOTTOM_Y = 0.023
const CARD_CORNER_RADIUS = 0.05

// Rounded-rectangle face with UVs spanning the full texture.
const buildCardFaceGeometry = () => {
  const x0 = -CARD_WIDTH / 2
  const x1 = CARD_WIDTH / 2
  const y0 = CARD_BOTTOM_Y
  const y1 = CARD_BOTTOM_Y + CARD_HEIGHT
  const r = CARD_CORNER_RADIUS
  const shape = new THREE.Shape()

  shape.moveTo(x0 + r, y0)
  shape.lineTo(x1 - r, y0)
  shape.quadraticCurveTo(x1, y0, x1, y0 + r)
  shape.lineTo(x1, y1 - r)
  shape.quadraticCurveTo(x1, y1, x1 - r, y1)
  shape.lineTo(x0 + r, y1)
  shape.quadraticCurveTo(x0, y1, x0, y1 - r)
  shape.lineTo(x0, y0 + r)
  shape.quadraticCurveTo(x0, y0, x0 + r, y0)

  const geometry = new THREE.ShapeGeometry(shape, 40)
  const position = geometry.getAttribute('position')
  const uv = geometry.getAttribute('uv')

  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, (position.getX(i) - x0) / CARD_WIDTH, (position.getY(i) - y0) / CARD_HEIGHT)
  }

  return geometry
}

type LanyardRigidBody = RapierRigidBody & { lerped?: THREE.Vector3 }

const getLerped = (body: LanyardRigidBody) => {
  if (!body.lerped) {
    body.lerped = new THREE.Vector3().copy(body.translation())
  }

  return body.lerped
}

// Reusable flat fabric ribbon geometry (updated in-place without reallocating buffers).
const VERTS_PER_ROW = 8
const RIBBON_UV_FRONT_MIN = 0.04
const RIBBON_UV_FRONT_MAX = 0.96

const createRibbonGeometry = (segments: number) => {
  // Rows 0..segments sample the physics curve; row segments+1 extends seamlessly off the top viewport edge.
  const rowCount = segments + 2
  const vertexCount = rowCount * VERTS_PER_ROW
  const positions = new Float32Array(vertexCount * 3)
  const normals = new Float32Array(vertexCount * 3)
  const uvs = new Float32Array(vertexCount * 2)
  const indices: number[] = []

  // UVs span width across front/back faces with proportional arc-length V tiling
  // and consistent left-to-right orientation on both faces so lettering never mirrors.
  const curveVMax = RIBBON_CURVE_APPROX_LEN / RIBBON_REPEAT_ARC_UNITS
  const topV = (RIBBON_CURVE_APPROX_LEN + UPPER_EXTENSION_Y) / RIBBON_REPEAT_ARC_UNITS

  for (let i = 0; i <= segments + 1; i++) {
    const v = i <= segments ? (i / segments) * curveVMax : topV
    const base = i * VERTS_PER_ROW * 2
    // Front face (0: front-left, 1: front-right)
    uvs[base + 0] = RIBBON_UV_FRONT_MIN; uvs[base + 1] = v
    uvs[base + 2] = RIBBON_UV_FRONT_MAX; uvs[base + 3] = v
    // Back face (2: back-right = viewer's left, 3: back-left = viewer's right)
    uvs[base + 4] = RIBBON_UV_FRONT_MIN; uvs[base + 5] = v
    uvs[base + 6] = RIBBON_UV_FRONT_MAX; uvs[base + 7] = v
    // Right edge (4: front-right, 5: back-right)
    uvs[base + 8] = 0.99; uvs[base + 9] = v
    uvs[base + 10] = 0.99; uvs[base + 11] = v
    // Left edge (6: back-left, 7: front-left)
    uvs[base + 12] = 0.01; uvs[base + 13] = v
    uvs[base + 14] = 0.01; uvs[base + 15] = v
  }

  for (let i = 0; i <= segments; i++) {
    const r0 = i * VERTS_PER_ROW
    const r1 = (i + 1) * VERTS_PER_ROW
    // Front, Back, Right, Left strips (2 vertices each = 4 quad strips)
    for (let f = 0; f < 4; f++) {
      const a = r0 + f * 2
      const b = r0 + f * 2 + 1
      const c = r1 + f * 2 + 1
      const d = r1 + f * 2
      indices.push(a, b, c, a, c, d)
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  return geometry
}

type RibbonScratch = {
  point: THREE.Vector3
  tangent: THREE.Vector3
  side: THREE.Vector3
  thick: THREE.Vector3
  cardRight: THREE.Vector3
  worldRight: THREE.Vector3
  fallbackAxis: THREE.Vector3
}

const writeRibbonRow = (
  posArr: Float32Array,
  normArr: Float32Array,
  rowIndex: number,
  hw: number,
  ht: number,
  scratch: RibbonScratch
) => {
  const { point, side, thick } = scratch
  const sx = side.x * hw
  const sy = side.y * hw
  const sz = side.z * hw
  const tx = thick.x * ht
  const ty = thick.y * ht
  const tz = thick.z * ht

  const flx = point.x - sx + tx, fly = point.y - sy + ty, flz = point.z - sz + tz
  const frx = point.x + sx + tx, fry = point.y + sy + ty, frz = point.z + sz + tz
  const brx = point.x + sx - tx, bry = point.y + sy - ty, brz = point.z + sz - tz
  const blx = point.x - sx - tx, bly = point.y - sy - ty, blz = point.z - sz - tz

  const base = rowIndex * VERTS_PER_ROW * 3
  // 0: Front-Left, 1: Front-Right
  posArr[base + 0] = flx; posArr[base + 1] = fly; posArr[base + 2] = flz
  posArr[base + 3] = frx; posArr[base + 4] = fry; posArr[base + 5] = frz
  normArr[base + 0] = thick.x; normArr[base + 1] = thick.y; normArr[base + 2] = thick.z
  normArr[base + 3] = thick.x; normArr[base + 4] = thick.y; normArr[base + 5] = thick.z

  // 2: Back-Right, 3: Back-Left
  posArr[base + 6] = brx; posArr[base + 7] = bry; posArr[base + 8] = brz
  posArr[base + 9] = blx; posArr[base + 10] = bly; posArr[base + 11] = blz
  normArr[base + 6] = -thick.x; normArr[base + 7] = -thick.y; normArr[base + 8] = -thick.z
  normArr[base + 9] = -thick.x; normArr[base + 10] = -thick.y; normArr[base + 11] = -thick.z

  // 4: Right-Front, 5: Right-Back
  posArr[base + 12] = frx; posArr[base + 13] = fry; posArr[base + 14] = frz
  posArr[base + 15] = brx; posArr[base + 16] = bry; posArr[base + 17] = brz
  normArr[base + 12] = side.x; normArr[base + 13] = side.y; normArr[base + 14] = side.z
  normArr[base + 15] = side.x; normArr[base + 16] = side.y; normArr[base + 17] = side.z

  // 6: Left-Back, 7: Left-Front
  posArr[base + 18] = blx; posArr[base + 19] = bly; posArr[base + 20] = blz
  posArr[base + 21] = flx; posArr[base + 22] = fly; posArr[base + 23] = flz
  normArr[base + 18] = -side.x; normArr[base + 19] = -side.y; normArr[base + 20] = -side.z
  normArr[base + 21] = -side.x; normArr[base + 22] = -side.y; normArr[base + 23] = -side.z
}

const updateRibbonGeometry = (
  geometry: THREE.BufferGeometry,
  curve: THREE.CatmullRomCurve3,
  cardQuat: THREE.Quaternion,
  segments: number,
  scratch: RibbonScratch
) => {
  const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute
  const normAttr = geometry.getAttribute('normal') as THREE.BufferAttribute
  const posArr = posAttr.array as Float32Array
  const normArr = normAttr.array as Float32Array

  const { point, tangent, side, thick, cardRight, worldRight, fallbackAxis } = scratch
  cardRight.set(1, 0, 0).applyQuaternion(cardQuat).normalize()
  worldRight.set(1, 0, 0)
  // Keep ribbon twist along shortest angular path rather than flipping 180 deg.
  if (cardRight.dot(worldRight) < 0) {
    worldRight.negate()
  }

  const ht = RIBBON_THICKNESS / 2

  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    curve.getPointAt(t, point)
    curve.getTangentAt(t, tangent).normalize()

    const twistBlend = t * t * (3 - 2 * t)
    side.copy(cardRight).lerp(worldRight, twistBlend)
    side.addScaledVector(tangent, -side.dot(tangent))
    if (side.lengthSq() < 1e-6) {
      fallbackAxis.set(0, 0, 1)
      side.crossVectors(tangent, fallbackAxis)
    }
    side.normalize()
    thick.crossVectors(side, tangent).normalize()

    const taperU = t < RIBBON_TAPER_END ? t / RIBBON_TAPER_END : 1
    const taper = taperU * taperU * (3 - 2 * taperU)
    const hw = THREE.MathUtils.lerp(RIBBON_TIP_WIDTH, RIBBON_WIDTH, taper) / 2
    writeRibbonRow(posArr, normArr, i, hw, ht, scratch)
  }

  // Continue beyond the offscreen fixed anchor strictly along the spline exit tangent so no corner forms.
  point.addScaledVector(tangent, UPPER_EXTENSION_Y)
  writeRibbonRow(posArr, normArr, segments + 1, RIBBON_WIDTH / 2, ht, scratch)

  posAttr.needsUpdate = true
  normAttr.needsUpdate = true
}

// Branded repeating polyester lanyard texture:
// Light mode -> black fabric (#111111) + white lettering (#FFFFFF) + minimal red accents (#FF3333)
// Dark mode  -> silver-grey fabric (#C0C0C0) + black lettering (#0A0A0A) + minimal red accents (#FF3333)
function makeLanyardTexture(isDark: boolean, maxAnisotropy: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 4096
  const ctx = canvas.getContext('2d')!
  const w = canvas.width
  const h = canvas.height

  const baseColor = isDark ? '#C0C0C0' : '#111111'
  const textColor = isDark ? '#0A0A0A' : '#FFFFFF'
  const selvedgeColor = isDark ? '#ACACB2' : '#19191C'
  const stitchColor = isDark ? 'rgba(15, 15, 18, 0.34)' : 'rgba(255, 255, 255, 0.24)'
  const accentLineColor = isDark ? 'rgba(15, 15, 18, 0.28)' : 'rgba(255, 255, 255, 0.25)'
  const redAccent = '#FF3333'

  ctx.fillStyle = baseColor
  ctx.fillRect(0, 0, w, h)

  // Fine woven polyester cross-twill micro-grain scaled proportionally to 1024x4096
  for (let y = 0; y < h; y += 8) {
    ctx.fillStyle = isDark
      ? (y % 16 === 0 ? 'rgba(255, 255, 255, 0.13)' : 'rgba(0, 0, 0, 0.085)')
      : (y % 16 === 0 ? 'rgba(255, 255, 255, 0.055)' : 'rgba(0, 0, 0, 0.32)')
    ctx.fillRect(0, y, w, 4)
  }
  for (let x = 0; x < w; x += 16) {
    ctx.fillStyle = isDark
      ? (x % 32 === 0 ? 'rgba(255, 255, 255, 0.09)' : 'rgba(0, 0, 0, 0.06)')
      : (x % 32 === 0 ? 'rgba(255, 255, 255, 0.04)' : 'rgba(0, 0, 0, 0.22)')
    ctx.fillRect(x, 0, 8, h)
  }

  // Woven edge selvedge border + dashed machine stitching along both sides
  ctx.fillStyle = selvedgeColor
  ctx.fillRect(0, 0, 56, h)
  ctx.fillRect(w - 56, 0, 56, h)

  ctx.fillStyle = stitchColor
  for (let y = 12; y < h; y += 44) {
    ctx.fillRect(72, y, 10, 26)
    ctx.fillRect(w - 82, y, 10, 26)
  }

  // Draw two seamless repeating brand cycles along the 4096px tile:
  // "MUSTHABA  •  ZERO TO INFINITY  •  MUSTHABA" with minimal red geometric accents
  const drawTrackedText = (label: string, startX: number, tracking: number) => {
    let cursor = startX
    for (let i = 0; i < label.length; i++) {
      const ch = label[i]
      ctx.fillText(ch, cursor, 0)
      cursor += ctx.measureText(ch).width + (i < label.length - 1 ? tracking : 0)
    }
    return cursor - startX
  }

  const measureTrackedText = (label: string, tracking: number) => {
    let total = 0
    for (let i = 0; i < label.length; i++) {
      total += ctx.measureText(label[i]).width + (i < label.length - 1 ? tracking : 0)
    }
    return total
  }

  ctx.font = '700 96px "Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'

  const tracking = 13
  const wordA = 'MUSTHABA'
  const wordB = 'ZERO TO INFINITY'
  const wA = measureTrackedText(wordA, tracking)
  const wB = measureTrackedText(wordB, tracking)
  const sepWidth = 264
  const patternWidth = wA + sepWidth + wB + sepWidth + wA
  const fitScale = Math.min(1, (h - 280) / patternWidth)

  // Subtle geometric end-bar accent placed cleanly at the tile wrap boundary (0 / h)
  ctx.fillStyle = redAccent
  ctx.fillRect(w / 2 - 88, 0, 176, 12)
  ctx.fillRect(w / 2 - 88, h - 12, 176, 12)

  ctx.save()
  ctx.translate(w / 2, h / 2)
  ctx.rotate(Math.PI / 2)
  // 1024x4096 has a 1:4 pixel ratio over a ~1:8 world tile, so scale Y by 2x
  // relative to X to preserve true 1:1 physical proportions for text and circles.
  ctx.scale(fitScale, fitScale * 2)

  let curX = -patternWidth / 2
  ctx.fillStyle = textColor
  curX += drawTrackedText(wordA, curX, tracking)

  // First geometric separator: flanking ticks + red dot
  const sep1Center = curX + sepWidth / 2
  ctx.fillStyle = accentLineColor
  ctx.fillRect(sep1Center - 52, -2, 24, 4)
  ctx.fillRect(sep1Center + 28, -2, 24, 4)
  ctx.fillStyle = redAccent
  ctx.beginPath()
  ctx.arc(sep1Center, 0, 14, 0, Math.PI * 2)
  ctx.fill()
  curX += sepWidth

  ctx.fillStyle = textColor
  curX += drawTrackedText(wordB, curX, tracking)

  // Second geometric separator: flanking ticks + red dot
  const sep2Center = curX + sepWidth / 2
  ctx.fillStyle = accentLineColor
  ctx.fillRect(sep2Center - 52, -2, 24, 4)
  ctx.fillRect(sep2Center + 28, -2, 24, 4)
  ctx.fillStyle = redAccent
  ctx.beginPath()
  ctx.arc(sep2Center, 0, 14, 0, Math.PI * 2)
  ctx.fill()
  curX += sepWidth

  ctx.fillStyle = textColor
  drawTrackedText(wordA, curX, tracking)
  ctx.restore()

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.generateMipmaps = true
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.anisotropy = maxAnisotropy
  return texture
}

// Translucent frosted plastic ID holder sleeve with rounded corners, beveled edges,
// triangular slotted top header, and inner photo window cutout (in card rigid-body space).
const HOLDER_HALF_W = 1.6
const HOLDER_BOTTOM_Y = -3.57
const HOLDER_SHOULDER_Y = 0.59
const HOLDER_TOP_Y = 0.995
const HOLDER_TAB_HALF_W = 0.48
const HOLDER_CORNER_R = 0.19
const HOLDER_WINDOW_HALF_W = 1.418
const HOLDER_WINDOW_BOTTOM_Y = -3.394
const HOLDER_WINDOW_TOP_Y = 0.578
const HOLDER_WINDOW_R = 0.186
const HOLDER_SLOT_Y = 0.895

const buildPlasticHolderGeometry = () => {
  const hw = HOLDER_HALF_W
  const yBot = HOLDER_BOTTOM_Y
  const ySh = HOLDER_SHOULDER_Y
  const yTop = HOLDER_TOP_Y
  const tabHw = HOLDER_TAB_HALF_W
  const r = HOLDER_CORNER_R

  // Outer silhouette (CCW) with rounded bottom corners and rounded triangular shoulders
  const shape = new THREE.Shape()
  shape.moveTo(-hw + r, yBot)
  shape.lineTo(hw - r, yBot)
  shape.quadraticCurveTo(hw, yBot, hw, yBot + r)
  shape.lineTo(hw, ySh - 0.04)
  shape.quadraticCurveTo(hw, ySh + 0.06, hw - 0.14, ySh + 0.1)
  shape.lineTo(tabHw + 0.1, yTop - 0.04)
  shape.quadraticCurveTo(tabHw, yTop, tabHw - 0.1, yTop)
  shape.lineTo(-tabHw + 0.1, yTop)
  shape.quadraticCurveTo(-tabHw, yTop, -tabHw - 0.1, yTop - 0.04)
  shape.lineTo(-hw + 0.14, ySh + 0.1)
  shape.quadraticCurveTo(-hw, ySh + 0.06, -hw, ySh - 0.04)
  shape.lineTo(-hw, yBot + r)
  shape.quadraticCurveTo(-hw, yBot, -hw + r, yBot)

  // Inner photo window cutout (CW)
  const wx0 = -HOLDER_WINDOW_HALF_W
  const wx1 = HOLDER_WINDOW_HALF_W
  const wy0 = HOLDER_WINDOW_BOTTOM_Y
  const wy1 = HOLDER_WINDOW_TOP_Y
  const wr = HOLDER_WINDOW_R
  const photoHole = new THREE.Path()
  photoHole.moveTo(wx0 + wr, wy0)
  photoHole.quadraticCurveTo(wx0, wy0, wx0, wy0 + wr)
  photoHole.lineTo(wx0, wy1 - wr)
  photoHole.quadraticCurveTo(wx0, wy1, wx0 + wr, wy1)
  photoHole.lineTo(wx1 - wr, wy1)
  photoHole.quadraticCurveTo(wx1, wy1, wx1, wy1 - wr)
  photoHole.lineTo(wx1, wy0 + wr)
  photoHole.quadraticCurveTo(wx1, wy0, wx1 - wr, wy0)
  photoHole.lineTo(wx0 + wr, wy0)
  shape.holes.push(photoHole)

  // Horizontal pill-shaped attachment slot punched through the upper tab (CW)
  const slotHw = 0.21
  const slotR = 0.044
  const sy = HOLDER_SLOT_Y
  const slotHole = new THREE.Path()
  slotHole.moveTo(-slotHw + slotR, sy - slotR)
  slotHole.absarc(-slotHw + slotR, sy, slotR, -Math.PI / 2, Math.PI / 2, true)
  slotHole.lineTo(slotHw - slotR, sy + slotR)
  slotHole.absarc(slotHw - slotR, sy, slotR, Math.PI / 2, -Math.PI / 2, true)
  slotHole.lineTo(-slotHw + slotR, sy - slotR)
  shape.holes.push(slotHole)

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.056,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 8,
    curveSegments: 40,
  })
  geo.translate(0, 0, -0.028)
  return geo
}

// Curved C-shaped lobster clasp hook body.
const buildClaspHookGeometry = () => {
  const hookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.08, 0),
    new THREE.Vector3(-0.056, 0.06, 0),
    new THREE.Vector3(-0.078, 0, 0),
    new THREE.Vector3(-0.052, -0.068, 0),
    new THREE.Vector3(0.006, -0.088, 0),
    new THREE.Vector3(0.058, -0.044, 0),
  ])
  return new THREE.TubeGeometry(hookCurve, 64, 0.025, 24, false)
}

// Flat-bottomed silver strap D-ring loop for the fabric lanyard tip.
const buildDRingGeometry = () => {
  const dCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-0.125, 0.026, 0),
      new THREE.Vector3(0.125, 0.026, 0),
      new THREE.Vector3(0.105, -0.018, 0),
      new THREE.Vector3(0, -0.036, 0),
      new THREE.Vector3(-0.105, -0.018, 0),
    ],
    true
  )
  return new THREE.TubeGeometry(dCurve, 64, 0.021, 24, true)
}

type CardColors = { accent: string; rope: string; face: string; ink: string; muted: string }

// Creates a GPU-ready Texture directly from the full-resolution portrait image
// with cover UV framing, mipmaps, linear filtering, and anisotropy (no canvas downsampling).
function makePortraitTexture(portrait: HTMLImageElement, maxAnisotropy: number) {
  const texture = new THREE.Texture(portrait)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.generateMipmaps = true
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.anisotropy = maxAnisotropy
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping

  if (portrait.naturalWidth > 0 && portrait.naturalHeight > 0) {
    const cardAspect = CARD_WIDTH / CARD_HEIGHT
    const imgAspect = portrait.naturalWidth / portrait.naturalHeight
    if (imgAspect > cardAspect) {
      const repeatX = cardAspect / imgAspect
      texture.repeat.set(repeatX, 1)
      texture.offset.set((1 - repeatX) / 2, 0)
    } else if (imgAspect < cardAspect) {
      const repeatY = imgAspect / cardAspect
      texture.repeat.set(1, repeatY)
      texture.offset.set(0, (1 - repeatY) * 0.75)
    }
  }

  texture.needsUpdate = true
  return texture
}

function makeSolidFaceTexture(faceColor: string) {
  const c = new THREE.Color(faceColor)
  const data = new Uint8Array([
    Math.round(c.r * 255),
    Math.round(c.g * 255),
    Math.round(c.b * 255),
    255,
  ])
  const texture = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

const LIGHT_CARD_COLORS: CardColors = {
  accent: '#2563eb', rope: '#27272a', face: '#ffffff', ink: '#111111', muted: '#52525b',
}
const DARK_CARD_COLORS: CardColors = {
  accent: '#60a5fa', rope: '#d4d4d8', face: '#161616', ink: '#fafafa', muted: '#a1a1aa',
}

type BandProps = {
  anchorRef: RefObject<HTMLDivElement | null>
  portrait: HTMLImageElement | null
  active: boolean
  visible: boolean
  colors: CardColors
  onDragStateChange: (dragging: boolean) => void
}

const Band = memo(function Band({ anchorRef, portrait, active, visible, colors, onDragStateChange }: BandProps) {
  const scrollGroupRef = useRef<THREE.Group>(null!)
  const cardHitGroupRef = useRef<THREE.Group>(null!)
  const rope = useRef<THREE.Mesh>(null!)
  const fixed = useRef<RapierRigidBody>(null!)
  const j1 = useRef<LanyardRigidBody>(null!)
  const j2 = useRef<LanyardRigidBody>(null!)
  const j3 = useRef<LanyardRigidBody>(null!)
  const j4 = useRef<RapierRigidBody>(null!)
  const card = useRef<RapierRigidBody>(null!)
  const activePointerIdRef = useRef<number | null>(null)
  const hoveringRef = useRef(false)
  const pointerNdcRef = useRef(new THREE.Vector2())
  const dragOffsetRef = useRef<THREE.Vector3 | null>(null)
  const dragMaxReachRef = useRef(MAX_ROPE_LENGTH)

  const { vec, vec2, ang, dragPlane, cardQuat, lastPoints, lastCardQuat, ribbonScratch, hitRaycaster, hitNdc, planeNormal } = useMemo(() => ({
    vec: new THREE.Vector3(),
    vec2: new THREE.Vector3(),
    ang: new THREE.Vector3(),
    dragPlane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 0),
    cardQuat: new THREE.Quaternion(),
    lastPoints: Array.from({ length: CURVE_POINT_COUNT }, () => new THREE.Vector3(Infinity, Infinity, Infinity)),
    lastCardQuat: new THREE.Quaternion(Infinity, Infinity, Infinity, Infinity),
    ribbonScratch: {
      point: new THREE.Vector3(),
      tangent: new THREE.Vector3(),
      side: new THREE.Vector3(),
      thick: new THREE.Vector3(),
      cardRight: new THREE.Vector3(),
      worldRight: new THREE.Vector3(),
      fallbackAxis: new THREE.Vector3(),
    },
    hitRaycaster: new THREE.Raycaster(),
    hitNdc: new THREE.Vector2(),
    planeNormal: new THREE.Vector3(0, 0, 1),
  }), [])

  const segmentProps = SEGMENT_PROPS

  const gl = useThree(state => state.gl)
  const camera = useThree(state => state.camera)
  const size = useThree(state => state.size)
  const invalidate = useThree(state => state.invalidate)
  const { rapier, step } = useRapier()
  const maxAnisotropy = useMemo(
    () => Math.min(16, gl.capabilities.getMaxAnisotropy()),
    [gl]
  )

  const cardGeometry = useMemo(() => buildCardFaceGeometry(), [])
  useEffect(() => () => cardGeometry.dispose(), [cardGeometry])
  const ribbonGeometry = useMemo(() => createRibbonGeometry(RIBBON_SEGMENTS), [])
  useEffect(() => () => ribbonGeometry.dispose(), [ribbonGeometry])
  const isDarkTheme = colors.face !== '#ffffff'
  const lanyardTexture = useMemo(() => makeLanyardTexture(isDarkTheme, maxAnisotropy), [isDarkTheme, maxAnisotropy])
  useEffect(() => () => lanyardTexture.dispose(), [lanyardTexture])
  const lanyardMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: lanyardTexture,
        roughness: 0.78,
        metalness: 0.04,
        envMapIntensity: 0.9,
      }),
    [lanyardTexture]
  )
  useEffect(() => () => lanyardMaterial.dispose(), [lanyardMaterial])
  const holderGeometry = useMemo(() => buildPlasticHolderGeometry(), [])
  useEffect(() => () => holderGeometry.dispose(), [holderGeometry])
  const claspHookGeometry = useMemo(() => buildClaspHookGeometry(), [])
  useEffect(() => () => claspHookGeometry.dispose(), [claspHookGeometry])
  const dRingGeometry = useMemo(() => buildDRingGeometry(), [])
  useEffect(() => () => dRingGeometry.dispose(), [dRingGeometry])
  const { chromeMaterial, brushedMaterial } = useMemo(() => ({
    chromeMaterial: new THREE.MeshStandardMaterial({
      color: '#E0E0E0',
      metalness: 1.0,
      roughness: 0.18,
      envMapIntensity: 1.45,
    }),
    brushedMaterial: new THREE.MeshStandardMaterial({
      color: '#E0E0E0',
      metalness: 1.0,
      roughness: 0.25,
      envMapIntensity: 1.35,
    }),
  }), [])
  useEffect(() => () => {
    chromeMaterial.dispose()
    brushedMaterial.dispose()
  }, [chromeMaterial, brushedMaterial])
  const plasticMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: colors.face === '#ffffff' ? '#94a3b8' : '#cbd5e1',
        roughness: 0.16,
        metalness: 0.12,
        transparent: true,
        opacity: colors.face === '#ffffff' ? 0.24 : 0.18,
        envMapIntensity: 2.3,
        depthWrite: true,
      }),
    [colors.face]
  )
  useEffect(() => () => plasticMaterial.dispose(), [plasticMaterial])
  const portraitMap = useMemo(
    () => (portrait ? makePortraitTexture(portrait, maxAnisotropy) : null),
    [portrait, maxAnisotropy]
  )
  useEffect(() => {
    if (process.env.NODE_ENV === 'development' && portraitMap && portrait) {
      recordDiagEvent(
        'badge-tex',
        `direct=${portrait.naturalWidth}x${portrait.naturalHeight} aniso=${maxAnisotropy}`
      )
    }
    return () => portraitMap?.dispose()
  }, [portraitMap, portrait, maxAnisotropy])

  const fallbackMap = useMemo(() => makeSolidFaceTexture(colors.face), [colors.face])
  useEffect(() => () => fallbackMap.dispose(), [fallbackMap])

  const cardMap = portraitMap ?? fallbackMap

  const [curve] = useState(() => {
    const ropeCurve = new THREE.CatmullRomCurve3(
      Array.from({ length: CURVE_POINT_COUNT }, () => new THREE.Vector3())
    )

    ropeCurve.curveType = 'chordal'

    return ropeCurve
  })

  useRopeJoint(fixed, j1, [[0, 0, 0], [0, 0, 0], ROPE_SEGMENT_LENGTH])
  useRopeJoint(j1, j2, [[0, 0, 0], [0, 0, 0], ROPE_SEGMENT_LENGTH])
  useRopeJoint(j2, j3, [[0, 0, 0], [0, 0, 0], ROPE_SEGMENT_LENGTH])
  useRopeJoint(j3, j4, [[0, 0, 0], [0, 0, 0], ROPE_SEGMENT_LENGTH])
  useSphericalJoint(j4, card, [
    [0, 0, 0],
    [0, CARD_ROPE_ANCHOR_Y, 0]
  ])

  const syncAnchorPosition = useCallback(() => {
    const group = scrollGroupRef.current
    const el = anchorRef.current
    if (!group || !el || !(camera instanceof THREE.PerspectiveCamera)) return
    const vw = size.width
    const vh = size.height
    if (vw <= 0 || vh <= 0) return

    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return

    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5))
    const worldHalfH = camera.position.z * tanHalfFov
    const worldHalfW = worldHalfH * (vw / vh)

    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2

    const worldX = ((cx / vw) * 2 - 1) * worldHalfW
    const worldY = -((cy / vh) * 2 - 1) * worldHalfH + 0.22

    if (Math.abs(group.position.x - worldX) > 0.0005 || Math.abs(group.position.y - worldY) > 0.0005) {
      group.position.set(worldX, worldY, 0)
      invalidate()
    }
  }, [anchorRef, camera, invalidate, size.height, size.width])

  useEffect(() => {
    if (!visible) return
    syncAnchorPosition()
    let rafId = 0
    const scheduleSync = () => {
      if (rafId) return
      rafId = requestAnimationFrame(() => {
        rafId = 0
        syncAnchorPosition()
      })
    }
    const el = anchorRef.current
    const observer = typeof ResizeObserver !== 'undefined' && el ? new ResizeObserver(scheduleSync) : null
    if (observer && el) observer.observe(el)
    window.addEventListener('scroll', scheduleSync, { passive: true })
    window.addEventListener('resize', scheduleSync, { passive: true })
    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      observer?.disconnect()
      window.removeEventListener('scroll', scheduleSync)
      window.removeEventListener('resize', scheduleSync)
    }
  }, [anchorRef, syncAnchorPosition, visible])

  useEffect(() => {
    const restoreDynamicCard = () => {
      if (!dragOffsetRef.current) return
      dragOffsetRef.current = null
      onDragStateChange(false)
      const body = card.current
      if (body) {
        body.setBodyType(rapier.RigidBodyType.Dynamic, true)
        const clampVel = (b: RapierRigidBody | null, maxSpeed: number) => {
          if (!b) return
          const v = b.linvel()
          const s = Math.hypot(v.x, v.y, v.z)
          if (s > maxSpeed) {
            const k = maxSpeed / s
            b.setLinvel({ x: v.x * k, y: v.y * k, z: v.z * k }, true)
          }
        }
        clampVel(body, 12)
        clampVel(j1.current, 14)
        clampVel(j2.current, 14)
        clampVel(j3.current, 14)
        clampVel(j4.current, 14)
        const av = body.angvel()
        const angSpeed = Math.hypot(av.x, av.y, av.z)
        if (angSpeed > 5) {
          const k = 5 / angSpeed
          body.setAngvel({ x: av.x * k, y: av.y * k, z: av.z * k }, true)
        }
        body.wakeUp()
        j1.current?.wakeUp()
        j2.current?.wakeUp()
        j3.current?.wakeUp()
        j4.current?.wakeUp()
      }
    }

    if (!active || !visible) {
      activePointerIdRef.current = null
      restoreDynamicCard()
      if (hoveringRef.current) {
        hoveringRef.current = false
        document.body.style.cursor = ''
      }
      return
    }

    const raycastCard = (clientX: number, clientY: number) => {
      const vw = size.width
      const vh = size.height
      if (vw <= 0 || vh <= 0 || !cardHitGroupRef.current) return null
      hitNdc.set((clientX / vw) * 2 - 1, -(clientY / vh) * 2 + 1)
      hitRaycaster.setFromCamera(hitNdc, camera)
      const targets: THREE.Object3D[] = rope.current
        ? [cardHitGroupRef.current, rope.current]
        : [cardHitGroupRef.current]
      const hits = hitRaycaster.intersectObjects(targets, true)
      return hits.length > 0 ? hits[0] : null
    }

    const releaseDrag = () => {
      if (activePointerIdRef.current === null && !dragOffsetRef.current) return
      activePointerIdRef.current = null
      restoreDynamicCard()
      document.body.style.cursor = hoveringRef.current ? 'grab' : ''
      invalidate()
    }

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || event.pointerType === 'touch' || !card.current || !fixed.current || !cardHitGroupRef.current) return
      const hit = raycastCard(event.clientX, event.clientY)
      if (!hit) return

      event.preventDefault()
      activePointerIdRef.current = event.pointerId
      pointerNdcRef.current.set((event.clientX / size.width) * 2 - 1, -(event.clientY / size.height) * 2 + 1)

      dragPlane.setFromNormalAndCoplanarPoint(planeNormal, hit.point)
      // Measure grab offset in rendered Three.js world space so clicks never jump or desync.
      cardHitGroupRef.current.getWorldPosition(vec)
      const offset = new THREE.Vector3(
        hit.point.x - vec.x,
        hit.point.y - vec.y,
        hit.point.z - vec.z
      )

      const cardPos = card.current.translation()
      const cardRot = card.current.rotation()
      const fixedPos = fixed.current.translation()
      cardQuat.set(cardRot.x, cardRot.y, cardRot.z, cardRot.w)
      ang.set(0, CARD_ROPE_ANCHOR_Y, 0).applyQuaternion(cardQuat)
      const initDist = Math.hypot(
        cardPos.x + ang.x - fixedPos.x,
        cardPos.y + ang.y - fixedPos.y,
        cardPos.z + ang.z - fixedPos.z
      )
      dragMaxReachRef.current = Math.max(MAX_ROPE_LENGTH, initDist)

      // Toggle body type imperatively to bypass R3F's RigidBody prop-sync matrixWorld teleport.
      card.current.setBodyType(rapier.RigidBodyType.KinematicPositionBased, true)
      card.current.setLinvel({ x: 0, y: 0, z: 0 }, true)
      card.current.setAngvel({ x: 0, y: 0, z: 0 }, true)
      card.current.setNextKinematicTranslation({ x: cardPos.x, y: cardPos.y, z: cardPos.z })
      card.current.wakeUp()
      j1.current?.wakeUp()
      j2.current?.wakeUp()
      j3.current?.wakeUp()
      j4.current?.wakeUp()
      dragOffsetRef.current = offset
      onDragStateChange(true)
      hoveringRef.current = true
      document.body.style.cursor = 'grabbing'
      invalidate()
    }

    const onPointerMove = (event: PointerEvent) => {
      if (activePointerIdRef.current !== null) {
        if (event.pointerId !== activePointerIdRef.current) return
        pointerNdcRef.current.set((event.clientX / size.width) * 2 - 1, -(event.clientY / size.height) * 2 + 1)
        invalidate()
        return
      }
      if (event.pointerType === 'touch' || document.hidden) return
      const hit = Boolean(raycastCard(event.clientX, event.clientY))
      if (hit !== hoveringRef.current) {
        hoveringRef.current = hit
        document.body.style.cursor = hit ? 'grab' : ''
      }
    }

    const onPointerEnd = (event: PointerEvent) => {
      if (event.pointerId === activePointerIdRef.current) {
        releaseDrag()
      }
    }

    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerup', onPointerEnd)
    window.addEventListener('pointercancel', onPointerEnd)
    window.addEventListener('blur', releaseDrag)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerEnd)
      window.removeEventListener('pointercancel', onPointerEnd)
      window.removeEventListener('blur', releaseDrag)
      activePointerIdRef.current = null
      restoreDynamicCard()
      if (hoveringRef.current) {
        hoveringRef.current = false
        document.body.style.cursor = ''
      }
    }
  }, [active, camera, cardQuat, ang, dragPlane, hitNdc, hitRaycaster, invalidate, onDragStateChange, planeNormal, rapier, size.height, size.width, vec, visible])
  useEffect(() => {
    if (rope.current) {
      rope.current.geometry = ribbonGeometry
    }
    curve.points[0].set(0.12, ANCHOR_GROUP_Y + CARD_REST_LOCAL_Y + CARD_LANYARD_ATTACH_Y, CARD_Z)
    curve.points[1].set(0.09, ANCHOR_GROUP_Y - ROPE_SEGMENT_LENGTH * 3, 0)
    curve.points[2].set(0.06, ANCHOR_GROUP_Y - ROPE_SEGMENT_LENGTH * 2, 0)
    curve.points[3].set(0.03, ANCHOR_GROUP_Y - ROPE_SEGMENT_LENGTH, 0)
    curve.points[4].set(0, ANCHOR_GROUP_Y, 0)
    curve.updateArcLengths()
    updateRibbonGeometry(ribbonGeometry, curve, IDENTITY_QUAT, RIBBON_SEGMENTS, ribbonScratch)
  }, [curve, ribbonGeometry, ribbonScratch])
  useEffect(() => {
    invalidate()
  }, [active, cardMap, colors, invalidate])

  useFrame((state, delta) => {
    if (!active || !fixed.current || !j1.current || !j2.current || !j3.current || !j4.current || !card.current || !rope.current) return
    const frameT0 = process.env.NODE_ENV === 'development' ? performance.now() : 0
    const dragOffset = dragOffsetRef.current
    if (dragOffset && cardHitGroupRef.current) {
      state.raycaster.setFromCamera(pointerNdcRef.current, state.camera)
      if (state.raycaster.ray.intersectPlane(dragPlane, vec)) {
        card.current.wakeUp()
        j1.current.wakeUp()
        j2.current.wakeUp()
        j3.current.wakeUp()
        j4.current.wakeUp()

        let worldHalfW = 8
        let worldHalfH = 6
        if (state.camera instanceof THREE.PerspectiveCamera && state.size.height > 0) {
          worldHalfH = state.camera.position.z * Math.tan(THREE.MathUtils.degToRad(state.camera.fov * 0.5))
          worldHalfW = worldHalfH * (state.size.width / state.size.height)
        }

        const clampedWorldX = THREE.MathUtils.clamp(vec.x, -worldHalfW, worldHalfW)
        const clampedWorldY = THREE.MathUtils.clamp(vec.y, -worldHalfH, worldHalfH)

        // Translate world-space pointer delta directly into Rapier space to preserve click position.
        cardHitGroupRef.current.getWorldPosition(vec2)
        const cardPos = card.current.translation()
        const targetX = cardPos.x + (clampedWorldX - dragOffset.x - vec2.x)
        const targetY = cardPos.y + (clampedWorldY - dragOffset.y - vec2.y)
        const targetZ = cardPos.z + (vec.z - dragOffset.z - vec2.z)

        // Constrain the card's spherical rope joint continuously within the inextensible radius.
        const fixedPos = fixed.current.translation()
        const cardRot = card.current.rotation()
        cardQuat.set(cardRot.x, cardRot.y, cardRot.z, cardRot.w)
        ang.set(0, CARD_ROPE_ANCHOR_Y, 0).applyQuaternion(cardQuat)

        const dx = targetX + ang.x - fixedPos.x
        const dy = targetY + ang.y - fixedPos.y
        const dz = targetZ + ang.z - fixedPos.z
        const dist = Math.hypot(dx, dy, dz)
        const reachLimit = dragMaxReachRef.current
        dragMaxReachRef.current = Math.max(MAX_ROPE_LENGTH, Math.min(reachLimit, dist))

        let reachScale = 1
        if (dist > reachLimit && dist > 1e-6) {
          reachScale = reachLimit / dist
        }

        card.current.setNextKinematicTranslation({
          x: fixedPos.x + dx * reachScale - ang.x,
          y: fixedPos.y + dy * reachScale - ang.y,
          z: fixedPos.z + dz * reachScale - ang.z
        })
      }
      invalidate()
    }

    const bodySleeping =
      !dragOffset &&
      card.current.isSleeping() &&
      j1.current.isSleeping() &&
      j2.current.isSleeping() &&
      j3.current.isSleeping() &&
      j4.current.isSleeping()

    if (!bodySleeping) {
      step(Math.min(delta, 1 / 30))
    }

    if (fixed.current) {
      const clampedDelta = Math.min(delta, 0.05)
      let lerping = false
      const stepLerped = (body: LanyardRigidBody) => {
        const lerped = getLerped(body)
        const targetPos = body.translation()
        const distSq = lerped.distanceToSquared(targetPos)
        if (distSq > 0.000001) {
          lerping = true
          lerped.lerp(targetPos, Math.min(1, clampedDelta * 45))
        } else {
          lerped.copy(targetPos)
        }
      }
      stepLerped(j1.current)
      stepLerped(j2.current)
      stepLerped(j3.current)

      if (!bodySleeping || lerping) {
        // Keeps the lanyard ribbon anchored cleanly inside the D-ring at any card orientation.
        const fixedPos = fixed.current.translation()
        const cardPos = card.current.translation()
        const cardRot = card.current.rotation()
        const offsetX = -fixedPos.x
        const offsetY = ANCHOR_GROUP_Y - fixedPos.y
        const offsetZ = -fixedPos.z

        cardQuat.set(cardRot.x, cardRot.y, cardRot.z, cardRot.w)
        curve.points[0]
          .set(0, CARD_LANYARD_ATTACH_Y, CARD_Z)
          .applyQuaternion(cardQuat)
          .add(vec.set(cardPos.x + offsetX, cardPos.y + offsetY, cardPos.z + offsetZ))
        curve.points[1].copy(getLerped(j3.current)).add(vec2.set(offsetX, offsetY, offsetZ))
        curve.points[2].copy(getLerped(j2.current)).add(vec2)
        curve.points[3].copy(getLerped(j1.current)).add(vec2)
        curve.points[4].set(0, ANCHOR_GROUP_Y, 0)

        // Prevent transient solver or interpolation overshoot from elongating rendered rope spans
        // while keeping slack segments unconstrained so natural draping is preserved.
        const cardAnchor = vec
          .set(0, CARD_ROPE_ANCHOR_Y, 0)
          .applyQuaternion(cardQuat)
          .add(vec2.set(cardPos.x + offsetX, cardPos.y + offsetY, cardPos.z + offsetZ))
        const enforceMaxSpan = (a: THREE.Vector3, b: THREE.Vector3, pinA: boolean, pinB: boolean) => {
          ang.subVectors(b, a)
          const dSq = ang.lengthSq()
          if (dSq <= ROPE_SEGMENT_LENGTH * ROPE_SEGMENT_LENGTH || dSq < 1e-12) return
          const d = Math.sqrt(dSq)
          const corr = (d - ROPE_SEGMENT_LENGTH) / d
          if (pinA && !pinB) {
            b.addScaledVector(ang, -corr)
          } else if (!pinA && pinB) {
            a.addScaledVector(ang, corr)
          } else if (!pinA && !pinB) {
            const half = corr * 0.5
            a.addScaledVector(ang, half)
            b.addScaledVector(ang, -half)
          }
        }
        for (let pass = 0; pass < 4; pass++) {
          enforceMaxSpan(cardAnchor, curve.points[1], true, false)
          enforceMaxSpan(curve.points[1], curve.points[2], false, false)
          enforceMaxSpan(curve.points[2], curve.points[3], false, false)
          enforceMaxSpan(curve.points[3], curve.points[4], false, true)
        }

        let pointsMoved = false
        for (let i = 0; i < CURVE_POINT_COUNT; i++) {
          if (curve.points[i].distanceToSquared(lastPoints[i]) > 0.000004) {
            pointsMoved = true
            break
          }
        }
        const cardTwisted = 1 - Math.abs(cardQuat.dot(lastCardQuat)) > 0.00001

        // Reuse the ribbon BufferGeometry in-place only when positions or card twist changed.
        if (pointsMoved || cardTwisted) {
          for (let i = 0; i < CURVE_POINT_COUNT; i++) lastPoints[i].copy(curve.points[i])
          lastCardQuat.copy(cardQuat)
          curve.updateArcLengths()
          updateRibbonGeometry(ribbonGeometry, curve, cardQuat, RIBBON_SEGMENTS, ribbonScratch)
          invalidate()
        } else if (lerping) {
          invalidate()
        }

        // Retain the reference's gentle yaw correction without waking a resting card.
        if (!dragOffset && !card.current.isSleeping()) {
          ang.copy(card.current.angvel())
          const yawCorrection = cardRot.y * (cardRot.w < 0 ? -1 : 1) * 0.25
          card.current.setAngvel({ x: ang.x, y: ang.y - yawCorrection, z: ang.z }, false)
        }
      }
    }
    if (process.env.NODE_ENV === 'development') {
      const frameMs = performance.now() - frameT0
      if (frameMs >= 8) {
        recordDiagEvent('band-frame', `${frameMs.toFixed(1)}ms`)
      }
    }
  })

  return (
    <group ref={scrollGroupRef}>
      <group position={[0, ANCHOR_GROUP_Y, 0]}>
        <RigidBody ref={fixed} {...segmentProps} type='fixed' />
        <RigidBody position={[0.03, -ROPE_SEGMENT_LENGTH, 0]} ref={j1} {...segmentProps}>
          <BallCollider args={[0.1]} density={30} />
        </RigidBody>
        <RigidBody position={[0.06, -ROPE_SEGMENT_LENGTH * 2, 0]} ref={j2} {...segmentProps}>
          <BallCollider args={[0.1]} density={30} />
        </RigidBody>
        <RigidBody position={[0.09, -ROPE_SEGMENT_LENGTH * 3, 0]} ref={j3} {...segmentProps}>
          <BallCollider args={[0.1]} density={30} />
        </RigidBody>
        <RigidBody position={[0.12, -ROPE_SEGMENT_LENGTH * 4, 0]} ref={j4} {...segmentProps}>
          <BallCollider args={[0.1]} density={30} />
        </RigidBody>
        <RigidBody position={[0.12, CARD_REST_LOCAL_Y, 0]} ref={card} {...segmentProps} type='dynamic'>
          <CuboidCollider position={[0, -1.28, CARD_Z]} args={[1.6, 2.28, 0.042]} />
          <group ref={cardHitGroupRef}>
            <group
              scale={4}
              position={[0, -3.5, CARD_Z]}
            >
              <mesh geometry={cardGeometry} position={[0, 0, 0.0015]} renderOrder={1}>
                <meshBasicMaterial map={cardMap} toneMapped={false} />
              </mesh>
              <mesh geometry={cardGeometry} position={[0, 0, -0.0015]} rotation={[0, Math.PI, 0]} renderOrder={1}>
                <meshBasicMaterial map={cardMap} toneMapped={false} />
              </mesh>
            </group>

            {/* 3D frosted translucent plastic holder + silver swivel lobster clasp + D-ring */}
            <group position={[0, 0, CARD_Z]}>
              <mesh
                geometry={holderGeometry}
                material={plasticMaterial}
                renderOrder={2}
              />

              {/* Silver split attachment ring threaded through the holder slot */}
              <mesh position={[0, 0.968, 0]} rotation={[0, Math.PI * 0.34, 0]} material={chromeMaterial} renderOrder={1}>
                <torusGeometry args={[0.078, 0.021, 28, 64]} />
              </mesh>

              {/* Metallic lobster clasp with curved spring hook and thumb lever */}
              <group position={[0, 1.078, 0]}>
                <mesh geometry={claspHookGeometry} material={chromeMaterial} />
                <mesh position={[0.058, -0.044, 0]} material={chromeMaterial}>
                  <sphereGeometry args={[0.025, 24, 24]} />
                </mesh>
                {/* Spring-loaded closure gate */}
                <mesh position={[0.038, 0.01, 0]} rotation={[0, 0, -0.32]} material={brushedMaterial}>
                  <cylinderGeometry args={[0.014, 0.014, 0.115, 24]} />
                </mesh>
                {/* Knurled thumb trigger tab */}
                <mesh position={[0.052, 0.048, 0]} rotation={[0, 0, -0.68]} material={brushedMaterial}>
                  <boxGeometry args={[0.048, 0.026, 0.028]} />
                </mesh>
              </group>

              {/* Rotating swivel connector between clasp stem and strap ring */}
              <mesh position={[0, 1.174, 0]} material={brushedMaterial}>
                <cylinderGeometry args={[0.04, 0.035, 0.052, 36]} />
              </mesh>
              <mesh position={[0, 1.202, 0]} material={chromeMaterial}>
                <cylinderGeometry args={[0.05, 0.05, 0.022, 36]} />
              </mesh>
              <mesh position={[0, 1.224, 0]} material={brushedMaterial}>
                <cylinderGeometry args={[0.03, 0.038, 0.03, 36]} />
              </mesh>

              {/* Upper silver D-ring holding the black lanyard strap */}
              <mesh geometry={dRingGeometry} position={[0, 1.26, 0]} material={chromeMaterial} />
            </group>
          </group>
        </RigidBody>
      </group>

      {/* Reusable flat fabric ribbon mesh updated in-place from the Catmull-Rom curve. */}
      <mesh ref={rope} geometry={ribbonGeometry} material={lanyardMaterial} frustumCulled={false} />
    </group>
  )
})

const StudioLighting = memo(function StudioLighting() {
  const getThree = useThree(state => state.get)

  useEffect(() => {
    const { scene, invalidate } = getThree()
    const width = 256
    const height = 128
    const data = new Uint8Array(width * height * 4)

    const lights = [
      // Soft front fill matching studio fill
      { dir: new THREE.Vector3(0, 0.2, 1).normalize(), color: [0.78, 0.8, 0.85], power: 0.75, exponent: 2.5 },
      // Strong left key highlight strip
      { dir: new THREE.Vector3(-0.56, 0.37, 0.74).normalize(), color: [1, 1, 1], power: 1.0, exponent: 12 },
      // Right rim highlight strip
      { dir: new THREE.Vector3(0.81, 0.12, 0.58).normalize(), color: [1, 1, 1], power: 0.95, exponent: 16 },
      // Lower studio bounce highlight
      { dir: new THREE.Vector3(0, -0.71, 0.71).normalize(), color: [0.95, 0.97, 1], power: 0.65, exponent: 8 },
    ]
    const dir = new THREE.Vector3()

    for (let y = 0; y < height; y++) {
      const v = (y + 0.5) / height
      const theta = (v - 0.5) * Math.PI
      const cosT = Math.cos(theta)
      const sinT = Math.sin(theta)
      for (let x = 0; x < width; x++) {
        const u = (x + 0.5) / width
        const phi = (u - 0.5) * Math.PI * 2
        dir.set(cosT * Math.sin(phi), sinT, cosT * Math.cos(phi))

        // Deep studio base so chrome has crisp dark contrast reflections
        let r = 0.04
        let g = 0.045
        let b = 0.055

        for (let i = 0; i < lights.length; i++) {
          const l = lights[i]
          const d = Math.max(0, dir.dot(l.dir))
          const intensity = Math.pow(d, l.exponent) * l.power
          r += l.color[0] * intensity
          g += l.color[1] * intensity
          b += l.color[2] * intensity
        }

        const idx = (y * width + x) * 4
        data[idx] = Math.min(255, Math.round(r * 255))
        data[idx + 1] = Math.min(255, Math.round(g * 255))
        data[idx + 2] = Math.min(255, Math.round(b * 255))
        data[idx + 3] = 255
      }
    }

    const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat)
    texture.mapping = THREE.EquirectangularReflectionMapping
    texture.colorSpace = THREE.SRGBColorSpace
    texture.magFilter = THREE.LinearFilter
    texture.minFilter = THREE.LinearFilter
    texture.needsUpdate = true

    const prevEnv = scene.environment
    const prevIntensity = scene.environmentIntensity
    scene.environment = texture
    scene.environmentIntensity = 1.15
    invalidate()

    return () => {
      scene.environment = prevEnv
      scene.environmentIntensity = prevIntensity
      texture.dispose()
      invalidate()
    }
  }, [getThree])

  return null
})


export type HangingDeveloperCardProps = {
  className?: string
  /** Optional local /public image path, e.g. /images/profile.webp. */
  frontImage?: string
  /** Pass the existing Iris reveal state if needed; no scroll manipulation. */
  active?: boolean
}

function StaticBadge({ frontImage }: { frontImage?: string }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-start overflow-hidden" aria-hidden="true">
      <div className="flex flex-col items-center shrink-0">
        <div className="h-9 w-3.5 border-x border-neutral-800 bg-[#111111]" />
        <div className="h-2.5 w-3.5 border-y border-neutral-900/25 bg-slate-50" />
        <div className="h-2.5 w-2.5 rounded-b-sm bg-gradient-to-b from-neutral-100 via-neutral-300 to-neutral-500 shadow-xs" />
        <div className="h-2 w-2 rounded-full border-2 border-neutral-300" />
      </div>
      <div className="relative h-[min(76%,320px)] aspect-[0.716] overflow-hidden rounded-xl border border-neutral-300 bg-white dark:border-neutral-700 dark:bg-neutral-900">
        {frontImage ? (
          <Image
            src={frontImage}
            alt="Mohamed Musthaba S M"
            fill
            sizes="240px"
            className="object-cover object-top"
          />
        ) : null}
      </div>
    </div>
  )
}

class SceneBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

const ViewportCamera = memo(function ViewportCamera() {
  const getThree = useThree(state => state.get)
  const size = useThree(state => state.size)

  useEffect(() => {
    const { camera, invalidate } = getThree()
    if (!(camera instanceof THREE.PerspectiveCamera)) return
    if (size.width <= 0 || size.height <= 0) return

    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(VIEWPORT_CAMERA_FOV * 0.5))
    const aspect = size.width / size.height
    const desiredDist = VIEWPORT_CAMERA_Z * Math.max(1, size.height / REFERENCE_CARD_HEIGHT_PX)
    const minDistForWidth = 1.78 / (aspect * tanHalfFov)
    const dist = Math.max(desiredDist, minDistForWidth)

    if (Math.abs(camera.position.z - dist) > 0.001 || camera.fov !== VIEWPORT_CAMERA_FOV) {
      camera.fov = VIEWPORT_CAMERA_FOV
      camera.position.set(0, 0, dist)
      camera.updateProjectionMatrix()
      invalidate()
    }
  }, [getThree, size.height, size.width])

  return null
})

export default function HangingDeveloperCard({ frontImage, className = '', active = true }: HangingDeveloperCardProps) {
  const anchorRef = useRef<HTMLDivElement>(null)
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false)
  const { disableThree, disablePhysics } = useIrisDiagnostics()
  const [interactive, setInteractive] = useState(false)
  const [sceneReady, setSceneReady] = useState(false)
  const [visible, setVisible] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [contextLost, setContextLost] = useState(false)
  const [dark, setDark] = useState(false)
  const [loadedPortrait, setLoadedPortrait] = useState<{ src: string; img: HTMLImageElement } | null>(null)

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px) and (pointer: fine) and (prefers-reduced-motion: no-preference)')
    const update = () => setInteractive(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    if (!interactive || disableThree) return
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
      cancelIdleCallback?: (id: number) => void
    }
    if (win.requestIdleCallback) {
      const id = win.requestIdleCallback(() => setSceneReady(true), { timeout: 250 })
      return () => win.cancelIdleCallback?.(id)
    }
    const timer = window.setTimeout(() => setSceneReady(true), 120)
    return () => window.clearTimeout(timer)
  }, [interactive, disableThree])
  useEffect(() => {
    const anchor = anchorRef.current
    if (!anchor) return
    if (!('IntersectionObserver' in window)) {
      const frame = requestAnimationFrame(() => setVisible(true))
      return () => cancelAnimationFrame(frame)
    }
    // Observe the Hero anchor element (never the full-viewport canvas) with generous margin
    // so physics and rendering pause once the card scrolls completely above the viewport.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return
        setVisible(prev => (prev === entry.isIntersecting ? prev : entry.isIntersecting))
      },
      { rootMargin: '160px 0px 160px 0px', threshold: 0 }
    )
    observer.observe(anchor)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    const update = () => setDark(document.documentElement.classList.contains('dark'))
    update()
    const observer = new MutationObserver(update)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (!frontImage || !interactive) return
    let cancelled = false
    const img = new window.Image()
    img.decoding = 'async'
    img.onload = () => { if (!cancelled) setLoadedPortrait({ src: frontImage, img }) }
    img.src = frontImage
    return () => { cancelled = true; img.onload = null }
  }, [frontImage, interactive])

  const portrait = frontImage && interactive && loadedPortrait?.src === frontImage ? loadedPortrait.img : null

  const colors = dark ? DARK_CARD_COLORS : LIGHT_CARD_COLORS
  const showOverlay = active && (visible || isDragging)
  const running = showOverlay && !disablePhysics
  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      recordDiagEvent('card-state', `active=${active} visible=${visible} dragging=${isDragging} running=${running}`)
    }
  }, [active, visible, isDragging, running])
  const handleCreated = useCallback((state: { gl: THREE.WebGLRenderer }) => {
    state.gl.setClearAlpha(0)
    if (process.env.NODE_ENV === 'development') {
      recordDiagEvent('three-created', `dpr=${state.gl.getPixelRatio()}`)
    }
  }, [])
  const handleContextLoss = useCallback(() => setContextLost(true), [])
  const useWebGLOverlay = mounted && interactive && sceneReady && !contextLost && !disableThree

  return (
    <>
      {/* Hero layout anchor reserving right-column dimensions without clipping the 3D scene */}
      <div
        ref={anchorRef}
        className={`relative isolate h-[390px] w-full min-w-0 select-none lg:h-[520px] ${className}`}
        style={CANVAS_STYLE}
      >
        <span className="sr-only">Developer badge: Mohamed Musthaba S M, Software Developer, B.Tech IT.</span>
        {!useWebGLOverlay ? <StaticBadge frontImage={frontImage} /> : null}
      </div>

      {useWebGLOverlay
        ? createPortal(
            <div
              aria-hidden="true"
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: 15,
                pointerEvents: isDragging ? 'auto' : 'none',
                touchAction: isDragging ? 'none' : 'pan-y',
                opacity: showOverlay ? 1 : 0,
                visibility: showOverlay ? 'visible' : 'hidden',
                transition: 'opacity 180ms ease-out',
              }}
            >
              <SceneBoundary fallback={null}>
                <Canvas
                  aria-hidden="true"
                  style={{
                    width: '100%',
                    height: '100%',
                    pointerEvents: isDragging ? 'auto' : 'none',
                    touchAction: isDragging ? 'none' : 'pan-y',
                  }}
                  resize={CANVAS_RESIZE}
                  camera={VIEWPORT_CAMERA}
                  dpr={CANVAS_DPR}
                  gl={CANVAS_GL}
                  frameloop="demand"
                  onCreated={handleCreated}
                >
                  <ViewportCamera />
                  <ContextLoss onLoss={handleContextLoss} />
                  <Suspense fallback={null}>
                    <ambientLight intensity={Math.PI} />
                    <Physics gravity={PHYSICS_GRAVITY} timeStep={1 / 60} paused>
                      <Band
                        anchorRef={anchorRef}
                        portrait={portrait}
                        active={running}
                        visible={showOverlay}
                        colors={colors}
                        onDragStateChange={setIsDragging}
                      />
                    </Physics>
                    <StudioLighting />
                  </Suspense>
                </Canvas>
              </SceneBoundary>
            </div>,
            document.body
          )
        : null}
    </>
  )
}

const ContextLoss = memo(function ContextLoss({ onLoss }: { onLoss: () => void }) {
  const gl = useThree(state => state.gl)
  useEffect(() => {
    const handle = (e: Event) => { e.preventDefault(); onLoss() }
    gl.domElement.addEventListener('webglcontextlost', handle)
    return () => gl.domElement.removeEventListener('webglcontextlost', handle)
  }, [gl, onLoss])
  return null
})
