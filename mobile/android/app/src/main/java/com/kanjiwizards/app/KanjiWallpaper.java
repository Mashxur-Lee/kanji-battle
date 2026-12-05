package com.kanjiwizards.app;

import android.graphics.Canvas;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.service.wallpaper.WallpaperService;
import android.view.SurfaceHolder;

/**
 * 0.9.9.9.9.8 (round 19): the live wallpaper — the kanji for now (LockKanji: today's, or a deck's ten in turn), written in
 * light stroke by stroke each time the screen comes on, then still: nothing is drawn while it is still or off. Chosen in the
 * phone's own wallpaper screen, which the game opens with it ready (Android lets only the person apply a live wallpaper).
 */
public class KanjiWallpaper extends WallpaperService {
    @Override
    public Engine onCreateEngine() { return new KanjiEngine(); }

    private class KanjiEngine extends Engine {
        private final Handler h = new Handler(Looper.getMainLooper());
        private final Runnable frame = this::frame, turn = this::turn;
        private int w, hgt;
        private long t0, step = -1;
        private boolean visible;
        private LockKanji.Data data = new LockKanji.Data();
        private LockKanji.Item item;

        @Override
        public void onVisibilityChanged(boolean v) {
            visible = v;
            h.removeCallbacks(frame); h.removeCallbacks(turn);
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
            h.removeCallbacks(frame); h.removeCallbacks(turn);
            super.onSurfaceDestroyed(holder);
        }

        @Override
        public void onDestroy() {
            h.removeCallbacks(frame); h.removeCallbacks(turn);
            super.onDestroy();
        }

        /** the screen came on: the kanji for now, written again from its first stroke */
        private void start() {
            long now = System.currentTimeMillis();
            data = LockKanji.load(getApplicationContext());
            item = LockKanji.current(data, now);
            step = LockKanji.deckStep(now);
            t0 = SystemClock.uptimeMillis();
            frame();
            // (a deck's kanji changes every ten minutes: if the screen stays on, the next one is written when its turn comes)
            if ("deck".equals(data.mode)) h.postDelayed(turn, (step + 1) * LockKanji.DECK_STEP_MS - now + 500);
        }

        private void turn() { if (visible && LockKanji.deckStep(System.currentTimeMillis()) != step) start(); }

        private void frame() {
            long e = SystemClock.uptimeMillis() - t0;
            int n = item == null ? 0 : item.pts.length;
            float written = Math.max(0f, Math.min(n, (e - LockKanji.FIRST_MS) / (float) LockKanji.STEP_MS));
            float words = Math.max(0f, Math.min(1f, e / 600f));
            paint(written, words);
            if (visible && (written < n || words < 1f)) h.postDelayed(frame, 16);
        }

        private void paint(float written, float words) {
            if (w <= 0 || hgt <= 0) return;
            SurfaceHolder holder = getSurfaceHolder();
            Canvas c = null;
            try {
                c = holder.lockCanvas();
                if (c != null) LockKanji.draw(c, w, hgt, data, item, written, words, LockKanji.backdrop(getApplicationContext()), LockKanji.logo(getApplicationContext()));
            } catch (Exception ignored) {
                // (the surface went away mid-frame)
            } finally {
                if (c != null) try { holder.unlockCanvasAndPost(c); } catch (Exception ignored) { /* gone */ }
            }
        }
    }
}
