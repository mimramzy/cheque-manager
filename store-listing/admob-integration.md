# AdMob integration snippets (apply after migrating to Gradle)

## build.gradle (app)
```gradle
dependencies {
    implementation 'com.google.android.gms:play-services-ads:23.6.0'
}
```

## AndroidManifest.xml (inside <application>)
```xml
<meta-data
    android:name="com.google.android.gms.ads.APPLICATION_ID"
    android:value="ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY" />
```

## MainActivity.java - initialize (in onCreate, before loadUrl)
```java
import com.google.android.gms.ads.MobileAds;
MobileAds.initialize(this, status -> {});
```

## Banner (add to activity layout below WebView, or programmatically)
```java
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
// ...
AdView adView = new AdView(this);
adView.setAdSize(AdSize.BANNER);
adView.setAdUnitId("ca-app-pub-.../...");
// add to a container view
AdRequest adRequest = new AdRequest.Builder().build();
adView.loadAd(adRequest);
```

## Interstitial (after exporting a PDF report)
```java
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
// load once, show on export completion
InterstitialAd.load(this, "ca-app-pub-.../...", new AdRequest.Builder().build(),
    new InterstitialAdLoadCallback() {
        @Override public void onAdLoaded(InterstitialAd ad) { ad.show(MainActivity.this); }
    });
```

## Test IDs (use during development only)
- Banner: ca-app-pub-3940256099942544/6300978111
- Interstitial: ca-app-pub-3940256099942544/1033173712
- App ID (test): ca-app-pub-3940256099942544~3347511713