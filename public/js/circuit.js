// Espaço local em metros aproximados. O eixo Z representa a altura.
const vertex = `#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 tex;
layout(location=2) in float light;
uniform vec3 eye;
uniform vec4 view;
uniform vec2 lens;
out vec3 uv;
out float shade;
void main(){
 vec3 d=point-eye;
 float z=dot(d.xy,view.xy);
 float x=dot(d.xy,vec2(-view.y,view.x));
 float y=d.z-view.z*z;
 gl_Position=vec4((x+view.w*y)*lens.x,(y-view.w*x)*lens.y,z*1.0004-.36,z);
 uv=tex;shade=light;
}`;
const fragment = `#version 300 es
precision highp float;
uniform highp sampler2DArray tiles;
uniform sampler2D panorama;
in vec3 uv;
in float shade;
out vec4 color;
void main(){
 if(uv.z>10.5){
   vec3 sky=texture(panorama,vec2(uv.x,clamp((uv.y-.36)/.64,0.,1.))).rgb;
   color=vec4(mix(sky,vec3(.47,.67,.85),1.-.91*smoothstep(.35,.52,uv.y)),1.);
   return;
 }
 vec4 t=texture(tiles,uv);
 if(t.a<.45)discard;
 float z=1./gl_FragCoord.w;
 vec3 rgb=t.rgb*shade;
 if(uv.z<3.5){
   vec3 grains=texture(tiles,vec3(uv.xy*vec2(4.0,2.0),0.)).rgb;
   rgb*=.59+.8*grains;
 }
 if(uv.z<2.5){
   float edge=min(uv.x,1.-uv.x);
   float trail=abs(abs(uv.x-.5-.035*sin(uv.y*1.35))-.085);
   rgb*=.86+.14*smoothstep(.0,.11,edge);
   rgb*=1.-.16*(1.-smoothstep(.0,.052,trail));
   if(uv.y>3.1&&uv.y<11.95){
     float fence=uv.x+.012*sin(uv.y*3.);
     float post=fract(uv.y*3.5+uv.x*1.3);
     rgb*=mix(vec3(.58,.65,.76),vec3(1.),smoothstep(.112,.118,fence));
     if(fence<.24&&post<.026)rgb*=.58;
   }
 }
 rgb=mix(rgb,vec3(.90,.84,.72),1.-exp(-.0029*z));
 color=vec4(rgb,1.);
}`;

// Materiais repetíveis com níveis de detalhe para evitar cintilação ao longe.
function materials(gl, photos, sky) {
  const tex = gl.createTexture();
  const type = gl.TEXTURE_2D_ARRAY;
  gl.bindTexture(type, tex);
  gl.texStorage3D(type, 10, gl.RGBA8, 512, 512, 11);
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d", { willReadFrequently: true });
  const put = (id) => {
    gl.texSubImage3D(
      type,
      0,
      0,
      0,
      id,
      512,
      512,
      1,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      c,
    );
    g.clearRect(0, 0, 512, 512);
  };
  let seed = 814;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const grain = g.createImageData(512, 512);
  for (let i = 0; i < grain.data.length; i += 4) {
    const v = 65 + random() * 130;
    grain.data[i] = grain.data[i + 1] = grain.data[i + 2] = v;
    grain.data[i + 3] = 255;
  }
  g.putImageData(grain, 0, 0);
  put(0);
  for (const [id, base] of [
    [1, "#615e5b"],
    [2, "#cd9156"],
    [3, "#827c42"],
  ]) {
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 12500; j++) {
      g.fillStyle = random() > 0.48 ? "#1f130c27" : "#ffedcd30";
      g.fillRect(
        random() * 512,
        random() * 512,
        random() * 2 + 0.4,
        random() * (id === 2 ? 9 : 3) + 0.2,
      );
    }
    if (id !== 3) {
      const path = g.createLinearGradient(0, 0, 512, 0);
      [
        "#e5bf8b45",
        "#26180f16",
        "#1d18183d",
        "#120b0833",
        "#110e0d38",
        "#130e0c30",
        "#ecc28e38",
      ].forEach((v, j) => path.addColorStop(j / 6, v));
      g.fillStyle = path;
      g.fillRect(0, 0, 512, 512);
      for (let j = 0; j < 90; j++) {
        const x = 256 + (random() - 0.5) * 310;
        g.lineWidth = random() * 6;
        g.strokeStyle = "#24160e0b";
        g.beginPath();
        g.moveTo(x, 0);
        g.bezierCurveTo(x, 120, x + random() * 18 - 9, 370, x, 512);
        g.stroke();
      }
    }
    put(id);
  }
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 512, 512);
  put(4);
  g.fillStyle = "#192128";
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = "#19bfb4";
  g.fillRect(0, 458, 512, 24);
  g.font = "italic 900 142px Arial";
  g.fillStyle = "white";
  g.textAlign = "center";
  g.fillText("LOUSADA", 256, 306, 455);
  put(5);
  for (const [id, img, sx, sy, sw, sh] of [
    [6, photos[3], 96, 0, 920, 421],
    [7, photos[6], 12, 14, 772, 321],
  ]) {
    g.drawImage(img, sx, sy, sw, sh, 0, 0, 512, 512);
    put(id);
  }
  g.strokeStyle = "#252a2c";
  g.lineWidth = 2;
  for (let i = -512; i < 1024; i += 24) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + 512, 512);
    g.moveTo(i + 512, 0);
    g.lineTo(i, 512);
    g.stroke();
  }
  put(8);
  const arch = photos["lousada-1912"];
  g.save();
  g.scale(512 / 1294, 512 / 234);
  g.translate(-486, -336);
  g.beginPath();
  g.moveTo(486, 472);
  g.lineTo(559, 472);
  g.quadraticCurveTo(1130, 325, 1702, 472);
  g.lineTo(1779, 472);
  g.lineTo(1779, 563);
  g.lineTo(1702, 563);
  g.quadraticCurveTo(1130, 420, 559, 563);
  g.lineTo(486, 563);
  g.closePath();
  g.clip();
  g.drawImage(arch, 0, 0);
  g.restore();
  g.fillStyle = "#b91617";
  g.font = "900 110px Arial";
  for (let i = 0; i < 7; i++)
    g.fillText("LOUSADA"[i], 256 + 48 * (i - 3), 132 + 6.6 * (i - 3) ** 2, 33);
  put(9);
  // Pilhas de pneus no interior das curvas.
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 2; col++) {
      const x = col * 256,
        y = row * 128;
      const grad = g.createLinearGradient(x, y, x + 256, y);
      ["#131313", "#484747", "#252526", "#0f0f10"].forEach((v, j) =>
        grad.addColorStop(j / 3, v),
      );
      g.fillStyle = grad;
      g.beginPath();
      g.roundRect(x, y, 256, 127, 23);
      g.fill();
      g.fillStyle = "#1118";
      for (let j = 1; j < 5; j++) g.fillRect(x, y + 24 * j, 256, 4);
    }
  put(10);
  gl.generateMipmap(type);
  gl.texParameteri(type, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const ext = gl.getExtension("EXT_texture_filter_anisotropic");
  if (ext)
    gl.texParameterf(
      type,
      ext.TEXTURE_MAX_ANISOTROPY_EXT,
      Math.min(2, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)),
    );
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sky);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_2D);
}

function geometry(route) {
  const vertices = [];
  function quad(a, b, c, d, id, shade = 1, u = 0, v = 0, s = 1, t = 1) {
    const vertex = (p, x, y) => vertices.push(...p, x, y, id, shade);
    vertex(a, u, v);
    vertex(b, s, v);
    vertex(c, s, t);
    vertex(a, u, v);
    vertex(c, s, t);
    vertex(d, u, t);
  }
  const N = route.length;
  for (let i = 0; i < N; i++) {
    const a = route[i],
      b = route[(i + 1) % N],
      k = a.landmark;
    const point = (p, r, h) => [p.x + p.nx * r, p.y + p.ny * r, p.height + h];
    const A = (r, h = 0) => point(a, r, h),
      B = (r, h = 0) => point(b, r, h);
    function strip(l, r, h, H, id, light = 1, period = 12) {
      quad(
        A(l, h),
        A(r, H),
        B(r, H),
        B(l, h),
        id,
        light,
        0,
        i / period,
        1,
        (i + 1) / period,
      );
    }
    function wall(r, h, H, id, light, period) {
      quad(
        A(r, H),
        B(r, H),
        B(r, h),
        A(r, h),
        id,
        light,
        i / period,
        0.002,
        (i + 1) / period,
        0.998,
      );
    }
    const bend = k >= 29 || k === 0;
    const width = bend ? 4.7 : 6;
    const end = b.landmark >= 29 || b.landmark === 0 ? 4.7 : 6;
    quad(
      A(-width),
      A(width),
      B(end),
      B(-end),
      a.dirt ? 2 : 1,
      1,
      0,
      i / 14,
      1,
      (i + 1) / 14,
    );
    for (const side of [-1, 1]) {
      const r = side * (width + 1.4);
      quad(
        A(width * side),
        A(12 * side, -0.15),
        B(12 * side, -0.15),
        B(end * side),
        3,
        0.96,
        0,
        i / 9,
        1,
        (i + 1) / 9,
      );
      if (!a.dirt && !bend)
        strip(side * 5.45, side * 5.56, 0.014, 0.014, 4, 0.86);
      if (
        k > 2 &&
        k < 29 &&
        Math.abs(a.turn) > 0.18 &&
        side === Math.sign(a.turn)
      ) {
        strip(
          side * 5.6,
          side * 6.28,
          0.018,
          0.102,
          i % 4 < 2 ? 2 : 3,
          i % 4 < 2 ? 0.92 : 1.28,
        );
        strip(side * 6.28, side * 6.5, 0.102, 0.018, 4, 0.8);
      }
      if (
        side === 1 &&
        ((i >= 420 && i < 435) ||
          (i >= 543 && i < 557) ||
          (i >= 750 && i < 764))
      ) {
        wall(7.25, -0.1, 0.89, 10, 0.94, 1.5);
        strip(7.25, 8, 0.89, 0.89, 4, 0.18);
      }
      if (bend || (side === 1 && k >= 8 && k < 29)) continue;
      strip(r - side * 0.1, r - side * 1.15, 0.016, 0.018, 3, 0.55);
      wall(r, -0.25, 1.02, 4, side < 0 ? 0.57 : 0.84, 6);
      wall(r - side * 0.025, 0, 0.15, 4, 0.19, 4);
      strip(r, r + side * 0.28, 1.02, 1.02, 4, 0.94);
      if (k < 4 || (k > 10 && k < 17))
        wall(r - side * 0.04, 0.12, 0.97, 5, 0.95, 5);
      if (side < 0 || k < 3) {
        wall(r, 1, 3.8, 8, 1, 3);
        wall(r, 3.76, 3.81, 4, 0.25, 1);
        if (i % 4 === 0) {
          quad(
            A(r - 0.055, 1),
            A(r + 0.055, 1),
            A(r + 0.055, 3.9),
            A(r - 0.055, 3.9),
            4,
            0.26,
          );
          quad(
            A(r, 1),
            A(r, 3.9),
            [
              a.x + a.nx * r + a.ny * 0.09,
              a.y + a.ny * r - a.nx * 0.09,
              a.height + 3.9,
            ],
            [
              a.x + a.nx * r + a.ny * 0.09,
              a.y + a.ny * r - a.nx * 0.09,
              a.height + 1,
            ],
            4,
            0.31,
          );
        }
      }
      if (side === -1 && i >= 44 && i < 168) wall(-13, -0.25, 10, 6, 0.94, 24);
      if (side === -1 && k >= 10 && k < 17) wall(-12, -0.25, 6, 7, 1, 18);
    }
    if ([30, 104, 873].includes(i)) {
      for (const r of [-6.65, 6.65]) {
        quad(
          A(r - 0.12),
          A(r + 0.12),
          A(r + 0.12, 5.55),
          A(r - 0.12, 5.55),
          4,
          0.68,
        );
        strip(r, r, 0, 5.6, 4, 0.4);
      }
      quad(
        A(-7.12, 7.05),
        A(7.12, 7.05),
        A(7.12, 4.52),
        A(-7.12, 4.52),
        9,
        1,
        0.002,
        0.002,
        0.998,
        0.998,
      );
      strip(-width, width, 0.02, 0.02, 1, 0.51);
    }
    if (i === 104 || i === 105)
      for (let col = -6; col < 6; col++)
        strip(col, col + 1, 0.04, 0.04, 4, (i + col) % 2 ? 0.12 : 0.94);
  }
  quad(
    [-400, -400, -2],
    [650, -400, -2],
    [650, 650, -2],
    [-400, 650, -2],
    3,
    1,
    0,
    0,
    120,
    120,
  );
  for (let i = 0; i < 120; i++) {
    const edge = (j, h) => [
      135 + 410 * Math.cos((j * Math.PI) / 60),
      120 + 410 * Math.sin((j * Math.PI) / 60),
      h,
    ];
    quad(
      edge(i, 230),
      edge(i + 1, 230),
      edge(i + 1, -5),
      edge(i, -5),
      11,
      1,
      i / 120,
      0,
      (i + 1) / 120,
      0.999,
    );
  }
  return new Float32Array(vertices);
}

export function scene(gl, route, photos, sky) {
  const N = route.length;
  for (let i = 0; i < N; i++) {
    const a = route[i],
      d = route[(i + 7) % N].angle - route[(i + N - 7) % N].angle;
    a.turn = Math.atan2(Math.sin(d), Math.cos(d));
    a.height =
      0.5 * Math.sin((i / N) * Math.PI * 4) +
      0.38 * Math.cos((i / N) * Math.PI * 8);
  }
  const program = gl.createProgram();
  for (const [type, code] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, code);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program, sh);
    gl.deleteShader(sh);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const data = geometry(route);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  for (const [n, size, offset] of [
    [0, 3, 0],
    [1, 3, 12],
    [2, 1, 24],
  ]) {
    gl.enableVertexAttribArray(n);
    gl.vertexAttribPointer(n, size, gl.FLOAT, false, 28, offset);
  }
  gl.uniform1i(gl.getUniformLocation(program, "panorama"), 1);
  materials(gl, photos, sky);
  gl.enable(gl.DEPTH_TEST);
  const uniform = (name) => gl.getUniformLocation(program, name);
  const eye = uniform("eye"),
    view = uniform("view"),
    lens = uniform("lens");
  return (at, width, height) => {
    const p = at(0),
      to = at(8),
      from = at(-3);
    const yaw = Math.atan2(to.y - from.y, to.x - from.x);
    const f = Math.max(0.56 * width, 0.59 * height);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0.47, 0.67, 0.85, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3f(eye, p.x, p.y, p.height + 1.38);
    gl.uniform4f(
      view,
      Math.cos(yaw),
      Math.sin(yaw),
      -0.06 + (to.height - from.height) / 11,
      0.045 * Math.tanh(p.turn),
    );
    gl.uniform2f(lens, (2 * f) / width, (2 * f) / height);
    gl.drawArrays(gl.TRIANGLES, 0, data.length / 7);
  };
}
