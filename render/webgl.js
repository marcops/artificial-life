import { textureAtlas, tileIndex } from './sprites.js';
import { MAX_POP, MAX_PLANTS } from '../simulation/rules.js';
const STRIDE = 5;
// One texture and one instanced draw for all plants and organisms.
const vertex = `#version 300 es
layout(location=0) in vec4 body;
layout(location=1) in float tile;
uniform vec2 viewport;
out vec2 uv;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  bool plant = tile == 60.0;
  vec2 size = plant ? vec2(64.) : vec2(224.,112.);
  vec2 origin = plant ? vec2(32.) : vec2(144.,56.);
  vec2 local = (corner * size - origin) * body.z / (plant ? 64. : 118.);
  float c = cos(body.w), s = sin(body.w);
  vec2 position = body.xy + mat2(c,s,-s,c)*local;
  gl_Position = vec4(position / viewport * vec2(2.,-2.) + vec2(-1.,1.),0.,1.);
  vec2 offset = vec2(mod(tile,10.),floor(tile/10.))*vec2(224.,112.);
  uv = (offset + .5 + corner*(size-1.)) / vec2(2240.,784.);
}`;
const fragment = `#version 300 es
precision highp float;
uniform sampler2D sprites;
in vec2 uv;
out vec4 color;
void main() {
  color = texture(sprites,uv);
}`;

function createProgram(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program));
    return null;
  }

  return program;
}

function uploadTextures(gl) {
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textureAtlas());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
}

function createBuffer(gl) {
  const buffer = new Float32Array((MAX_POP + MAX_PLANTS) * STRIDE);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, buffer.byteLength, gl.DYNAMIC_DRAW);
  for (const i of [0, 1]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(
      i,
      i === 0 ? 4 : 1,
      gl.FLOAT,
      false,
      STRIDE * Float32Array.BYTES_PER_ELEMENT,
      i * 4 * Float32Array.BYTES_PER_ELEMENT,
    );
    gl.vertexAttribDivisor(i, 1);
  }

  return buffer;
}

class SpriteBatch {
  constructor(gl, program) {
    this.gl = gl;
    this.viewport = gl.getUniformLocation(program, 'viewport');
    this.buffer = createBuffer(gl);
    this.offset = 0;
  }
  add(x, y, length, body) {
    const { buffer } = this;
    buffer[this.offset++] = x;
    buffer[this.offset++] = y;
    buffer[this.offset++] = length;
    buffer[this.offset++] = body?.angle ?? 0;
    buffer[this.offset++] = body ? tileIndex(body.hue, body.id % 3) : 60;
  }

  draw(width, height) {
    const { gl, buffer, viewport, offset } = this;
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(viewport, width, height);
    if (offset) {
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, buffer, 0, offset);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, offset / STRIDE);
    }
    this.offset = 0;
  }
}

export function renderer(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    depth: false,
    antialias: false,
    powerPreference: 'low-power',
  });
  if (!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 2240) return null;

  const program = createProgram(gl);
  if (!program) return null;
  gl.useProgram(program);
  uploadTextures(gl);
  const batch = new SpriteBatch(gl, program);
  return gl.getError() === gl.NO_ERROR ? batch : null;
}
