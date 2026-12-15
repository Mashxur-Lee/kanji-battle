package com.kanjiwizards.app;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffXfermode;
import android.graphics.RectF;

import java.util.ArrayList;

/**
 * 0.9.9.9.9.9 (round 6, the owner: "the lock screen background is nice, but can you animate the background image as well like
 * you animated the flying lands in 2d world tree arena, like make the lanterns hover, torches, the lights, clouds and birds, but
 * dont add anything new to the image, use whats already there dont break anything"): the painting's moving parts.
 *
 * Each part is cut out of the painting itself, once, when the painting is loaded — nothing is drawn that isn't in it:
 * - the sky lanterns (night, sunset; round 11: rising into the sky, smaller as they go, one let go again where each was) and
 *   the floating islands (day): they bob, and the painting under them is filled in from
 *   either side of them (the picture they were cut from shows nowhere they have left; round 12: under the lanterns it is
 *   painted in beforehand, res/drawable-nodpi/lock_clear_*, made by scripts/lock-lanterns.mts);
 * - the lit windows of the pagoda and the stone lanterns by the torii: their own light, flickering;
 * - the clouds: drifting a little to and fro; the waterfalls: flowing; the aurora: a wave of its own light along it;
 * - the stars: twinkling, each one found in the painting (a small point brighter than the sky round it).
 * The paintings have no birds, so none fly. Where each part is was measured on the paintings (res/drawable-nodpi/lock_bg_*,
 * 941 pixels wide; the lanterns found as the warm bright spots in them).
 *
 * A frame: the painting, then these over it (KanjiWallpaper draws them each frame only on the graphics chip, and not in the
 * phone's battery saver).
 */
final class LockScene {
    // ── where the parts are, in the painting's pixels (941 wide) ──
    // sky lanterns: their light's middle and size (the lantern itself is a little above its light)
    private static final int[][] NIGHT_LANTERNS = { { 914, 964, 11 }, { 724, 1094, 9 }, { 694, 1131, 4 }, { 62, 1150, 15 }, { 677, 1180, 5 }, { 423, 1199, 6 }, { 139, 1209, 7 }, { 846, 1231, 6 }, { 642, 1240, 16 }, { 380, 1251, 7 }, { 512, 1299, 8 }, { 807, 1353, 23 }, { 870, 1402, 9 }, { 687, 1470, 15 } };
    private static final int[][] SUNSET_LANTERNS = { { 915, 967, 11 }, { 725, 1099, 9 }, { 694, 1134, 4 }, { 63, 1155, 15 }, { 678, 1184, 5 }, { 424, 1204, 6 }, { 140, 1214, 7 }, { 847, 1235, 6 }, { 642, 1244, 16 }, { 381, 1255, 7 }, { 513, 1303, 8 }, { 809, 1357, 23 }, { 871, 1405, 9 }, { 690, 1475, 15 } };
    // floating islands (with their waterfalls): their box
    private static final int[][] DAY_ISLES = { { 318, 1022, 405, 1128 }, { 705, 955, 780, 1068 }, { 596, 1146, 660, 1218 } };
    // lights that flicker (the pagoda's windows, the stone lanterns): their box
    private static final int[][] NIGHT_LIGHTS = { { 798, 975, 898, 1145 }, { 118, 1322, 232, 1384 } };
    private static final int[][] SUNSET_LIGHTS = { { 798, 975, 898, 1148 }, { 118, 1325, 232, 1388 } };
    private static final int[][] DAY_LIGHTS = { { 798, 985, 898, 1150 }, { 118, 1325, 232, 1385 } };
    // the aurora (night): ovals along it — middle and half sizes
    private static final int[][] NIGHT_AURORA = { { 285, 330, 150, 95 }, { 480, 215, 150, 120 }, { 690, 110, 150, 115 } };
    // clouds: ovals — middle and half sizes
    private static final int[][] NIGHT_CLOUDS = { { 150, 372, 165, 72 }, { 870, 276, 110, 50 }, { 800, 520, 175, 55 }, { 125, 645, 140, 50 }, { 850, 735, 120, 48 }, { 140, 945, 160, 55 }, { 800, 885, 150, 48 } };
    private static final int[][] SUNSET_CLOUDS = { { 160, 350, 170, 80 }, { 800, 250, 150, 80 }, { 800, 520, 160, 55 }, { 110, 650, 140, 50 }, { 830, 730, 130, 50 }, { 180, 860, 180, 45 } };
    private static final int[][] DAY_CLOUDS = { { 200, 320, 210, 110 }, { 780, 270, 170, 130 }, { 150, 690, 150, 60 }, { 800, 560, 150, 60 }, { 860, 800, 90, 60 }, { 180, 900, 170, 50 } };
    // waterfalls: their box
    private static final int[][] NIGHT_FALLS = { { 766, 1165, 802, 1292 }, { 312, 1440, 335, 1488 } };
    private static final int[][] SUNSET_FALLS = { { 766, 1168, 802, 1296 }, { 312, 1443, 335, 1491 } };
    private static final int[][] DAY_FALLS = { { 134, 1128, 156, 1192 }, { 296, 1192, 318, 1246 }, { 386, 1190, 412, 1276 }, { 668, 1096, 688, 1162 }, { 786, 1176, 812, 1268 }, { 832, 1300, 852, 1362 }, { 318, 1436, 348, 1490 } };
    // where stars are looked for (the sky above the clouds of the horizon)
    private static final int NIGHT_SKY = 880, SUNSET_SKY = 600, DAY_SKY = 480;
    private static final int MAX_STARS = 90;
    // (round 11) how high the sky lanterns rise before they are gone
    private static final int SKY_TOP = 150;

    private static final int LANTERN = 0, ISLE = 1, LIGHT = 2, AURORA = 3, CLOUD = 4, FALL = 5;

    /** one moving part: where it is (painting pixels), its picture, the painting under it filled in, its light alone */
    private static final class Part {
        int kind; float x, y; int w, h;
        Bitmap sprite, patch, glow;
        float amp, per, ph, fl;
        // (round 11: a sky lantern's way up - how far, how fast, where along it it starts, how far the wind takes it aside)
        float rise, speed, go, drift;
        RectF over; // (round 12: where its painted-in piece goes, when it isn't the size of the part)
    }
    private final ArrayList<Part> parts = new ArrayList<>();
    private float[] stars = new float[0]; // x, y, period, phase — four each
    private int[] starColors = new int[0];
    private final float s; // the painting's pixels per measured pixel (1 for the 941-wide paintings)
    final Bitmap art;

    private static LockScene cached;
    private static Bitmap making, failed;
    /**
     * the parts of this painting, kept while it is the painting — made once for it, away from the screen's thread (null until
     * they are ready; the painting stays still meanwhile)
     */
    static synchronized LockScene of(android.content.Context ctx, Bitmap art, String time) {
        if (art == null || art == failed) return null;
        if (cached != null && cached.art == art) return cached;
        if (making != art) {
            making = art;
            new Thread(() -> {
                LockScene s = null;
                try { s = new LockScene(art, time, clear(ctx, time)); } catch (Throwable oom) { s = null; } // (no room: the still painting)
                synchronized (LockScene.class) {
                    if (making != art) return;
                    making = null;
                    if (s != null) cached = s; else failed = art;
                }
            }, "lock-scene").start();
        }
        return null;
    }
    /** whether this painting's parts are still being made (the wallpaper keeps its frames coming for them) */
    static synchronized boolean coming(Bitmap art) { return art != null && making == art; }

    private interface Mask { float at(float u, float v); }
    private interface Light { float of(int r, int g, int b); }

    private static float smooth(float a, float b, float x) { float t = Math.max(0f, Math.min(1f, (x - a) / (b - a))); return t * t * (3f - 2f * t); }
    /** an oval, solid to `core` of the way out, then fading to its edge */
    private static Mask oval(float core, float edge) { return (u, v) -> 1f - smooth(core, edge, (float) Math.hypot(u * 2 - 1, v * 2 - 1)); }
    /** a box, fading in over `f` of its size from each side */
    private static Mask box(float f) { return (u, v) -> smooth(0f, f, Math.min(u, 1f - u)) * smooth(0f, f, Math.min(v, 1f - v)); }
    /** a lantern's or a window's light: bright and warm */
    private static final Light WARM = (r, g, b) -> smooth(150, 235, Math.max(r, g * 1.1f)) * smooth(30, 90, r - b);
    /** the aurora's light: green or blue, brighter than the sky */
    private static final Light AURORA_LIGHT = (r, g, b) -> smooth(70, 170, Math.max(g, b * .9f)) * smooth(10, 60, Math.max(g - r, b - r - 40));

    // 0.9.9.9.9.9 (round 12, the owner: "you can see the stain of a removed lantern … would be good if you could neatly clean that
    // up"): the painting where each sky lantern was, painted in from the valley round it (scripts/lock-lanterns.mts) - the
    // lanterns' pieces side by side, in their order, each as large as clearBox says
    private static Bitmap clear(android.content.Context ctx, String time) {
        int id = "night".equals(time) ? R.drawable.lock_clear_night : "sunset".equals(time) ? R.drawable.lock_clear_sunset : 0;
        return id == 0 ? null : android.graphics.BitmapFactory.decodeResource(ctx.getResources(), id);
    }
    /** a lantern's piece: left, top, width, height in the painting (box() in scripts/lock-lanterns.mts, the same numbers) */
    private static int[] clearBox(int[] l, int W, int H) {
        int hw = (int) Math.floor(l[2] * 2 + 14), x0 = Math.max(0, l[0] - hw), y0 = Math.max(0, l[1] - (int) Math.floor(l[2] * 2.6 + 14));
        int x1 = Math.min(W, l[0] + hw), y1 = Math.min(H, l[1] + (int) Math.floor(l[2] * 2.8 + 14));
        return new int[] { x0, y0, x1 - x0, y1 - y0 };
    }

    private LockScene(Bitmap art, String time, Bitmap clear) {
        this.art = art;
        s = art.getWidth() / 941f;
        boolean day = "day".equals(time), sunset = "sunset".equals(time);
        java.util.Random rnd = new java.util.Random(7);
        int[][] lanterns = day ? new int[0][] : sunset ? SUNSET_LANTERNS : NIGHT_LANTERNS;
        int at = 0;
        for (int[] l : lanterns) {
            int[] cb = clearBox(l, Math.round(art.getWidth() / s), Math.round(art.getHeight() / s));
            int from = at;
            at += cb[2];
            float r = (l[2] * 1.35f + 7) * s, up = l[2] * .3f * s, cx = l[0] * s, cy = l[1] * s;
            Part p = cut(art, cx - r, cy - r - up, cx + r, cy + r - up, oval(.62f, 1f), oval(.55f, .9f), WARM);
            if (p == null) continue;
            p.kind = LANTERN; p.amp = Math.max(1.6f, Math.min(5f, l[2] * .3f)) * s; p.per = 4.6f + rnd.nextFloat() * 2.6f; p.ph = rnd.nextFloat() * 6.28f; p.fl = rnd.nextFloat() * 6.28f;
            // 0.9.9.9.9.9 (round 11, the owner: "it is hard to see the lanterns' floating … maybe try to make them go all the way to
            // the sky and fly off"): they were all down in the valley, behind the seal. Now each rises from where it was painted
            // up into the open sky, smaller as it goes, and is gone near the top; then the next is let go from the same place.
            // The nearer (bigger) ones rise faster; each starts somewhere along its way, so they are at every height.
            if (clear != null && from + cb[2] <= clear.getWidth() && cb[3] <= clear.getHeight()) {
                p.patch = Bitmap.createBitmap(clear, from, 0, cb[2], cb[3]);
                p.over = new RectF(cb[0] * s, cb[1] * s, (cb[0] + cb[2]) * s, (cb[1] + cb[3]) * s);
            }
            p.rise = cy - up - SKY_TOP * s; p.speed = (9f + l[2] * .75f) * s; p.go = rnd.nextFloat(); p.drift = (rnd.nextFloat() - .5f) * 80f * s;
            parts.add(p);
        }
        if (day) for (int[] b : DAY_ISLES) {
            float m = 16;
            Part p = cut(art, (b[0] - m) * s, (b[1] - m) * s, (b[2] + m) * s, (b[3] + m) * s, box(.2f), box(.12f), null);
            if (p == null) continue;
            p.kind = ISLE; p.amp = 3.6f * s; p.per = 6.5f + rnd.nextFloat() * 2.5f; p.ph = rnd.nextFloat() * 6.28f;
            parts.add(p);
        }
        for (int[] b : day ? DAY_FALLS : sunset ? SUNSET_FALLS : NIGHT_FALLS) {
            Part p = cut(art, b[0] * s, b[1] * s, b[2] * s, b[3] * s, box(.25f), null, null);
            if (p == null) continue;
            p.kind = FALL; p.ph = rnd.nextFloat();
            parts.add(p);
        }
        int[][] clouds = day ? DAY_CLOUDS : sunset ? SUNSET_CLOUDS : NIGHT_CLOUDS;
        for (int[] o : clouds) {
            Part p = cut(art, (o[0] - o[2]) * s, (o[1] - o[3]) * s, (o[0] + o[2]) * s, (o[1] + o[3]) * s, oval(.35f, 1f), null, null);
            if (p == null) continue;
            p.kind = CLOUD; p.amp = 4.5f * s; p.per = 17 + rnd.nextFloat() * 8; p.ph = rnd.nextFloat() * 6.28f;
            parts.add(p);
        }
        if (!day && !sunset) for (int[] o : NIGHT_AURORA) {
            Part p = cut(art, (o[0] - o[2]) * s, (o[1] - o[3]) * s, (o[0] + o[2]) * s, (o[1] + o[3]) * s, oval(.3f, 1f), null, AURORA_LIGHT);
            if (p == null) continue;
            p.kind = AURORA; p.ph = rnd.nextFloat() * 6.28f;
            parts.add(p);
        }
        for (int[] b : day ? DAY_LIGHTS : sunset ? SUNSET_LIGHTS : NIGHT_LIGHTS) {
            Part p = cut(art, b[0] * s, b[1] * s, b[2] * s, b[3] * s, box(.15f), null, WARM);
            if (p == null) continue;
            p.kind = LIGHT; p.ph = rnd.nextFloat() * 6.28f;
            parts.add(p);
        }
        findStars(day ? DAY_SKY : sunset ? SUNSET_SKY : NIGHT_SKY, clouds, rnd);
    }

    /**
     * a part cut out of the painting: its picture with `soft` edges; with `hole`, the painting there with it taken out (each
     * row filled in from the colours just left and right of it — the sky's bands go across); with `light`, its light alone
     */
    private static Part cut(Bitmap art, float fx0, float fy0, float fx1, float fy1, Mask soft, Mask hole, Light light) {
        int W = art.getWidth(), H = art.getHeight();
        int x0 = Math.max(0, (int) Math.floor(fx0)), y0 = Math.max(0, (int) Math.floor(fy0)), x1 = Math.min(W, (int) Math.ceil(fx1)), y1 = Math.min(H, (int) Math.ceil(fy1));
        int w = x1 - x0, h = y1 - y0;
        if (w < 4 || h < 4) return null;
        int[] px = new int[w * h];
        art.getPixels(px, 0, w, x0, y0, w, h);
        int[] sp = new int[w * h], pa = hole != null ? new int[w * h] : null, gl = light != null ? new int[w * h] : null;
        // (each row's colour just inside its left and right ends, a little blurred)
        float[][] left = null, right = null;
        if (hole != null) {
            left = new float[h][]; right = new float[h][];
            for (int y = 0; y < h; y++) { left[y] = edge(px, w, h, 2, y); right[y] = edge(px, w, h, w - 3, y); }
        }
        for (int y = 0; y < h; y++) {
            float v = y / (float) (h - 1);
            for (int x = 0; x < w; x++) {
                float u = x / (float) (w - 1);
                int i = y * w + x, c = px[i], r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
                float m = soft.at(u, v);
                sp[i] = (Math.round(m * 255) << 24) | (c & 0xFFFFFF);
                if (pa != null) {
                    float[] L = left[y], R = right[y];
                    int fr = Math.round(L[0] * (1 - u) + R[0] * u), fg = Math.round(L[1] * (1 - u) + R[1] * u), fb = Math.round(L[2] * (1 - u) + R[2] * u);
                    pa[i] = (Math.round(hole.at(u, v) * 255) << 24) | (fr << 16) | (fg << 8) | fb;
                }
                if (gl != null) gl[i] = (Math.round(light.of(r, g, b) * m * 255) << 24) | (c & 0xFFFFFF);
            }
        }
        Part p = new Part();
        p.x = x0; p.y = y0; p.w = w; p.h = h;
        p.sprite = Bitmap.createBitmap(sp, w, h, Bitmap.Config.ARGB_8888);
        if (pa != null) p.patch = Bitmap.createBitmap(pa, w, h, Bitmap.Config.ARGB_8888);
        if (gl != null) p.glow = Bitmap.createBitmap(gl, w, h, Bitmap.Config.ARGB_8888);
        return p;
    }

    /** the colour round (x, y): the average of the 5 × 5 pixels there (inside the box) */
    private static float[] edge(int[] px, int w, int h, int x, int y) {
        float r = 0, g = 0, b = 0; int n = 0;
        for (int dy = -2; dy <= 2; dy++) for (int dx = -2; dx <= 2; dx++) {
            int xx = Math.max(0, Math.min(w - 1, x + dx)), yy = Math.max(0, Math.min(h - 1, y + dy)), c = px[yy * w + xx];
            r += (c >> 16) & 255; g += (c >> 8) & 255; b += c & 255; n++;
        }
        return new float[] { r / n, g / n, b / n };
    }

    /** the stars: small points brighter than the sky three pixels round them (not in the clouds), the brightest first */
    private void findStars(int sky, int[][] clouds, java.util.Random rnd) {
        int W = art.getWidth(), H = Math.min(art.getHeight(), Math.round(sky * s));
        if (H < 8) return;
        int[] px = new int[W * H];
        art.getPixels(px, 0, W, 0, 0, W, H);
        float[] lum = new float[W * H];
        for (int i = 0; i < px.length; i++) { int c = px[i]; lum[i] = .3f * ((c >> 16) & 255) + .59f * ((c >> 8) & 255) + .11f * (c & 255); }
        ArrayList<float[]> found = new ArrayList<>();
        int[][] ring = { { 3, 0 }, { -3, 0 }, { 0, 3 }, { 0, -3 }, { 2, 2 }, { -2, 2 }, { 2, -2 }, { -2, -2 } };
        for (int y = 3; y < H - 3; y++) for (int x = 3; x < W - 3; x++) {
            float l = lum[y * W + x];
            if (l < 120) continue;
            float around = 0;
            for (int[] d : ring) around += lum[(y + d[1]) * W + x + d[0]];
            around /= 8;
            if (l - around < 45) continue;
            boolean peak = true;
            for (int dy = -1; dy <= 1 && peak; dy++) for (int dx = -1; dx <= 1; dx++) if ((dx != 0 || dy != 0) && lum[(y + dy) * W + x + dx] > l) { peak = false; break; }
            if (!peak || inCloud(x, y, clouds)) continue;
            found.add(new float[] { x + .5f, y + .5f, l - around, px[y * W + x] & 0xFFFFFF }); // (24 bits: exact in a float)
        }
        found.sort((a, b) -> Float.compare(b[2], a[2]));
        int n = Math.min(MAX_STARS, found.size());
        stars = new float[n * 4]; starColors = new int[n];
        for (int i = 0; i < n; i++) {
            float[] f = found.get(i);
            stars[i * 4] = f[0]; stars[i * 4 + 1] = f[1]; stars[i * 4 + 2] = 2.2f + rnd.nextFloat() * 3.5f; stars[i * 4 + 3] = rnd.nextFloat() * 6.28f;
            starColors[i] = 0xFF000000 | ((int) f[3] & 0xFFFFFF);
        }
    }

    private boolean inCloud(int x, int y, int[][] clouds) {
        for (int[] o : clouds) { float dx = (x - o[0] * s) / (o[2] * s), dy = (y - o[1] * s) / (o[3] * s); if (dx * dx + dy * dy < 1f) return true; }
        return false;
    }

    private final Paint pic = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG), light = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG), dot = new Paint(Paint.ANTI_ALIAS_FLAG);
    { light.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.SCREEN)); dot.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.SCREEN)); }
    private final android.graphics.Rect src = new android.graphics.Rect();
    private final RectF dst = new RectF();
    private static final double TAU = Math.PI * 2;

    /** the parts at `t` seconds, over the painting drawn at `to` (the caller has drawn it there) */
    void draw(Canvas c, RectF to, double t) {
        c.save();
        c.translate(to.left, to.top);
        float k = to.width() / art.getWidth();
        c.scale(k, k);
        // the painting with the lanterns and islands taken out where they were
        for (Part p : parts) if (p.patch != null) { if (p.over != null) c.drawBitmap(p.patch, null, p.over, pic); else c.drawBitmap(p.patch, p.x, p.y, pic); }
        for (Part p : parts) {
            if (p.kind == CLOUD) c.drawBitmap(p.sprite, p.x + p.amp * (float) Math.sin(t * TAU / p.per + p.ph), p.y, pic);
            else if (p.kind == FALL) flow(c, p, t);
        }
        for (Part p : parts) {
            if (p.kind == ISLE) {
                float dy = p.amp * (float) Math.sin(t * TAU / p.per + p.ph), dx = p.amp * .25f * (float) Math.sin(t * TAU / (p.per * 1.6) + p.ph);
                c.drawBitmap(p.sprite, p.x + dx, p.y + dy, pic);
            } else if (p.kind == LANTERN) {
                // (round 11: on its way up - q: 0 where it was painted, 1 at the top; it shows up there, rises, fades near the top)
                float q = (float) (((t * p.speed / p.rise + p.go) % 1 + 1) % 1);
                float a = smooth(0f, .05f, q) * (1f - smooth(.6f, 1f, q));
                if (a < .01f) continue;
                float z = 1f - .45f * q; // (farther away as it rises)
                float dy = p.amp * (float) Math.sin(t * TAU / p.per + p.ph), dx = p.amp * .9f * (float) Math.sin(t * TAU / (p.per * 1.7) + p.ph * 1.3);
                float cx = p.x + p.w / 2f + dx + p.drift * q * q, cy = p.y + p.h / 2f + dy - q * p.rise;
                dst.set(cx - p.w * z / 2f, cy - p.h * z / 2f, cx + p.w * z / 2f, cy + p.h * z / 2f);
                // its light alone (its picture was cut with the valley round it, which stays behind), then its flame brighter and dimmer
                pic.setAlpha(Math.round(a * 255)); c.drawBitmap(p.glow, null, dst, pic); pic.setAlpha(255);
                float f = .16f + .1f * (float) Math.sin(t * TAU / 1.3 + p.fl) + .07f * (float) Math.sin(t * TAU / .47 + p.fl * 2);
                if (f > .01f) { light.setAlpha(Math.round(Math.min(.35f, f + .12f) * a * 255)); c.drawBitmap(p.glow, null, dst, light); }
            }
        }
        for (Part p : parts) {
            if (p.kind == LIGHT) {
                float f = .14f + .1f * (float) Math.sin(t * TAU / .9 + p.ph) + .07f * (float) Math.sin(t * TAU / .31 + p.ph * 3) + .05f * (float) Math.sin(t * TAU / 2.3);
                if (f > .01f) { light.setAlpha(Math.round(Math.min(.4f, f) * 255)); c.drawBitmap(p.glow, p.x, p.y, light); }
            } else if (p.kind == AURORA) {
                // a wave of its own light going along it, in narrow strips, and the whole swaying a little
                int n = 28;
                float sw = p.w / (float) n, dx = 2.5f * s * (float) Math.sin(t * TAU / 9 + p.ph);
                for (int i = 0; i < n; i++) {
                    float a = .3f * (.5f + .5f * (float) Math.sin(t * TAU / 5.5 - (p.x + i * sw) / (60 * s) + p.ph));
                    if (a < .01f) continue;
                    light.setAlpha(Math.round(a * 255));
                    int l = Math.round(i * sw), r = Math.round((i + 1) * sw);
                    src.set(l, 0, r, p.h);
                    dst.set(p.x + l + dx, p.y, p.x + r + dx, p.y + p.h);
                    c.drawBitmap(p.glow, src, dst, light);
                }
            }
        }
        // the stars, each brighter now and then
        for (int i = 0; i < starColors.length; i++) {
            float q = Math.max(0f, (float) Math.sin(t * TAU / stars[i * 4 + 2] + stars[i * 4 + 3])), a = q * q * q * .8f;
            if (a < .02f) continue;
            dot.setColor(starColors[i]); dot.setAlpha(Math.round(a * 255));
            c.drawCircle(stars[i * 4], stars[i * 4 + 1], 1.4f * s, dot);
        }
        light.setAlpha(255);
        c.restore();
    }

    /** a waterfall flowing: two copies of it sliding down, each faded out as it goes back to the top (so it never jumps) */
    private void flow(Canvas c, Part p, double t) {
        float L = 12 * s, T = .55f;
        float a = (float) (((t / T + p.ph) % 1 + 1) % 1), b = (a + .5f) % 1;
        c.save();
        c.clipRect(p.x, p.y, p.x + p.w, p.y + p.h);
        pic.setAlpha(230); c.drawBitmap(p.sprite, p.x, p.y + a * L - L / 2, pic);
        pic.setAlpha(Math.round(230 * (1 - Math.abs(2 * b - 1)))); c.drawBitmap(p.sprite, p.x, p.y + b * L - L / 2, pic);
        pic.setAlpha(255);
        c.restore();
    }
}
