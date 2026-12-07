package com.cheque.manager;

import android.app.Activity;
import android.content.DialogInterface;
import android.hardware.biometrics.BiometricPrompt;
import android.os.CancellationSignal;

public class BiometricPromptGate {

    static void show(final Activity activity, final BiometricGate.Callback callback) {
        try {
            final CancellationSignal signal = new CancellationSignal();
            BiometricPrompt prompt = new BiometricPrompt.Builder(activity)
                .setTitle("Unlock Cheque Manager")
                .setNegativeButton("Cancel", activity.getMainExecutor(), new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        callback.onResult(false);
                    }
                })
                .build();
            prompt.authenticate(signal, activity.getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                @Override
                public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                    callback.onResult(true);
                }

                @Override
                public void onAuthenticationError(int errorCode, CharSequence errString) {
                    callback.onResult(false);
                }

                @Override
                public void onAuthenticationFailed() {
                    // Prompt stays open; an error follows if the user gives up.
                }
            });
        } catch (Exception e) {
            callback.onResult(false);
        }
    }
}
