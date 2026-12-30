const vertexSource = `
  attribute vec2 position;
  varying vec2 point;
  void main() {
    point = position * 1.04;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

// Satellite color, city lights and borders from the solar landing, projected
// from the longitude and tilt supplied by the Araras location scene.
const fragmentSource = `
  precision highp float;
  varying vec2 point;
  uniform float turn, tilt, pixel;
  uniform sampler2D dayMap, nightMap, boundaryMap;
  const float pi = 3.141592653589793;
  const vec3 deepGold = vec3(.314, .117, 0.);
  const vec3 solarGold = vec3(1., .644, .014);
  const vec3 hotGold = vec3(1., .871, .191);

  vec3 linearColor(vec3 rgb) {
    return mix(rgb / 12.92, pow((rgb + .055) / 1.055, vec3(2.4)), step(.04045, rgb));
  }
  vec3 screenColor(vec3 rgb) {
    return mix(rgb * 12.92, 1.055 * pow(rgb, vec3(1. / 2.4)) - .055, step(.00313, rgb));
  }

  void main() {
    float radius = length(point);
    if (radius >= 1.035) discard;
    if (radius > 1.) {
      float edge = 1. - smoothstep(1., 1.035, radius);
      gl_FragColor = vec4(.95, .68, .19, .24 * edge);
      return;
    }

    float depth = sqrt(max(0., 1. - dot(point, point)));
    vec3 normal = vec3(point, depth);
    float latitude = asin(clamp(point.y * cos(tilt) + depth * sin(tilt), -1., 1.));
    float longitude = turn + atan(point.x, depth * cos(tilt) - point.y * sin(tilt));
    vec2 uv = vec2(fract(.5 + longitude / (2. * pi)), .5 - latitude / pi);
    vec3 photo = linearColor(texture2D(dayMap, uv).rgb);
    float daySide = smoothstep(-.24, .75, dot(normal, normalize(vec3(-.62, .42, .67))));
    float lum = dot(photo, vec3(.2126, .7152, .0722));
    float land = smoothstep(.006, .12, max(photo.r, photo.g) - photo.b * .78);
    vec3 natural = mix(vec3(lum), photo, .76);
    natural.g -= max(0., photo.g - max(photo.r, photo.b)) * .34 * land;
    float relief = pow(clamp(lum * 2.5, 0., 1.), .83);
    vec3 metal = mix(mix(deepGold * .58, solarGold, relief), hotGold, relief * relief * .23);
    vec3 color = mix(natural, metal, land * smoothstep(.045, .25, lum) * .94) * (.40 + .73 * daySide);
    color += vec3(.002, .008, .024) * (1. - land);

    vec3 night = linearColor(texture2D(nightMap, uv).rgb);
    float signal = max(night.r, max(night.g, night.b));
    vec3 emission = pow(max(0., signal - .008), .55) * solarGold * 4.4 + smoothstep(.035, .42, signal) * hotGold * .9;
    float peak = max(emission.r, max(emission.g, emission.b));
    color = mix(color, emission / (1. + max(0., peak - .82) * 1.05), min(.95, peak * .72));
    vec4 borders = texture2D(boundaryMap, uv);
    color = mix(color, solarGold * (.60 + .24 * daySide), smoothstep(.18, .78, borders.r * borders.a) * .76);
    color += pow(1. - depth, 2.7) * vec3(.012, .045, .11) * (.40 + .60 * daySide);
    color /= 1. + max(0., max(color.r, max(color.g, color.b)) - .96) * .9;
    gl_FragColor = vec4(screenColor(max(vec3(0.), color)), 1. - smoothstep(1. - pixel, 1., radius));
  }
`;

function readTexture(name) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = new URL('assets/geo-earth/' + name + '.webp', import.meta.url);
  });
}

export async function createEarthSurface() {
  const surface = document.createElement('canvas');
  const gl = surface.getContext('webgl', {
    alpha: true, antialias: false, premultipliedAlpha: false,
    depth: false, stencil: false, powerPreference: 'low-power'
  });
  if (!gl) return null;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  }

  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const maps = ['day', 'night', 'boundaries'];
  const samplers = ['dayMap', 'nightMap', 'boundaryMap'];
  const images = await Promise.all(maps.map(readTexture));
  const compact = (navigator.deviceMemory && navigator.deviceMemory <= 4) ||
    (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
  const reducedMap = compact ? document.createElement('canvas') : null;
  if (reducedMap) {
    reducedMap.width = 1024;
    reducedMap.height = 512;
  }
  for (const [unit, image] of images.entries()) {
    if (reducedMap) {
      const painter = reducedMap.getContext('2d');
      painter.clearRect(0, 0, 1024, 512);
      painter.drawImage(image, 0, 0, 1024, 512);
    }
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, reducedMap || image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(gl.getUniformLocation(program, samplers[unit]), unit);
  }

  const turnAt = gl.getUniformLocation(program, 'turn');
  const tiltAt = gl.getUniformLocation(program, 'tilt');
  const pixelAt = gl.getUniformLocation(program, 'pixel');
  let contextLost = false;
  surface.addEventListener('webglcontextlost', () => { contextLost = true; });
  return {
    draw(context, x, y, radius, turn, tilt) {
      if (contextLost || gl.isContextLost()) return false;
      const extent = radius * 1.04;
      const size = Math.min(compact ? 512 : 768, Math.ceil(2 * extent * Math.min(window.devicePixelRatio || 1, 2) / 32) * 32);
      if (surface.width !== size || surface.height !== size) {
        surface.width = surface.height = size;
        gl.viewport(0, 0, size, size);
      }
      gl.uniform1f(turnAt, turn % (2 * Math.PI));
      gl.uniform1f(tiltAt, tilt);
      gl.uniform1f(pixelAt, 2 / size);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      context.drawImage(surface, x - extent, y - extent, 2 * extent, 2 * extent);
      return true;
    }
  };
}
