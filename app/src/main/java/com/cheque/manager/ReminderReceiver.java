package com.cheque.manager;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class ReminderReceiver extends BroadcastReceiver {

    public static final String ACTION_MARK_CLEARED = "com.cheque.manager.MARK_CLEARED";
    public static final String ACTION_SNOOZE = "com.cheque.manager.SNOOZE";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        String chequeId = intent.getStringExtra("chequeId");

        if (ACTION_MARK_CLEARED.equals(action) && chequeId != null) {
            markCleared(context, chequeId);
            return;
        }
        if (ACTION_SNOOZE.equals(action) && chequeId != null) {
            snooze(context, intent);
            return;
        }

        String title = intent.getStringExtra("title");
        String text = intent.getStringExtra("text");
        if (title == null) title = "Cheque due";
        if (text == null) text = "";

        Reminders.ensureChannel(context);
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        Intent open = new Intent(context, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent content = PendingIntent.getActivity(context, 0, open, flags);

        Notification.Builder builder;
        if (Build.VERSION.SDK_INT >= 26) {
            builder = new Notification.Builder(context, Reminders.CHANNEL);
        } else {
            builder = new Notification.Builder(context);
            builder.setPriority(Notification.PRIORITY_DEFAULT);
        }
        builder.setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(new Notification.BigTextStyle().bigText(title + "\n" + text))
            .setAutoCancel(true)
            .setContentIntent(content);

        int id = intent.getIntExtra("code", (int) (System.currentTimeMillis() % 100000));
        String cid = intent.getStringExtra("chequeId");
        if (cid != null && !cid.isEmpty()) {
            Intent clearIntent = new Intent(context, ReminderReceiver.class);
            clearIntent.setAction(ACTION_MARK_CLEARED);
            clearIntent.putExtra("chequeId", cid);
            int cflags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 23) cflags |= PendingIntent.FLAG_IMMUTABLE;
            PendingIntent clearPi = PendingIntent.getBroadcast(context, id + 1000000, clearIntent, cflags);
            builder.addAction(android.R.drawable.ic_menu_save, "Mark cleared", clearPi);

            Intent snoozeIntent = new Intent(context, ReminderReceiver.class);
            snoozeIntent.setAction(ACTION_SNOOZE);
            snoozeIntent.putExtra("chequeId", cid);
            snoozeIntent.putExtra("title", title);
            snoozeIntent.putExtra("text", text);
            PendingIntent snoozePi = PendingIntent.getBroadcast(context, id + 2000000, snoozeIntent, cflags);
            builder.addAction(android.R.drawable.ic_menu_recent_history, "Snooze 1 day", snoozePi);
        }
        try {
            nm.notify(id, builder.build());
        } catch (Exception e) {
            // Notifications can be blocked by the user; nothing else to do.
        }
    }

    private static void markCleared(Context context, String chequeId) {
        if (chequeId == null || chequeId.isEmpty()) return;
        SharedPreferences prefs = context.getSharedPreferences("cheque_store", Context.MODE_PRIVATE);
        String data = prefs.getString("data", "");
        if (data.isEmpty()) return;
        try {
            JSONObject root = new JSONObject(data);
            JSONArray items = root.optJSONArray("items");
            if (items == null) return;
            boolean changed = false;
            String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
            for (int i = 0; i < items.length(); i++) {
                JSONObject item = items.optJSONObject(i);
                if (item == null || !chequeId.equals(item.optString("id", ""))) continue;
                item.put("status", "cleared");
                item.put("clearedDate", today);
                item.put("updatedAt", System.currentTimeMillis());
                JSONArray hist = item.optJSONArray("history");
                if (hist == null) { hist = new JSONArray(); item.put("history", hist); }
                JSONObject h = new JSONObject();
                h.put("status", "cleared");
                h.put("at", System.currentTimeMillis());
                h.put("note", "");
                hist.put(h);
                changed = true;
            }
            if (changed) {
                String json = root.toString();
                prefs.edit().putString("data", json).commit();
                Reminders.schedule(context, json);
                ChequeWidget.update(context);
            }
        } catch (Exception e) { /* ignore */ }
    }

    private static void snooze(Context context, Intent intent) {
        String chequeId = intent.getStringExtra("chequeId");
        String title = intent.getStringExtra("title");
        String text = intent.getStringExtra("text");
        if (title == null) title = "Cheque due";
        if (text == null) text = "";
        Reminders.snooze(context, chequeId, title, text);
    }
}
