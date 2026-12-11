package com.cheque.manager;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.NumberFormat;
import java.text.SimpleDateFormat;
import java.util.Currency;
import java.util.Date;
import java.util.Locale;

public class ChequeWidget extends AppWidgetProvider {

    static void update(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        if (manager == null) return;
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, ChequeWidget.class));
        if (ids == null || ids.length == 0) return;
        RemoteViews views = buildViews(context);
        for (int id : ids) {
            manager.updateAppWidget(id, views);
        }
    }

    private static String money(double value, String code) {
        try {
            NumberFormat format = NumberFormat.getCurrencyInstance(Locale.getDefault());
            format.setCurrency(Currency.getInstance(code));
            format.setMaximumFractionDigits(2);
            return format.format(value);
        } catch (Exception e) {
            return code + " " + String.format(Locale.US, "%.2f", value);
        }
    }

    private static RemoteViews buildViews(Context context) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget);

        SharedPreferences prefs = context.getSharedPreferences("cheque_store", Context.MODE_PRIVATE);
        String data = prefs.getString("data", "");
        String currency = "USD";
        double total = 0;
        String partner = "";
        String detail = "";
        String due = "";
        String partner2 = "";
        String detail2 = "";
        String partner3 = "";
        String detail3 = "";

        try {
            if (!data.isEmpty()) {
                JSONObject root = new JSONObject(data);
                JSONObject settings = root.optJSONObject("settings");
                if (settings != null) {
                    currency = settings.optString("currency", "USD");
                }
                JSONArray items = root.optJSONArray("items");
                if (items != null) {
                    String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
                    JSONObject next = null;
                    java.util.List<JSONObject> upcoming = new java.util.ArrayList<JSONObject>();
                    for (int i = 0; i < items.length(); i++) {
                        JSONObject item = items.optJSONObject(i);
                        if (item == null) continue;
                        if (!"pending".equals(item.optString("status", "pending"))) continue;
                        if ("in".equals(item.optString("direction", "out"))) continue;
                        String itemCurrency = item.optString("currency", currency);
                        if (itemCurrency.equals(currency)) {
                            total += item.optDouble("amount", 0);
                        }
                        String itemDue = item.optString("dueDate", "");
                        if (itemDue.isEmpty() || itemDue.compareTo(today) < 0) continue;
                        upcoming.add(item);
                    }
                    java.util.Collections.sort(upcoming, new java.util.Comparator<JSONObject>() {
                        @Override public int compare(JSONObject a, JSONObject b) {
                            return a.optString("dueDate", "").compareTo(b.optString("dueDate", ""));
                        }
                    });
                    if (upcoming.size() > 3) upcoming = upcoming.subList(0, 3);
                    JSONObject p0 = upcoming.isEmpty() ? null : upcoming.get(0);
                    JSONObject p1 = upcoming.size() > 1 ? upcoming.get(1) : null;
                    JSONObject p2 = upcoming.size() > 2 ? upcoming.get(2) : null;
                    if (p0 != null) {
                        partner = p0.optString("partner", "");
                        if (partner.isEmpty()) partner = p0.optString("payee", "");
                        detail = money(p0.optDouble("amount", 0), p0.optString("currency", currency));
                        String d0 = p0.optString("dueDate", "");
                        try {
                            Date parsed = new SimpleDateFormat("yyyy-MM-dd", Locale.US).parse(d0);
                            if (parsed != null) detail += " · " + new SimpleDateFormat("d MMM", Locale.getDefault()).format(parsed);
                        } catch (Exception e) { /* keep amount only */ }
                        due = d0;
                    }
                    if (p1 != null) {
                        partner2 = p1.optString("partner", "");
                        if (partner2.isEmpty()) partner2 = p1.optString("payee", "");
                        detail2 = money(p1.optDouble("amount", 0), p1.optString("currency", currency));
                        try {
                            Date parsed = new SimpleDateFormat("yyyy-MM-dd", Locale.US).parse(p1.optString("dueDate", ""));
                            if (parsed != null) detail2 += " · " + new SimpleDateFormat("d MMM", Locale.getDefault()).format(parsed);
                        } catch (Exception e) { /* keep */ }
                    }
                    if (p2 != null) {
                        partner3 = p2.optString("partner", "");
                        if (partner3.isEmpty()) partner3 = p2.optString("payee", "");
                        detail3 = money(p2.optDouble("amount", 0), p2.optString("currency", currency));
                        try {
                            Date parsed = new SimpleDateFormat("yyyy-MM-dd", Locale.US).parse(p2.optString("dueDate", ""));
                            if (parsed != null) detail3 += " · " + new SimpleDateFormat("d MMM", Locale.getDefault()).format(parsed);
                        } catch (Exception e) { /* keep */ }
                    }
                }
            }
        } catch (Exception e) {
            // Keep the widget usable even if stored data is unreadable.
        }

        views.setTextViewText(R.id.widget_title, "Outstanding " + money(total, currency));
        if (partner.isEmpty()) {
            views.setTextViewText(R.id.widget_partner, "No pending cheques");
            views.setTextViewText(R.id.widget_detail, "");
            views.setTextViewText(R.id.widget_partner2, "");
            views.setTextViewText(R.id.widget_detail2, "");
            views.setTextViewText(R.id.widget_partner3, "");
            views.setTextViewText(R.id.widget_detail3, "");
        } else {
            views.setTextViewText(R.id.widget_partner, partner);
            views.setTextViewText(R.id.widget_detail, detail);
            views.setContentDescription(R.id.widget_partner, partner + " " + due);
            views.setTextViewText(R.id.widget_partner2, partner2);
            views.setTextViewText(R.id.widget_detail2, detail2);
            views.setTextViewText(R.id.widget_partner3, partner3);
            views.setTextViewText(R.id.widget_detail3, detail3);
        }

        Intent open = new Intent(context, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        views.setOnClickPendingIntent(R.id.widget_root, PendingIntent.getActivity(context, 0, open, flags));
        return views;
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        if (appWidgetIds == null || appWidgetIds.length == 0) return;
        RemoteViews views = buildViews(context);
        for (int id : appWidgetIds) {
            appWidgetManager.updateAppWidget(id, views);
        }
    }

    @Override
    public void onEnabled(Context context) {
        update(context);
    }
}
