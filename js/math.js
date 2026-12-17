/* Каждый сам за себя — математика (векторы, матрицы, утилиты) */
(function (global) {
  'use strict';

  const M4 = {
    create() {
      return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    },

    identity(out) {
      out[0] = 1; out[1] = 0; out[2] = 0; out[3] = 0;
      out[4] = 0; out[5] = 1; out[6] = 0; out[7] = 0;
      out[8] = 0; out[9] = 0; out[10] = 1; out[11] = 0;
      out[12] = 0; out[13] = 0; out[14] = 0; out[15] = 1;
      return out;
    },

    /* out = a * b (column-major, безопасно при совпадении out с a или b) */
    mul(a, b, out) {
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
      let b0, b1, b2, b3;
      b0 = b[0]; b1 = b[1]; b2 = b[2]; b3 = b[3];
      out[0] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
      b0 = b[4]; b1 = b[5]; b2 = b[6]; b3 = b[7];
      out[4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[5] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[6] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[7] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
      b0 = b[8]; b1 = b[9]; b2 = b[10]; b3 = b[11];
      out[8] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[9] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[10] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[11] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
      b0 = b[12]; b1 = b[13]; b2 = b[14]; b3 = b[15];
      out[12] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[13] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[14] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[15] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
      return out;
    },

    /* Локальная матрица: T * Ry * Rx * Rz * S */
    compose(out, px, py, pz, rx, ry, rz, sx, sy, sz) {
      const cx = Math.cos(rx), sxx = Math.sin(rx);
      const cy = Math.cos(ry), syy = Math.sin(ry);
      const cz = Math.cos(rz), szz = Math.sin(rz);
      // R = Ry * Rx * Rz  (столбцы)
      const c0x = cy * cz + syy * sxx * szz;
      const c0y = cx * szz;
      const c0z = -syy * cz + cy * sxx * szz;
      const c1x = -cy * szz + syy * sxx * cz;
      const c1y = cx * cz;
      const c1z = syy * szz + cy * sxx * cz;
      const c2x = syy * cx;
      const c2y = -sxx;
      const c2z = cy * cx;
      out[0] = c0x * sx; out[1] = c0y * sx; out[2] = c0z * sx; out[3] = 0;
      out[4] = c1x * sy; out[5] = c1y * sy; out[6] = c1z * sy; out[7] = 0;
      out[8] = c2x * sz; out[9] = c2y * sz; out[10] = c2z * sz; out[11] = 0;
      out[12] = px; out[13] = py; out[14] = pz; out[15] = 1;
      return out;
    },

    translation(out, x, y, z) {
      M4.identity(out);
      out[12] = x; out[13] = y; out[14] = z;
      return out;
    },

    scaling(out, x, y, z) {
      M4.identity(out);
      out[0] = x; out[5] = y; out[10] = z;
      return out;
    },

    perspective(out, fovY, aspect, near, far) {
      const f = 1.0 / Math.tan(fovY / 2);
      const nf = 1 / (near - far);
      out[0] = f / aspect; out[1] = 0; out[2] = 0; out[3] = 0;
      out[4] = 0; out[5] = f; out[6] = 0; out[7] = 0;
      out[8] = 0; out[9] = 0; out[10] = (far + near) * nf; out[11] = -1;
      out[12] = 0; out[13] = 0; out[14] = 2 * far * near * nf; out[15] = 0;
      return out;
    },

    ortho(out, left, right, bottom, top, near, far) {
      const lr = 1 / (left - right);
      const bt = 1 / (bottom - top);
      const nf = 1 / (near - far);
      out[0] = -2 * lr; out[1] = 0; out[2] = 0; out[3] = 0;
      out[4] = 0; out[5] = -2 * bt; out[6] = 0; out[7] = 0;
      out[8] = 0; out[9] = 0; out[10] = 2 * nf; out[11] = 0;
      out[12] = (left + right) * lr; out[13] = (top + bottom) * bt; out[14] = (far + near) * nf; out[15] = 1;
      return out;
    },

    lookAt(out, eye, target, up) {
      let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
      let len = Math.hypot(zx, zy, zz);
      if (len < 1e-6) { zz = 1; len = 1; }
      zx /= len; zy /= len; zz /= len;
      let xx = up[1] * zz - up[2] * zy;
      let xy = up[2] * zx - up[0] * zz;
      let xz = up[0] * zy - up[1] * zx;
      len = Math.hypot(xx, xy, xz);
      if (len < 1e-6) { xx = 1; xy = 0; xz = 0; len = 1; }
      xx /= len; xy /= len; xz /= len;
      const yx = zy * xz - zz * xy;
      const yy = zz * xx - zx * xz;
      const yz = zx * xy - zy * xx;
      out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
      out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
      out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
      out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
      out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
      out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
      out[15] = 1;
      return out;
    },

    invert(out, m) {
      const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
      const a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
      const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
      const a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];
      const b00 = a00 * a11 - a01 * a10;
      const b01 = a00 * a12 - a02 * a10;
      const b02 = a00 * a13 - a03 * a10;
      const b03 = a01 * a12 - a02 * a11;
      const b04 = a01 * a13 - a03 * a11;
      const b05 = a02 * a13 - a03 * a12;
      const b06 = a20 * a31 - a21 * a30;
      const b07 = a20 * a32 - a22 * a30;
      const b08 = a20 * a33 - a23 * a30;
      const b09 = a21 * a32 - a22 * a31;
      const b10 = a21 * a33 - a23 * a31;
      const b11 = a22 * a33 - a23 * a32;
      let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
      if (!det) return null;
      det = 1.0 / det;
      out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
      out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
      out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
      out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
      out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
      out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
      out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
      out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
      out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
      out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
      out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
      out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
      out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
      out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
      out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
      out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
      return out;
    },

    /* Нормальная матрица 3x3: (A^-1)^T для верхнего левого 3x3 столбцовой матрицы m.
       Важно: работает и при неравномерном масштабе (иначе нормали плоскостей, повёрнутых
       вместе с масштабированием, смотрят не в ту сторону). */
    normalMat3(out, m) {
      // элементы A[row][col] из column-major m
      const a00 = m[0], a01 = m[4], a02 = m[8];
      const a10 = m[1], a11 = m[5], a12 = m[9];
      const a20 = m[2], a21 = m[6], a22 = m[10];
      // алгебраические дополнения C[row][col]
      const c00 = a11 * a22 - a12 * a21;
      const c01 = a12 * a20 - a10 * a22;
      const c02 = a10 * a21 - a11 * a20;
      const c10 = a02 * a21 - a01 * a22;
      const c11 = a00 * a22 - a02 * a20;
      const c12 = a01 * a20 - a00 * a21;
      const c20 = a01 * a12 - a02 * a11;
      const c21 = a02 * a10 - a00 * a12;
      const c22 = a00 * a11 - a01 * a10;
      let det = a00 * c00 + a01 * c01 + a02 * c02;
      if (Math.abs(det) < 1e-12) det = 1;
      const inv = 1 / det;
      // N = C / det; column-major: out[col*3+row] = C[row][col] * inv
      out[0] = c00 * inv; out[1] = c10 * inv; out[2] = c20 * inv;
      out[3] = c01 * inv; out[4] = c11 * inv; out[5] = c21 * inv;
      out[6] = c02 * inv; out[7] = c12 * inv; out[8] = c22 * inv;
      return out;
    },

    transformPoint(m, p, out) {
      const x = p[0], y = p[1], z = p[2];
      out[0] = m[0] * x + m[4] * y + m[8] * z + m[12];
      out[1] = m[1] * x + m[5] * y + m[9] * z + m[13];
      out[2] = m[2] * x + m[6] * y + m[10] * z + m[14];
      return out;
    }
  };

  const V = {
    create(x, y, z) { return [x || 0, y || 0, z || 0]; },
    add(a, b, out) { out = out || [0, 0, 0]; out[0] = a[0] + b[0]; out[1] = a[1] + b[1]; out[2] = a[2] + b[2]; return out; },
    sub(a, b, out) { out = out || [0, 0, 0]; out[0] = a[0] - b[0]; out[1] = a[1] - b[1]; out[2] = a[2] - b[2]; return out; },
    scale(a, s, out) { out = out || [0, 0, 0]; out[0] = a[0] * s; out[1] = a[1] * s; out[2] = a[2] * s; return out; },
    dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; },
    cross(a, b, out) {
      out = out || [0, 0, 0];
      const x = a[1] * b[2] - a[2] * b[1];
      const y = a[2] * b[0] - a[0] * b[2];
      const z = a[0] * b[1] - a[1] * b[0];
      out[0] = x; out[1] = y; out[2] = z; return out;
    },
    len(a) { return Math.hypot(a[0], a[1], a[2]); },
    dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); },
    normalize(a, out) {
      out = out || [0, 0, 0];
      const l = Math.hypot(a[0], a[1], a[2]) || 1;
      out[0] = a[0] / l; out[1] = a[1] / l; out[2] = a[2] / l; return out;
    },
    lerp(a, b, t, out) {
      out = out || [0, 0, 0];
      out[0] = a[0] + (b[0] - a[0]) * t;
      out[1] = a[1] + (b[1] - a[1]) * t;
      out[2] = a[2] + (b[2] - a[2]) * t;
      return out;
    }
  };

  const U = {
    clamp(v, a, b) { return v < a ? a : (v > b ? b : v); },
    clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); },
    lerp(a, b, t) { return a + (b - a) * t; },
    smoothstep(a, b, x) {
      const t = U.clamp01((x - a) / (b - a));
      return t * t * (3 - 2 * t);
    },
    damp(cur, target, lambda, dt) { return target + (cur - target) * Math.exp(-lambda * dt); },
    /* кратчайшая интерполяция углов */
    angleLerp(a, b, t) {
      let d = (b - a) % (Math.PI * 2);
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      return a + d * t;
    },
    dampAngle(cur, target, lambda, dt) {
      let d = (target - cur) % (Math.PI * 2);
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      return cur + d * (1 - Math.exp(-lambda * dt));
    },
    rand(a, b) { return a + Math.random() * (b - a); },
    randInt(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); },
    pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; },
    easeOutCubic(t) { const u = 1 - t; return 1 - u * u * u; },
    easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },
    easeOutBack(t) {
      const c1 = 1.70158, c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    }
  };

  global.M4 = M4;
  global.V = V;
  global.U = U;
})(window);
