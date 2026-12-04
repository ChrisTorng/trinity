import { deskFrag, deskVert, pageFrag, pageVert } from './shaders';

export type Rect = [number, number, number, number];

/** One page's textures on the GPU. */
export type Leaf = {
  ink: WebGLTexture;
  mat: WebGLTexture;
  seal: WebGLTexture | null;
  sealP: [number, number, number, number]; // centre x, y, radius, rotation (page px)
  wax: [number, number, number];
  reveal: Rect;
  seed: number;
};

export type LeafDraw = { leaf: Leaf; sealScale: number; sealAlpha: number; press: number; revealT: number };

export type Frame = {
  view: [number, number];
  dpr: number;
  rect: Rect;
  light: [number, number, number];
  time: number;
  flicker: number;
  shake: [number, number];
  top: LeafDraw;
  under: LeafDraw | null;
  fold: [number, number, number]; // normal, position
  radius: number;
  curl: number; // 0 flat, 1 turning
  topAlpha: number;
  /** Open-book layout: the left-hand page(s), drawn at `leftRect`; later entries fade in over earlier ones. */
  left: { ld: LeafDraw; alpha: number }[];
  leftRect: Rect | null;
  deskRect: Rect; // what throws a shadow on the desk
  /** What is written on the back of the turning leaf: the facing page it becomes when it lands. */
  back: Leaf | null;
};

type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };

export class Book {
  gl: WebGL2RenderingContext;
  private desk: Prog;
  private page: Prog;
  private quad: WebGLVertexArrayObject;
  private grid: WebGLVertexArrayObject;
  private gridCount = 0;
  private blank: WebGLTexture;

  static create(canvas: HTMLCanvasElement): Book | null {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    try {
      return new Book(gl);
    } catch (e) {
      console.error(e);
      return null;
    }
  }

  private constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.desk = this.program(deskVert, deskFrag);
    this.page = this.program(pageVert, pageFrag);

    this.quad = gl.createVertexArray()!;
    gl.bindVertexArray(this.quad);
    const qb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, qb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const ql = gl.getAttribLocation(this.desk.p, 'aPos');
    gl.enableVertexAttribArray(ql);
    gl.vertexAttribPointer(ql, 2, gl.FLOAT, false, 0, 0);

    // a fine grid, so the curl stays smooth along a diagonal fold
    const nx = 110, ny = 140;
    const v = new Float32Array((nx + 1) * (ny + 1) * 2);
    for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) (v[k++] = i / nx), (v[k++] = j / ny);
    const idx = new Uint32Array(nx * ny * 6);
    for (let j = 0, k = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
        idx.set([a, c, b, b, c, d], k);
        k += 6;
      }
    this.gridCount = idx.length;
    this.grid = gl.createVertexArray()!;
    gl.bindVertexArray(this.grid);
    const gb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, gb);
    gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    const gloc = gl.getAttribLocation(this.page.p, 'aUv');
    gl.enableVertexAttribArray(gloc);
    gl.vertexAttribPointer(gloc, 2, gl.FLOAT, false, 0, 0);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);

    this.blank = this.texture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
  }

  private program(vs: string, fs: string): Prog {
    const gl = this.gl;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
    const u: Prog['u'] = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i)!;
      u[info.name] = gl.getUniformLocation(p, info.name);
    }
    return { p, u };
  }

  private texture(): WebGLTexture {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  }

  upload(src: TexImageSource, mip: boolean, into?: WebGLTexture): WebGLTexture {
    const gl = this.gl;
    const t = into ?? this.texture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    if (mip) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }
    return t;
  }

  free(leaf: Leaf | null) {
    if (!leaf) return;
    this.gl.deleteTexture(leaf.ink);
    this.gl.deleteTexture(leaf.mat);
    if (leaf.seal) this.gl.deleteTexture(leaf.seal);
  }

  draw(f: Frame) {
    const gl = this.gl;
    const W = Math.round(f.view[0] * f.dpr), H = Math.round(f.view[1] * f.dpr);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 1);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);

    // desk
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(this.desk.p);
    const d = this.desk.u;
    gl.uniform3f(d.uLight, ...f.light);
    gl.uniform2f(d.uView, ...f.view);
    gl.uniform1f(d.uTime, f.time);
    gl.uniform1f(d.uFlicker, f.flicker);
    gl.uniform4f(d.uRect, f.deskRect[0] + f.shake[0], f.deskRect[1] + f.shake[1], f.deskRect[2], f.deskRect[3]);
    gl.uniform1f(d.uDpr, f.dpr);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // pages
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.useProgram(this.page.p);
    const u = this.page.u;
    gl.uniform3f(u.uLight, ...f.light);
    gl.uniform2f(u.uView, ...f.view);
    gl.uniform1f(u.uTime, f.time);
    gl.uniform1f(u.uFlicker, f.flicker);
    gl.uniform4f(u.uRect, ...f.rect);
    gl.uniform2f(u.uShake, ...f.shake);
    gl.uniform3f(u.uFold, ...f.fold);
    gl.uniform1f(u.uR, f.radius);
    gl.uniform1i(u.uInk, 0);
    gl.uniform1i(u.uMat, 1);
    gl.uniform1i(u.uSeal, 2);
    gl.uniform1i(u.uBInk, 3);
    gl.uniform1i(u.uBMat, 4);
    gl.uniform1f(u.uHasBack, 0);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.blank);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, this.blank);
    gl.bindVertexArray(this.grid);

    const leaf = (ld: LeafDraw, curl: boolean, under: boolean, alpha: number, lift: number) => {
      const l = ld.leaf;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, l.ink);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, l.mat);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, l.seal ?? this.blank);
      gl.uniform1f(u.uCurl, curl ? 1 : 0);
      gl.uniform1f(u.uUnder, under ? f.curl : 0);
      gl.uniform1f(u.uAlpha, alpha);
      gl.uniform1f(u.uLift, lift);
      gl.uniform1f(u.uSeed, l.seed);
      gl.uniform4f(u.uSealP, ...l.sealP);
      gl.uniform3f(u.uWax, ...l.wax);
      gl.uniform3f(u.uSealA, ld.sealScale, ld.sealAlpha, l.seal ? 1 : 0);
      gl.uniform1f(u.uPress, ld.press);
      gl.uniform4f(u.uReveal, ...l.reveal);
      gl.uniform1f(u.uRevealT, ld.revealT);
      gl.drawElements(gl.TRIANGLES, this.gridCount, gl.UNSIGNED_INT, 0);
    };

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (f.leftRect) {
      gl.uniform4f(u.uRect, ...f.leftRect);
      gl.uniform1f(u.uGutter, -1);
      f.left.forEach((l, i) => l.alpha > 0.001 && leaf(l.ld, false, false, l.alpha, i * 0.15));
      gl.uniform4f(u.uRect, ...f.rect);
    }
    gl.uniform1f(u.uGutter, f.leftRect ? 1 : 0);
    if (f.under) {
      gl.disable(gl.BLEND);
      leaf(f.under, false, true, 1, 0);
    }
    if (f.topAlpha < 1) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    if (f.back) {
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, f.back.ink);
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, f.back.mat);
      gl.uniform1f(u.uHasBack, 1);
      gl.uniform1f(u.uBSeed, f.back.seed);
    }
    leaf(f.top, f.curl > 0 && !!f.under, false, f.topAlpha, f.under ? 0.8 : 0);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }
}
