package com.cheque.manager;

import android.app.Activity;
import android.content.Context;
import android.hardware.fingerprint.FingerprintManager;
import android.os.Build;

public class BiometricGate {

    public interface Callback {
        void onResult(boolean ok);
    }

    public static boolean canAuthenticate(Context context) {
        if (Build.VERSION.SDK_INT < 28) return false;
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                android.hardware.biometrics.BiometricManager bm =
                    (android.hardware.biometrics.BiometricManager) context.getSystemService(Context.BIOMETRIC_SERVICE);
                return bm != null && bm.canAuthenticate(android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_WEAK) == android.hardware.biometrics.BiometricManager.BIOMETRIC_SUCCESS;
            }
            FingerprintManager manager = (FingerprintManager) context.getSystemService(Context.FINGERPRINT_SERVICE);
            return manager != null && manager.isHardwareDetected() && manager.hasEnrolledFingerprints();
        } catch (Exception e) {
            return false;
        }
    }

    public static void authenticate(Activity activity, Callback callback) {
        if (Build.VERSION.SDK_INT < 28 || !canAuthenticate(activity)) {
            callback.onResult(false);
            return;
        }
        BiometricPromptGate.show(activity, callback);
    }
}
