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
import android.os.SystemClock;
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
    /**
     * 0.9.9.9.9.9 (round 4, the owner: "the drawing of kanji is slow, and the fps is low"): the wait before the first stroke,
     * and each stroke's turn while it is written — quicker than the 380 ms they had, and a kanji of many strokes written in
     * about 1.6 s in all (a stroke never under 70 ms)
     */
    static final long FIRST_MS = 150;
    static long stepMs(int strokes) { return Math.max(70, Math.min(170, 1600 / Math.max(1, strokes))); }

    // (0.9.9.9.9.9 round 4: an item's JLPT level — its seal's colour — and the data's "turn": "wake" for a new kanji each time
    // the screen turns on)
    // 0.9.9.9.9.9 (round 6, the owner: "i am N2 learner, and i struglled with a word tsukinami … but it shows me the tsuki kanji,
    // the moon kanji, which is N5 level … redesign the circle and show the kanji from your deck fully"): a deck's item is the
    // whole word ("kind": "word") — its characters side by side (`cells`), their strokes in one row, its reading in `wordRead`;
    // a character with no strokes (katakana, 々) is a glyph: its cell, and the strokes written before it shows
    static final class Item {
        String ch = "", mean = "", on = "", kun = "", word = "", wordRead = "", level = "", kind = "";
        float[][][] pts = new float[0][][];
        long day;
        int cells = 1;
        String[] glyphs = new String[0];
        int[] glyphCell = new int[0], glyphAt = new int[0];
        boolean isWord() { return "word".equals(kind); }
    }
    static final class Data { String mode = "", lang = "en", label = "", turn = ""; Item[] items = new Item[0]; }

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
        d.turn = o.optString("turn", "");
        JSONArray a = o.getJSONArray("items");
        d.items = new Item[a.length()];
        for (int i = 0; i < a.length(); i++) {
            JSONObject x = a.getJSONObject(i);
            Item it = new Item();
            it.ch = x.optString("ch", ""); it.mean = x.optString("mean", ""); it.on = x.optString("on", ""); it.kun = x.optString("kun", "");
            it.word = x.optString("word", ""); it.wordRead = x.optString("wordRead", ""); it.day = x.optLong("day", 0);
            it.level = x.optString("level", "");
            it.kind = x.optString("kind", "");
            it.cells = Math.max(1, Math.min(8, x.optInt("cells", 1)));
            JSONArray gs = x.optJSONArray("glyphs");
            if (gs != null) {
                int n = gs.length();
                it.glyphs = new String[n]; it.glyphCell = new int[n]; it.glyphAt = new int[n];
                for (int g = 0; g < n; g++) { JSONArray e = gs.getJSONArray(g); it.glyphCell[g] = e.getInt(0); it.glyphs[g] = e.getString(1); it.glyphAt[g] = e.getInt(2); }
            }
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
        if ("deck".equals(d.mode)) { java.util.List<Item> day = deckToday(d, localDay(now)); return day.get((int) Math.floorMod(now / DECK_STEP_MS, (long) day.size())); }
        return ofDay(d, localDay(now)).get(0);
    }

    /**
     * 0.9.9.9.9.9 (round 8, the owner: "i selected all spells on my lock screen, but the same 10 keep appearing for the 3rd day,
     * it should show the new 10 from my deck the next day"): a deck's words for today. The game now sends the days ahead, each
     * day its own words, so they change after midnight without the game being opened (and the days, run out, come round
     * again - ofDay); an older game sent only today's, with no day: all of them.
     */
    static java.util.List<Item> deckToday(Data d, long today) {
        for (Item it : d.items) if (it.day != 0) return ofDay(d, today);
        return java.util.Arrays.asList(d.items);
    }

    /**
     * 0.9.9.9.9.9 (round 5, the owner: "it selects 10 kanji for a day and shows them on your lock screen every time you turn
     * your phone on and off"): a day's kanji as the game sent them — one, or ten when it changes with the screen (the kanji
     * of the day first). The days sent ran out (the app not opened for weeks): they come round again.
     */
    static java.util.List<Item> ofDay(Data d, long today) {
        java.util.ArrayList<Item> got = new java.util.ArrayList<>();
        for (Item it : d.items) if (it.day == today) got.add(it);
        if (!got.isEmpty()) return got;
        java.util.ArrayList<Long> days = new java.util.ArrayList<>();
        for (Item it : d.items) if (days.isEmpty() || days.get(days.size() - 1) != it.day) days.add(it.day);
        long day = days.get((int) Math.floorMod(today - days.get(0), (long) days.size()));
        for (Item it : d.items) if (it.day == day) got.add(it);
        return got;
    }

    /** the number of the ten minutes now is in (a deck's kanji changes with it) */
    static long deckStep(long now) { return now / DECK_STEP_MS; }

    /**
     * 0.9.9.9.9.9 (round 4, the owner: "is it possible for the kanji to change every time you turn your phone off and on"):
     * the kanji for now when it changes with the screen — the next one each time the screen has been off (today's first, for
     * the kanji of the day); otherwise as before
     */
    static Item current(Context ctx, Data d, long now) {
        int n = d.items.length;
        if (!"wake".equals(d.turn) || n == 0) return current(d, now);
        // (round 5: the screen-ons are counted per day — each day starts from its first: the kanji of the day, or the deck's
        // first word being learned — and go round today's ten)
        long today = localDay(now);
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        long wakes = p.getLong("wakeDay", -1) == today ? p.getLong("wakes", 0) : 0;
        if ("deck".equals(d.mode)) { java.util.List<Item> words = deckToday(d, today); return words.get((int) Math.floorMod(wakes, (long) words.size())); }
        java.util.List<Item> day = ofDay(d, today);
        if (day.size() == 1) {
            // (sent by a game from before the ten a day — one kanji a day: the days ahead in turn, from today's, as in round 4)
            int first = 0;
            for (int i = 0; i < n; i++) if (d.items[i] == day.get(0)) { first = i; break; }
            return d.items[(int) Math.floorMod(first + wakes, (long) n)];
        }
        return day.get((int) Math.floorMod(wakes, (long) day.size()));
    }
    private static long lastOff = -10_000;
    /** the screen went off: the next kanji when it comes on (counted once, however many of its wallpapers saw it go) */
    static synchronized void screenOff(Context ctx) {
        if (!"wake".equals(load(ctx).turn)) return;
        long t = SystemClock.elapsedRealtime();
        if (t - lastOff < 2000) return;
        lastOff = t;
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        long today = localDay(System.currentTimeMillis());
        long wakes = p.getLong("wakeDay", -1) == today ? p.getLong("wakes", 0) + 1 : 1;
        p.edit().putLong("wakes", wakes).putLong("wakeDay", today).apply();
    }

    // ── drawing ──
    private static final Paint bg = new Paint(Paint.ANTI_ALIAS_FLAG), glow = new Paint(Paint.ANTI_ALIAS_FLAG), ring = new Paint(Paint.ANTI_ALIAS_FLAG),
        ghost = new Paint(Paint.ANTI_ALIAS_FLAG), ink = new Paint(Paint.ANTI_ALIAS_FLAG), halo = new Paint(Paint.ANTI_ALIAS_FLAG), text = new Paint(Paint.ANTI_ALIAS_FLAG);
    static { for (Paint p : new Paint[] { ghost, ink, halo }) { p.setStyle(Paint.Style.STROKE); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeJoin(Paint.Join.ROUND); } ring.setStyle(Paint.Style.STROKE); text.setTextAlign(Paint.Align.CENTER); }
    // 0.9.9.9.9.9 (round 10, the owner: "make them look like they were written with the special pen japanese use"): the strokes
    // are brush-pen shapes (Brush), filled - the faint kanji and the ink; the halo still follows the line
    static { ghost.setStyle(Paint.Style.FILL); ink.setStyle(Paint.Style.FILL); }
    /** the brush's width in a kanji's 100 box (lockpreview.ts BRUSH) - its line was 4.2 wide */
    static final float BRUSH = 4.8f;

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

    /** a line of text, made smaller until it fits the width (`align`: where x is — the line's middle, or its left end) */
    private static void line(Canvas c, String s, float x, float y, float size, float maxW, int color, Typeface tf, int alpha) { line(c, s, x, y, size, maxW, color, tf, alpha, Paint.Align.CENTER); }
    private static void line(Canvas c, String s, float x, float y, float size, float maxW, int color, Typeface tf, int alpha, Paint.Align align) {
        if (s == null || s.isEmpty()) return;
        text.setTextAlign(align);
        text.setTypeface(tf); text.setTextSize(size); text.setColor(color); text.setAlpha(alpha);
        float w = text.measureText(s);
        if (w > maxW) text.setTextSize(size * maxW / w);
        c.drawText(s, x, y, text);
        text.setTextAlign(Paint.Align.CENTER);
    }

    /**
     * 0.9.9.9.9.9 (round 2, the owner: "the onyomi, kunyomi and the reading in hiragana are very small, make them a bit
     * bigger"): a reading with its small name before it — "on  タク" — the two together centred on x (or starting at it)
     */
    private static void pair(Canvas c, String name, String value, float x, float y, float size, float maxW, int alpha, boolean centred) {
        if (value == null || value.isEmpty()) return;
        float ns = size * .6f, gap = size * .45f;
        text.setTypeface(Typeface.DEFAULT);
        text.setTextSize(ns); float nw = text.measureText(name);
        text.setTextSize(size); float vw = text.measureText(value);
        float k = Math.min(1f, maxW / (nw + gap + vw)), x0 = centred ? x - (nw + gap + vw) * k / 2f : x;
        text.setTextAlign(Paint.Align.LEFT);
        text.setTextSize(ns * k); text.setColor(0xFFA99FD6); text.setAlpha(alpha); c.drawText(name, x0, y, text);
        text.setTextSize(size * k); text.setColor(0xFFEDE7FF); text.setAlpha(alpha); c.drawText(value, x0 + (nw + gap) * k, y, text);
        text.setTextAlign(Paint.Align.CENTER);
    }

    // ── 0.9.9.9.9.9 (round 2, the owner: "can you make a very well design? the background is plain purple, I like the drawing
    // and the circle, it's just the background could be better … can we make the 3 time zones like in game?"): a painting
    // behind it for the time of day, as the game's backgrounds — day from 6:00, sunset from 17:00, night from 20:00 on the
    // phone's clock (res/drawable-nodpi/lock_bg_day, _sunset, _night: made by the owner with an AI image tool, CREDITS.md),
    // darkened where the clock and the words go; without them, a starry night ──
    static final int DAY_FROM = 6, SUNSET_FROM = 17, NIGHT_FROM = 20;
    static String timeOfDay(long now) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(now);
        int hr = c.get(Calendar.HOUR_OF_DAY);
        return hr >= DAY_FROM && hr < SUNSET_FROM ? "day" : hr >= SUNSET_FROM && hr < NIGHT_FROM ? "sunset" : "night";
    }
    private static Bitmap backdrop;
    private static String backdropOf = "";
    /** the painting for now (one kept at a time; another time of day's when this one's is missing; null if none) */
    static synchronized Bitmap backdrop(Context ctx) {
        String t = timeOfDay(System.currentTimeMillis());
        if (t.equals(backdropOf)) return backdrop;
        backdropOf = t;
        backdrop = null; // (not recycled: a frame being drawn may still hold it)
        for (String name : new String[] { "lock_bg_" + t, "lock_bg_night", "lock_bg_sunset", "lock_bg_day" }) {
            try {
                int id = ctx.getResources().getIdentifier(name, "drawable", ctx.getPackageName());
                if (id != 0) { backdrop = android.graphics.BitmapFactory.decodeResource(ctx.getResources(), id); if (backdrop != null) break; }
            } catch (Throwable ignored) { backdrop = null; } // (out of memory on a tiny phone: the drawn night)
        }
        return backdrop;
    }
    private static final float LOGO_PAD = .1f; // (the room for its shadow, of its width)
    private static Bitmap logo;
    /**
     * 0.9.9.9.9.9 (round 12, the owner: "we have too many logos now … we need to make 1 only"): the game's one logo, the same as in
     * the opening and the menu (res/drawable-nodpi/kw_logo, drawn by scripts/logo.mts), on a soft shadow to read on any painting
     */
    static synchronized Bitmap logo(Context ctx) {
        if (logo != null) return logo;
        try {
            Bitmap art = android.graphics.BitmapFactory.decodeResource(ctx.getResources(), R.drawable.kw_logo);
            if (art == null) return null;
            int aw = art.getWidth(), ah = art.getHeight(), m = Math.round(aw * LOGO_PAD);
            Bitmap b = Bitmap.createBitmap(aw + 2 * m, ah + 2 * m, Bitmap.Config.ARGB_8888);
            Canvas c = new Canvas(b);
            Paint blur = new Paint(Paint.ANTI_ALIAS_FLAG);
            blur.setMaskFilter(new BlurMaskFilter(aw * .035f, BlurMaskFilter.Blur.NORMAL));
            int[] off = new int[2];
            Bitmap shade = art.extractAlpha(blur, off);
            Paint dark = new Paint(Paint.ANTI_ALIAS_FLAG);
            dark.setColor(0xC0050310);
            c.drawBitmap(shade, m + off[0], m + off[1] + aw * .008f, dark);
            c.drawBitmap(art, m, m, null);
            logo = b;
        } catch (Throwable ignored) { logo = null; }
        return logo;
    }
    /** how much the painting is darkened under the words: a bright day needs more */
    private static float dim() { return "day".equals(backdropOf) ? 1.25f : "sunset".equals(backdropOf) ? 1.1f : 1f; }
    private static int a(int argb, float k) { return (Math.min(255, Math.round((argb >>> 24) * k)) << 24) | (argb & 0xFFFFFF); }
    private static final Paint pic = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG), shade = new Paint(), star = new Paint(Paint.ANTI_ALIAS_FLAG);

    /**
     * the night behind: the painting filling the screen (cut to fit), or a sky with stars. The paintings have the torii on the
     * left and the pagoda on the right, a little nearer the edge: a narrow phone keeps both when the cut is a little to the right
     * (`focusX`: 0 = its left edge kept, .5 = its middle, 1 = its right edge).
     */
    private static void night(Canvas c, float x, float y, int w, int h, Bitmap art, float focusX, float focusY) {
        if (art != null) {
            android.graphics.RectF r = artRect(w, h, art, focusX, focusY);
            r.offset(x, y);
            c.drawBitmap(art, null, r, pic);
            shadeOver(c, x, y, w, h);
            return;
        }
        bg.setShader(new LinearGradient(0, y, 0, y + h, new int[] { 0xFF1A1040, 0xFF100B2C, 0xFF0A0720, 0xFF05030E }, new float[] { 0f, .4f, .7f, 1f }, Shader.TileMode.CLAMP));
        c.drawRect(x, y, x + w, y + h, bg);
        // a faint band of light across the sky, and stars — the same ones each time
        glow.setShader(new RadialGradient(x + w * .78f, y + h * .2f, Math.max(w, h) * .55f, new int[] { 0x2E6A4FD8, 0x103A2E8A, 0x00000000 }, new float[] { 0f, .5f, 1f }, Shader.TileMode.CLAMP));
        c.drawRect(x, y, x + w, y + h, glow);
        java.util.Random rnd = new java.util.Random(19);
        float unit = Math.min(w, h) / 400f;
        for (int i = 0; i < 140; i++) {
            float sx = x + rnd.nextFloat() * w, sy = y + rnd.nextFloat() * h * .85f, sr = (.5f + rnd.nextFloat() * rnd.nextFloat() * 1.6f) * unit;
            star.setColor(rnd.nextInt(5) == 0 ? 0xFFD9CCFF : 0xFFFFFFFF);
            star.setAlpha(40 + rnd.nextInt(150));
            c.drawCircle(sx, sy, sr, star);
        }
    }

    /** where the painting goes on a screen w × h: filling it, cut to fit (0.9.9.9.9.9 round 6: the wallpaper draws its moving parts there) */
    static android.graphics.RectF artRect(int w, int h, Bitmap art, float focusX, float focusY) {
        float k = Math.max(w / (float) art.getWidth(), h / (float) art.getHeight());
        float dw = art.getWidth() * k, dh = art.getHeight() * k;
        // (its middle at focusY of the space, as far as the picture reaches)
        float top = Math.max(h - dh, Math.min(0f, h * focusY - dh * .5f)), left = -(dw - w) * focusX;
        return new android.graphics.RectF(left, top, left + dw, top + dh);
    }

    /**
     * over the painting, a little darker at the very top (the clock) and the bottom (the shortcuts, the home screen's icons),
     * more on a bright day; the valley between is left as painted (the words get their own shade, in words())
     */
    private static void shadeOver(Canvas c, float x, float y, int w, int h) {
        float k2 = dim();
        shade.setShader(new LinearGradient(0, y, 0, y + h, new int[] { a(0x70050310, k2), a(0x00050310, k2), a(0x00050310, k2), a(0x80050310, k2) }, new float[] { 0f, .2f, .84f, 1f }, Shader.TileMode.CLAMP));
        c.drawRect(x, y, x + w, y + h, shade);
    }

    /** the time of day of the painting backdrop() gave ("day", "sunset", "night") */
    static synchronized String backdropTime() { return backdropOf; }

    /**
     * 0.9.9.9.9.9 (round 4, the owner: "can you make the circle around the kanji change based on level of the word?"): the
     * seal's rings in the level's colour, the game's (Song lyrics' words): N5 teal, N4 blue, N3 violet, N2 amber, N1 rose —
     * the light violet they always were when there is none
     */
    static int levelColor(String lv) {
        switch (lv == null ? "" : lv) {
            case "N5": return 0xFF4FD1C5;
            case "N4": return 0xFF7FB2FF;
            case "N3": return 0xFFC7A6FF;
            case "N2": return 0xFFF2B866;
            case "N1": return 0xFFFF6B81;
            default: return 0xFFB49BFF;
        }
    }
    /** a colour a share `t` of the way to another (each channel; alpha from `a`) */
    private static int mix(int a, int b, float t) {
        int r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t), g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t), bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
        return (a & 0xFF000000) | (r << 16) | (g << 8) | bl;
    }

    /**
     * 0.9.9.9.9.9 (round 6): where the seal goes and how big: its middle, its unit (a one-kanji seal is 120 of them across),
     * and the half width and height of its outer ring. A word's seal is the circle drawn out sideways, a character more for
     * each cell (PITCH units apart), made smaller when the word wouldn't fit `maxW`.
     */
    static final class Seal { float cx, cy, u, hw, hh; int cells = 1; }
    static final float PITCH = 76;
    static Seal fit(float cx, float cy, float S, float maxW, Item it) {
        Seal s = new Seal();
        s.cx = cx; s.cy = cy; s.cells = it == null ? 1 : Math.max(1, it.cells);
        float u = S / 120f, half = 60 + (s.cells - 1) * PITCH / 2f;
        if (s.cells > 1) u = Math.min(u, maxW / 2f / half);
        s.u = u; s.hh = 57 * u; s.hw = (57 + (s.cells - 1) * PITCH / 2f) * u;
        return s;
    }
    /** where the seal goes on a screen w × h (as draw() puts it) */
    static Seal sealAt(int w, int h, Item it) { return fit(w / 2f, h * .55f, Math.min(w * .55f, h * .27f), w * .86f, it); }

    /** the seal, two thin rings with ticks between them, and the kanji (or the word) in it: `written` strokes (the last in part) */
    private static void seal(Canvas c, Seal s, Item it, float written) {
        sealBack(c, s, it);
        if (it == null) return;
        for (int i = 0; i < it.pts.length && i < written; i++) stroke(c, s.cx, s.cy, s.u, it.pts[i], Math.min(1f, written - i), true);
        glyphs(c, s, it, written);
    }

    /** a ring of the seal: a circle, or for a word the same drawn out sideways (round at its ends) */
    private static Path ringPath(Seal s, float r) {
        Path p = new Path();
        float hw = s.hw - (57 * s.u - r);
        p.addRoundRect(new android.graphics.RectF(s.cx - hw, s.cy - r, s.cx + hw, s.cy + r), r, r, Path.Direction.CW);
        return p;
    }

    /** the seal's still parts: its glow, its rings in the level's colour, and the kanji's faint shape (or the kanji as text) */
    private static void sealBack(Canvas c, Seal s, Item it) {
        float cx = s.cx, cy = s.cy, u = s.u, r = 60 * u, stretch = s.hw / s.hh;
        int col = levelColor(it == null ? "" : it.level);
        // (the glow round it a deep shade of the same colour — drawn out with a word's seal)
        c.save();
        c.scale(stretch, 1f, cx, cy);
        glow.setShader(new RadialGradient(cx, cy, r * 1.9f, new int[] { mix(0x993A2475, col, .28f), mix(0x441F1550, col, .18f), 0x00000000 }, new float[] { 0f, .55f, 1f }, Shader.TileMode.CLAMP));
        c.drawCircle(cx, cy, r * 1.9f, glow);
        c.restore();
        // (inside the seal a little darker, so the light of the strokes stands out on a painting)
        if (s.cells == 1) {
            glow.setShader(new RadialGradient(cx, cy, 57 * u, new int[] { 0xA0080516, 0x70080516, 0x00080516 }, new float[] { 0f, .8f, 1f }, Shader.TileMode.CLAMP));
            c.drawCircle(cx, cy, 57 * u, glow);
        } else {
            glow.setShader(null); glow.setColor(0x78080516);
            c.drawPath(ringPath(s, 57 * u), glow);
            glow.setColor(0xFF000000); // (its alpha back: a shader's colours are drawn at the paint's alpha)
            c.save();
            c.scale(stretch, 1f, cx, cy);
            glow.setShader(new RadialGradient(cx, cy, 57 * u, new int[] { 0x40080516, 0x00080516 }, new float[] { 0f, 1f }, Shader.TileMode.CLAMP));
            c.drawCircle(cx, cy, 57 * u, glow);
            c.restore();
        }
        ring.setColor(col); ring.setAlpha(150); ring.setStrokeWidth(Math.max(1.5f, u * .9f));
        c.drawPath(ringPath(s, 57 * u), ring);
        ring.setAlpha(95); ring.setStrokeWidth(Math.max(1f, u * .6f));
        c.drawPath(ringPath(s, 51.5f * u), ring);
        // (the ticks between the rings, every third a little longer: 36 round a circle, as many as fit round a word's)
        PathMeasure pm = new PathMeasure(ringPath(s, 55.5f * u), false);
        float len = pm.getLength(), step = (float) (Math.PI * 2 * 55.5f * u / 36);
        int ticks = Math.max(36, Math.round(len / step / 3f) * 3);
        float[] pos = new float[2], tan = new float[2];
        for (int i = 0; i < ticks; i++) {
            if (s.cells == 1) {
                double a = i / 36.0 * Math.PI * 2;
                float r0 = (i % 3 == 0 ? 52.5f : 53.5f) * u, r1 = 55.5f * u;
                c.drawLine(cx + (float) Math.cos(a) * r0, cy + (float) Math.sin(a) * r0, cx + (float) Math.cos(a) * r1, cy + (float) Math.sin(a) * r1, ring);
                continue;
            }
            pm.getPosTan(len * i / ticks, pos, tan);
            float in = (i % 3 == 0 ? 3f : 2f) * u; // (inwards: the path goes round clockwise)
            c.drawLine(pos[0], pos[1], pos[0] - tan[1] * in, pos[1] + tan[0] * in, ring);
        }
        if (it == null) { line(c, "漢", cx, cy + 22 * u, 62 * u, 120 * u, 0xFFF4EFFF, Typeface.DEFAULT, 255); return; }
        // the kanji: its faint shape, and its strokes written in light, in order
        // (the strokes come fitted to a 100 box, 68 wide — the game's seal: 68 of its 120 — one unit each; a word's in a row)
        int n = it.pts.length;
        if (n == 0 && it.glyphs.length == 0) { line(c, it.ch, cx, cy + 22 * u, 62 * u, s.hw * 2 - 10 * u, 0xFFF4EFFF, Typeface.DEFAULT, 255); return; }
        ghost.setColor(0xFFFFFFFF); ghost.setAlpha(26);
        for (float[][] st : it.pts) c.drawPath(Brush.path(Brush.outline(st, BRUSH, 1), cx, cy, u), ghost);
        for (int g = 0; g < it.glyphs.length; g++) glyph(c, s, it, g, 26, false);
    }

    private static final Paint glyphText = new Paint(Paint.ANTI_ALIAS_FLAG);
    static { glyphText.setTextAlign(Paint.Align.CENTER); }
    /** a character of a word that has no strokes (katakana, 々), as text in its cell: faint, or in light */
    private static void glyph(Canvas c, Seal s, Item it, int g, int alpha, boolean lit) {
        float u = s.u, x = s.cx + (it.glyphCell[g] - (s.cells - 1) / 2f) * PITCH * u;
        glyphText.setTextSize(62 * u);
        if (lit) glyphText.setShadowLayer(5 * u, 0, 0, 0xFFA98BFF); else glyphText.clearShadowLayer();
        glyphText.setColor(lit ? 0xFFF6F1FF : 0xFFFFFFFF); glyphText.setAlpha(alpha);
        c.drawText(it.glyphs[g], x, s.cy + 22 * u, glyphText);
    }
    /** a word's glyphs shown once the strokes before them are written */
    static void glyphs(Canvas c, Seal s, Item it, float written) {
        if (it == null) return;
        for (int g = 0; g < it.glyphs.length; g++) if (written >= it.glyphAt[g]) glyph(c, s, it, g, 255, true);
    }

    private static BlurMaskFilter blur;
    private static float blurOf = -1;
    /** the halo's look while a stroke is being written: three soft widths of light instead of the blur (each frame is cheap) */
    private static final float[][] GLOW = { { 5.6f, 26 }, { 4f, 42 }, { 2.6f, 70 } };
    /**
     * one stroke written in light, `part` of it (0-1): its halo, then its line. `soft`: the halo blurred — a picture drawn
     * once (a finished stroke, the still picture, the widget); else in layers, for the stroke being written each frame
     * (0.9.9.9.9.9 round 4: a blur every frame was most of why the writing was slow)
     */
    static synchronized void stroke(Canvas c, float cx, float cy, float u, float[][] pts, float part, boolean soft) {
        Path p = strokePath(pts, cx, cy, u);
        if (part < 1f) {
            PathMeasure pm = new PathMeasure(p, false);
            Path seg = new Path();
            pm.getSegment(0, pm.getLength() * part, seg, true);
            p = seg;
        }
        float sw = 4.2f * u;
        halo.setColor(0xFFA98BFF);
        if (soft) {
            if (blurOf != sw) { blur = new BlurMaskFilter(sw * 1.6f, BlurMaskFilter.Blur.NORMAL); blurOf = sw; }
            halo.setMaskFilter(blur); halo.setAlpha(150); halo.setStrokeWidth(sw * 2.4f);
            c.drawPath(p, halo);
        } else {
            halo.setMaskFilter(null);
            for (float[] g : GLOW) { halo.setAlpha((int) g[1]); halo.setStrokeWidth(sw * g[0]); c.drawPath(p, halo); }
        }
        ink.setColor(0xFFF6F1FF);
        c.drawPath(Brush.path(Brush.outline(pts, BRUSH, part), cx, cy, u), ink); // (round 10: the brush's shape, as far as it has written)
    }

    private static String labelOf(Data d, Item it, boolean rus) {
        if ("deck".equals(d.mode)) return d.label.isEmpty() ? (rus ? "Из вашей колоды" : "From your deck") : d.label;
        if ("wake".equals(d.turn) && it != null) {
            // (round 5: changing with the screen, a day's ten - the kanji of the day, then which of the ten it is)
            java.util.List<Item> day = ofDay(d, it.day);
            int k = day.indexOf(it);
            if (day.size() > 1 && k > 0) return (rus ? "Кандзи на сегодня " : "Today's kanji ") + (k + 1) + "/" + day.size();
            // (0.9.9.9.9.9 round 4: one a day, from a game before the ten - the ones after today's are the coming days' kanji)
            if (day.size() == 1 && it.day != localDay(System.currentTimeMillis())) return rus ? "Из следующих дней" : "From the days ahead";
        }
        return rus ? "Кандзи дня" : "Kanji of the day";
    }

    /**
     * the whole picture: the night behind, the seal, the kanji's strokes (`written` of them, the last one in part) and its
     * words beneath (faded in by `words`, 0-1). `art`: the painting (backdrop()), or null for the drawn night.
     * (0.9.9.9.9.9 round 4: in three parts — the wallpaper keeps the still one and the strokes written as pictures, and draws
     * only the stroke being written and the words each frame)
     */
    static synchronized void draw(Canvas c, int w, int h, Data d, Item it, float written, float words, Bitmap art, Bitmap logo) {
        back(c, w, h, it, art, true);
        Seal s = sealAt(w, h, it);
        if (it != null) {
            for (int i = 0; i < it.pts.length && i < written; i++) stroke(c, s.cx, s.cy, s.u, it.pts[i], Math.min(1f, written - i), true);
            glyphs(c, s, it, written);
        }
        words(c, w, h, d, it, words, art, logo);
    }

    /**
     * the picture's still parts: the night behind, and the seal with the kanji's faint shape. 0.9.9.9.9.9 (round 6): without
     * `withArt`, the painting is left out (only its shade drawn) — the wallpaper draws it, and its moving parts, under this
     */
    static synchronized void back(Canvas c, int w, int h, Item it, Bitmap art, boolean withArt) {
        if (withArt || art == null) night(c, 0, 0, w, h, art, .7f, .5f);
        else shadeOver(c, 0, 0, w, h);
        sealBack(c, sealAt(w, h, it), it);
    }

    /** the kanji's words under the seal (faded in by `words`, 0-1) with a soft dark oval behind them, and the logo above it */
    static synchronized void words(Canvas c, int w, int h, Data d, Item it, float words, Bitmap art, Bitmap logo) {
        // (under the lock screen's clock and its first notifications, above its shortcuts and the home screen's icons)
        // 0.9.9.9.9.9 (round 2, the owner: "can you put the kanji a bit lower, because the clock and the messages would hide the
        // kanji"): lower and a little smaller - the seal's top at about 43% of the screen (it was 32%), under the clock and a
        // notification or two; the words keep their size (u is the size they had, not the seal's)
        // (0.9.9.9.9.9 round 6: r is the seal's own half height - a long word's seal is smaller)
        float u = Math.min(w * .62f, h * .32f) / 120f, cx = w / 2f, cy = h * .55f, r = 60 * sealAt(w, h, it).u;
        boolean rus = ru(d);
        int a = it == null ? 255 : Math.round(255 * Math.max(0f, Math.min(1f, words)));
        // where its lines go (the baselines), worked out first: the shade behind them follows them
        float top = cy + r + 15 * u, mean = top + 15 * u, on = mean + 13.5f * u, kun = on, word = on, last = mean;
        if (it != null) {
            if (!it.on.isEmpty()) { last = on; kun = on + 11.5f * u; word = kun; }
            if (!it.kun.isEmpty()) { last = kun; word = kun + 11.5f * u; }
            if (!it.word.isEmpty()) { word += 1.5f * u; last = word; }
            // (a deck's word: its reading under its meaning)
            if (it.isWord() && !it.wordRead.isEmpty()) last = on;
        } else last = cy + r + 42 * u;
        // (the logo above the seal: under the words it would meet the lock screen's lock and the home screen's dock)
        float brandY = cy - r - 14 * u;
        // (its words have a soft shadow, to read on the painting, and a soft dark oval behind them, faded in with them)
        text.setShadowLayer(Math.max(2f, u * 1.2f), 0, u * .3f, 0xCC000000);
        if (art != null && a > 0) {
            float b0 = top - 7 * u, b1 = last + 6 * u, ty = (b0 + b1) / 2f, rx = w * .46f, ry = (b1 - b0) / 2f + 10 * u;
            glow.setShader(new RadialGradient(cx, ty, rx, new int[] { a(0x9A050310, dim()), a(0x5C050310, dim()), 0x00050310 }, new float[] { 0f, .6f, 1f }, Shader.TileMode.CLAMP));
            glow.setAlpha(a);
            c.save();
            c.scale(1f, ry / rx, cx, ty);
            c.drawCircle(cx, ty, rx, glow);
            c.restore();
            glow.setAlpha(255);
        }
        if (it == null) {
            // (nothing chosen yet — picked straight from the phone's wallpapers)
            line(c, rus ? "Выберите кандзи в Kanji Wizards" : "Choose your kanji in Kanji Wizards", cx, cy + r + 30 * u, 7.2f * u, w * .86f, 0xFFE2DCFF, Typeface.DEFAULT, 255);
            line(c, rus ? "Настройки → Кандзи на экране блокировки" : "Settings → Kanji on your lock screen", cx, cy + r + 42 * u, 5.6f * u, w * .86f, 0xFFB7ADE6, Typeface.DEFAULT, 255);
            brand(c, logo, cx, brandY, u, w, 255);
            return;
        }
        // its words, under the seal — each reading on its own line, bigger (round 2)
        if (a == 0) return;
        float maxW = w * .86f;
        label(c, labelOf(d, it, rus), it.level, cx, top, 5.4f * u, maxW, a);
        line(c, it.mean, cx, mean, 12.5f * u, maxW, 0xFFF7F3FF, Typeface.create(Typeface.DEFAULT, Typeface.BOLD), a);
        if (!it.on.isEmpty()) pair(c, rus ? "он" : "on", it.on, cx, on, 8.2f * u, maxW, a, true);
        if (!it.kun.isEmpty()) pair(c, rus ? "кун" : "kun", it.kun, cx, kun, 8.2f * u, maxW, a, true);
        if (!it.word.isEmpty()) line(c, it.word + (it.wordRead.isEmpty() ? "" : "  " + it.wordRead), cx, word, 8.6f * u, maxW, 0xFFF0E9FF, Typeface.DEFAULT, a);
        if (it.isWord()) line(c, it.wordRead, cx, on, 9.6f * u, maxW, 0xFFEDE7FF, Typeface.DEFAULT, a);
        brand(c, logo, cx, brandY, u, w, a);
    }

    /** the label over the words, and the kanji's level after it in its colour (0.9.9.9.9.9 round 4: what the seal's colour means) */
    private static void label(Canvas c, String s, String level, float cx, float y, float size, float maxW, int alpha) {
        if (level == null || level.isEmpty()) { line(c, s, cx, y, size, maxW, 0xFFB7ADE6, Typeface.DEFAULT, alpha); return; }
        Typeface bold = Typeface.create(Typeface.DEFAULT, Typeface.BOLD);
        text.setTypeface(Typeface.DEFAULT); text.setTextSize(size); float sw = text.measureText(s);
        text.setTypeface(bold); float lw = text.measureText(level);
        float gap = size * .9f, k = Math.min(1f, maxW / (sw + gap + lw)), x0 = cx - (sw + gap + lw) * k / 2f;
        line(c, s, x0, y, size * k, maxW, 0xFFB7ADE6, Typeface.DEFAULT, alpha, Paint.Align.LEFT);
        line(c, level, x0 + (sw + gap) * k, y, size * k, maxW, levelColor(level), bold, alpha, Paint.Align.LEFT);
    }

    /**
     * 0.9.9.9.9.9 (round 2, the owner: "you can also put the Kanji Wizards logo somewhere small"): the logo, small, just above the
     * kanji's seal - low down it went behind the home screen's dock and the lock screen's lock (round 12: the game's one logo)
     */
    private static void brand(Canvas c, Bitmap logo, float cx, float y, float u, int w, int alpha) {
        if (logo == null || alpha == 0) return;
        float lw = 28f * u * (1 + 2 * LOGO_PAD), lh = lw * logo.getHeight() / logo.getWidth();
        pic.setAlpha(Math.round(alpha * .92f));
        c.drawBitmap(logo, null, new android.graphics.RectF(cx - lw / 2f, y - lh / 2f, cx + lw / 2f, y + lh / 2f), pic);
        pic.setAlpha(255);
    }

    /**
     * 0.9.9.9.9.9 (round 2, the owner: "can't we do the lock screen widget as well?"): the widget's picture — a rounded card,
     * the seal and the kanji written whole, its meaning and readings beside it (a wide widget) or under it (a tall one)
     */
    static synchronized void drawCard(Canvas c, int w, int h, Data d, Item it, Bitmap art) {
        float rad = Math.min(w, h) * .1f;
        c.save();
        Path clip = new Path();
        clip.addRoundRect(new android.graphics.RectF(0, 0, w, h), rad, rad, Path.Direction.CW);
        c.clipPath(clip);
        night(c, 0, 0, w, h, art, .7f, .5f);
        shade.setShader(null); shade.setColor(0x55050310); c.drawRect(0, 0, w, h, shade);
        boolean rus = ru(d), wide = w >= h * 1.35f;
        int full = it == null ? 0 : it.pts.length;
        text.setShadowLayer(Math.max(1.5f, Math.min(w, h) / 160f), 0, 1, 0xCC000000);
        if (wide) {
            // (0.9.9.9.9.9 round 6: a word's seal is wider - its left end where the circle's was, the words after it)
            float S = h * .86f, u = S / 120f, cy = h * .5f;
            Seal s = fit(0, cy, S, w * .52f, it);
            s.cx = h * .5f - 57 * u + s.hw;
            float x = s.cx + s.hw + h * .07f, maxW = w - x - h * .1f;
            seal(c, s, it, full);
            if (it == null) {
                line(c, rus ? "Выберите кандзи" : "Choose your kanji", x, cy - 2 * u, 9 * u, maxW, 0xFFF7F3FF, Typeface.create(Typeface.DEFAULT, Typeface.BOLD), 255, Paint.Align.LEFT);
                line(c, rus ? "в Kanji Wizards" : "in Kanji Wizards", x, cy + 11 * u, 7 * u, maxW, 0xFFB7ADE6, Typeface.DEFAULT, 255, Paint.Align.LEFT);
            } else {
                float y = h * .27f;
                line(c, labelOf(d, it, rus), x, y, 6.5f * u, maxW, 0xFFB7ADE6, Typeface.DEFAULT, 255, Paint.Align.LEFT);
                y += 17 * u;
                line(c, it.mean, x, y, 15 * u, maxW, 0xFFF7F3FF, Typeface.create(Typeface.DEFAULT, Typeface.BOLD), 255, Paint.Align.LEFT);
                y += 16 * u;
                pair(c, rus ? "он" : "on", it.on, x, y, 10 * u, maxW, 255, false);
                if (!it.on.isEmpty()) y += 14 * u;
                pair(c, rus ? "кун" : "kun", it.kun, x, y, 10 * u, maxW, 255, false);
                if (!it.kun.isEmpty()) y += 14 * u;
                if (!it.word.isEmpty() && y < h * .95f) line(c, it.word + (it.wordRead.isEmpty() ? "" : "  " + it.wordRead), x, y, 10 * u, maxW, 0xFFF0E9FF, Typeface.DEFAULT, 255, Paint.Align.LEFT);
                if (it.isWord()) line(c, it.wordRead, x, y, 11 * u, maxW, 0xFFEDE7FF, Typeface.DEFAULT, 255, Paint.Align.LEFT);
            }
        } else {
            // (a tall one: the seal at the top, then its meaning and each reading on a line of its own, sized by the width)
            boolean words = h >= w * .95f;
            float unit = w / 100f;
            // (the seal and its lines together, in the middle of the card: the lines it has — a kanji with no kun reading has fewer)
            int lines = it == null ? 1 : 1 + (it.on.isEmpty() ? 0 : 1) + (it.kun.isEmpty() ? 0 : 1) + (it.word.isEmpty() ? 0 : 1) + (it.isWord() && !it.wordRead.isEmpty() ? 1 : 0);
            Seal s = fit(w / 2f, 0, Math.min(w * .7f, h * (words ? .5f : .86f)), w * .92f, it);
            float sh = 120 * s.u, block = sh + 10.5f * unit + (lines - 1) * 9.5f * unit + 2.5f * unit;
            float cx = w / 2f, cy = words ? Math.max(h * .05f, (h - block) / 2f) + sh / 2f : h / 2f, maxW = w * .88f;
            s.cy = cy;
            seal(c, s, it, full);
            if (words) {
                float y = cy + sh / 2f + 10.5f * unit, end = h * .95f;
                if (it == null) line(c, rus ? "Выберите кандзи в Kanji Wizards" : "Choose your kanji in Kanji Wizards", cx, y, 7 * unit, maxW, 0xFFE2DCFF, Typeface.DEFAULT, 255);
                else {
                    line(c, it.mean, cx, y, 10.5f * unit, maxW, 0xFFF7F3FF, Typeface.create(Typeface.DEFAULT, Typeface.BOLD), 255);
                    y += 10.5f * unit;
                    if (!it.on.isEmpty() && y < end) { pair(c, rus ? "он" : "on", it.on, cx, y, 8 * unit, maxW, 255, true); y += 9.5f * unit; }
                    if (!it.kun.isEmpty() && y < end) { pair(c, rus ? "кун" : "kun", it.kun, cx, y, 8 * unit, maxW, 255, true); y += 9.5f * unit; }
                    if (!it.word.isEmpty() && y < end) line(c, it.word + (it.wordRead.isEmpty() ? "" : "  " + it.wordRead), cx, y, 8 * unit, maxW, 0xFFF0E9FF, Typeface.DEFAULT, 255);
                    if (it.isWord() && y < end) line(c, it.wordRead, cx, y, 8.5f * unit, maxW, 0xFFEDE7FF, Typeface.DEFAULT, 255);
                }
            }
        }
        c.restore();
        text.clearShadowLayer();
        // a thin edge of light
        ring.setColor(0xFFB49BFF); ring.setAlpha(70); ring.setStrokeWidth(Math.max(1f, Math.min(w, h) / 200f));
        c.drawRoundRect(new android.graphics.RectF(.5f, .5f, w - .5f, h - .5f), rad, rad, ring);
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
                .put("live", ctx.getPackageManager().hasSystemFeature("android.software.live_wallpaper"))
                // (0.9.9.9.9.9 round 2: the widgets on the phone, and whether the game can ask to add one)
                .put("widgets", KanjiWidget.count(ctx))
                .put("pin", Build.VERSION.SDK_INT >= 26 && android.appwidget.AppWidgetManager.getInstance(ctx).isRequestPinAppWidgetSupported())
                // (0.9.9.9.9.9 round 8: a deck's days ahead are kept, each day its own words - deckToday)
                .put("deckDays", true);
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
        Item it = current(ctx, d, System.currentTimeMillis());
        draw(new Canvas(bmp), w, h, d, it, it == null ? 0 : it.pts.length, 1f, backdrop(ctx), logo(ctx));
        WallpaperManager.getInstance(ctx).setBitmap(bmp, null, true, WallpaperManager.FLAG_LOCK);
        bmp.recycle();
    }

    /**
     * the still picture's (and, 0.9.9.9.9.9 round 2, the widgets') alarm: every ten minutes for a deck, just after midnight
     * for the kanji of the day; none when there is neither
     */
    static void schedule(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent pi = PendingIntent.getBroadcast(ctx, 400, new Intent(ctx, Refresh.class).setAction("kw.lockkanji.REFRESH"), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        am.cancel(pi);
        if (!stillOn(ctx) && KanjiWidget.count(ctx) == 0) return;
        long now = System.currentTimeMillis();
        Data d = load(ctx);
        // (0.9.9.9.9.9 round 4: a deck that changes with the screen changes nothing on the clock)
        if ("deck".equals(d.mode) && !"wake".equals(d.turn)) am.setInexactRepeating(AlarmManager.RTC, (deckStep(now) + 1) * DECK_STEP_MS + 5_000, DECK_STEP_MS, pi);
        // (round 2: the next new day, or the next time of day — its painting; set again each time it rings)
        else am.set(AlarmManager.RTC, nextChange(now), pi);
    }

    /** the next 0:01 (a new kanji of the day), 6:00, 17:00 or 20:00 (another painting) on the phone's clock */
    static long nextChange(long now) {
        long best = Long.MAX_VALUE;
        for (int[] hm : new int[][] { { 0, 1 }, { DAY_FROM, 0 }, { SUNSET_FROM, 0 }, { NIGHT_FROM, 0 } }) {
            Calendar c = Calendar.getInstance();
            c.setTimeInMillis(now);
            c.set(Calendar.HOUR_OF_DAY, hm[0]); c.set(Calendar.MINUTE, hm[1]); c.set(Calendar.SECOND, 5); c.set(Calendar.MILLISECOND, 0);
            if (c.getTimeInMillis() <= now) c.add(Calendar.DAY_OF_YEAR, 1);
            best = Math.min(best, c.getTimeInMillis());
        }
        return best;
    }

    /** the alarm (and the phone starting, or the app updated): the still picture and the widgets changed, the alarm set again */
    public static class Refresh extends BroadcastReceiver {
        @Override
        public void onReceive(Context ctx, Intent intent) {
            Context app = ctx.getApplicationContext();
            boolean still = stillOn(app), widgets = KanjiWidget.count(app) > 0;
            if (!still && !widgets) return;
            // (round 2: always set again — for the kanji of the day it rings once, at the next change)
            schedule(app);
            PendingResult done = goAsync();
            new Thread(() -> {
                try {
                    if (widgets) KanjiWidget.updateAll(app);
                    if (still) applyStill(app);
                } catch (Exception ignored) { /* the phone said no */ } finally { done.finish(); }
            }).start();
        }
    }

    /** 0.9.9.9.9.9 (round 2): new kanji from the game — the widgets drawn again, the alarm set for the mode it is in */
    static void changed(Context ctx) {
        schedule(ctx);
        new Thread(() -> KanjiWidget.updateAll(ctx)).start();
    }

    private LockKanji() {}
}
