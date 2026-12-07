package com.kanjiwizards.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.service.wallpaper.WallpaperService;
import android.view.Choreographer;
import android.view.SurfaceHolder;

/**
 * 0.9.9.9.9.8 (round 19): the live wallpaper — the kanji for now (LockKanji: today's, or a deck's ten in turn), written in
 * light stroke by stroke each time the screen comes on, then still: nothing is drawn while it is still or off. Chosen in the
 * phone's own wallpaper screen, which the game opens with it ready (Android lets only the person apply a live wallpaper).
 *
 * 0.9.9.9.9.9 (round 3, the owner: "the drawing of kanji is slow, and the fps is low"): each frame drew everything again, by
 * the processor — the painting scaled to the screen, the seal, every stroke with a blurred glow. Now the still parts (the
 * painting, the seal, the kanji's faint shape) are drawn once into a picture, each finished stroke once into another, and a
 * frame is those two pictures, the one stroke being written and the words, on the graphics chip where the phone has it
 * (Android 8+), in step with the screen (Choreographer). And the strokes are quicker (LockKanji.stepMs). A deck's kanji, or
 * the kanji of the day's, can change each time the screen has been off (the owner: "is it possible for the kanji to change
 * every time you turn your phone off and on").
 */
public class KanjiWallpaper extends WallpaperService {
    @Override
    public Engine onCreateEngine() { return new KanjiEngine(); }

    private class KanjiEngine extends Engine implements Choreographer.FrameCallback {
        private final Handler h = new Handler(Looper.getMainLooper());
        private final Runnable turn = this::turn;
        private int w, hgt;
        private long t0, step = -1, stepMs = LockKanji.stepMs(1);
        private boolean visible, ticking, hardware = Build.VERSION.SDK_INT >= 26;
        private LockKanji.Data data = new LockKanji.Data();
        private LockKanji.Item item;
        /** the still parts as a picture, and the strokes written so far as another (where it goes, how many are in it) */
        private Bitmap back, ink;
        private LockKanji.Item backOf;
        private Bitmap backArt;
        private float inkX, inkY;
        private int inked;
        private BroadcastReceiver off;

        @Override
        public void onCreate(SurfaceHolder holder) {
            super.onCreate(holder);
            if (isPreview()) return;
            // (the screen going off: the next kanji, when it changes with the screen)
            off = new BroadcastReceiver() {
                @Override
                public void onReceive(Context ctx, Intent intent) { LockKanji.screenOff(getApplicationContext()); }
            };
            IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_OFF);
            try {
                if (Build.VERSION.SDK_INT >= 33) registerReceiver(off, f, Context.RECEIVER_NOT_EXPORTED);
                else registerReceiver(off, f);
            } catch (Exception e) { off = null; }
        }

        @Override
        public void onVisibilityChanged(boolean v) {
            visible = v;
            halt(); h.removeCallbacks(turn);
            if (v) start();
        }

        @Override
        public void onSurfaceChanged(SurfaceHolder holder, int format, int width, int height) {
            super.onSurfaceChanged(holder, format, width, height);
            w = width; hgt = height;
            if (item == null && data.items.length == 0) data = LockKanji.load(getApplicationContext());
            if (visible) start(); else paint(item == null ? 0 : item.pts.length, 1f);
        }

        @Override
        public void onSurfaceDestroyed(SurfaceHolder holder) {
            visible = false;
            halt(); h.removeCallbacks(turn);
            super.onSurfaceDestroyed(holder);
        }

        @Override
        public void onDestroy() {
            halt(); h.removeCallbacks(turn);
            if (off != null) try { unregisterReceiver(off); } catch (Exception ignored) { /* already gone */ }
            back = null; ink = null;
            super.onDestroy();
        }

        /** the screen came on: the kanji for now, written again from its first stroke */
        private void start() {
            long now = System.currentTimeMillis();
            Context app = getApplicationContext();
            data = LockKanji.load(app);
            item = LockKanji.current(app, data, now);
            stepMs = LockKanji.stepMs(item == null ? 1 : item.pts.length);
            step = LockKanji.deckStep(now);
            t0 = SystemClock.uptimeMillis();
            inked = 0;
            if (ink != null) ink.eraseColor(0);
            frame();
            // (a deck's kanji changes every ten minutes: if the screen stays on, the next one is written when its turn comes)
            if ("deck".equals(data.mode) && !"wake".equals(data.turn)) h.postDelayed(turn, (step + 1) * LockKanji.DECK_STEP_MS - now + 500);
        }

        private void turn() { if (visible && LockKanji.deckStep(System.currentTimeMillis()) != step) start(); }

        private void tick() { if (!ticking) { ticking = true; Choreographer.getInstance().postFrameCallback(this); } }
        private void halt() { ticking = false; Choreographer.getInstance().removeFrameCallback(this); }

        @Override
        public void doFrame(long frameTimeNanos) {
            ticking = false;
            if (visible) frame();
        }

        private void frame() {
            long e = SystemClock.uptimeMillis() - t0;
            int n = item == null ? 0 : item.pts.length;
            float written = Math.max(0f, Math.min(n, (e - LockKanji.FIRST_MS) / (float) stepMs));
            float words = Math.max(0f, Math.min(1f, e / 400f));
            paint(written, words);
            if (visible && (written < n || words < 1f)) tick();
        }

        /** a stroke's pen speeds up and slows down, as a hand does */
        private float ease(float t) { return t * t * (3f - 2f * t); }

        /** the pictures of the still parts and the finished strokes, made again when the kanji, the painting or the size changes */
        private void layers(Bitmap art) {
            if (back != null && backOf == item && backArt == art && back.getWidth() == w && back.getHeight() == hgt) return;
            back = null; ink = null; // (not recycled: the graphics chip may still be drawing them)
            try {
                Bitmap b = Bitmap.createBitmap(w, hgt, Bitmap.Config.ARGB_8888);
                LockKanji.back(new Canvas(b), w, hgt, item, art);
                float[] at = LockKanji.sealAt(w, hgt);
                int side = (int) Math.ceil(at[2] * 1.2f);
                Bitmap k = Bitmap.createBitmap(side, side, Bitmap.Config.ARGB_8888);
                back = b; ink = k; inkX = at[0] - side / 2f; inkY = at[1] - side / 2f; inked = 0;
            } catch (Throwable oom) { back = null; ink = null; } // (no room for them: everything drawn each frame, as before)
            backOf = item; backArt = art;
        }

        /** the finished strokes up to `done` put in their picture, each once, with its blurred glow */
        private void inkTo(int done) {
            if (ink == null || item == null) return;
            float[] at = LockKanji.sealAt(w, hgt);
            Canvas c = null;
            for (; inked < done && inked < item.pts.length; inked++) {
                if (c == null) { c = new Canvas(ink); c.translate(-inkX, -inkY); }
                LockKanji.stroke(c, at[0], at[1], at[2] / 120f, item.pts[inked], 1f, true);
            }
        }

        private Canvas lock(SurfaceHolder holder) {
            if (hardware) {
                try { return holder.lockHardwareCanvas(); } catch (Exception e) { hardware = false; } // (a phone that can't: by the processor)
            }
            return holder.lockCanvas();
        }

        private void paint(float written, float words) {
            if (w <= 0 || hgt <= 0) return;
            Context app = getApplicationContext();
            Bitmap art = LockKanji.backdrop(app), logo = LockKanji.logo(app);
            layers(art);
            int done = (int) Math.floor(written);
            inkTo(done);
            SurfaceHolder holder = getSurfaceHolder();
            Canvas c = null;
            try {
                c = lock(holder);
                if (c == null) return;
                if (back != null && ink != null) {
                    c.drawBitmap(back, 0, 0, null);
                    c.drawBitmap(ink, inkX, inkY, null);
                    if (item != null && done < item.pts.length && written > done) {
                        float[] at = LockKanji.sealAt(w, hgt);
                        LockKanji.stroke(c, at[0], at[1], at[2] / 120f, item.pts[done], ease(written - done), false);
                    }
                    LockKanji.words(c, w, hgt, data, item, words, art, logo);
                } else LockKanji.draw(c, w, hgt, data, item, written, words, art, logo);
            } catch (Exception ignored) {
                // (the surface went away mid-frame)
            } finally {
                if (c != null) try { holder.unlockCanvasAndPost(c); } catch (Exception ignored) { /* gone */ }
            }
        }
    }
}
