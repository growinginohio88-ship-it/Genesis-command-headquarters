package com.honorofempires.game;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdListener;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.RequestConfiguration;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.UserMessagingPlatform;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;
import java.util.Collections;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Premium (one purchase, kept for good), the optional reward ad, and the banner under the pages of a free player.
 *
 * - Premium is what Google Play signed. The signed receipt is kept on the phone and checked again at every start, so a
 *   buyer can play offline and nobody becomes one by editing a setting. When Play answers that there is no purchase
 *   (a refund), Premium ends.
 * - Buyers see no ads, except a reward ad they ask for themselves (CEO, 2 January 2027).
 * - The test build on your own phone cannot buy anything: it shows a pretend purchase and Google's demo ads.
 */
@CapacitorPlugin(name = "HoeStore")
public class HoeStorePlugin extends Plugin {
    private static final String PRODUCT = "honor_premium";
    private static final String RECEIPT = "receipt", SIGNATURE = "signature", TEST_OWNED = "test_owned";
    private static final long AD_WAIT_MS = 20000;

    private final Handler main = new Handler(Looper.getMainLooper());
    private SharedPreferences saved;
    private BillingClient billing;
    private ProductDetails product;
    private PluginCall buying, showing;
    private boolean owned, connecting, adsStarted, bannerWanted;
    private AdView banner;
    private String price;

    private static boolean test() { return BuildConfig.DEBUG; }
    private static boolean active() { return test() || !BuildConfig.PLAY_LICENSE_KEY.isEmpty(); }

    @Override
    public void load() {
        saved = getContext().getSharedPreferences("hoe_store", Context.MODE_PRIVATE);
        if (!active()) return;
        if (test()) { owned = saved.getBoolean(TEST_OWNED, false); return; }
        owned = genuine(saved.getString(RECEIPT, ""), saved.getString(SIGNATURE, ""));
        billing = BillingClient.newBuilder(getContext())
            .setListener(this::onPurchases)
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .enableAutoServiceReconnection()
            .build();
        connect(null);
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        if (banner != null && bannerWanted) banner.resume();
        if (billing != null && billing.isReady()) { askOwned(null); if (product == null) askProduct(); } else if (billing != null) connect(null);
    }

    @Override
    protected void handleOnPause() {
        if (banner != null) banner.pause();
        super.handleOnPause();
    }

    @Override
    protected void handleOnDestroy() {
        dropBanner();
        if (billing != null) billing.endConnection();
        super.handleOnDestroy();
    }

    /* ---------- what the game may know ---------- */

    private JSObject state() {
        JSObject s = new JSObject();
        s.put("active", active());
        s.put("test", test());
        s.put("owned", owned);
        s.put("price", test() ? "$2.99" : price == null ? "" : price);
        s.put("ready", test() || product != null);
        s.put("ads", !BuildConfig.REWARDED_AD_UNIT_ID.isEmpty());
        s.put("banners", !BuildConfig.BANNER_AD_UNIT_ID.isEmpty());
        boolean choices = false;
        if (active() && !(BuildConfig.REWARDED_AD_UNIT_ID.isEmpty() && BuildConfig.BANNER_AD_UNIT_ID.isEmpty())) choices = consent().getPrivacyOptionsRequirementStatus() == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED;
        s.put("adChoices", choices);
        return s;
    }
    private void changed() { if (owned) main.post(this::dropBanner); notifyListeners("change", state(), true); }
    private void answer(PluginCall call, String result) {
        if (call == null) return;
        JSObject r = state(); r.put("result", result); call.resolve(r);
    }

    @PluginMethod
    public void status(PluginCall call) { call.resolve(state()); }

    /* ---------- Premium ---------- */

    @PluginMethod
    public void buy(PluginCall call) {
        Activity activity = getActivity();
        if (!active()) { answer(call, "unavailable"); return; }
        if (owned) { answer(call, "owned"); return; }
        if (test()) {
            activity.runOnUiThread(() -> new AlertDialog.Builder(activity)
                .setTitle("Test purchase")
                .setMessage("This test build charges nothing. The published game opens Google Play here.")
                .setPositiveButton("Buy for $0", (d, w) -> { setTestOwned(true); answer(call, "owned"); })
                .setNegativeButton("Cancel", (d, w) -> answer(call, "cancelled"))
                .setOnCancelListener(d -> answer(call, "cancelled"))
                .show());
            return;
        }
        if (buying != null) { answer(call, "busy"); return; }
        if (!billing.isReady() || product == null) { connect(null); answer(call, "offline"); return; }
        List<ProductDetails.OneTimePurchaseOfferDetails> offers = product.getOneTimePurchaseOfferDetailsList();
        BillingFlowParams.ProductDetailsParams.Builder item = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(product);
        if (offers != null && !offers.isEmpty() && offers.get(0).getOfferToken() != null) item.setOfferToken(offers.get(0).getOfferToken());
        buying = call;
        activity.runOnUiThread(() -> {
            BillingResult r = billing.launchBillingFlow(activity, BillingFlowParams.newBuilder()
                .setProductDetailsParamsList(Collections.singletonList(item.build())).build());
            if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) finishBuying("failed");
        });
    }

    @PluginMethod
    public void restore(PluginCall call) {
        if (!active()) { answer(call, "unavailable"); return; }
        if (test()) { answer(call, owned ? "owned" : "none"); return; }
        if (billing.isReady()) askOwned(call); else connect(call);
    }

    /** Test build only: go back to being a free player. */
    @PluginMethod
    public void resetTest(PluginCall call) { if (test()) setTestOwned(false); answer(call, "none"); }

    private void setTestOwned(boolean on) { owned = on; saved.edit().putBoolean(TEST_OWNED, on).apply(); changed(); }
    private void finishBuying(String result) { PluginCall call = buying; buying = null; answer(call, result); }

    private void connect(PluginCall call) {
        if (billing == null || connecting) { answer(call, "offline"); return; }
        connecting = true;
        billing.startConnection(new BillingClientStateListener() {
            @Override public void onBillingSetupFinished(BillingResult r) {
                connecting = false;
                if (r.getResponseCode() == BillingClient.BillingResponseCode.OK) { askOwned(call); askProduct(); } else answer(call, "offline");
            }
            @Override public void onBillingServiceDisconnected() { connecting = false; }
        });
    }

    private void askProduct() {
        QueryProductDetailsParams q = QueryProductDetailsParams.newBuilder().setProductList(Collections.singletonList(
            QueryProductDetailsParams.Product.newBuilder().setProductId(PRODUCT).setProductType(BillingClient.ProductType.INAPP).build())).build();
        billing.queryProductDetailsAsync(q, (r, found) -> main.post(() -> {
            if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) return;
            for (ProductDetails d : found.getProductDetailsList()) if (PRODUCT.equals(d.getProductId())) {
                List<ProductDetails.OneTimePurchaseOfferDetails> offers = d.getOneTimePurchaseOfferDetailsList();
                if (offers == null || offers.isEmpty()) continue;
                product = d; price = offers.get(0).getFormattedPrice(); changed();
            }
        }));
    }

    private void askOwned(PluginCall call) {
        QueryPurchasesParams q = QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build();
        billing.queryPurchasesAsync(q, (r, list) -> main.post(() -> {
            // no clear answer: what is known stays as it is
            if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) { answer(call, "offline"); return; }
            boolean found = false;
            for (Purchase p : list) found |= accept(p);
            if (!found && owned) { owned = false; saved.edit().remove(RECEIPT).remove(SIGNATURE).apply(); changed(); }
            answer(call, owned ? "owned" : "none");
        }));
    }

    private void onPurchases(BillingResult r, List<Purchase> list) {
        main.post(() -> {
            int code = r.getResponseCode();
            if (code == BillingClient.BillingResponseCode.USER_CANCELED) { finishBuying("cancelled"); return; }
            if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) { PluginCall call = buying; buying = null; askOwned(call); return; }
            if (code != BillingClient.BillingResponseCode.OK || list == null) { finishBuying("failed"); return; }
            boolean pending = false;
            for (Purchase p : list) { accept(p); pending |= p.getPurchaseState() == Purchase.PurchaseState.PENDING; }
            finishBuying(owned ? "owned" : pending ? "pending" : "failed");
        });
    }

    /** Takes a purchase that Google Play signed for this product, keeps the receipt and confirms it to Play. */
    private boolean accept(Purchase p) {
        if (p.getPurchaseState() != Purchase.PurchaseState.PURCHASED || !genuine(p.getOriginalJson(), p.getSignature())) return false;
        saved.edit().putString(RECEIPT, p.getOriginalJson()).putString(SIGNATURE, p.getSignature()).apply();
        if (!owned) { owned = true; changed(); }
        if (!p.isAcknowledged()) billing.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.getPurchaseToken()).build(), r -> { });
        return true;
    }

    private boolean genuine(String json, String signature) {
        if (json == null || signature == null || json.isEmpty() || signature.isEmpty()) return false;
        try {
            JSONObject o = new JSONObject(json);
            boolean ours = PRODUCT.equals(o.optString("productId"));
            JSONArray ids = o.optJSONArray("productIds");
            for (int i = 0; ids != null && i < ids.length(); i++) ours |= PRODUCT.equals(ids.optString(i));
            if (!ours || !getContext().getPackageName().equals(o.optString("packageName")) || o.optInt("purchaseState", -1) != 0) return false;
            Signature check = Signature.getInstance("SHA1withRSA");
            check.initVerify(KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(Base64.decode(BuildConfig.PLAY_LICENSE_KEY, Base64.DEFAULT))));
            check.update(json.getBytes(StandardCharsets.UTF_8));
            return check.verify(Base64.decode(signature, Base64.DEFAULT));
        } catch (Exception e) { return false; }
    }

    /* ---------- the reward ad ---------- */

    private ConsentInformation consent() { return UserMessagingPlatform.getConsentInformation(getContext()); }

    @PluginMethod
    public void reward(PluginCall call) {
        if (!active() || BuildConfig.REWARDED_AD_UNIT_ID.isEmpty()) { answer(call, "unavailable"); return; }
        if (showing != null) { answer(call, "busy"); return; }
        showing = call;
        Activity activity = getActivity();
        final PluginCall mine = call;
        withAds(activity, () -> {
            if (showing != mine) return;
            main.postDelayed(() -> { if (showing == mine && !mine.getData().has("shown")) finishAd("offline"); }, AD_WAIT_MS);
            loadAd(activity);
        }, () -> { if (showing == mine) finishAd("refused"); });
    }
    /** Asks for consent where the law wants it, starts the ads library once, then goes on. */
    private void withAds(Activity activity, Runnable go, Runnable refused) {
        Runnable next = () -> {
            changed();
            if (!consent().canRequestAds()) { refused.run(); return; }
            if (adsStarted) { go.run(); return; }
            MobileAds.setRequestConfiguration(new RequestConfiguration.Builder().setMaxAdContentRating(RequestConfiguration.MAX_AD_CONTENT_RATING_PG).build());
            MobileAds.initialize(getContext(), done -> main.post(() -> { adsStarted = true; go.run(); }));
        };
        activity.runOnUiThread(() -> consent().requestConsentInfoUpdate(activity, new ConsentRequestParameters.Builder().build(),
            () -> UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity, e -> next.run()),
            e -> next.run()));
    }
    private void loadAd(Activity activity) {
        final PluginCall call = showing;
        if (call == null) return;
        RewardedAd.load(activity, BuildConfig.REWARDED_AD_UNIT_ID, new AdRequest.Builder().build(), new RewardedAdLoadCallback() {
            @Override public void onAdFailedToLoad(LoadAdError e) { if (showing == call) finishAd("offline"); }
            @Override public void onAdLoaded(RewardedAd ad) {
                if (showing != call || activity.isFinishing()) return; // it came too late: nothing is shown unasked
                call.getData().put("shown", true);
                final boolean[] earned = { false };
                ad.setFullScreenContentCallback(new FullScreenContentCallback() {
                    @Override public void onAdDismissedFullScreenContent() { finishAd(earned[0] ? "rewarded" : "closed"); }
                    @Override public void onAdFailedToShowFullScreenContent(AdError e) { finishAd("offline"); }
                });
                ad.show(activity, item -> earned[0] = true);
            }
        });
    }
    private void finishAd(String result) { PluginCall call = showing; showing = null; answer(call, result); }

    /* ---------- the banner: 320 by 50 at the very bottom, in room the game keeps free for it ---------- */

    @PluginMethod
    public void banner(PluginCall call) {
        final boolean show = Boolean.TRUE.equals(call.getBoolean("show", false)) && active() && !owned && !BuildConfig.BANNER_AD_UNIT_ID.isEmpty();
        Activity activity = getActivity();
        activity.runOnUiThread(() -> {
            bannerWanted = show;
            if (!show) { if (banner != null) { banner.pause(); banner.setVisibility(View.GONE); } }
            else if (banner != null) { banner.setVisibility(View.VISIBLE); banner.resume(); }
            else withAds(activity, () -> makeBanner(activity), () -> room(0));
            answer(call, show ? "shown" : "hidden");
        });
    }
    private void makeBanner(Activity activity) {
        if (banner != null || owned || activity.isFinishing()) return;
        final AdView view = new AdView(activity);
        banner = view;
        view.setAdSize(AdSize.BANNER);
        view.setAdUnitId(BuildConfig.BANNER_AD_UNIT_ID);
        view.setVisibility(bannerWanted ? View.VISIBLE : View.GONE);
        final boolean[] loaded = { false };
        view.setAdListener(new AdListener() {
            @Override public void onAdLoaded() { loaded[0] = true; if (banner == view) room(AdSize.BANNER.getHeight()); }
            @Override public void onAdFailedToLoad(LoadAdError e) { if (banner == view && !loaded[0]) dropBanner(); } // tried again when the next page opens
        });
        ((ViewGroup) activity.findViewById(android.R.id.content)).addView(view, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL));
        view.loadAd(new AdRequest.Builder().build());
    }
    private void dropBanner() {
        AdView view = banner; banner = null;
        if (view == null) return;
        if (view.getParent() instanceof ViewGroup) ((ViewGroup) view.getParent()).removeView(view);
        view.destroy(); room(0);
    }
    /** Tells the game how much room to keep free. */
    private void room(int height) { JSObject o = new JSObject(); o.put("height", height); notifyListeners("banner", o, true); }

    @PluginMethod
    public void adChoices(PluginCall call) {
        Activity activity = getActivity();
        activity.runOnUiThread(() -> UserMessagingPlatform.showPrivacyOptionsForm(activity, e -> { changed(); answer(call, "done"); }));
    }
}
