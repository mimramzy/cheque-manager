package com.cheque.manager;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Locale;

public class Reminders {

    static final String CHANNEL = "cheque_due";
    static final String ACTION = "com.cheque.manager.REMIND";
    private static final String PREFS = "cheque_store";

    static void ensureChannel(Context ctx) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel channel = new NotificationChannel(
            CHANNEL, "Cheque due dates", NotificationManager.IMPORTANCE_DEFAULT);
        channel.setDescription("Reminders before a cheque is due");
        nm.createNotificationChannel(channel);
    }

    private static PendingIntent pending(Context ctx, int code, String title, String text, String chequeId) {
        Intent intent = new Intent(ctx, ReminderReceiver.class);
        intent.setAction(ACTION);
        intent.putExtra("title", title);
        intent.putExtra("text", text);
        intent.putExtra("code", code);
        intent.putExtra("chequeId", chequeId);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(ctx, code, intent, flags);
    }

    static void schedule(Context ctx, String json) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);

        String previous = prefs.getString("alarm_codes", "");
        if (!previous.isEmpty()) {
            for (String code : previous.split(",")) {
                try {
                    am.cancel(pending(ctx, Integer.parseInt(code.trim()), "", "", ""));
                } catch (Exception e) { /* ignore */ }
            }
        }
        prefs.edit().putString("alarm_codes", "").apply();

        if (json == null || json.isEmpty()) return;

        List<String> codes = new ArrayList<String>();
        try {
            JSONObject root = new JSONObject(json);
            JSONObject settings = root.optJSONObject("settings");
            boolean enabled = settings == null || settings.optBoolean("reminders", true);
            int days = settings == null ? 3 : settings.optInt("reminderDays", 3);
            if (days < 0) days = 0;
            if (days > 30) days = 30;
            if (!enabled) return;

            JSONArray items = root.optJSONArray("items");
            if (items == null) return;

            SimpleDateFormat parser = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
            parser.setLenient(false);
            long now = System.currentTimeMillis();

            for (int i = 0; i < items.length(); i++) {
                JSONObject item = items.optJSONObject(i);
                if (item == null) continue;
                if (!"pending".equals(item.optString("status", "pending"))) continue;
                String due = item.optString("dueDate", "");
                if (due.isEmpty()) continue;

                Date dueDate;
                try { dueDate = parser.parse(due); } catch (Exception e) { continue; }
                if (dueDate == null) continue;

                Calendar at = Calendar.getInstance();
                at.setTime(dueDate);
                at.set(Calendar.HOUR_OF_DAY, 9);
                at.set(Calendar.MINUTE, 0);
                at.set(Calendar.SECOND, 0);
                at.set(Calendar.MILLISECOND, 0);
                long dueAt = at.getTimeInMillis();
                long beforeAt = dueAt - (long) days * 86400000L;

                String partner = item.optString("partner", "");
                if (partner.isEmpty()) partner = item.optString("payee", "");
                String amount = item.optString("amount", "");
                String currency = item.optString("currency", "");

                long[] triggers = { beforeAt, dueAt };
                for (int n = 0; n < triggers.length; n++) {
                    if (triggers[n] <= now + 1000) continue;
                    if (n == 1 && beforeAt == dueAt) continue;
                    int code = Math.abs((item.optString("id", String.valueOf(i)) + "#" + n).hashCode()) % 1000000 + 1;
                    if (codes.contains(String.valueOf(code))) code = (code % 999999) + 1;
                    String title = n == 0 ? "Cheque due soon" : "Cheque due today";
                    String text = partner + (amount.isEmpty() ? "" : " · " + amount + " " + currency);
                    PendingIntent pi = pending(ctx, code, title, text, item.optString("id", ""));
                    try {
                        boolean exact = true;
                        if (Build.VERSION.SDK_INT >= 31) {
                            exact = am.canScheduleExactAlarms();
                        }
                        if (exact) {
                            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggers[n], pi);
                        } else {
                            am.set(AlarmManager.RTC_WAKEUP, triggers[n], pi);
                        }
                        codes.add(String.valueOf(code));
                    } catch (Exception e) { /* ignore one bad alarm */ }
                }
            }
        } catch (Exception e) {
            return;
        }

        StringBuilder joined = new StringBuilder();
        for (String code : codes) {
            if (joined.length() > 0) joined.append(',');
            joined.append(code);
        }
        prefs.edit().putString("alarm_codes", joined.toString()).apply();
    }

    static void snooze(Context ctx, String chequeId, String title, String text) {
        if (chequeId == null || chequeId.isEmpty()) return;
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Calendar at = Calendar.getInstance();
        at.add(Calendar.DAY_OF_MONTH, 1);
        at.set(Calendar.HOUR_OF_DAY, 9);
        at.set(Calendar.MINUTE, 0);
        at.set(Calendar.SECOND, 0);
        at.set(Calendar.MILLISECOND, 0);
        long trigger = at.getTimeInMillis();
        if (trigger <= System.currentTimeMillis()) trigger += 86400000L;

        Intent intent = new Intent(ctx, ReminderReceiver.class);
        intent.setAction(ACTION);
        intent.putExtra("title", title);
        intent.putExtra("text", text);
        intent.putExtra("chequeId", chequeId);
        int code = Math.abs((chequeId + "#snooze").hashCode()) % 1000000 + 1;
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getBroadcast(ctx, code, intent, flags);
        try {
            boolean exact = true;
            if (Build.VERSION.SDK_INT >= 31) exact = am.canScheduleExactAlarms();
            if (exact) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger, pi);
            else am.set(AlarmManager.RTC_WAKEUP, trigger, pi);
        } catch (Exception e) { /* ignore */ }
    }
}
