(async function() {
  const WEBGL_HEIGHT = 400;
  const WEBGL_WIDTH = 800;

  let webgl_canvas = document.getElementById("webgl");

  if (!webgl_canvas) {
    throw Error("Canvas not found");
  }

  webgl_canvas.width = WEBGL_WIDTH;
  webgl_canvas.height = WEBGL_HEIGHT;

  let gl = webgl_canvas.getContext("webgl");

  if (!gl) {
    alert("Unable to initialize WebGL");
  }

  let noise2dSrc = await fetch('./noise2D.glsl')
  noise2dSrc = await noise2dSrc.text();

  let noise3dSrc = await fetch('./noise3D.glsl');
  noise3dSrc = await noise3dSrc.text();

  const fragmentShaderSrc = `
    precision mediump float;

    const float CANVAS_HEIGHT = 400.0;
    const float CANVAS_WIDTH = 800.0;
    const float PI = 3.1415926535897932384626433832795;
    const float A = 40.0;
    const float F = 0.043;
    const float BLUR_AMOUNT = 100.0;

    uniform float u_time;
    uniform float u_x;
    uniform sampler2D u_gradient;

    ${noise2dSrc}
    ${noise3dSrc}

    vec3 lerp(vec3 a, vec3 b, float t) {
      return (b - a) * t + a;
    }

    float lerp(float a, float b, float t) {
      return (b - a) * t + a;
    }

    float smoothstep(float t) {
      return t * t * t * (t * (6.0 * t - 15.0) + 10.0);
    }

    float calc_blur() {
      float L = 0.0018;
      float S = 0.1;
      float F = 0.034;
      float x = gl_FragCoord.x;
      float exponent = 2.0;
      
      float noise = snoise(vec2(x * L + F * u_time, u_time * S));
      float t = (noise + 1.0) / 2.0;
      t = pow(t, exponent);
      float blur = lerp(1.0, BLUR_AMOUNT, t);
      return blur;
    }

    float wave_noise(float offset) {
      /*
       * Simplex noise take x (scale by L to wave make shorter of longer) and time value (scale by S to control the evolution of speed) -> return a value between -1 and 1
       * To make the wave flow left, we can add u_time to the x component, scaled by a constant F that determines the amount of flow.
       * We then scale the output by A (amplitude or height of our wave)
      */
      float x = gl_FragCoord.x;
      float noise = 0.0;
      float time = u_time + offset;
      float L = 0.0018;
      float S = 0.1;

      noise += snoise(vec2(x * (L / 1.00) + F * time, time * S * 1.00)) * A * 0.85;
      noise += snoise(vec2(x * (L / 1.30) + F * time, time * S * 1.26)) * A * 1.15;
      noise += snoise(vec2(x * (L / 1.86) + F * time, time * S * 1.09)) * A * 0.60;
      noise += snoise(vec2(x * (L / 3.25) + F * time, time * S * 0.89)) * A * 0.40;

      return noise;
    }

    float background_noise(float offset) {
      const float L = 0.0015;
      const float S = 0.13;
      const float Y_SCALE = 3.0;

      float x = gl_FragCoord.x;
      float y = gl_FragCoord.y * Y_SCALE;
      float time = u_time + offset;

      float noise = 0.5;
      noise += snoise(vec3(x * L * 1.0, y * L * 1.00, u_time * S)) * 0.3;
      noise += snoise(vec3(x * L * 0.6, y * L * 0.85, u_time * S)) * 0.26;
      noise += snoise(vec3(x * L * 0.4, y * L * 0.70, u_time * S)) * 0.22;

      return clamp(noise, 0.0, 1.0);
    }

    float wave_alpha(float Y, float wave_height) {
      const float L = 0.0015;
      const float S = 0.13;
      const float Y_SCALE = 3.0;

      float offset = Y * wave_height;
      float wave_y = Y + wave_noise(offset) * wave_height;
      float dist = wave_y - gl_FragCoord.y;
      float blur = calc_blur();
      float alpha = clamp(0.5 + dist/blur, 0.0, 1.0);
      alpha = smoothstep(alpha);
      return alpha;
    }

    void main() {
      float t = gl_FragCoord.y / (CANVAS_HEIGHT - 1.0);

      const float WAVE1_HEIGHT = 1.2;
      const float WAVE2_HEIGHT = 1.5;
      const float WAVE1_Y = 0.6 * CANVAS_HEIGHT;
      const float WAVE2_Y = 0.3 * CANVAS_HEIGHT;

      float w1_alpha = wave_alpha(WAVE1_Y, WAVE1_HEIGHT);
      float w2_alpha = wave_alpha(WAVE2_Y, WAVE2_HEIGHT);

      float bg_lightness = background_noise(0.0);
      float w1_lightness = background_noise(200.0);
      float w2_lightness = background_noise(400.0);

      float lightness = bg_lightness;
      lightness = lerp(lightness, w1_lightness, w1_alpha);
      lightness = lerp(lightness, w2_lightness, w2_alpha);

      gl_FragColor = texture2D(u_gradient, vec2(lightness, 0.5));
    }

    // ============================= 3D SIMPLEX NOISE WITH TEXTURE EXAMPLE =============================
    // void main() {
    //   float t = background_noise();
    //   /*
    //    * texture2D takes two arguments, a sampler and 2D texture coordinates. The coordinates are normalized so (0, 0) is the top-left corner of the texture and  
    //    * (1, 1) is the bottom-right corner of the texture. The texture is uniform over the y axis so we can just set the y coordinate to 0.5 
    //    * (we could also use 0.0 or 1.0, the result would be the same).
    //    */
    //   // gl_FragColor = texture2D(u_gradient, vec2(t, 0.5));
    // }

    // ============================= 3D SIMPLEX NOISE EXAMPLE =============================
    // float background_noise() {
    //   const float L = 0.0015;
    //   const float S = 0.13;
    //   const float Y_SCALE = 3.0;
    //
    //   float x = gl_FragCoord.x;
    //   float y = gl_FragCoord.y * Y_SCALE;
    //
    //   float noise = 0.5;
    //   noise += snoise(vec3(x * L * 1.0, y * L * 1.00, u_time * S)) * 0.3;
    //   noise += snoise(vec3(x * L * 0.6, y * L * 0.85, u_time * S)) * 0.26;
    //   noise += snoise(vec3(x * L * 0.4, y * L * 0.70, u_time * S)) * 0.22;
    //
    //   return clamp(noise, 0.0, 1.0);
    // }
    //
    // vec3 calc_color(float t) {
    //   vec3 color1 = vec3(0.031, 0.0, 0.561);
    //   vec3 color2 = vec3(0.980, 0.0, 0.125);
    //   vec3 color3 = vec3(1.0,   0.8, 0.169);
    //
    //   vec3 color = color1;
    //   color = mix(color, color2, min(1.0, t * 2.0));
    //   color = mix(color, color3, max(0.0, (t - 0.5) * 2.0));
    //   return color;
    // }
    //
    //  void main() {
    //   float lightness = background_noise();
    //   float t = background_noise();
    //   vec3 color = calc_color(t);
    //   gl_FragColor = vec4(color, 1.0);
    //  }
     
    // ============================= 2D SIMPLEX NOISE EXAMPLE =============================

    // float wave_noise(float offset) {
    //   /*
    //    * Simplex noise take x (scale by L to wave make shorter of longer) and time value (scale by S to control the evolution of speed) -> return a value between -1 and 1
    //    * To make the wave flow left, we can add u_time to the x component, scaled by a constant F that determines the amount of flow.
    //    * We then scale the output by A (amplitude or height of our wave)
    //   */
    //   float x = gl_FragCoord.x;
    //   float noise = 0.0;
    //   float time = u_time + offset;
    //
    //   noise += snoise(vec2(x * (L / 1.00) + F * time, time * S * 1.00)) * A * 0.85;
    //   noise += snoise(vec2(x * (L / 1.30) + F * time, time * S * 1.26)) * A * 1.15;
    //   noise += snoise(vec2(x * (L / 1.86) + F * time, time * S * 1.09)) * A * 0.60;
    //   noise += snoise(vec2(x * (L / 3.25) + F * time, time * S * 0.89)) * A * 0.40;
    //
    //   return noise;
    // }

    // float wave_alpha(float Y, float wave_height) {
    //   float offset = Y * wave_height;
    //   float wave_y = Y + wave_noise(offset) * wave_height;
    //   float dist = wave_y - gl_FragCoord.y;
    //   float alpha = clamp(0.5 + dist, 0.0, 1.0);
    //   return alpha;
    // }

    // void main() {
    //   float t = gl_FragCoord.y / (CANVAS_HEIGHT - 1.0);
    //
    //   const float WAVE1_HEIGHT = 1.0;
    //   const float WAVE2_HEIGHT = 1.0;
    //   const float WAVE1_Y = 0.8 * CANVAS_HEIGHT;
    //   const float WAVE2_Y = 0.3 * CANVAS_HEIGHT;
    //
    //   float wave1_alpha = wave_alpha(WAVE1_Y, WAVE1_HEIGHT);
    //   float wave2_alpha = wave_alpha(WAVE2_Y, WAVE2_HEIGHT);
    //
    //   vec3 background_color = vec3(0.102, 0.208, 0.761);
    //   vec3 wave1_color = vec3(0.094, 0.502, 0.910);
    //   vec3 wave2_color = vec3(0.384, 0.827, 0.898);
    //
    //   vec3 color = background_color;
    //   color = mix(color, wave1_color, wave1_alpha);
    //   color = mix(color, wave2_color, wave2_alpha);
    //   gl_FragColor = vec4(color, 1.0);
    // }

    // ============================= STACKED SINE WAVE GRADIENT EXAMPLE =============================
    // void main() {
    //   // y = Y + A*sin(x*2*PI/L) (Y: wave's baseline y position, A: amplitude of the wave, L: wave's length in pixels)
    //
    //   const float Y = 0.5 * CANVAS_HEIGHT;
    //   const float L = 0.015;
    //   const float S = 0.6;
    //   const float A = 32.0;
    //
    //   float x = gl_FragCoord.x;
    //
    //   float sum = 0.0;
    //   sum += sin(x * (L / 1.000) + u_time *  0.90 * S) * A * 0.64;
    //   sum += sin(x * (L / 1.153) + u_time *  1.15 * S) * A * 0.40;
    //   sum += sin(x * (L / 1.622) + u_time * -0.75 * S) * A * 0.48;
    //   sum += sin(x * (L / 1.871) + u_time *  0.65 * S) * A * 0.43;
    //   sum += sin(x * (L / 2.013) + u_time * -1.05 * S) * A * 0.32;
    //
    //   vec3 upper_color_1 = vec3(0.7, 0.1, 0.4);
    //   vec3 upper_color_2 = vec3(0.9, 0.6, 0.1);
    //
    //   vec3 lower_color_1 = vec3(1.0, 0.7, 0.5);
    //   vec3 lower_color_2 = vec3(1.0, 1.0, 0.9);
    //
    //   float t = gl_FragCoord.y / (CANVAS_HEIGHT - 1.0);
    //   vec3 upper_color = lerp(upper_color_1, upper_color_2, t);
    //   vec3 lower_color = lerp(lower_color_1, lower_color_2, t);
    //
    //   float dist = Y + sum - gl_FragCoord.y;
    //   float alpha = (sign(dist) + 1.0) / 2.0;
    //
    //   vec3 color = lerp(upper_color, lower_color, alpha);
    //   gl_FragColor = vec4(color, 1.0);
    // }

    // ============================= SINE WAVE GRADIENT EXAMPLE =============================
    // void main() {
    //   // y = Y + A*sin(x*2*PI/L) (Y: wave's baseline y position, A: amplitude of the wave, L: wave's length in pixels)
    //
    //   const float Y = 0.5 * CANVAS_HEIGHT;
    //   const float A = 15.0;
    //   const float L = 75.0;
    //   const float S = 20.0;
    //
    //   float x = gl_FragCoord.x;
    //   const float frequency = (2.0 * PI) / L;
    //   float curve_y = Y + sin((x + u_time * S) * frequency) * A;
    //
    //   vec3 upper_color_1 = vec3(0.7, 0.1, 0.4);
    //   vec3 upper_color_2 = vec3(0.9, 0.6, 0.1);
    //
    //   vec3 lower_color_1 = vec3(1.0, 0.7, 0.5);
    //   vec3 lower_color_2 = vec3(1.0, 1.0, 0.9);
    //
    //   float t = gl_FragCoord.y / (CANVAS_HEIGHT - 1.0);
    //   vec3 upper_color = lerp(upper_color_1, upper_color_2, t);
    //   vec3 lower_color = lerp(lower_color_1, lower_color_2, t);
    //
    //   float dist = curve_y - gl_FragCoord.y;
    //   float alpha = (sign(dist) + 1.0) / 2.0;
    //
    //   vec3 color = lerp(upper_color, lower_color, alpha);
    //   gl_FragColor = vec4(color, 1.0);
    // }

    // ============================= INCLINE LINE EXAMPLE =============================
    // void main() {
    //   // y = Y + x * I (Y: start position of line, I: incline of line)
    //   const float Y = 0.4 * CANVAS_HEIGHT;
    //   const float I = 0.2;
    //   float x = gl_FragCoord.x;
    //   float y = Y + x * I;
    //   float dist = y - gl_FragCoord.y;
    //   float alpha = (sign(dist) + 1.0) / 2.0; // sign returns -1 or 1 so we need to normalize it, the result will be in the range of 0 to 1
    //   vec3 color_1 = vec3(0.7, 0.1, 0.4);
    //   vec3 color_2 = vec3(0.9, 0.6, 0.1);
    //   vec3 color = lerp(color_1, color_2, alpha);
    //   gl_FragColor = vec4(color, 1);
    // }

    // ============================= STRAIGHT LINE EXAMPLE =============================
    // void main() {
    //   const float MID_Y = CANVAS_HEIGHT * 0.5;
    //   float y = gl_FragCoord.y;
    //   float dist = MID_Y - y;
    //   float alpha = (sign(dist) + 1.0) / 2.0; // sign returns -1 or 1 so we need to normalize it, the result will be in the range of 0 to 1
    //   vec3 color_1 = vec3(0.7, 0.1, 0.4);
    //   vec3 white = vec3(255, 255, 255);
    //   vec3 color = lerp(color_1, white, alpha);
    //   gl_FragColor = vec4(color, 1);
    // }

    // ============================= SIMPLE GRADIENT EXAMPLE =============================
    // void main() {
    //   float y = gl_FragCoord.y;
    //   float t = y / (CANVAS_WIDTH - 1.0);
    //
    //   vec3 color_1 = vec3(0.7, 0.1, 0.4);
    //   vec3 color_2 = vec3(0.9, 0.6, 0.1);
    //   vec3 color = lerp(color_1, color_2, t);
    //
    //   gl_FragColor = vec4(color, 1.0);
    // }
  `;

  const vertexShaderSrc = `
    attribute vec2 a_pos;

    void main() {
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  const fragmentShader = gl.createShader(gl.FRAGMENT_SHADER);
  const vertexShader = gl.createShader(gl.VERTEX_SHADER);

  gl.shaderSource(fragmentShader, fragmentShaderSrc);
  gl.shaderSource(vertexShader, vertexShaderSrc);

  gl.compileShader(fragmentShader);
  if (!gl.getShaderParameter(fragmentShader, gl.COMPILE_STATUS)) {
    throw gl.getShaderInfoLog(fragmentShader);
  }

  gl.compileShader(vertexShader);
  if (!gl.getShaderParameter(vertexShader, gl.COMPILE_STATUS)) {
    throw gl.getShaderInfoLog(vertexShader);
  }

  const program = gl.createProgram();

  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);

  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw gl.getProgramInfoLog(program);
  }
  gl.useProgram(program);

  const vertices = new Float32Array([
    -1, -1,   // bottom-left
     1, -1,   // bottom-right
    -1,  1,   // top-left
    -1,  1,   // top-left
     1, -1,   // bottom-right
     1,  1    // top-right
  ]);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.viewport(0, 0, WEBGL_WIDTH - 1, WEBGL_HEIGHT - 1);

  const pos = gl.getAttribLocation(program, "a_pos");
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos, 
                         2 /* 2 components per iteration (x and y, z and w is default to 0 and 1) */, 
                         gl.FLOAT, 
                         false, 
                         0 /* stride: move forward size * sizeof(type) each iteration to get to next position */, 
                         0 /* start at the beginning of the buffer */);

  const u_time_pos = gl.getUniformLocation(program, 'u_time');

  const colors = [
    "hsl(141 75% 72%)",
    "hsl(41 90% 62%)",
    "hsl(358 64% 50%)"
  ];

  // Create a gradient canvas
  const canvas = document.createElement("canvas");
  canvas.height = 256;
  canvas.width = 64;
  const ctx = canvas.getContext("2d");

  const linearGradient = ctx.createLinearGradient(
    0, 0, // Top-left corner
    canvas.width, 0 // Top-right corner
  );

  for (const [i, color] of colors.entries()) {
    const stop = i / (colors.length - 1);
    linearGradient.addColorStop(stop, color);
  }

  ctx.fillStyle = linearGradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Reading canvas contents from a shader
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.bindTexture(gl.TEXTURE_2D, null);

  const gradientUniformLocation = gl.getUniformLocation(program, "u_gradient");
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.uniform1i(gradientUniformLocation, 0);

  const uxLocation = gl.getUniformLocation(program, "u_x");
  gl.uniform1f(uxLocation, 0.0);

  let gl_start;
  function gl_step(timestamp) {
    if (!gl_start) {
      gl_start = timestamp;
    }

    const elapsed = timestamp - gl_start;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(u_time_pos, elapsed / 1000.0); // timestamp is in ms -> convert it to s
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    requestAnimationFrame(gl_step);
  }

  requestAnimationFrame(gl_step);
})()


