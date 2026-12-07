package com.cheque.manager;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

public class BootReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(action)) return;

        SharedPreferences prefs = context.getSharedPreferences("cheque_store", Context.MODE_PRIVATE);
        String data = prefs.getString("data", "");
        if (!data.isEmpty()) Reminders.schedule(context, data);
        ChequeWidget.update(context);
    }
}
