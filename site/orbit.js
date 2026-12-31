// The app's start animation: the logo, with light going around it once every six seconds.
const canvas = document.getElementById("orbit");
const gl = canvas?.getContext("webgl", { premultipliedAlpha: true });
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

if (gl) {
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, `
    attribute vec2 at; varying vec2 uv;
    void main() { uv = vec2(at.x * .5 + .5, .5 - at.y * .5); gl_Position = vec4(at, 0., 1.); }`));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `
    precision highp float; varying vec2 uv; uniform sampler2D logo; uniform float angle;
    void main() {
      vec2 q = uv - .5;
      vec3 c = texture2D(logo, uv).rgb;
      float d = atan(q.y * 1.25, q.x) - angle;
      float front = pow(.5 + .5 * cos(d), 6.), back = pow(.5 - .5 * cos(d), 10.);
      c *= .6 + .75 * front + .45 * back;
      c += c * c * front * .2;
      gl_FragColor = vec4(c, max(c.r, max(c.g, c.b)));
    }`));
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, "at");
  gl.vertexAttribPointer(gl.getAttribLocation(program, "at"), 2, gl.FLOAT, false, 0, 0);

  const picture = new Image();
  picture.src = "orbit.webp";
  picture.decode().then(() => {
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    const angle = gl.getUniformLocation(program, "angle");
    let visible = true;
    const draw = (now) => {
      gl.uniform1f(angle, still ? 3.8 : (now / 6000) * Math.PI * 2);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!still && visible) requestAnimationFrame(draw);
    };
    new IntersectionObserver(([entry]) => {
      const back = entry.isIntersecting && !visible;
      visible = entry.isIntersecting;
      if (back) requestAnimationFrame(draw);
    }).observe(canvas);
    requestAnimationFrame(draw);
  });
}
