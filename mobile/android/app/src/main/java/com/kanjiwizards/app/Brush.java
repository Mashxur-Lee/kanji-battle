package com.kanjiwizards.app;

import android.graphics.Path;

import java.util.ArrayList;

/**
 * 0.9.9.9.9.9 (round 10, the owner: "the kanjis look like they were drawn on paint with a mouse, can you make them look like
 * they were written with the special pen japanese use for drawing kanji"): a stroke as a brush pen (筆ペン) writes it - a
 * shape to fill, not a line of one width. src/shared/brush.ts step for step (Settings' preview of the lock screen draws it
 * there, so the two match): the tip is an oval held slanted (long from upper left to lower right); the stroke lands with a
 * press, slims a little along a long stroke, presses at a turn, and ends as its last part goes - down-left it sweeps away,
 * down-right it swells and sweeps, a hook or a rising stroke flicks out thin, a short stroke is a dot that swells to its
 * end, anything else stops round. The outline is the edge of the tip's ovals along the stroke. Points in the 0-100 box.
 */
final class Brush {
    private Brush() {}

    private static final double TIP_A = 1.15, TIP_B = 0.85, R = Math.sqrt(0.5), STEP = 0.35;
    static final int STOP = 0, SWEEP = 1, WAVE = 2, RISE = 3, HOOK = 4, DOT = 5, RING = 6; // (round 12: RING - the ゜ of ピ, 〇)

    static final class End { int kind; double hookAt = 1; double[] corners = new double[0]; }

    /** the centre line, as the game draws a stroke (quadratic curves through the midpoints of its points), every `step` along it */
    static ArrayList<double[]> centreLine(float[][] pts, double step) {
        ArrayList<double[]> out = new ArrayList<>();
        int n = pts.length;
        if (n == 0) return out;
        ArrayList<double[]> dense = new ArrayList<>();
        dense.add(new double[] { pts[0][0], pts[0][1] });
        if (n < 3) {
            for (int i = 1; i < n; i++) line(dense, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
        } else {
            double ax = pts[0][0], ay = pts[0][1];
            for (int i = 1; i < n - 1; i++) {
                double cx = pts[i][0], cy = pts[i][1], bx = (cx + pts[i + 1][0]) / 2, by = (cy + pts[i + 1][1]) / 2;
                for (int k = 1; k <= 8; k++) { double t = k / 8.0, m = 1 - t; dense.add(new double[] { m * m * ax + 2 * m * t * cx + t * t * bx, m * m * ay + 2 * m * t * cy + t * t * by }); }
                ax = bx; ay = by;
            }
            line(dense, ax, ay, pts[n - 1][0], pts[n - 1][1]);
        }
        double[] cum = new double[dense.size()];
        for (int i = 1; i < dense.size(); i++) cum[i] = cum[i - 1] + Math.hypot(dense.get(i)[0] - dense.get(i - 1)[0], dense.get(i)[1] - dense.get(i - 1)[1]);
        double len = cum[cum.length - 1];
        if (len < 1e-6) { out.add(dense.get(0)); return out; }
        int m = Math.max(2, (int) Math.ceil(len / step));
        int j = 1;
        for (int k = 0; k <= m; k++) {
            double s = len * k / m;
            while (j < cum.length - 1 && cum[j] < s) j++;
            double seg = cum[j] - cum[j - 1], t = seg > 0 ? (s - cum[j - 1]) / seg : 0;
            double[] a = dense.get(j - 1), b = dense.get(j);
            out.add(new double[] { a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t });
        }
        return out;
    }
    private static void line(ArrayList<double[]> d, double ax, double ay, double bx, double by) {
        for (int k = 1; k <= 8; k++) d.add(new double[] { ax + (bx - ax) * k / 8, ay + (by - ay) * k / 8 });
    }

    /** how a stroke ends, from its centre line (evenly spaced) */
    static End ending(ArrayList<double[]> c, double width) {
        End e = new End();
        int m = c.size() - 1;
        if (m < 1) { e.kind = DOT; return e; }
        double step = Math.hypot(c.get(1)[0] - c.get(0)[0], c.get(1)[1] - c.get(0)[1]), len = step * m;
        if (len < 2.4 * width) { e.kind = DOT; return e; }
        if (Math.hypot(c.get(m)[0] - c.get(0)[0], c.get(m)[1] - c.get(0)[1]) < 0.5 * width) { e.kind = RING; return e; }
        int q = Math.max(1, (int) Math.round(0.6 * width / Math.max(step, 1e-6)));
        double[] bend = new double[m + 1];
        for (int k = 0; k <= m; k++) {
            if (k - q < 0 || k + q > m) continue;
            double[] p = c.get(k), a0 = c.get(k - q), b1 = c.get(k + q);
            double ax = p[0] - a0[0], ay = p[1] - a0[1], bx = b1[0] - p[0], by = b1[1] - p[1];
            double d = Math.hypot(ax, ay) * Math.hypot(bx, by);
            bend[k] = d > 0 ? Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / d))) : 0;
        }
        ArrayList<Double> corners = new ArrayList<>();
        for (int k = 1; k < m; k++) if (bend[k] > 1 && bend[k] >= bend[k - 1] && bend[k] > bend[k + 1]) corners.add(k / (double) m);
        if (!corners.isEmpty()) {
            double last = corners.get(corners.size() - 1);
            if ((1 - last) * len < Math.min(0.35 * len, 4 * width) && (1 - last) * len > 0.3 * width) {
                e.kind = HOOK; e.hookAt = last; corners.remove(corners.size() - 1); e.corners = toArray(corners); return e;
            }
        }
        e.corners = toArray(corners);
        double[] back = c.get(Math.max(0, (int) Math.round(m - Math.min(0.25 * len, 3 * width) / step))), z = c.get(m);
        double dx = z[0] - back[0], dy = z[1] - back[1], dl = Math.hypot(dx, dy);
        if (dl == 0) dl = 1;
        double ex = dx / dl, ey = dy / dl;
        e.kind = ex < -0.35 && ey > 0.2 ? SWEEP : ex > 0.35 && ey > 0.35 ? (len < 5 * width ? DOT : WAVE) : ey < -0.35 ? RISE : STOP;
        return e;
    }
    private static double[] toArray(ArrayList<Double> l) { double[] a = new double[l.size()]; for (int i = 0; i < a.length; i++) a[i] = l.get(i); return a; }

    private static double ease(double t) { return t * t * (3 - 2 * t); }
    private static double clamp01(double t) { return Math.max(0, Math.min(1, t)); }

    /** the brush's width at `x` along a stroke of length `len` (1 = the stroke's width) */
    static double widthAt(double x, double len, double width, End e) {
        if (e.kind == DOT) return 0.45 + 0.8 * Math.pow(clamp01(x / Math.max(len, 1e-6)), 0.8);
        // (round 12: a ring, a little fuller on its way down; a small one with the tip of the brush, or its middle would close)
        if (e.kind == RING) return (len < 8 * width ? 0.52 : 0.95) * (1 + 0.14 * Math.sin(2 * Math.PI * x / Math.max(len, 1e-6)));
        double land = x / (1.1 * width);
        double w = land < 1 ? 0.7 + 0.45 * (1 - (1 - land) * (1 - land)) : 1 + 0.15 * Math.max(0, 1 - (x - 1.1 * width) / (1.6 * width));
        if (len > 6 * width) w *= 1 - 0.07 * Math.sin(Math.PI * x / len);
        double t = x / len;
        for (double c : e.corners) w *= 1 + 0.12 * Math.max(0, 1 - Math.abs(x - c * len) / (0.8 * width));
        switch (e.kind) {
            case STOP: w *= 1 + 0.08 * ease(clamp01((x - (len - 1.2 * width)) / (1.2 * width))); break;
            case SWEEP: w *= 1 - 0.9 * Math.pow(clamp01((t - 0.5) / 0.5), 1.4); break;
            case WAVE: w *= (1 + 0.3 * ease(clamp01((t - 0.35) / 0.45))) * (1 - 0.88 * Math.pow(clamp01((t - 0.8) / 0.2), 0.9)); break;
            case RISE: w *= 1 - 0.85 * Math.pow(clamp01((t - 0.3) / 0.7), 1.1); break;
            case HOOK: {
                double h = e.hookAt * len;
                w *= 1 + 0.15 * Math.max(0, 1 - Math.abs(x - h) / width);
                if (x > h) w *= 1 - 0.85 * Math.pow(clamp01((x - h) / Math.max(len - h, 1e-6)), 0.8);
                break;
            }
            default: break;
        }
        return Math.max(0.06, w);
    }

    private static double[] ovalAt(double[] p, double h, double phi) {
        double a = TIP_A * Math.cos(phi) * h, b = TIP_B * Math.sin(phi) * h;
        return new double[] { p[0] + (a + b) * R, p[1] + (a - b) * R };
    }
    private static double angleOf(double dx, double dy) { return Math.atan2(TIP_B * (dx - dy) * R, TIP_A * (dx + dy) * R); }
    /** the point of the tip's oval (centre `p`, half-size `h`) that faces direction (dx, dy) */
    private static double[] facing(double[] p, double h, double dx, double dy) { return ovalAt(p, h, angleOf(dx, dy)); }
    private static boolean inside(double[] q, double[] p, double h) {
        double x = q[0] - p[0], y = q[1] - p[1];
        double a = (x + y) * R / (TIP_A * h), b = (x - y) * R / (TIP_B * h);
        return a * a + b * b < 0.94;
    }
    private static void arc(double[] p, double h, double from, double to, double via, ArrayList<double[]> out) {
        double tau = Math.PI * 2;
        double span = ((to - from) % tau + tau) % tau;
        if (((via - from) % tau + tau) % tau > span) span -= tau;
        for (int k = 1; k < 8; k++) out.add(ovalAt(p, h, from + span * k / 8));
    }

    /** the centre line the brush follows and how it ends (a hook flicks on past its end as the brush lifts; a sweep a little) */
    private static End line(ArrayList<double[]> c, double width) {
        End e = ending(c, width);
        double more = e.kind == HOOK ? 1.1 : e.kind == SWEEP || e.kind == RISE ? 0.35 : 0;
        if (more > 0 && c.size() > 2) {
            int z = c.size() - 1;
            double step = Math.hypot(c.get(1)[0] - c.get(0)[0], c.get(1)[1] - c.get(0)[1]);
            double[] b = c.get(Math.max(0, z - Math.max(1, (int) Math.round(0.5 * width / step)))), end = c.get(z);
            double dx = end[0] - b[0], dy = end[1] - b[1], dl = Math.hypot(dx, dy);
            if (dl == 0) dl = 1;
            int k = (int) Math.round(more * width / step);
            for (int i = 1; i <= k; i++) c.add(new double[] { end[0] + dx / dl * step * i, end[1] + dy / dl * step * i });
            double f = z / (double) (c.size() - 1);
            if (e.kind == HOOK) e.hookAt *= f;
            for (int i = 0; i < e.corners.length; i++) e.corners[i] *= f;
        }
        return e;
    }

    /** the brush outline of a stroke as x,y pairs; `upTo` (0-1): the part written so far, its front where the tip is now */
    static float[] outline(float[][] pts, double width, double upTo) {
        ArrayList<double[]> c = centreLine(pts, width * STEP);
        if (c.isEmpty()) return new float[0];
        End e = line(c, width);
        int m = c.size() - 1;
        double len = m > 0 ? Math.hypot(c.get(1)[0] - c.get(0)[0], c.get(1)[1] - c.get(0)[1]) * m : 0;
        double at = clamp01(upTo) * m;
        int cut = (int) Math.floor(at);
        ArrayList<double[]> ps = new ArrayList<>();
        ArrayList<Double> hs = new ArrayList<>();
        for (int k = 0; k <= cut; k++) { ps.add(c.get(k)); hs.add(width / 2 * widthAt(m > 0 ? len * k / m : 0, len, width, e)); }
        if (at > cut && cut < m) {
            double f = at - cut;
            double[] a = c.get(cut), b = c.get(cut + 1);
            ps.add(new double[] { a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f });
            hs.add(width / 2 * widthAt(len * at / m, len, width, e));
        }
        int n = ps.size();
        ArrayList<double[]> out = new ArrayList<>();
        if (n == 1) {
            for (int k = 0; k < 16; k++) out.add(ovalAt(ps.get(0), hs.get(0), k / 16.0 * Math.PI * 2));
            return flat(out);
        }
        double[] tx = new double[n], ty = new double[n];
        for (int k = 0; k < n; k++) {
            double[] a = ps.get(Math.max(0, k - 1)), b = ps.get(Math.min(n - 1, k + 1));
            double dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
            if (l == 0) l = 1;
            tx[k] = dx / l; ty[k] = dy / l;
        }
        ArrayList<double[]> left = new ArrayList<>(), right = new ArrayList<>();
        for (int k = 0; k < n; k++) {
            double[] l = facing(ps.get(k), hs.get(k), -ty[k], tx[k]), r = facing(ps.get(k), hs.get(k), ty[k], -tx[k]);
            if (k == 0 || k == n - 1 || !covered(l, k, ps, hs)) left.add(l);
            if (k == 0 || k == n - 1 || !covered(r, k, ps, hs)) right.add(r);
        }
        out.addAll(left);
        int z = n - 1;
        arc(ps.get(z), hs.get(z), angleOf(-ty[z], tx[z]), angleOf(ty[z], -tx[z]), angleOf(tx[z], ty[z]), out);
        for (int k = right.size() - 1; k >= 0; k--) out.add(right.get(k));
        arc(ps.get(0), hs.get(0), angleOf(ty[0], -tx[0]), angleOf(-ty[0], tx[0]), angleOf(-tx[0], -ty[0]), out);
        return flat(out);
    }
    private static boolean covered(double[] q, int k, ArrayList<double[]> ps, ArrayList<Double> hs) {
        for (int j = 0; j < ps.size(); j++) if (j != k && inside(q, ps.get(j), hs.get(j))) return true;
        return false;
    }
    private static float[] flat(ArrayList<double[]> l) {
        float[] a = new float[l.size() * 2];
        for (int i = 0; i < l.size(); i++) { a[2 * i] = (float) l.get(i)[0]; a[2 * i + 1] = (float) l.get(i)[1]; }
        return a;
    }

    /** the outline placed on the seal (a kanji's 100 box centred at cx, cy, `u` a unit), smooth through the midpoints of its sides */
    static Path path(float[] poly, float cx, float cy, float u) {
        Path p = new Path();
        int n = poly.length / 2;
        if (n < 3) return p;
        float[] x = new float[n], y = new float[n];
        for (int i = 0; i < n; i++) { x[i] = cx + (poly[2 * i] - 50) * u; y[i] = cy + (poly[2 * i + 1] - 50) * u; }
        p.moveTo((x[n - 1] + x[0]) / 2, (y[n - 1] + y[0]) / 2);
        for (int i = 0; i < n; i++) { int j = (i + 1) % n; p.quadTo(x[i], y[i], (x[i] + x[j]) / 2, (y[i] + y[j]) / 2); }
        p.close();
        return p;
    }
}
