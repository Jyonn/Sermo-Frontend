import { IMAGE_SIZE, travel } from './paths.js';

const baseVertex = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const baseFragment = `#version 300 es
precision highp float;
uniform sampler2D art;
uniform vec4 view;
uniform vec2 size;
uniform vec2 pixels;
out vec4 color;
void main() {
  vec2 xy = gl_FragCoord.xy / pixels;
  xy.y = 1.0 - xy.y;
  color = vec4(texture(art, (view.xy + xy * view.zw) / size).rgb, 1.0);
}`;

const stripVertex = `#version 300 es
precision highp float;
layout(location=0) in vec2 route;
uniform sampler2D paths;
uniform float spacing;
uniform float lengthPx;
uniform float distancePx;
uniform float period;
uniform highp int style;
uniform vec4 view;
out vec2 strand;
out vec2 artPoint;
void main() {
  int knot = gl_VertexID / 2;
  vec4 edges = texelFetch(paths, ivec2(knot, 0), 0);
  float u = route.x * spacing;
  float x = route.y;
  // The raised edge travels with the stone or pigment over the entire course.
  float wave = (u - distancePx) / period * 6.2831853;
  float ridge = .76 * sin(wave + 1.5) + .24 * sin(wave * 2.0);
  float roll = smoothstep(24.0, 108.0, u) * smoothstep(1.0, 54.0, lengthPx - u);
  vec2 center = (edges.xy + edges.zw) * .5;
  vec2 span = (edges.zw - edges.xy) * .5;
  float lift = style == 0 ? .16 : style == 1 ? .13 : .10;
  artPoint = center + span * x * (1.0 + lift * roll * ridge);
  strand = vec2(u, x);
  vec2 ndc = (artPoint - view.xy) / view.zw * 2.0 - 1.0;
  gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
}`;

const stripFragment = `#version 300 es
precision highp float;
uniform sampler2D art;
uniform sampler2D paths;
uniform vec2 size;
uniform float spacing;
uniform float lengthPx;
uniform float distancePx;
uniform float period;
uniform float sourceStart;
uniform float rows;
uniform float stoneVariation;
uniform highp int style;
in vec2 strand;
in vec2 artPoint;
out vec4 color;

vec2 pathUV(float distance, float side) {
  float q = clamp(distance, 0.0, lengthPx) / spacing;
  int maxIndex = textureSize(paths, 0).x - 1;
  int index = min(int(floor(q)), maxIndex);
  vec4 a = texelFetch(paths, ivec2(index, 0), 0);
  vec4 b = texelFetch(paths, ivec2(min(index+1, maxIndex), 0), 0);
  vec4 p = mix(a, b, fract(q));
  return mix(p.xy, p.zw, side * .5 + .5) / size;
}

vec3 pigment(vec2 uv) {
  return texture(art, uv).rgb;
}

vec3 bodyTone(vec2 uv) {
  vec2 r = vec2(14.0, 13.0) / size;
  return .20 * pigment(uv) + .10 * (
    pigment(uv+vec2(r.x,r.y)) + pigment(uv+vec2(-r.x,r.y)) +
    pigment(uv+vec2(r.x,-r.y)) + pigment(uv-r) +
    pigment(uv+vec2(r.x,0)) + pigment(uv-vec2(r.x,0)) +
    pigment(uv+vec2(0,r.y)) + pigment(uv-vec2(0,r.y)));
}

float hash(float stone) {
  return fract(sin(stone * 127.1 + 43.0) * 43758.5453);
}

vec3 masonry(float arc, float side) {
  float angle = 6.2831853 * arc / period;
  float band = clamp((side * .5 + .5) * rows + .094 * sin(angle * 3.0)
    + .051 * cos(angle * 9.0), 0.0, rows - .001);
  float lane = floor(band);
  float across = fract(band) - .5;
  float columns = floor(period / 15.0 + .5);
  float column = mod(arc / period * columns + lane * .43
    + .20 * sin(angle * 3.0 + lane) + .11 * cos(angle * 5.0 - lane), columns);
  float tile = floor(column);
  float along = fract(column) - .5;
  float grain = hash(tile + lane * 31.0 + rows * 7.0);

  // Tesserae have individual irregular faces. Their IDs are in material space
  // and retain the same color, bevel and stone texture throughout a roll.
  float cut = hash(tile + lane * 53.0 + 12.0);
  vec2 face = vec2(along + across * (grain - .5) * .23, across + along * .20 * (cut - .5));
  vec2 q = abs(face) - vec2(.382 + grain * .029, .365 + cut * .032);
  float chipped = .014 * sin(face.x * 54.0 + cut * 5.0) + .015 * sin(face.y * 49.0 + grain * 7.0);
  float edge = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - .061 + chipped;
  float aa = clamp(fwidth(edge) * .45, .025, .08);
  float coverage = 1.0 - smoothstep(-aa, aa, edge);

  float sampleArc = sourceStart + period * grain;
  float sampleSide = (lane + .5) / rows * 2.0 - 1.0;
  vec3 center = pigment(pathUV(sampleArc, sampleSide));
  vec3 relief = pigment(pathUV(sampleArc + face.x * 9.0, sampleSide + face.y * .56 / rows));
  vec3 tone = bodyTone(artPoint / size);
  vec3 stone = mix(tone, center, .34) + .85 * clamp(relief - center, -stoneVariation, stoneVariation);
  stone += (.047 + .079 * (grain - .5)) * vec3(1.0, .90, .77);
  float bevel = smoothstep(-.084, -.013, edge);
  stone += bevel * (.040 - .10 * smoothstep(-.3, .42, face.x + face.y));
  vec3 mortar = tone * vec3(.77, .73, .68);
  return mix(mortar, stone, coverage);
}

vec3 paintSample(float distance, float side, vec3 field) {
  // Sample along the same painted lane. The grain and gilding advance with the
  // distance; the broader pigment bed stays registered to the fresco or folio.
  vec3 chip = pigment(pathUV(distance,side));
  vec3 wash = .5 * (pigment(pathUV(distance-12.0,side)) + pigment(pathUV(distance+12.0,side)));
  float transfer = style == 1 ? .43 : .52;
  return mix(field, wash, transfer) + (chip - wash) * (style == 1 ? .84 : .93);
}

vec3 paintedCourse(float arc, float side) {
  float phase = mod(arc, period);
  vec2 point = artPoint / size;
  vec3 field = pigment(point);
  vec3 pigmentOnCourse = paintSample(sourceStart + phase,side,field);
  float overlap = min(18.0, period*.19);
  if (phase < overlap) {
    vec3 previous = paintSample(sourceStart+period+phase,side,field);
    pigmentOnCourse = mix(previous,pigmentOnCourse,smoothstep(0.0, overlap, phase));
  }
  float crest = pow(.5+.5*cos(6.2831853*arc/period-1.2),3.0);
  float rimLight = smoothstep(.15,.68,-side) * (1.0-smoothstep(.72,.98,-side));
  float foldShade = smoothstep(.22,.85,side);
  vec3 warm = style == 1 ? vec3(.046,.032,.021) : vec3(.072,.052,.023);
  return pigmentOnCourse + crest * (rimLight*warm - foldShade*warm*.64);
}

void main() {
  float arc = strand.x - distancePx;
  float side = strand.y;
  vec3 paint = style == 0 ? masonry(arc,side) : paintedCourse(arc,side);
  float rim = 1.0 - smoothstep(style == 0 ? .73 : .42, 1.0, abs(side));
  float ends = smoothstep(0.0, 40.0, strand.x) * smoothstep(0.0, 13.0, lengthPx - strand.x);
  color = vec4(paint, rim * ends);
}`;

function program(gl, vertex, fragment, uniforms) {
  const shaders = [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].map(([type, source]) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  });
  const compiled = gl.createProgram();
  for (const shader of shaders) gl.attachShader(compiled, shader);
  gl.linkProgram(compiled);
  if (!gl.getProgramParameter(compiled, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(compiled));
  for (const shader of shaders) gl.deleteShader(shader);
  return {
    compiled,
    ...Object.fromEntries(uniforms.map(name => [name, gl.getUniformLocation(compiled, name)])),
  };
}

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, depth: false });
  if (!gl) throw new Error('WebGL 2 unavailable');

  const background = program(gl, baseVertex, baseFragment, ['art', 'view', 'size', 'pixels']);
  const fold = program(gl, stripVertex, stripFragment, [
    'art', 'paths', 'spacing', 'lengthPx', 'distancePx', 'period', 'view', 'size',
    'sourceStart', 'rows', 'style', 'stoneVariation',
  ]);

  const artwork = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, artwork);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  function allocateStrip(path) {
    const count = path.knots.length;
    const coordinates = new Float32Array(count * 4);
    const edges = new Float32Array(count * 4);
    path.knots.forEach(({x, y, width, nx, ny}, index) => {
      coordinates.set([index, -1, index, 1], index * 4);
      edges.set([x - nx * width, y - ny * width, x + nx * width, y + ny * width], index * 4);
    });
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, count, 1, 0, gl.RGBA, gl.FLOAT, edges);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, coordinates, gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);
    return { count, path, vao, texture, buffer };
  }

  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  let strips = [];
  let style = 0;
  let stoneVariation = 1;
  return {
    dispose() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
    setScene(image, paths, mode, snow = false) {
      for (const strip of strips) {
        gl.deleteBuffer(strip.buffer);
        gl.deleteVertexArray(strip.vao);
        gl.deleteTexture(strip.texture);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,artwork);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      strips = paths.map(allocateStrip);
      style = mode;
      stoneVariation = snow ? .12 : 1;
    },
    draw(view, seconds, originalOnly = false) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.bindVertexArray(null);
      gl.disable(gl.BLEND);
      gl.useProgram(background.compiled);
      gl.uniform1i(background.art, 0);
      gl.uniform2fv(background.size, IMAGE_SIZE);
      gl.uniform2f(background.pixels, canvas.width, canvas.height);
      gl.uniform4fv(background.view, view);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (originalOnly) return;

      gl.useProgram(fold.compiled);
      gl.uniform1i(fold.art, 0);
      gl.uniform1i(fold.paths, 1);
      gl.uniform1i(fold.style, style);
      gl.uniform1f(fold.stoneVariation, stoneVariation);
      gl.uniform2fv(fold.size, IMAGE_SIZE);
      gl.uniform4fv(fold.view, view);
      gl.enable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE1);
      for (const { path, vao, count, texture } of strips) {
        gl.bindVertexArray(vao);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1f(fold.spacing, path.spacing);
        gl.uniform1f(fold.lengthPx, path.length);
        gl.uniform1f(fold.period, path.period);
        gl.uniform1f(fold.distancePx, travel(path, seconds));
        gl.uniform1f(fold.sourceStart, path.source);
        gl.uniform1f(fold.rows, path.rows);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, count * 2);
      }
    },
  };
}
