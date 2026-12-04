package com.kanjiwizards.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.app.WallpaperInfo;
import android.app.WallpaperManager;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BlurMaskFilter;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PathMeasure;
import android.graphics.RadialGradient;
import android.graphics.Rect;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.os.Build;
import android.util.DisplayMetrics;
import android.view.WindowManager;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.Calendar;
import java.util.Locale;
import java.util.TimeZone;

/**
 * 0.9.9.9.9.8 (round 19, the owner: "there was a video where the kanjis play on your lock screen … it will show the kanji of
 * the day in your lock screen on mobile … let the user select either the kanji of the day, or 10 kanjis that will rotate
 * every 10 minutes from your decks"): the kanji on the phone's wallpaper.
 *
 * The game sends what to show (Settings → Kanji on your lock screen): the kanji of the day for the weeks ahead, or ten kanji
 * from one of your decks. It is kept in a file, so nothing needs the internet or the app afterwards. The live wallpaper
 * (KanjiWallpaper) draws the one for now each time the screen comes on, writing it stroke by stroke; the one for now is
 * worked out as it is drawn (today's, or the deck's ten in turn, ten minutes each), so nothing runs in the background.
 *
 * Some phones' lock screens take only a picture (their maker's own lock screen): there a still picture of it can be put on
 * the lock screen instead — and only then does an alarm change it (each day, or every ten minutes for a deck).
 */
final class LockKanji {
    static final String FILE = "lockkanji.json";
    static final String PREFS = "kw-lockkanji";
    /** a deck's ten kanji: each one for ten minutes */
    static final long DECK_STEP_MS = 10 * 60_000L;
    /** each stroke's turn while it is written, and the wait before the first */
    static final long STEP_MS = 380, FIRST_MS = 350;

    static final class Item { String ch = "", mean = "", on = "", kun = "", word = "", wordRead = ""; float[][][] pts = new float[0][][]; long day; }
    static final class Data { String mode = "", lang = "en", label = ""; Item[] items = new Item[0]; }

    private static Data cached;
    private static long cachedAt = -1;

    /** what the game sent, checked and kept (a bad one is refused: the one before stays) */
    static void save(Context ctx, String json) throws Exception {
        parse(json); // (throws on a bad one)
        File f = new File(ctx.getFilesDir(), FILE), tmp = new File(ctx.getFilesDir(), FILE + ".tmp");
        try (FileOutputStream o = new FileOutputStream(tmp)) { o.write(json.getBytes(StandardCharsets.UTF_8)); }
        if (!tmp.renameTo(f)) { f.delete(); if (!tmp.renameTo(f)) throw new Exception("could not save"); }
        synchronized (LockKanji.class) { cached = null; cachedAt = -1; }
    }

    static synchronized Data load(Context ctx) {
        File f = new File(ctx.getFilesDir(), FILE);
        if (!f.exists()) return new Data();
        if (cached != null && cachedAt == f.lastModified()) return cached;
        try { cached = parse(new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8)); cachedAt = f.lastModified(); }
        catch (Exception e) { cached = new Data(); cachedAt = f.lastModified(); }
        return cached;
    }

    private static Data parse(String json) throws Exception {
        JSONObject o = new JSONObject(json);
        Data d = new Data();
        d.mode = o.optString("mode", "");
        d.lang = o.optString("lang", "en");
        d.label = o.optString("label", "");
        JSONArray a = o.getJSONArray("items");
        d.items = new Item[a.length()];
        for (int i = 0; i < a.length(); i++) {
            JSONObject x = a.getJSONObject(i);
            Item it = new Item();
            it.ch = x.optString("ch", ""); it.mean = x.optString("mean", ""); it.on = x.optString("on", ""); it.kun = x.optString("kun", "");
            it.word = x.optString("word", ""); it.wordRead = x.optString("wordRead", ""); it.day = x.optLong("day", 0);
            JSONArray ss = x.optJSONArray("pts");
            if (ss != null) {
                it.pts = new float[ss.length()][][];
                for (int s = 0; s < ss.length(); s++) {
                    JSONArray ps = ss.getJSONArray(s);
                    it.pts[s] = new float[ps.length()][];
                    for (int p = 0; p < ps.length(); p++) { JSONArray xy = ps.getJSONArray(p); it.pts[s][p] = new float[] { (float) xy.getDouble(0), (float) xy.getDouble(1) }; }
                }
            }
            d.items[i] = it;
        }
        return d;
    }

    /** your calendar day as the game counts it (days since 1 January 1970, in your own time zone) */
    static long localDay(long now) { return Math.floorDiv(now + TimeZone.getDefault().getOffset(now), 86_400_000L); }

    /** the kanji for now: today's, or the deck's ten in turn */
    static Item current(Data d, long now) {
        int n = d.items.length;
        if (n == 0) return null;
        if ("deck".equals(d.mode)) return d.items[(int) Math.floorMod(now / DECK_STEP_MS, (long) n)];
        long today = localDay(now);
        for (Item it : d.items) if (it.day == today) return it;
        // (the days sent ran out — the app not opened for weeks: they come round again)
        return d.items[(int) Math.floorMod(today - d.items[0].day, (long) n)];
    }

    /** the number of the ten minutes now is in (a deck's kanji changes with it) */
    static long deckStep(long now) { return now / DECK_STEP_MS; }

    // ── drawing ──
    private static final Paint bg = new Paint(Paint.ANTI_ALIAS_FLAG), glow = new Paint(Paint.ANTI_ALIAS_FLAG), ring = new Paint(Paint.ANTI_ALIAS_FLAG),
        ghost = new Paint(Paint.ANTI_ALIAS_FLAG), ink = new Paint(Paint.ANTI_ALIAS_FLAG), halo = new Paint(Paint.ANTI_ALIAS_FLAG), text = new Paint(Paint.ANTI_ALIAS_FLAG);
    static { for (Paint p : new Paint[] { ghost, ink, halo }) { p.setStyle(Paint.Style.STROKE); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeJoin(Paint.Join.ROUND); } ring.setStyle(Paint.Style.STROKE); text.setTextAlign(Paint.Align.CENTER); }

    /** a stroke as the game draws it: through the midpoints of its points */
    private static Path strokePath(float[][] pts, float cx, float cy, float sc) {
        Path p = new Path();
        int n = pts.length;
        if (n == 0) return p;
        p.moveTo(cx + (pts[0][0] - 50) * sc, cy + (pts[0][1] - 50) * sc);
        if (n < 3) { for (int i = 1; i < n; i++) p.lineTo(cx + (pts[i][0] - 50) * sc, cy + (pts[i][1] - 50) * sc); return p; }
        for (int i = 1; i < n - 1; i++) {
            float x = cx + (pts[i][0] - 50) * sc, y = cy + (pts[i][1] - 50) * sc, nx = cx + (pts[i + 1][0] - 50) * sc, ny = cy + (pts[i + 1][1] - 50) * sc;
            p.quadTo(x, y, (x + nx) / 2, (y + ny) / 2);
        }
        p.lineTo(cx + (pts[n - 1][0] - 50) * sc, cy + (pts[n - 1][1] - 50) * sc);
        return p;
    }

    private static boolean ru(Data d) { return "ru".equals(d.lang) || (d.mode.isEmpty() && "ru".equals(Locale.getDefault().getLanguage())); }

    /** a line of text, made smaller until it fits the width */
    private static void line(Canvas c, String s, float x, float y, float size, float maxW, int color, Typeface tf, int alpha) {
        if (s == null || s.isEmpty()) return;
        text.setTypeface(tf); text.setTextSize(size); text.setColor(color); text.setAlpha(alpha);
        float w = text.measureText(s);
        if (w > maxW) text.setTextSize(size * maxW / w);
        c.drawText(s, x, y, text);
    }

    /**
     * the whole picture: the night behind, the seal, the kanji's strokes (`written` of them, the last one in part) and its
     * words beneath (faded in by `words`, 0-1)
     */
    static void draw(Canvas c, int w, int h, Data d, Item it, float written, float words) {
        // the night, a little lighter behind the seal
        bg.setShader(new LinearGradient(0, 0, 0, h, new int[] { 0xFF140D33, 0xFF0B0920, 0xFF06040F }, new float[] { 0f, .55f, 1f }, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, w, h, bg);
        // (under the lock screen's clock and its first notifications, above its shortcuts and the home screen's icons)
        float S = Math.min(w * .62f, h * .32f), cx = w / 2f, cy = h * .5f, r = S / 2f;
        glow.setShader(new RadialGradient(cx, cy, r * 1.9f, new int[] { 0x663A2475, 0x221F1550, 0x00000000 }, new float[] { 0f, .55f, 1f }, Shader.TileMode.CLAMP));
        c.drawCircle(cx, cy, r * 1.9f, glow);
        // the seal: two thin rings, ticks between them
        float u = S / 120f;
        ring.setColor(0xFFB49BFF); ring.setAlpha(110); ring.setStrokeWidth(Math.max(1.5f, u * .9f));
        c.drawCircle(cx, cy, 57 * u, ring);
        ring.setAlpha(70); ring.setStrokeWidth(Math.max(1f, u * .6f));
        c.drawCircle(cx, cy, 51.5f * u, ring);
        for (int i = 0; i < 36; i++) {
            double a = i / 36.0 * Math.PI * 2;
            float r0 = (i % 3 == 0 ? 52.5f : 53.5f) * u, r1 = 55.5f * u;
            c.drawLine(cx + (float) Math.cos(a) * r0, cy + (float) Math.sin(a) * r0, cx + (float) Math.cos(a) * r1, cy + (float) Math.sin(a) * r1, ring);
        }
        boolean rus = ru(d);
        if (it == null) {
            // (nothing chosen yet — picked straight from the phone's wallpapers)
            line(c, "漢", cx, cy + 22 * u, 62 * u, S, 0xFFF4EFFF, Typeface.DEFAULT, 255);
            line(c, rus ? "Выберите кандзи в Kanji Wizards" : "Choose your kanji in Kanji Wizards", cx, cy + r + 60 * u, 6.2f * u, w * .86f, 0xFFCFC9F3, Typeface.DEFAULT, 255);
            line(c, rus ? "Настройки → Кандзи на экране блокировки" : "Settings → Kanji on your lock screen", cx, cy + r + 70 * u, 4.8f * u, w * .86f, 0xFFA99FD6, Typeface.DEFAULT, 255);
            return;
        }
        // the kanji: its faint shape, and its strokes written in light, in order
        float sc = u; // (the strokes come fitted to a 100 box, 68 wide — the game's seal: 68 of its 120 — one unit each)
        int n = it.pts.length;
        if (n == 0) {
            line(c, it.ch, cx, cy + 22 * u, 62 * u, S, 0xFFF4EFFF, Typeface.DEFAULT, 255);
        } else {
            float sw = 4.2f * u;
            ghost.setColor(0xFFFFFFFF); ghost.setAlpha(22); ghost.setStrokeWidth(sw);
            halo.setColor(0xFFA98BFF); halo.setAlpha(150); halo.setStrokeWidth(sw * 2.4f); halo.setMaskFilter(new BlurMaskFilter(sw * 1.6f, BlurMaskFilter.Blur.NORMAL));
            ink.setColor(0xFFF6F1FF); ink.setStrokeWidth(sw);
            for (float[][] s : it.pts) c.drawPath(strokePath(s, cx, cy, sc), ghost);
            for (int i = 0; i < n && i < written; i++) {
                Path p = strokePath(it.pts[i], cx, cy, sc);
                float part = Math.min(1f, written - i);
                if (part < 1f) {
                    PathMeasure pm = new PathMeasure(p, false);
                    Path seg = new Path();
                    pm.getSegment(0, pm.getLength() * part, seg, true);
                    p = seg;
                }
                c.drawPath(p, halo);
                c.drawPath(p, ink);
            }
        }
        // its words, under the seal
        int a = Math.round(255 * Math.max(0f, Math.min(1f, words)));
        if (a == 0) return;
        float y = cy + r + 14 * u, maxW = w * .84f;
        String lbl = "deck".equals(d.mode) ? (d.label.isEmpty() ? (rus ? "Из вашей колоды" : "From your deck") : d.label) : (rus ? "Кандзи дня" : "Kanji of the day");
        line(c, lbl, cx, y, 4.6f * u, maxW, 0xFFA99FD6, Typeface.DEFAULT, a);
        y += 12 * u;
        line(c, it.mean, cx, y, 10.5f * u, maxW, 0xFFF4EFFF, Typeface.create(Typeface.DEFAULT, Typeface.BOLD), a);
        y += 9 * u;
        String reads = (it.on.isEmpty() ? "" : (rus ? "он  " : "on  ") + it.on) + (it.on.isEmpty() || it.kun.isEmpty() ? "" : "      ") + (it.kun.isEmpty() ? "" : (rus ? "кун  " : "kun  ") + it.kun);
        line(c, reads, cx, y, 5.4f * u, maxW, 0xFFCFC9F3, Typeface.DEFAULT, a);
        if (!it.word.isEmpty()) { y += 9 * u; line(c, it.word + (it.wordRead.isEmpty() ? "" : "  " + it.wordRead), cx, y, 6f * u, maxW, 0xFFE8DEFF, Typeface.DEFAULT, a); }
    }

    // ── on the phone: is it the wallpaper, and where ──
    static ComponentName component(Context ctx) { return new ComponentName(ctx, KanjiWallpaper.class); }

    /** {"mode", "until", "home", "lock", "still", "live"} for the game's Settings */
    static String state(Context ctx) {
        JSONObject o = new JSONObject();
        try {
            Data d = load(ctx);
            long until = 0;
            for (Item it : d.items) until = Math.max(until, it.day);
            o.put("mode", d.mode).put("until", until).put("today", localDay(System.currentTimeMillis()));
            WallpaperManager wm = WallpaperManager.getInstance(ctx);
            boolean home = false, lock = false;
            try {
                WallpaperInfo wi = wm.getWallpaperInfo();
                home = wi != null && ctx.getPackageName().equals(wi.getPackageName());
                // (no wallpaper of its own on the lock screen: it shows the home screen's)
                int lockId = wm.getWallpaperId(WallpaperManager.FLAG_LOCK);
                if (lockId < 0) lock = home;
                else if (Build.VERSION.SDK_INT >= 34) { WallpaperInfo li = wm.getWallpaperInfo(WallpaperManager.FLAG_LOCK); lock = li != null && ctx.getPackageName().equals(li.getPackageName()); }
            } catch (Exception ignored) { /* a phone that won't say */ }
            o.put("home", home).put("lock", lock).put("still", stillOn(ctx))
                .put("live", ctx.getPackageManager().hasSystemFeature("android.software.live_wallpaper"));
        } catch (Exception ignored) { /* (the JSON can't fail) */ }
        return o.toString();
    }

    /** the phone's own screen for setting this live wallpaper, with it chosen (Android lets only you apply it, there) */
    static boolean openPreview(Context ctx) {
        try {
            ctx.startActivity(new Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER).putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT, component(ctx)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return true;
        } catch (Exception e) {
            try { ctx.startActivity(new Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return true; }
            catch (Exception e2) { return false; }
        }
    }

    /** the phone's wallpaper picker (to choose another one: that turns this off) */
    static boolean openChooser(Context ctx) {
        try { ctx.startActivity(Intent.createChooser(new Intent(Intent.ACTION_SET_WALLPAPER), null).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return true; }
        catch (Exception e) { return false; }
    }

    // ── the still picture, for lock screens that take only pictures ──
    static boolean stillOn(Context ctx) { return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("still", false); }

    /** on: the picture put on the lock screen now, and changed by an alarm; off: the alarm stopped, the lock screen as the home screen */
    static void setStill(Context ctx, boolean on) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("still", on).apply();
        schedule(ctx);
        new Thread(() -> {
            try {
                if (on) applyStill(ctx);
                else if (Build.VERSION.SDK_INT >= 24) WallpaperManager.getInstance(ctx).clear(WallpaperManager.FLAG_LOCK);
            } catch (Exception ignored) { /* the phone said no */ }
        }).start();
    }

    /** the picture for now, the size of the screen, on the lock screen only */
    static void applyStill(Context ctx) throws Exception {
        if (Build.VERSION.SDK_INT < 24) return;
        int w, h;
        WindowManager wmg = (WindowManager) ctx.getSystemService(Context.WINDOW_SERVICE);
        if (Build.VERSION.SDK_INT >= 30) { Rect b = wmg.getMaximumWindowMetrics().getBounds(); w = b.width(); h = b.height(); }
        else { DisplayMetrics dm = new DisplayMetrics(); wmg.getDefaultDisplay().getRealMetrics(dm); w = dm.widthPixels; h = dm.heightPixels; }
        if (w > h) { int t = w; w = h; h = t; }
        Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Data d = load(ctx);
        Item it = current(d, System.currentTimeMillis());
        draw(new Canvas(bmp), w, h, d, it, it == null ? 0 : it.pts.length, 1f);
        WallpaperManager.getInstance(ctx).setBitmap(bmp, null, true, WallpaperManager.FLAG_LOCK);
        bmp.recycle();
    }

    /** the still picture's alarm: every ten minutes for a deck, just after midnight for the kanji of the day; none when off */
    static void schedule(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent pi = PendingIntent.getBroadcast(ctx, 400, new Intent(ctx, Refresh.class).setAction("kw.lockkanji.REFRESH"), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        am.cancel(pi);
        if (!stillOn(ctx)) return;
        long now = System.currentTimeMillis();
        if ("deck".equals(load(ctx).mode)) am.setInexactRepeating(AlarmManager.RTC, (deckStep(now) + 1) * DECK_STEP_MS + 5_000, DECK_STEP_MS, pi);
        else {
            Calendar c = Calendar.getInstance();
            c.add(Calendar.DAY_OF_YEAR, 1);
            c.set(Calendar.HOUR_OF_DAY, 0); c.set(Calendar.MINUTE, 1); c.set(Calendar.SECOND, 0);
            am.setInexactRepeating(AlarmManager.RTC, c.getTimeInMillis(), AlarmManager.INTERVAL_DAY, pi);
        }
    }

    /** the alarm (and the phone starting, or the app updated): the still picture changed, the alarm set again */
    public static class Refresh extends BroadcastReceiver {
        @Override
        public void onReceive(Context ctx, Intent intent) {
            Context app = ctx.getApplicationContext();
            if (!stillOn(app)) return;
            String a = intent.getAction();
            if (Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) schedule(app);
            PendingResult done = goAsync();
            new Thread(() -> { try { applyStill(app); } catch (Exception ignored) { /* the phone said no */ } finally { done.finish(); } }).start();
        }
    }

    private LockKanji() {}
}
