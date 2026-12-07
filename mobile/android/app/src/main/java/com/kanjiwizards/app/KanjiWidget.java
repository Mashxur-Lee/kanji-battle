package com.kanjiwizards.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.os.Build;
import android.os.Bundle;
import android.util.DisplayMetrics;
import android.widget.RemoteViews;

/**
 * 0.9.9.9.9.9 (round 2, the owner: "the lock screen is nice, but can't we do the lock screen widget as well?"): the kanji as a
 * widget — the same kanji as the wallpaper (LockKanji: today's, or a deck's ten in turn), drawn whole in its seal with its
 * meaning and readings. On the home screen, and on the lock screen on phones that let widgets go there (it says it may:
 * widgetCategory keyguard). A tap opens the game.
 *
 * The picture is drawn when the widget is added or resized, when the game sends new kanji, and by the same alarm as the
 * still picture (just after midnight for the kanji of the day, every ten minutes for a deck); Android also asks every 30
 * minutes. Nothing else runs.
 */
public class KanjiWidget extends AppWidgetProvider {
    static ComponentName component(Context ctx) { return new ComponentName(ctx, KanjiWidget.class); }

    /** how many of them are on the phone */
    static int count(Context ctx) {
        try { return AppWidgetManager.getInstance(ctx).getAppWidgetIds(component(ctx)).length; }
        catch (Exception e) { return 0; }
    }

    /** every one drawn again (the kanji for now) */
    static void updateAll(Context ctx) {
        AppWidgetManager m = AppWidgetManager.getInstance(ctx);
        int[] ids;
        try { ids = m.getAppWidgetIds(component(ctx)); } catch (Exception e) { return; }
        for (int id : ids) update(ctx, m, id);
    }

    /** one widget: its picture the size it is now */
    static void update(Context ctx, AppWidgetManager m, int id) {
        try {
            Bundle o = m.getAppWidgetOptions(id);
            DisplayMetrics dm = ctx.getResources().getDisplayMetrics();
            // (a phone held upright: the widget is as wide as its smallest width, as tall as its largest height)
            int wdp = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0), hdp = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
            if (wdp <= 0) wdp = 180;
            if (hdp <= 0) hdp = 180;
            float k = dm.density, px = Math.max(wdp, hdp) * k;
            if (px > 900) k *= 900f / px; // (a picture of at most 900 px a side: widgets can't carry big ones)
            int w = Math.max(64, Math.round(wdp * k)), h = Math.max(64, Math.round(hdp * k));
            Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
            LockKanji.Data d = LockKanji.load(ctx);
            LockKanji.drawCard(new Canvas(bmp), w, h, d, LockKanji.current(ctx, d, System.currentTimeMillis()), LockKanji.backdrop(ctx));
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_kanji);
            v.setImageViewBitmap(R.id.kw_widget_img, bmp);
            LockKanji.Item it = LockKanji.current(ctx, d, System.currentTimeMillis());
            v.setContentDescription(R.id.kw_widget_img, it == null ? "Kanji Wizards" : it.ch + " " + it.mean);
            Intent open = new Intent(ctx, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            v.setOnClickPendingIntent(R.id.kw_widget_img, PendingIntent.getActivity(ctx, 401, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            m.updateAppWidget(id, v);
        } catch (Throwable ignored) { /* (out of memory, a launcher that went away: the last picture stays) */ }
    }

    /** the game's "Add the widget": the phone's own question "add it to your home screen?" — false where it can't ask */
    static boolean requestPin(Context ctx) {
        if (Build.VERSION.SDK_INT < 26) return false;
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(ctx);
            return m.isRequestPinAppWidgetSupported() && m.requestPinAppWidget(component(ctx), null, null);
        } catch (Exception e) { return false; }
    }

    @Override
    public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) {
        PendingResult done = goAsync();
        Context app = ctx.getApplicationContext();
        new Thread(() -> { try { for (int id : ids) update(app, m, id); } finally { done.finish(); } }).start();
    }

    @Override
    public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager m, int id, Bundle newOptions) {
        PendingResult done = goAsync();
        Context app = ctx.getApplicationContext();
        new Thread(() -> { try { update(app, m, id); } finally { done.finish(); } }).start();
    }

    /** the first one added, the last one removed: the alarm that changes it set, or stopped */
    @Override
    public void onEnabled(Context ctx) { LockKanji.schedule(ctx.getApplicationContext()); }

    @Override
    public void onDisabled(Context ctx) { LockKanji.schedule(ctx.getApplicationContext()); }
}
